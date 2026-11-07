import { describe, expect, it } from 'vitest';
import { ExtractionSchema } from '../supabase/functions/_shared/intelligence/schema';
import { durations, validateExtraction } from '../supabase/functions/_shared/intelligence/validation';
import { fact, source } from './fixtures';
const quote = 'Synthetic: take at least two hours apart from calcium.';
const separation = () => fact(quote, { kind: 'separation', strength: 'required', minMinutes: 120, relation: 'separate', target: 'calcium', targetKind: 'ingredient' });
const output = (f = separation()) => ({ schemaVersion: '1', confidence: 'supported', facts: [f] });
describe('strict extraction and evidence gates', () => {
  it('accepts an explicit, independently parsed synthetic interval', () => expect(validateExtraction(output(), source(quote)).errors).toEqual([]));
  it('rejects extra prescription/frequency keys', () => expect(ExtractionSchema.safeParse({ ...output(), frequency: 2 }).success).toBe(false));
  it('rejects a supported conversion that omits an explicit administration paragraph', () => expect(validateExtraction({ schemaVersion:'1',confidence:'supported',facts:[fact('Synthetic purpose paragraph for testing.')] }, source('Synthetic purpose paragraph for testing.\n\nSynthetic: take with food.')).extraction).toBeNull());
  it('rejects a missing evidence section', () => expect(validateExtraction(output(), source('Another complete paragraph with no matching evidence.')).extraction).toBeNull());
  it('rejects an unsupported number even when the JSON is valid', () => expect(validateExtraction(output({ ...separation(), minMinutes: 60 }), source(quote)).extraction).toBeNull());
  it('rejects a quotation with a removed qualification', () => expect(validateExtraction(output(), source(quote + ' Except when instructed otherwise.')).extraction).toBeNull());
  it('rejects a paraphrase that might introduce unsupported claims', () => expect(validateExtraction(output({ ...separation(), text: 'Invented explanation.' }), source(quote)).extraction).toBeNull());
  it('does not turn a nutrient purpose into an interaction', () => {
    const text='Synthetic calcium purpose information for testing.';
    expect(validateExtraction(output(fact(text,{target:'calcium',targetKind:'ingredient'})),source(text)).extraction).toBeNull();
  });
  it('rejects arbitrary nonofficial sources', () => expect(validateExtraction(output(), { ...source(quote), url: 'https://example.com/label' }).extraction).toBeNull());
  it('rejects inferred precision from vague language', () => {
    const text = 'Synthetic: usually take about two hours apart from calcium.';
    expect(validateExtraction(output(fact(text, { ...separation(), text, evidence: { sectionId: 'section-0', quote: text } })), source(text)).extraction).toBeNull();
  });
  it('keeps general nutrient information out of product directions', () => {
    const general = { ...source(quote), type: 'ods' as const, id: 'Calcium', url: 'https://ods.od.nih.gov/factsheets/Calcium-HealthProfessional/', scope: 'general' as const };
    expect(validateExtraction(output(), general).extraction).toBeNull();
  });
  it('rejects a conflicting dosage form', () => {
    const text = 'Synthetic: administer the injection with food.';
    expect(validateExtraction(output(fact(text, { kind: 'food', strength: 'required', value: 'with_food' })), source(text)).extraction).toBeNull();
  });
  it('does not invert a negated food instruction', () => {
    const text = 'Synthetic: do not take with food.';
    expect(validateExtraction(output(fact(text, { kind: 'food', strength: 'required', value: 'with_food' })), source(text)).extraction).toBeNull();
  });
  it('does not promote a preference to a hard rule', () => {
    const text = 'Synthetic: preferably take with food.';
    expect(validateExtraction(output(fact(text, { kind: 'food', strength: 'required', value: 'with_food' })), source(text)).extraction).toBeNull();
  });
  it('preserves word-number ranges while converting hours to minutes', () => expect(durations('one-half to one hour before breakfast')[0]).toMatchObject({ min: 30, max: 60 }));
  it('rejects a target that is only a substring of a different word', () => {
    const text = 'Synthetic: take at least two hours apart from spironolactone.';
    expect(validateExtraction(output(fact(text, { ...separation(), target: 'iron', text, evidence: { sectionId: 'section-0', quote: text } })), source(text)).extraction).toBeNull();
  });
});
