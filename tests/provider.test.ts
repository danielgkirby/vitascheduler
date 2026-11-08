import { describe, expect, it, vi } from 'vitest';
import { groqProvider } from '../supabase/functions/_shared/intelligence/provider';
import { extractionFormat } from '../supabase/functions/_shared/intelligence/providerFormat';
import { ExtractionProviderError } from '../supabase/functions/_shared/intelligence/providerErrors';
import { runPipeline } from '../supabase/functions/_shared/intelligence/pipeline';
import { validateExtraction } from '../supabase/functions/_shared/intelligence/validation';
import { fact, identity, MemoryStore, source, sourceFetcher } from './fixtures';
const quote = 'Synthetic complete purpose paragraph with all qualifications.';
const compact = () => { const full = fact(quote); const fields = Object.fromEntries(Object.entries(full).filter(([key]) => !['text', 'evidence'].includes(key))); return { schemaVersion: '1', confidence: 'supported', facts: [{ ...fields, evidenceId: 'p0' }], directions: null }; };
const completion = (output: unknown, finish_reason = 'stop') => new Response(JSON.stringify({ choices: [{ finish_reason, message: { content: JSON.stringify(output) } }] }));
describe('compact Groq extraction', () => {
  it('hydrates exact complete source paragraphs before independently validating facts', async () => {
    let requestBody = ''; 
    const provider = groqProvider('synthetic-key', 'openai/gpt-oss-20b', async (_url, init) => { requestBody = String(init?.body); return completion(compact()); });
    const output = await provider.extract(source(quote));
    expect(output).toMatchObject({ facts: [{ text: quote, evidence: { sectionId: 'section-0', quote } }] });
    expect(validateExtraction(output, source(quote)).errors).toEqual([]);
    const request = JSON.parse(requestBody);
    expect(request.max_completion_tokens).toBe(12000); expect(request.reasoning_effort).toBe('low');
    const schema = request.response_format.json_schema.schema;
    expect(request.response_format.json_schema.strict).toBe(true);
    expect(schema.properties.facts.items.type).toBe('object');
    expect(schema.properties.facts.items.properties).not.toHaveProperty('text');
    expect(schema.properties.facts.items.properties).not.toHaveProperty('evidence');
    expect(JSON.parse(request.messages[1].content).paragraphs[0]).toMatchObject({ id: 'p0', text: quote });
  });
  it('keeps every field required and every object closed in the provider schema', () => {
    const check = (value: unknown) => {
      if (!value || typeof value !== 'object') return;
      const node = value as Record<string, unknown>;
      if (node.type === 'object') { expect(node.additionalProperties).toBe(false); expect((Array.isArray(node.required) ? [...node.required] : []).sort()).toEqual(Object.keys(node.properties as object).sort()); }
      for (const child of Object.values(value)) { if (Array.isArray(child)) child.forEach(check); else check(child); }
    };
    check(extractionFormat(source(quote)).jsonSchema);
  });
  it('rejects unknown paragraph references, free-form fact strings, and invented display text', () => {
    const format = extractionFormat(source(quote));
    expect(() => format.hydrate({ ...compact(), facts: ['invented fact'] })).toThrow();
    expect(() => format.hydrate({ ...compact(), facts: [{ ...compact().facts[0], evidenceId: 'unknown' }] })).toThrow();
    expect(() => format.hydrate({ ...compact(), facts: [{ ...compact().facts[0], text: 'Invented sentence' }] })).toThrow();
  });
  it('preserves separate paragraph boundaries and all qualifications', () => {
    const format = extractionFormat(source(`${quote}\n\nSynthetic second paragraph. Except when instructed otherwise.`));
    const output = format.hydrate({ ...compact(), facts: [{ ...compact().facts[0], evidenceId: 'p1' }] });
    expect(output.facts[0].evidence.quote).toBe('Synthetic second paragraph. Except when instructed otherwise.');
  });
  it('hydrates supplement direction evidence without inventing a dose or frequency', () => {
    const output = extractionFormat(source(quote)).hydrate({ ...compact(), directions: { dose: 'one caplet', perDay: 1, evidenceId: 'p0' } });
    expect(output.directions?.evidence.quote).toBe(quote);
    // Hydration is not evidence validation: this source has no explicit supplement directions.
    expect(validateExtraction(output, source(quote)).extraction).toBeNull();
  });
  it('reports a 400 JSON schema failure without echoing the response body or key', async () => {
    const provider = groqProvider('synthetic-secret', 'fixture', async () => new Response(JSON.stringify({ error: { code: 'json_validate_failed', message: 'synthetic-secret', failed_generation: 'private-output' } }), { status: 400 }));
    await expect(provider.extract(source(quote))).rejects.toMatchObject({ category: 'output_schema', status: 400 });
    await expect(provider.extract(source(quote))).rejects.not.toThrow('synthetic-secret');
  });
  it('distinguishes truncation from invalid JSON and rate limiting', async () => {
    const truncated = groqProvider('synthetic-key', 'fixture', async () => completion(compact(), 'length'));
    await expect(truncated.extract(source(quote))).rejects.toMatchObject({ category: 'output_limit' });
    const rate = groqProvider('synthetic-key', 'fixture', async () => new Response('{}', { status: 429 }));
    await expect(rate.extract(source(quote))).rejects.toMatchObject({ category: 'rate_limit' });
  });
  it('persists only a safe error category when extraction fails', async () => {
    const provider = { name: 'fixture', model: 'fixture', extract: vi.fn(async () => { throw new ExtractionProviderError('output_schema', 400); }) };
    const store = new MemoryStore();
    const result = await runPipeline(identity, store, provider, { fetcher: sourceFetcher() });
    expect(result.status).toBe('rejected'); expect(result.errors).toEqual(['The AI provider could not produce the required JSON structure.']);
    expect(store.attempts).toHaveLength(2);
  });
  it.each(['rate_limit', 'authentication', 'configuration', 'request', 'source_budget'] as const)('does not immediately retry %s failures', async (category) => {
    const provider = { name: 'fixture', model: 'fixture', extract: vi.fn(async () => { throw new ExtractionProviderError(category); }) };
    const store = new MemoryStore();
    const result = await runPipeline(identity, store, provider, { fetcher: sourceFetcher() });
    expect(result.status).toBe('rejected'); expect(provider.extract).toHaveBeenCalledOnce(); expect(store.attempts).toHaveLength(1);
    expect((await runPipeline(identity, store, provider, { fetcher: sourceFetcher() })).cacheHit).toBe(true);
    expect(provider.extract).toHaveBeenCalledOnce();
  });

  it('gives the correction retry a safe target-length hint from the actual Groq schema error', async () => {
    const requests: string[] = [];
    const provider = groqProvider('synthetic-secret', 'fixture', async (_url, init) => {
      requests.push(String(init?.body));
      if (requests.length === 1) return new Response(JSON.stringify({ error: { code: 'json_validate_failed', message: "jsonschema: '/facts/6/target' does not validate with /properties/facts/items/properties/target/anyOf/0/maxLength: maxLength: got 167, want 150 synthetic-secret", failed_generation: 'private-output' } }), { status: 400 });
      return completion(compact());
    });
    const result = await runPipeline(identity, new MemoryStore(), provider, { fetcher: sourceFetcher() });
    expect(result.status).toBe('validated'); expect(requests).toHaveLength(2);
    const correction = JSON.parse(requests[1]).messages.at(-1).content;
    expect(correction).toContain('one exact ingredient or class'); expect(correction).toContain('150');
    expect(correction).not.toContain('synthetic-secret'); expect(correction).not.toContain('private-output');
  });

  it('preserves the original schema failure when a correction is rate-limited', async () => {
    const provider = { name: 'fixture', model: 'fixture', extract: vi.fn()
      .mockRejectedValueOnce(new ExtractionProviderError('output_schema', 400, 'target_length'))
      .mockRejectedValueOnce(new ExtractionProviderError('rate_limit', 429)) };
    const result = await runPipeline(identity, new MemoryStore(), provider, { fetcher: sourceFetcher() });
    expect(result.status).toBe('rejected');
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain('one exact ingredient or class');
    expect(result.errors[1]).toContain('rate limit');
  });

  it('keeps general nutrient extraction informational with complete evidence and no inferred targets', () => {
    const general = { ...source(quote), type: 'ods' as const, id: 'VitaminC', scope: 'general' as const, url: 'https://ods.od.nih.gov/factsheets/VitaminC-HealthProfessional/' };
    const format = extractionFormat(general);
    const output = format.hydrate({ schemaVersion: '1', confidence: 'supported', facts: [{ kind: 'warning', evidenceId: 'p0' }], directions: null });
    expect(validateExtraction(output, general).errors).toEqual([]);
    expect(output.facts[0]).toMatchObject({ strength: 'information', importance: 'unspecified', target: null, targetKind: null, relation: null, minMinutes: null, maxMinutes: null, text: quote });
    expect(() => format.hydrate({ schemaVersion: '1', confidence: 'supported', facts: [{ kind: 'warning', evidenceId: 'p0', target: 'invented ingredient' }], directions: null })).toThrow();
    expect(() => format.hydrate({ schemaVersion: '1', confidence: 'supported', facts: [{ kind: 'food', evidenceId: 'p0' }], directions: null })).toThrow();
    expect(() => format.hydrate({ schemaVersion: '1', confidence: 'supported', facts: [], directions: { dose: 'one caplet', perDay: 1, evidenceId: 'p0' } })).toThrow();
  });

});
