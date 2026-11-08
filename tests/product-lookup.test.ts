import { describe, expect, it, vi } from 'vitest';
import { lookupBarcode } from '../supabase/functions/_shared/intelligence/productLookup';
import { searchProductNames } from '../src/hooks/useProductMatches';
import { searchRx } from '../supabase/functions/_shared/intelligence/sources';
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
describe('product matching', () => {
  it('falls back on exact retail UPC identity when official sources have no match; never guesses an NDC', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('upcitemdb')) return json({ items: [{ upc: '756880058302', title: 'Synthetic retail magnesium' }] });
      if (url.includes('dsld')) return json({ hits: [] });
      return json({}, 404);
    });
    expect(await lookupBarcode('756880058302', fetcher)).toEqual({ name: 'Synthetic retail magnesium', source: 'UPCitemdb', standardName: null });
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('ndc.json'))).toBe(false);
  });
  it('rejects a different UPC returned by a provider', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => String(input).includes('upcitemdb') ? json({ items: [{ upc: '111111111111', title: 'Wrong product' }] }) : json({ hits: [] }));
    expect(await lookupBarcode('756880058302', fetcher)).toBeNull();
  });
  it('uses the DSLD full product name rather than its brand', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => String(input).includes('dsld') ? json({ hits: [{ _id: '42', _source: { fullName: 'Synthetic magnesium', brandName: 'Brand', upcSku: '756880 058302' } }] }) : json({}));
    expect(await lookupBarcode('756880058302', fetcher)).toMatchObject({ name: 'Synthetic magnesium', source: 'NIH DSLD', identity: { dsldId: '42', key: 'dsld:42' } });
  });
  it('keeps supplement names available if medication search fails', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => String(input).includes('dsld') ? json({ hits: [{ _source: { fullName: 'Magnesium', brandName: 'Synthetic brand' } }] }) : json({}, 503));
    expect(await searchProductNames('magn', new AbortController().signal, fetcher)).toEqual([{ name: 'Magnesium', source: 'NIH DSLD ? Synthetic brand' }]);
  });
  it('maps prefix results to their aligned exact RxCUIs and strengths', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => String(input).includes('clinicaltables') ? json([1, ['Synthetic magnesium'], { RXCUIS: [['123', '456']], STRENGTHS_AND_FORMS: [['100 mg Tab', '200 mg Tab']] }, []]) : json({}));
    expect((await searchRx('magn', fetcher)).map(({ rxcui, name }) => ({ rxcui, name }))).toEqual([{ rxcui: '123', name: 'Synthetic magnesium 100 mg Tab' }, { rxcui: '456', name: 'Synthetic magnesium 200 mg Tab' }]);
  });
});
