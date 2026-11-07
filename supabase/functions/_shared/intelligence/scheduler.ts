import { IntakeSchema, PreferencesSchema, type Fact, type GuidanceBundle, type Identity, type Intake, type SchedulePreferences } from './schema.ts';
import { validateExtraction } from './validation.ts';
import { explainFact } from './explanations.ts';

export interface PlanningItem { id: string; group?: string; name: string; identity: Identity | null; intake: Intake; guidance: GuidanceBundle | null; }
export interface Notice { kind: 'confirmed_interaction' | 'duplicate_ingredient' | 'insufficient_information' | 'no_interaction_found' | 'preference'; items: string[]; text: string; sourceUrl?: string; }
export interface Plan { ok: boolean; times: Record<string, string[]>; explanations: Record<string, string[]>; issues: string[]; notices: Notice[]; }
export function minutes(time: string) { const [h, m] = time.split(':').map(Number); return /^\d{2}:\d{2}$/.test(time) && h < 24 && m < 60 ? h * 60 + m : NaN; }
export function clock(value: number) { return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`; }
export function circularDistance(a: number, b: number) { const d = Math.abs(a - b); return Math.min(d, 1440 - d); }
function normalize(text: string) { return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
export function matchesIdentity(identity: Identity | null, target: string, kind: 'ingredient' | 'class' | null) {
  const needle = normalize(target);
  return Boolean(needle && (kind === 'class' ? identity?.classes : identity?.ingredients)?.some((term) => ` ${normalize(term)} `.includes(` ${needle} `)));
}
function facts(item: PlanningItem): Fact[] {
  const bundle = item.guidance;
  if (!bundle || bundle.status !== 'validated' || !bundle.extraction || Date.now() - Date.parse(bundle.source.retrievedAt) > 86_400_000 || validateExtraction(bundle.extraction, bundle.source).errors.length) return [];
  return bundle.extraction.facts;
}
export function planSchedule(items: PlanningItem[], preferences: SchedulePreferences): Plan {
  const result: Plan = { ok: false, times: {}, explanations: {}, issues: [], notices: [] };
  const p = PreferencesSchema.safeParse(preferences);
  if (!p.success) { result.issues.push('Enter valid wake, bedtime, meal, and unavailable times.'); return result; }
  const wake = minutes(preferences.wake), bed = minutes(preferences.bedtime), meals = preferences.meals.map(minutes).sort((a, b) => a - b);
  const unavailable = preferences.unavailable.map((u) => ({ start: minutes(u.start), end: minutes(u.end) }));
  if (![wake, bed, ...meals, ...unavailable.flatMap((u) => [u.start, u.end])].every(Number.isFinite) || wake >= bed || unavailable.some((u) => u.start >= u.end)) {
    result.issues.push('An overnight routine or invalid time window needs manual timing confirmation.'); return result;
  }
  if (new Set(items.map((i) => i.id)).size !== items.length || items.length > 30) { result.issues.push('Too many or duplicate planning items.'); return result; }
  const allFacts = new Map(items.map((i) => [i.id, facts(i)]));
  const productFacts = (item: PlanningItem) => item.guidance?.source.scope === 'product' ? allFacts.get(item.id)! : [];
  for (const item of items) {
    if (!IntakeSchema.safeParse(item.intake).success || (item.intake.fixedTimes.length && item.intake.fixedTimes.length !== item.intake.perDay) || new Set(item.intake.fixedTimes).size !== item.intake.fixedTimes.length) result.issues.push(`${item.name}: confirm dose, frequency, days, and one fixed time per dose.`);
    if (item.intake.instructions.trim() && !item.intake.fixedTimes.length) result.issues.push(`${item.name}: translate fixed prescription instructions into confirmed clock times before generating.`);
    if (!allFacts.get(item.id)?.length || item.guidance?.source.scope !== 'product') result.notices.push({ kind: 'insufficient_information', items: [item.id], text: `${item.name}: product-specific timing/interaction information is incomplete or needs refreshing. Times follow your entered directions only.` });
    if (productFacts(item).some((f) => f.strength === 'required' && (f.kind === 'empty_stomach' || (f.kind === 'food' && f.value === 'without_food')) && !productFacts(item).some((g) => g.kind === 'empty_stomach' && g.minMinutes !== null))) result.issues.push(`${item.name}: an empty-stomach interval could not be verified. Confirm timing with a pharmacist or prescriber.`);
    if (productFacts(item).some((f) => f.kind === 'empty_stomach' && f.minMinutes === null)) result.notices.push({ kind: 'insufficient_information', items: [item.id], text: `${item.name}: empty-stomach wording has no verified interval; confirm its timing.` });
    if (productFacts(item).some((f) => f.targetKind === 'class') && items.some((i) => i.id !== item.id && !i.identity?.classes.length)) result.notices.push({ kind: 'insufficient_information', items: [item.id], text: `${item.name}: drug-class matching is incomplete; review the source's class warnings.` });
    if (item.intake.fixedTimes.some((t) => !Number.isFinite(minutes(t)))) result.issues.push(`${item.name}: invalid fixed time.`);
  }
  for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
    const first = items[a], second = items[b];
    if ((first.group ?? first.id) === (second.group ?? second.id)) continue;
    const duplicates = first.identity?.ingredients.filter((term) => second.identity?.ingredients.some((other) => normalize(term) === normalize(other))) ?? [];
    if (duplicates.length) result.notices.push({ kind: 'duplicate_ingredient', items: [first.id, second.id], text: `Both ${first.name} and ${second.name} identify ${duplicates.join(', ')}. Confirm the combined amount; timing does not resolve duplicate dosing.` });
  }
  const rules: { item: PlanningItem; partner: PlanningItem; fact: Fact }[] = [];
  for (const item of items) for (const fact of allFacts.get(item.id)!) {
    if (!fact.target) continue;
    for (const partner of items) if ((item.group ?? item.id) !== (partner.group ?? partner.id) && matchesIdentity(partner.identity, fact.target, fact.targetKind)) {
      result.notices.push({ kind: fact.strength === 'preferred' ? 'preference' : 'confirmed_interaction', items: [item.id, partner.id], text: fact.text, sourceUrl: item.guidance!.source.url });
      if (fact.importance === 'avoid') result.issues.push(`${item.name} + ${partner.name}: the source describes an avoidance warning. Timing cannot resolve it; confirm with a clinician.`);
      if (fact.kind === 'separation' && ['required','preferred'].includes(fact.strength) && item.guidance?.source.scope === 'product') rules.push({ item, partner, fact });
    }
  }
  if (items.length > 1 && !result.notices.some((n) => ['confirmed_interaction', 'insufficient_information'].includes(n.kind))) result.notices.push({ kind: 'no_interaction_found', items: items.map((i) => i.id), text: 'No interaction found in the available sources. This does not establish that the combination is safe.' });
  if (result.issues.length) return result;
  const variables: { item: PlanningItem; index: number; candidates: number[] }[] = [];
  const assigned = new Map<string, number[]>();
  const preferred = [meals[0], meals[Math.floor(meals.length / 2)], meals[meals.length - 1]];
  function meetsMealInterval(fact: Fact, t: number) {
    if (fact.minMinutes === null) return false;
    const eligible = /breakfast/i.test(fact.text) ? [meals[0]] : meals.filter((meal) => fact.relation === 'before_meal' ? meal >= t : meal <= t);
    const anchor = fact.relation === 'before_meal' ? Math.min(...eligible) : fact.relation === 'after_meal' ? Math.max(...eligible) : NaN;
    const gap = fact.relation === 'before_meal' ? anchor - t : t - anchor;
    return Number.isFinite(gap) && !meals.includes(t) && gap >= fact.minMinutes && (fact.maxMinutes === null || gap <= fact.maxMinutes);
  }
  function accepts(item: PlanningItem, t: number) {
    if (unavailable.some((u) => t >= u.start && t < u.end)) return false;
    for (const fact of productFacts(item)) {
      if (fact.strength !== 'required') continue;
      if (fact.kind === 'food' && fact.value === 'with_food' && !meals.includes(t)) return false;
      if (fact.kind === 'empty_stomach' && fact.minMinutes !== null && !meetsMealInterval(fact, t)) return false;
    }
    return true;
  }
  function spacingDeficit(rule: typeof rules[number], item: PlanningItem, t: number) {
    const partner = rule.item.id === item.id ? rule.partner : rule.item;
    let deficit = 0;
    for (const u of assigned.get(partner.id) ?? []) for (const d of item.intake.daysOfWeek) for (const pd of partner.intake.daysOfWeek) {
      const a = rule.item.id === item.id ? d * 1440 + t : pd * 1440 + u;
      const b = rule.item.id === item.id ? pd * 1440 + u : d * 1440 + t;
      const delta = ((b - a) % 10080 + 10080) % 10080;
      const gap = rule.fact.relation === 'before_item' ? delta : rule.fact.relation === 'after_item' ? (10080 - delta) % 10080 : Math.min(delta, 10080 - delta);
      deficit = Math.max(deficit, (rule.fact.minMinutes ?? 0) - gap);
    }
    return deficit;
  }
  for (const item of items) {
    const generated = Array.from({ length: Math.floor((bed - wake) / 5) + 1 }, (_, n) => wake + n * 5);
    // Include non-grid interval boundaries exactly; never round a source minimum down.
    for (const fact of productFacts(item)) if (fact.minMinutes !== null && fact.relation?.includes('meal')) for (const meal of meals) generated.push(fact.relation === 'before_meal' ? meal - fact.minMinutes : meal + fact.minMinutes);
    const preference = productFacts(item).find((f) => f.kind === 'preference') ?? productFacts(item).find((f) => f.kind === 'empty_stomach' && f.strength === 'preferred' && f.minMinutes !== null);
    const preferredTime = preference?.kind === 'empty_stomach' ? (preference.relation === 'after_meal' ? meals[0] + preference.minMinutes! : meals[0] - preference.minMinutes!) : preference?.value === 'bedtime' ? bed : preference?.value === 'evening' ? preferred[2] : preferred[0];
    const candidates = [...new Set(generated)].filter((t) => t >= wake && t <= bed && accepts(item, t)).sort((a, b) => {
      const score = (t: number) => Math.min(...preferred.map((m) => Math.abs(m - t))) * 2 + (preference ? Math.abs(preferredTime - t) : 0);
      return score(a) - score(b) || a - b;
    });
    for (let index = 0; index < item.intake.perDay; index++) {
      const target = item.intake.perDay === 1 ? preferredTime : item.intake.perDay === 2 ? preferred[index * 2] : item.intake.perDay === 3 ? preferred[index] : wake + (bed - wake) * index / (item.intake.perDay - 1);
      const ordered = [...candidates].sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b);
      variables.push({ item, index, candidates: item.intake.fixedTimes.length ? [minutes(item.intake.fixedTimes[index])].filter((t) => accepts(item, t)) : ordered });
    }
  }
  variables.sort((a, b) => Number(!a.item.intake.fixedTimes.length) - Number(!b.item.intake.fixedTimes.length) || a.candidates.length - b.candidates.length || a.item.id.localeCompare(b.item.id) || a.index - b.index);
  let visits = 0;
  function search(index: number): boolean {
    if (++visits > 150_000) return false;
    if (index === variables.length) return true;
    const { item, candidates } = variables[index];
    const used = assigned.get(item.id) ?? [];
    const otherTimes = [...assigned.entries()].filter(([id]) => id !== item.id).flatMap(([, times]) => times);
    const itemRules = rules.filter((r) => r.item.id === item.id || r.partner.id === item.id);
    const softPenalties = new Map(candidates.map((t) => [t,
      itemRules.filter((r) => r.fact.strength === 'preferred').reduce((sum, r) => sum + spacingDeficit(r, item, t), 0) +
      productFacts(item).filter((f) => f.strength === 'preferred').reduce((sum, f) => sum + (f.kind === 'food' && f.value === 'with_food' && !meals.includes(t) ? 1440 : f.kind === 'empty_stomach' && f.minMinutes !== null && !meetsMealInterval(f, t) ? 1440 : 0), 0)]));
    const ordered = [...candidates].sort((a, b) => {
      // Preferences are already ordered; use shared periods as a final convenience tie.
      const ai = candidates.indexOf(a), bi = candidates.indexOf(b);
      return softPenalties.get(a)! - softPenalties.get(b)! || Math.floor(ai / 3) - Math.floor(bi / 3) || Number(!otherTimes.includes(a)) - Number(!otherTimes.includes(b)) || ai - bi;
    });
    for (const t of ordered) {
      if (used.includes(t)) continue;
      let clear = true;
      for (const rule of itemRules) if (rule.fact.strength === 'required' && spacingDeficit(rule, item, t) > 0) clear = false;
      if (!clear) continue;
      assigned.set(item.id, [...used, t]);
      if (search(index + 1)) return true;
      assigned.set(item.id, used);
    }
    return false;
  }
  if (!search(0)) {
    result.issues.push(visits > 150_000 ? 'Scheduling search limit reached; no schedule was accepted.' : 'No schedule satisfies the fixed times, food, unavailable windows, and source separation rules. Confirm timing with a pharmacist or prescriber.');
    for (const variable of variables.filter((v) => !v.candidates.length)) result.issues.push(`${variable.item.name}: fixed times ${variable.item.intake.fixedTimes.join(', ') || '(flexible)'} cannot fit the routine and requirements: ${productFacts(variable.item).filter((f) => f.strength === 'required').map((f) => f.text).join(' ')}`);
    for (const rule of rules) result.issues.push(`${rule.item.name} / ${rule.partner.name}: ${rule.fact.text}`);
    return result;
  }
  result.ok = true;
  for (const rule of rules.filter((r) => r.fact.strength === 'preferred')) if (assigned.get(rule.item.id)?.some((t) => spacingDeficit(rule, rule.item, t) > 0)) result.notices.push({ kind: 'preference', items:[rule.item.id,rule.partner.id], text:'A source separation preference could not fit this schedule. Fixed directions and hard requirements take priority.', sourceUrl:rule.item.guidance?.source.url });
  for (const item of items) {
    result.times[item.id] = (assigned.get(item.id) ?? []).sort((a, b) => a - b).map(clock);
    for (const preference of productFacts(item).filter((f) => f.strength === 'preferred')) {
      if (preference.kind === 'food' && preference.value === 'with_food' && assigned.get(item.id)?.some((t) => !meals.includes(t))) result.notices.push({ kind: 'preference', items: [item.id], text: 'A with-food preference could not fit this schedule. Review the source wording.', sourceUrl: item.guidance?.source.url });
      if (preference.kind === 'empty_stomach' && preference.minMinutes !== null && assigned.get(item.id)?.some((t) => !meetsMealInterval(preference, t))) result.notices.push({ kind: 'preference', items: [item.id], text: 'An empty-stomach preference could not fit this schedule. Review the source wording.', sourceUrl: item.guidance?.source.url });
      if (preference.kind === 'preference' && item.intake.fixedTimes.length) result.notices.push({ kind: 'preference', items: [item.id], text: `Fixed directions take priority over this preference: ${preference.text}`, sourceUrl: item.guidance?.source.url });
    }
    result.explanations[item.id] = [item.intake.fixedTimes.length ? 'Kept your fixed prescription times.' : `Placed ${item.intake.perDay} dose(s) using your confirmed frequency.`,
      ...productFacts(item).filter((f) => ['food', 'empty_stomach', 'separation', 'preference'].includes(f.kind)).map(explainFact),
      'Follows available label and source timing guidance; unsupported information remains unresolved.'];
  }
  return result;
}
