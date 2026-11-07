import { describe, expect, it, vi } from 'vitest';
import { normalizeRxResults, publicText, retrieve, parseSections, contentHash } from '../supabase/functions/_shared/intelligence/sources';
import { IdentitySchema } from '../supabase/functions/_shared/intelligence/schema';
import { identity, sourceFetcher } from './fixtures';
describe('official adapters using fixtures', () => {
  it('normalizes and deduplicates exact RxNorm products, preferring generic single ingredients', () => {
    const result = normalizeRxResults({ drugGroup: { conceptGroup: [
      { tty: 'IN', conceptProperties: [{ rxcui: '1', name: 'ingredient only' }] },
      { tty: 'SBD', conceptProperties: [{ rxcui: '3', name: 'brand' }] },
      { tty: 'SCD', conceptProperties: [{ rxcui: '2', name: 'generic' }, { rxcui: '2', name: 'duplicate' }] },
    ] } });
    expect(result.map((i) => i.rxcui)).toEqual(['2','3']);
  });
  it('retrieves DailyMed sections only after verifying an exact RxCUI/SET ID match', async () => {
    const value = await retrieve(identity, sourceFetcher());
    expect(value.source.type).toBe('dailymed'); expect(value.source.sections[0].text).toContain('Synthetic purpose');
    expect(value.identity.form).toBe('Oral Tablet'); expect(value.raw).toContain('<document>');
    await expect(retrieve({ ...identity, setId: '22222222-2222-4222-8222-222222222222' }, sourceFetcher())).rejects.toThrow('does not match');
  });
  it('accepts DailyMed legacy SET IDs without imposing RFC UUID version bits', () => expect(IdentitySchema.safeParse({ ...identity, setId: '55062171-7581-0630-e063-6394a90ac088' }).success).toBe(true));
  it('retrieves ODS general information without claiming product directions', async () => {
    const value = await retrieve({ key: 'ods:Calcium', name: 'Calcium', kind: 'supplement', ods: 'Calcium', ingredients: ['calcium'], classes: [] }, sourceFetcher());
    expect(value.source.scope).toBe('general'); expect(value.source.sections[0].text).toContain('Synthetic nutrient');
  });
  it('falls back to the official ODS page when its XML API is unavailable', async () => {
    const fetcher = vi.fn(async (input) => String(input).includes('/api/') ? new Response('', { status: 403 }) : new Response('<!DOCTYPE html><html><h2>Introduction</h2><p>Synthetic nutrient information for testing.</p></html>'));
    expect((await retrieve({ key: 'ods:Calcium', name: 'Calcium', kind: 'supplement', ods: 'Calcium', ingredients: [], classes: [] }, fetcher)).source.type).toBe('ods');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('retrieves explicit DSLD product directions using a fixture', async () => {
    const value = await retrieve({ key: 'dsld:123', name: 'pending', kind: 'supplement', dsldId: '123', ingredients: [], classes: [] }, async () => new Response(JSON.stringify({ id: 123, fullName: 'Synthetic supplement', statements: [{ type: 'Suggested/Recommended/Usage/Directions', notes: 'Synthetic: take with food.' }, { type: 'General Statements', notes: 'Unsupported marketing content.' }], ingredientRows: [{ name: 'calcium', ingredientGroup: 'Calcium' }] })));
    expect(value.source.scope).toBe('product'); expect(value.identity.ingredients).toEqual(['calcium']);
    expect(value.source.sections).toHaveLength(1);
  });
  it('reads HTML factsheet sections instead of script CDATA returned by the XML endpoint', () => {
    const sections = parseSections('<!DOCTYPE html><html><script><![CDATA[untrusted script text]]></script><h2>Introduction</h2><p>Synthetic nutrient information for testing.</p><h2>References</h2><p>Unneeded references.</p></html>', 'ods');
    expect(sections).toHaveLength(1); expect(sections[0].text).toContain('Synthetic nutrient'); expect(sections[0].text).not.toContain('script');
  });
  it('rejects an HTTP-200 error page instead of treating it as nutrient evidence', () => expect(() => parseSections('<html><h1>Access denied</h1><p>Try again later.</p></html>', 'ods')).toThrow('No supported ODS'));
  it('rejects arbitrary source URLs before fetching', async () => {
    const fetcher = vi.fn(); await expect(publicText('http://127.0.0.1/private', fetcher)).rejects.toThrow('not allowed'); expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects XML entities instead of resolving external resources', () => expect(() => parseSections('<!DOCTYPE x [<!ENTITY secret SYSTEM "file:///secret">]><document/>', 'dailymed')).toThrow());
  it('computes a stable content hash and invalidates changed content', async () => { expect(await contentHash('a')).toBe(await contentHash('a')); expect(await contentHash('a')).not.toBe(await contentHash('b')); });
});
