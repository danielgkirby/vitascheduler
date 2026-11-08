import { describe, expect, it } from 'vitest';
import { parseProductTitle, nutrientCandidates, productDirections } from '../src/lib/productDetails';
import { identifyReference } from '../src/lib/guidance';
import { explicitDirections } from '../supabase/functions/_shared/intelligence/directions';
import { validateExtraction } from '../supabase/functions/_shared/intelligence/validation';
import { fact, source } from './fixtures';
import type { Medication, ReferenceItem } from '../src/types';
const quote = 'For adults, take one caplet daily.';
const label = () => ({ ...source(quote), type: 'dsld' as const, id: '42', url: 'https://dsld.od.nih.gov/label/42', product: { key: 'dsld:42', name: 'Synthetic supplement', kind: 'supplement' as const, dsldId: '42', form: 'Caplet', ingredients: [], classes: [] }, sections: [{ id: 'section-0', title: 'Suggested Usage', text: quote }] });
const extraction = () => ({ schemaVersion: '1', confidence: 'supported', facts: [fact(quote)], directions: { dose: 'one caplet', perDay: 1, evidence: { sectionId: 'section-0', quote } } });
describe('product identity fields', () => {
  it('separates a retail title without inferring dose or frequency', () => {
    const details = parseProductTitle('up&up Magnesium 250 mg Caplets - 100 Count');
    expect(details).toEqual({ name: 'up&up Magnesium', strength: '250 mg', form: 'Caplet', pillCount: 100 });
    expect(details).not.toHaveProperty('perDay'); expect(details).not.toHaveProperty('dose');
  });
  it('preserves multiple strengths instead of arbitrarily choosing one', () => expect(parseProductTitle('Calcium 500 mg Magnesium 250 mg - 30 Tablets').strength).toBe(''));
  it('suggests generic magnesium information without assuming a chemical form', () => expect(nutrientCandidates('up&up Magnesium').map((item) => item.ods)).toEqual(['Magnesium']));
  it('does not turn a generic name into a specific reference form', () => {
    const refs = [{ id: '1', name: 'Magnesium Bisglycinate' }, { id: '2', name: 'Magnesium' }] as ReferenceItem[];
    expect(identifyReference({ name: 'Magnesium' } as Medication, refs)?.id).toBe('2');
    expect(identifyReference({ name: 'Magnesium' } as Medication, refs.slice(0, 1))).toBeNull();
    expect(identifyReference({ name: 'Brand Magnesium Bisglycinate 100 mg' } as Medication, refs)?.id).toBe('1');
  });
});
describe('label direction proposals', () => {
  it('validates a complete product label quotation with explicit supplement directions', () => expect(validateExtraction(extraction(), label()).errors).toEqual([]));
  it('allows a validated dose proposal even when there are no timing facts', () => expect(validateExtraction({ ...extraction(), facts: [] }, label()).errors).toEqual([]));
  it('rejects invented frequency and truncated evidence', () => {
    const proposed = extraction(); proposed.directions.perDay = 2;
    expect(validateExtraction(proposed, label()).extraction).toBeNull();
    proposed.directions.perDay = 1; proposed.directions.evidence.quote = 'take one caplet daily.';
    expect(validateExtraction(proposed, label()).extraction).toBeNull();
  });
  it('does not accept dosage proposals from a general nutrient sheet or medication', () => {
    expect(validateExtraction(extraction(), { ...label(), type: 'ods', id: 'Magnesium', scope: 'general', url: 'https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/' }).extraction).toBeNull();
    expect(validateExtraction(extraction(), source(quote)).extraction).toBeNull();
  });
  it.each(['Take one to two caplets daily.', 'Take one caplet as needed.', 'Serving size: one caplet. 100 caplets per bottle.', 'Do not take one caplet daily.', 'Take one caplet daily if directed.', 'Take one caplet weekly.', 'Take one caplet daily for 5 days.'])('keeps ambiguous or conditional text manual: %s', (text) => expect(explicitDirections(text)).toBeNull());
  it('keeps general nutrient paragraphs out of product direction displays', () => expect(productDirections({ source: { scope: 'general' } } as Parameters<typeof productDirections>[0])).toEqual([]));
});
