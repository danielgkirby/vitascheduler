import { afterEach, describe, expect, it, vi } from 'vitest';
import { debouncedSearch } from '../src/lib/productSearch';
import { readBottle, type BottleReader } from '../src/lib/medicationScan';
import { identity } from './fixtures';
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
describe('autocomplete lifecycle', () => {
  it('waits for three characters and debounces multiple keystrokes', async () => {
    vi.useFakeTimers(); const run = vi.fn<(query: string) => Promise<Array<typeof identity>>>().mockResolvedValue([identity]); const result = vi.fn();
    const search = debouncedSearch(result, vi.fn(), run);
    search.search('ab'); await vi.advanceTimersByTimeAsync(500); expect(run).not.toHaveBeenCalled();
    search.search('abc'); await vi.advanceTimersByTimeAsync(200); search.search('abcd');
    await vi.advanceTimersByTimeAsync(299); expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1); expect(run).toHaveBeenCalledTimes(1); expect(run.mock.calls[0][0]).toBe('abcd');
    search.cancel();
  });
  it('cancels stale HTTP requests and ignores late results', async () => {
    vi.useFakeTimers(); const signals: AbortSignal[] = [];
    const fetcher = vi.fn((_input, init) => { signals.push(init.signal); return new Promise<Response>(() => {}); });
    vi.stubGlobal('fetch', fetcher);
    const run = vi.fn(async (_q: string, f: typeof fetch = fetch) => { await f('https://rxnav.nlm.nih.gov/REST/drugs.json'); return [identity]; });
    const search = debouncedSearch(vi.fn(), vi.fn(), run);
    search.search('first'); await vi.advanceTimersByTimeAsync(350); search.search('second');
    expect(signals[0].aborted).toBe(true); search.cancel();
  });
  it('does not publish an obsolete result even if the transport ignores abort', async () => {
    vi.useFakeTimers(); const result = vi.fn(); let resolveFirst: (value: typeof identity[]) => void = () => {};
    const run = vi.fn().mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; })).mockResolvedValue([ { ...identity, name: 'new' } ]);
    const search = debouncedSearch(result, vi.fn(), run);
    search.search('first'); await vi.advanceTimersByTimeAsync(350); search.search('second'); await vi.advanceTimersByTimeAsync(350);
    resolveFirst([identity]); await Promise.resolve();
    expect(result.mock.calls[result.mock.calls.length - 1][0][0].name).toBe('new'); search.cancel();
  });
});
describe('bottle identity intake', () => {
  it('attempts barcode before OCR and returns prefill only, never guidance', async () => {
    const order: string[] = [];
    const provider: BottleReader = { barcode: async () => { order.push('barcode'); return '123456789012'; }, ocr: async () => { order.push('ocr'); return 'Synthetic Product\n10 mg capsules\nNDC 12345-123-12'; } };
    const reading = await readBottle({} as HTMLCanvasElement, provider);
    expect(order).toEqual(['barcode','ocr']); expect(reading).toMatchObject({ strength: '10 mg', form: 'capsule', ndc: '12345-123-12' });
    expect(reading).not.toHaveProperty('guidance'); expect(reading).not.toHaveProperty('frequency');
  });
});
