import { ExtractionProviderError } from './providerErrors.ts';
import { PROMPT_VERSION, SCHEMA_VERSION, type Extraction, type GuidanceBundle, type Identity, type OfficialSource } from './schema.ts';
import { validateExtraction } from './validation.ts';
import { retrieve, type Fetcher } from './sources.ts';
import { SUPPLEMENTS } from './catalog.ts';

export interface ExtractionProvider {
  name: string; model: string;
  extract(source: OfficialSource, correction?: string[]): Promise<unknown>;
}
export interface CacheEntry { bundle: GuidanceBundle; schemaVersion: string; promptVersion: string; provider: string; model: string; }
export interface IntelligenceStore {
  get(key: string): Promise<CacheEntry | null>;
  save(key: string, entry: CacheEntry, raw: string): Promise<string>;
  attempt(source: OfficialSource, number: number, errors: string[]): Promise<void>;
}
export function canonicalKey(i: Identity) {
  if (i.kind === 'medication' && i.rxcui && i.setId && !i.ods && !i.dsldId) return `rx:${i.rxcui}:set:${i.setId.toLowerCase()}`;
  if (i.kind === 'supplement' && i.dsldId && !i.rxcui && !i.ods) return `dsld:${i.dsldId}`;
  if (i.kind === 'supplement' && SUPPLEMENTS.some((n) => n.key === i.key && n.ods === i.ods) && !i.rxcui && !i.dsldId) return i.key;
  throw new Error('Inconsistent official-source identity.');
}
export async function runPipeline(identity: Identity, store: IntelligenceStore, provider: ExtractionProvider, options: { fetcher?: Fetcher; now?: number; ttlMs?: number } = {}): Promise<GuidanceBundle> {
  const key = canonicalKey(identity);
  const cached = await store.get(key);
  const compatible = cached?.schemaVersion === SCHEMA_VERSION && cached.promptVersion === PROMPT_VERSION && cached.provider === provider.name && cached.model === provider.model;
  const cacheValid = cached && compatible && canonicalKey(cached.bundle.identity) === key && cached.bundle.status === 'validated' && cached.bundle.extraction && validateExtraction(cached.bundle.extraction, cached.bundle.source).errors.length === 0;
  const now = options.now ?? Date.now();
  if (cached && compatible && canonicalKey(cached.bundle.identity) === key && cached.bundle.status !== 'validated' && now - Date.parse(cached.bundle.source.retrievedAt) < 300_000) return { ...cached.bundle, cacheHit: true };
  if (cacheValid && now - Date.parse(cached.bundle.source.retrievedAt) < (options.ttlMs ?? 86_400_000)) return { ...cached.bundle, cacheHit: true };
  const retrieved = await retrieve(identity, options.fetcher);
  if (cacheValid && cached.bundle.source.hash === retrieved.source.hash) {
    const bundle = { ...cached.bundle, source: retrieved.source, cacheHit: true };
    bundle.extractionId = await store.save(key, { ...cached, bundle }, retrieved.raw);
    return bundle;
  }
  let extraction: Extraction | null = null; let errors: string[] = []; let attempts = 0;
  const failedAttempts: string[][] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    attempts = attempt;
    let retryable = true;
    try {
      const validated = validateExtraction(await provider.extract(retrieved.source, attempt === 2 ? errors : undefined), retrieved.source);
      extraction = validated.extraction; errors = validated.errors;
    } catch (error) {
      errors = [error instanceof ExtractionProviderError ? error.message : 'Extraction provider unavailable or returned invalid JSON.'];
      // A correction request cannot fix exhausted quotas, credentials, or request configuration.
      if (error instanceof ExtractionProviderError && ['rate_limit', 'authentication', 'configuration', 'request', 'source_budget'].includes(error.category)) retryable = false;
    }
    await store.attempt(retrieved.source, attempt, errors);
    if (!extraction) failedAttempts.push([...errors]);
    if (extraction || !retryable) break;
  }
  const status = extraction && extraction.confidence === 'supported' ? 'validated' : extraction ? 'insufficient_evidence' : 'rejected';
  // Preserve the original failure when a later correction is rate-limited.
  const resultErrors = extraction ? errors : [...new Set(failedAttempts.flat())];
  const bundle: GuidanceBundle = { identity: retrieved.identity, source: retrieved.source, extraction, status, errors: resultErrors, cacheHit: false };
  // A failed/new source replaces the current catalog pointer, so old rules cannot
  // remain active after a changed label fails extraction.
  bundle.extractionId = await store.save(key, { bundle, schemaVersion: SCHEMA_VERSION, promptVersion: PROMPT_VERSION, provider: provider.name, model: provider.model }, retrieved.raw);
  if (!attempts) throw new Error('Extraction did not run.');
  return bundle;
}
