import { describe, expect, it, vi } from 'vitest';
import { runPipeline, type ExtractionProvider } from '../supabase/functions/_shared/intelligence/pipeline';
import { intelligenceHandler } from '../supabase/functions/_shared/intelligence/handler';
import { fact, identity, MemoryStore, sourceFetcher, syntheticXml } from './fixtures';
import type { OfficialSource } from '../supabase/functions/_shared/intelligence/schema';
function provider(): ExtractionProvider & { extract: ReturnType<typeof vi.fn> } {
  return { name: 'synthetic', model: 'fixture', extract: vi.fn(async (s: OfficialSource) => ({ schemaVersion: '1', confidence: 'supported', facts: s.sections.flatMap((section) => section.text.split(/\n\n+/).map((p) => p.trim()).filter(Boolean).map((paragraph) => fact(paragraph, { ...(/take with food/i.test(paragraph) ? { kind: 'food', strength: 'required', value: 'with_food' } : {}), evidence: { sectionId: section.id, quote: paragraph } }))) })) };
}
describe('shared preload/on-demand pipeline', () => {
  it('reuses a fresh validated cache without source or AI calls', async () => {
    const store = new MemoryStore(), ai = provider(), fetcher = vi.fn(sourceFetcher());
    await runPipeline(identity, store, ai, { fetcher }); const calls = fetcher.mock.calls.length;
    expect((await runPipeline(identity, store, ai, { fetcher })).cacheHit).toBe(true);
    expect(ai.extract).toHaveBeenCalledTimes(1); expect(fetcher).toHaveBeenCalledTimes(calls);
  });
  it('rechecks a stale source but does not re-extract unchanged content', async () => {
    const store = new MemoryStore(), ai = provider();
    await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    const result = await runPipeline(identity, store, ai, { fetcher: sourceFetcher(), ttlMs: 0 });
    expect(result.cacheHit).toBe(true); expect(ai.extract).toHaveBeenCalledTimes(1);
  });
  it('re-extracts a changed hash and replaces active guidance', async () => {
    const store = new MemoryStore(), ai = provider();
    const first = await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    const second = await runPipeline(identity, store, ai, { fetcher: sourceFetcher(syntheticXml('Synthetic changed purpose statement for testing.')), ttlMs: 0 });
    expect(second.source.hash).not.toBe(first.source.hash); expect(ai.extract).toHaveBeenCalledTimes(2);
  });
  it('invalidates the cache when the schema version changes', async () => {
    const store = new MemoryStore(), ai = provider();
    await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    store.entries.get(identity.key)!.schemaVersion = 'obsolete';
    await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    expect(ai.extract).toHaveBeenCalledTimes(2);
  });
  it('re-extracts older cached guidance for the new label-directions prompt', async () => {
    const store = new MemoryStore(), ai = provider();
    await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    store.entries.get(identity.key)!.promptVersion = '1';
    await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    expect(ai.extract).toHaveBeenCalledTimes(2);
  });
  it('retries invalid JSON once, records both attempts, and stores rejection', async () => {
    const store = new MemoryStore(), ai = provider(); ai.extract.mockRejectedValue(new SyntaxError('Invalid JSON'));
    const result = await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    expect(ai.extract).toHaveBeenCalledTimes(2); expect(store.attempts).toHaveLength(2);
    expect(result.status).toBe('rejected'); expect(result.extraction).toBeNull();
  });
  it('passes validation errors to the correction attempt', async () => {
    const store = new MemoryStore(), ai = provider(); ai.extract.mockResolvedValueOnce({ invented: true });
    const result = await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    expect(result.status).toBe('validated'); expect(ai.extract.mock.calls[1][1].length).toBeGreaterThan(0);
  });
  it('briefly reuses rejected conversions without spending another extraction call', async () => {
    const store = new MemoryStore(), ai = provider(); ai.extract.mockRejectedValue(new SyntaxError('Invalid'));
    await runPipeline(identity, store, ai, { fetcher: sourceFetcher() });
    expect((await runPipeline(identity, store, ai, { fetcher: sourceFetcher() })).cacheHit).toBe(true);
    expect(ai.extract).toHaveBeenCalledTimes(2);
  });
  it('produces equivalent extraction for the preload call and authenticated on-demand handler', async () => {
    const direct = await runPipeline(identity, new MemoryStore(), provider(), { fetcher: sourceFetcher() });
    const handler = intelligenceHandler({ authenticate: async () => 'test-user', limit: async () => true, origins: [], store: new MemoryStore(), provider: provider(), fetcher: sourceFetcher() });
    const response = await handler(new Request('https://example.test', { method: 'POST', headers: { Authorization: 'Bearer synthetic' }, body: JSON.stringify({ action: 'retrieve', identity }) }));
    const result = await response.json();
    expect(response.status).toBe(200); expect(result.extraction).toEqual(direct.extraction); expect(result.source.hash).toBe(direct.source.hash);
  });
  it('rejects mixed identities before allowing a cache-key collision', async () => {
    await expect(runPipeline({ ...identity, kind: 'supplement', key: 'ods:Calcium', ods: 'Calcium' }, new MemoryStore(), provider())).rejects.toThrow('Inconsistent');
  });
});
