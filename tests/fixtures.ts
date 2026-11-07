// Synthetic rules only. These fixtures are not clinical guidance or real labels.
import type { Fact, GuidanceBundle, Identity, Intake, OfficialSource } from '../supabase/functions/_shared/intelligence/schema';
import type { CacheEntry, IntelligenceStore } from '../supabase/functions/_shared/intelligence/pipeline';
export const SET_ID = '11111111-1111-4111-8111-111111111111';
export const identity: Identity = { key: `rx:123:set:${SET_ID}`, name: 'Synthetic product', kind: 'medication', rxcui: '123', setId: SET_ID, form: 'Oral Tablet', ingredients: ['synthetic ingredient'], classes: [] };
export function fact(text: string, overrides: Partial<Fact> = {}): Fact {
  return { kind: 'purpose', strength: 'information', value: 'explicit', text, relation: null, minMinutes: null, maxMinutes: null,
    target: null, targetKind: null, importance: 'unspecified', evidence: { sectionId: 'section-0', quote: text }, ...overrides };
}
export function source(text: string): OfficialSource {
  return { type: 'dailymed', id: SET_ID, url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${SET_ID}`, scope: 'product', version: '1', hash: 'a'.repeat(64), retrievedAt: new Date().toISOString(), product: identity, sections: [{ id: 'section-0', title: 'Synthetic dosage instructions', text }] };
}
export function bundle(facts: Fact[], overrides: Partial<GuidanceBundle> = {}): GuidanceBundle {
  return { identity, source: source(facts.map((f) => f.text).join('\n\n')), extraction: { schemaVersion: '1', confidence: 'supported', facts }, status: 'validated', errors: [], cacheHit: false, ...overrides };
}
export function intake(overrides: Partial<Intake> = {}): Intake { return { prescribedDose: 'Synthetic 1 unit', perDay: 1, daysOfWeek: [0,1,2,3,4,5,6], fixedTimes: [], instructions: '', confirmed: true, identity: null, explanations: [], ...overrides }; }
export class MemoryStore implements IntelligenceStore {
  entries = new Map<string, CacheEntry>(); attempts: string[][] = [];
  async get(key: string) { return this.entries.get(key) ?? null; }
  async save(key: string, entry: CacheEntry) { this.entries.set(key, entry); return 'fixture-extraction'; }
  async attempt(_source: OfficialSource, _number: number, errors: string[]) { this.attempts.push(errors); }
}
export const syntheticXml = (text = 'Synthetic purpose statement for testing only.') => `<document><versionNumber value="1"/><component><structuredBody><component><section><title>Indications and Usage</title><text><paragraph>${text}</paragraph></text></section></component></structuredBody></component></document>`;
export function sourceFetcher(xml = syntheticXml()): typeof fetch {
  return async (url) => {
    const path = String(url);
    let data: unknown = {};
    if (path.includes('/spls.json')) data = { data: [{ setid: SET_ID, title: 'Synthetic label', spl_version: '1' }] };
    else if (path.includes('/properties.json')) data = { properties: { name: 'Synthetic 1 MG Oral Tablet', tty: 'SCD' } };
    else if (path.includes('/related.json')) data = { relatedGroup: { conceptGroup: [{ tty: 'IN', conceptProperties: [{ name: 'Synthetic ingredient' }] }, { tty: 'DF', conceptProperties: [{ name: 'Oral Tablet' }] }] } };
    else if (path.endsWith('.xml')) return new Response(xml);
    else if (path.includes('ods.od.nih.gov/api/')) return new Response('<FactSheet><![CDATA[<h2>Introduction</h2><p>Synthetic nutrient information for testing.</p>]]></FactSheet>');
    return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
  };
}
