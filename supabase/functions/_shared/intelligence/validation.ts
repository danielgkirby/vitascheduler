import { explicitDirections } from './directions.ts';
import { ExtractionSchema, SourceSchema, type Extraction, type OfficialSource } from './schema.ts';

const NUMBER = '(?:\\d+(?:\\.\\d+)?|one-half|half|one|two|three|four|five|six|eight|twelve|thirty|sixty)';
const words: Record<string, number> = { 'one-half': .5, half: .5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, twelve: 12, thirty: 30, sixty: 60 };
export function durations(text: string): { min: number; max: number | null; end: number }[] {
  const regex = new RegExp(`(${NUMBER})(?:\\s*(?:to|[-–])\\s*(${NUMBER}))?\\s*(minutes?|hours?)\\b`, 'gi');
  return [...text.matchAll(regex)].map((m) => {
    const unit = m[3].toLowerCase().startsWith('hour') ? 60 : 1;
    const number = (v: string) => words[v.toLowerCase()] ?? Number(v);
    return { min: number(m[1]) * unit, max: m[2] ? number(m[2]) * unit : null, end: (m.index ?? 0) + m[0].length };
  });
}
export function official(source: OfficialSource): boolean {
  try {
    const u = new URL(source.url);
    return u.protocol === 'https:' && !u.username && !u.password && (
      (source.type === 'dailymed' && u.hostname === 'dailymed.nlm.nih.gov' && source.id === u.searchParams.get('setid')) ||
      (source.type === 'ods' && u.hostname === 'ods.od.nih.gov' && u.pathname.startsWith('/factsheets/')) ||
      (source.type === 'dsld' && u.hostname === 'dsld.od.nih.gov' && u.pathname === `/label/${source.id}`));
  } catch { return false; }
}
export function validateExtraction(input: unknown, source: OfficialSource): { extraction: Extraction | null; errors: string[] } {
  const errors: string[] = [];
  if (!SourceSchema.safeParse(source).success || !official(source)) return { extraction: null, errors: ['Unrecognized official source.'] };
  if (source.type === 'dailymed' && (!source.product?.rxcui || !source.product.form)) return { extraction: null, errors: ['Exact RxNorm formulation context is missing.'] };
  const parsed = ExtractionSchema.safeParse(input);
  if (!parsed.success) return { extraction: null, errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
  const result = parsed.data;
  if (result.directions) {
    const direction = result.directions;
    const section = source.sections.find((entry) => entry.id === direction.evidence.sectionId);
    const quote = direction.evidence.quote;
    const explicit = explicitDirections(quote);
    if (source.scope !== 'product' || source.type !== 'dsld' || !section || !/directions|usage/i.test(section.title)
      || !section.text.split(/\n\n+/).some((paragraph) => paragraph.trim() === quote)
      || !explicit || explicit.dose !== direction.dose || explicit.perDay !== direction.perDay) {
      errors.push('Label dose/frequency proposal is not supported by unambiguous supplement product directions.');
    }
  }
  for (const [index, fact] of result.facts.entries()) {
    const fail = (message: string) => errors.push(`Fact ${index + 1}: ${message}`);
    const section = source.sections.find((s) => s.id === fact.evidence.sectionId);
    const quote = fact.evidence.quote;
    if (!section || !section.text.includes(quote)) fail('Evidence is not an exact substring of the named section.');
    if (section && !section.text.split(/\n\n+/).some((paragraph) => paragraph.trim() === quote)) fail('Quote must preserve a complete source paragraph and its qualifications.');
    // Verbatim display text prevents an unverified paraphrase from adding a medical claim.
    if (fact.text !== quote) fail('Display text must preserve the complete evidence quotation.');
    if (fact.strength === 'required' && /prefer|recommend|ideally|\bmay\b/i.test(quote)) fail('A preference cannot become a hard requirement.');
    if (fact.strength === 'preferred' && !/prefer|recommend|ideally|morning|evening|bedtime/i.test(quote)) fail('Preference is not explicit.');
    if (fact.strength === 'preferred' && fact.kind !== 'preference' && !/prefer|recommend|ideally/i.test(quote)) fail('A required administration instruction cannot be demoted to a preference.');
    if (['food', 'empty_stomach', 'separation'].includes(fact.kind) && !['either', 'unknown'].includes(fact.value) && fact.strength === 'information') fail('Administration facts need an explicit requirement/preference classification.');
    if (fact.kind === 'preference' && fact.strength !== 'preferred') fail('Time-of-day preferences must remain soft.');
    if (fact.kind === 'preference' && !['morning','evening','bedtime'].includes(fact.value)) fail('Time-of-day preference value is invalid.');
    if (fact.kind === 'empty_stomach' && fact.value !== 'without_food') fail('Empty-stomach value must preserve the food relationship.');
    if (['food','empty_stomach','preference'].includes(fact.kind) && /\b(?:do not|must not|should not|never|avoid)\b/i.test(quote)) fail('Negated or mixed administration directions need additional interpretation.');
    if (['purpose', 'water', 'do_not_crush', 'warning'].includes(fact.kind) && fact.strength !== 'information') fail('Display-only facts cannot create scheduling requirements.');
    if (fact.kind === 'food') {
      const either = /with or without (?:food|meals)/i.test(quote);
      const without = /(?:without food|empty stomach)/i.test(quote);
      const withFood = /(?:take|taken|administer\w*)[\s\S]{0,60}(?:with (?:food|a meal|meals)|after (?:a meal|meals))/i.test(quote);
      if (!(fact.value === 'either' ? either : fact.value === 'without_food' ? without && !either : fact.value === 'with_food' ? withFood && !either && !without : false)) fail('Food relationship is not explicit.');
    }
    if (fact.kind === 'empty_stomach' && !/empty stomach/i.test(quote)) fail('Empty stomach is not explicit.');
    if (fact.kind === 'preference' && !new RegExp(`\\b${fact.value}\\b`, 'i').test(quote)) fail('Preference is not explicit.');
    if (fact.kind === 'water' && !/water/i.test(quote)) fail('Water instruction is not explicit.');
    if (fact.kind === 'do_not_crush' && !/(?:do not|must not|should not) (?:be )?(?:crush|split|chew|break)/i.test(quote)) fail('Crushing/splitting prohibition is not explicit.');
    if (fact.importance === 'avoid' && !/do not (?:take|use|administer)|contraindicat|avoid (?:concurrent|concomitant|combining|use)/i.test(quote)) fail('Avoidance is not explicit.');
    if (fact.importance === 'warning' && !/warning|caution|risk|interact|reduce[sd]? (?:the )?absorption/i.test(quote)) fail('Importance is not explicit.');
    const wordsOnly = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
    if (fact.target && !wordsOnly(quote).includes(wordsOnly(fact.target))) fail('Interaction target is absent from evidence.');
    const form = source.product?.form?.toLowerCase() ?? '';
    for (const term of ['oral', 'intravenous', 'intramuscular', 'transdermal', 'sublingual', 'tablet', 'capsule', 'solution', 'injection']) {
      if (new RegExp(`\\b${term}s?\\b`, 'i').test(quote) && form && !form.includes(term) && !['purpose', 'warning'].includes(fact.kind)) fail('Evidence mentions an unmatched route or formulation.');
    }
    if (fact.kind === 'separation' && (!fact.target || !fact.targetKind || !fact.relation)) fail('Separation needs an explicit target and direction.');
    if (fact.kind === 'empty_stomach' && fact.relation !== null && !['before_meal','after_meal'].includes(fact.relation)) fail('Empty-stomach timing needs a meal anchor.');
    if (fact.kind === 'separation' && fact.relation !== null && !['separate','before_item','after_item'].includes(fact.relation)) fail('Separation needs an item anchor.');
    if (fact.target && !['separation','warning'].includes(fact.kind)) fail('A purpose or administration fact cannot create an interaction.');
    if (fact.targetKind !== null && fact.target === null) fail('Interaction target is missing.');
    if (fact.kind === 'warning' && fact.target && !/interact|concomitant|coadminist|(?:take|use|administer) (?:with|together)|combin|contraindicat|absorption|blood levels/i.test(quote)) fail('Interaction language is not explicit.');
    const timing = fact.kind === 'separation' || fact.kind === 'empty_stomach';
    if ((['food', 'empty_stomach', 'preference', 'separation'].includes(fact.kind) || fact.importance === 'avoid') && /\b(if|unless|except|might|usually|often|approximately|certain|some)\b/i.test(quote)) fail('Conditional administration guidance is unsupported.');
    if (fact.value !== 'either' && ['food', 'empty_stomach', 'preference'].includes(fact.kind) && /\bmay\b/i.test(quote)) fail('Optional guidance cannot become a required direction.');
    if (!timing && (fact.minMinutes !== null || fact.maxMinutes !== null || fact.relation !== null)) fail('Numeric timing is allowed only on timing facts.');
    if (fact.minMinutes !== null) {
      if (!fact.relation) fail('Timing direction is missing.');
      if (/\b(if|unless|except|may|might|usually|often|about|approximately|certain|some)\b/i.test(quote)) fail('Conditional or vague timing cannot become a hard constraint.');
      const matches = durations(quote);
      if (!matches.some((d) => d.min === fact.minMinutes && d.max === fact.maxMinutes)) fail('Timing numbers/range do not match independently parsed evidence.');
      if (fact.relation?.includes('meal') && !/meal|breakfast|lunch|dinner|food/i.test(quote)) fail('Meal anchor missing.');
      if (fact.relation?.startsWith('before') && !/\bbefore\b/i.test(quote)) fail('Before direction missing.');
      if (fact.relation?.startsWith('after') && !/\bafter\b/i.test(quote)) fail('After direction missing.');
      if (fact.relation === 'separate' && !/apart|separat|before or after|before and after/i.test(quote)) fail('Symmetric separation is not explicit.');
      // Multi-interval/asymmetric clauses need a richer parser, never collapse them.
      if (matches.length !== 1) fail('Multiple intervals in one quotation are unsupported.');
      if (fact.maxMinutes === null && !/at least|minimum|no less than/i.test(quote)) fail('A bare interval cannot be promoted to a minimum.');
    } else if (fact.maxMinutes !== null || fact.relation !== null) fail('Interval bound missing.');
    if (fact.kind === 'separation' && fact.minMinutes === null && fact.importance !== 'avoid') fail('Unsupported separation duration.');
    if (fact.kind === 'separation' && fact.maxMinutes !== null) fail('Ranged separation clauses need additional interpretation and are not activated.');
    if (fact.maxMinutes !== null && fact.minMinutes !== null && fact.maxMinutes < fact.minMinutes) fail('Reversed interval.');
    // General sheets describe nutrients, not directions for a particular bottle.
    if (source.scope === 'general' && ['food', 'empty_stomach', 'preference', 'water', 'do_not_crush', 'separation'].includes(fact.kind)) fail('General nutrient information is not product administration guidance.');
  }
  if (source.scope === 'product' && result.confidence === 'supported') {
    for (const section of source.sections) for (const paragraph of section.text.split(/\n\n+/).map((s) => s.trim())) {
      const kind = /empty stomach/i.test(paragraph) ? 'empty_stomach' : /(?:take|taken|administer\w*)[\s\S]{0,60}with (?:food|meals|a meal)/i.test(paragraph) ? 'food' : /at least[\s\S]{0,30}(?:hours?|minutes?)[\s\S]{0,30}(?:apart|separat|before or after)/i.test(paragraph) ? 'separation' : null;
      if (kind && !result.facts.some((f) => f.kind === kind && f.evidence.sectionId === section.id && f.evidence.quote === paragraph)) errors.push('A recognized administration paragraph was omitted or misclassified. Mark the conversion insufficient if it cannot be represented.');
    }
  }
  if (result.confidence === 'supported' && !result.facts.length && !result.directions) errors.push('Supported extraction must contain evidence-backed facts.');
  return { extraction: errors.length ? null : result, errors };
}
