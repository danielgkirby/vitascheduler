import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES } from '../supabase/functions/_shared/intelligence/schema';
import { planSchedule, matchesIdentity, type PlanningItem } from '../supabase/functions/_shared/intelligence/scheduler';
import { identity, intake, fact, bundle } from './fixtures';
const item = (id: string, extra: Partial<PlanningItem> = {}): PlanningItem => ({ id, name: id, identity: { ...identity, ingredients: [id] }, intake: intake(), guidance: null, ...extra });
describe('deterministic scheduling with synthetic rules', () => {
  it('preserves confirmed frequency and is deterministic', () => {
    const items = [item('a', { intake: intake({ perDay: 4 }) })];
    const plan = planSchedule(items, DEFAULT_PREFERENCES);
    expect(plan.ok).toBe(true); expect(plan.times.a).toHaveLength(4);
    expect(planSchedule(items, DEFAULT_PREFERENCES)).toEqual(plan);
    expect(items[0].intake.prescribedDose).toBe('Synthetic 1 unit');
  });
  it('does not invent a daily frequency for weekly directions', () => {
    const weekly = item('weekly', { intake: intake({ daysOfWeek: [1], fixedTimes: ['09:00'] }) });
    expect(planSchedule([weekly], DEFAULT_PREFERENCES).times.weekly).toEqual(['09:00']);
    expect(weekly.intake.daysOfWeek).toEqual([1]);
  });
  it('keeps fixed times ahead of a supported soft preference', () => {
    const f = fact('Synthetic: preferably take in the morning.', { kind: 'preference', strength: 'preferred', value: 'morning' });
    const p = planSchedule([item('a', { intake: intake({ fixedTimes: ['19:00'] }), guidance: bundle([f]) })], DEFAULT_PREFERENCES);
    expect(p.ok).toBe(true); expect(p.times.a).toEqual(['19:00']);
  });
  it('places a hard with-food requirement at a supplied meal', () => {
    const f = fact('Synthetic: take with food.', { kind: 'food', strength: 'required', value: 'with_food' });
    const p = planSchedule([item('a', { guidance: bundle([f]) })], { ...DEFAULT_PREFERENCES, meals: ['09:00','14:00','20:00'] });
    expect(p.ok).toBe(true); expect(['09:00','14:00','20:00']).toContain(p.times.a[0]);
  });
  it('enforces a supported before-breakfast range', () => {
    const f = fact('Synthetic: take on an empty stomach 30 to 60 minutes before breakfast.', { kind: 'empty_stomach', strength: 'required', value: 'without_food', relation: 'before_meal', minMinutes: 30, maxMinutes: 60 });
    const p = planSchedule([item('a', { guidance: bundle([f]) })], DEFAULT_PREFERENCES);
    expect(p.ok).toBe(true); expect(p.times.a[0] >= '07:00' && p.times.a[0] <= '07:30').toBe(true);
  });
  it('reports a hard/fixed conflict without moving the prescription', () => {
    const f = fact('Synthetic: take with food.', { kind: 'food', strength: 'required', value: 'with_food' });
    const p = planSchedule([item('a', { intake: intake({ fixedTimes: ['10:00'] }), guidance: bundle([f]) })], DEFAULT_PREFERENCES);
    expect(p.ok).toBe(false); expect(p.times).toEqual({}); expect(p.issues.length).toBeGreaterThan(0);
  });
  it('does not satisfy empty-stomach timing using a later meal while taking with lunch', () => {
    const f = fact('Synthetic: take on an empty stomach at least one hour before a meal.', { kind: 'empty_stomach', strength: 'required', value: 'without_food', relation: 'before_meal', minMinutes: 60 });
    expect(planSchedule([item('a', { intake: intake({ fixedTimes: ['13:00'] }), guidance: bundle([f]) })], DEFAULT_PREFERENCES).ok).toBe(false);
  });
  it('reports an unmet empty-stomach preference while preserving fixed times', () => {
    const f = fact('Synthetic: preferably take on an empty stomach at least one hour before a meal.', { kind: 'empty_stomach', strength: 'preferred', value: 'without_food', relation: 'before_meal', minMinutes: 60 });
    const p = planSchedule([item('a', { intake: intake({ fixedTimes: ['13:00'] }), guidance: bundle([f]) })], DEFAULT_PREFERENCES);
    expect(p.ok).toBe(true); expect(p.times.a).toEqual(['13:00']); expect(p.notices.some((n) => n.kind === 'preference' && n.text.includes('empty-stomach'))).toBe(true);
  });
  it('enforces minimum spacing across midnight and adjacent weekdays', () => {
    const f = fact('Synthetic: take at least two hours apart from calcium.', { kind: 'separation', strength: 'required', target: 'calcium', targetKind: 'ingredient', relation: 'separate', minMinutes: 120 });
    const a = item('a', { intake: intake({ fixedTimes: ['23:30'], daysOfWeek: [0] }), guidance: bundle([f]) });
    const b = item('calcium', { intake: intake({ fixedTimes: ['00:30'], daysOfWeek: [1] }) });
    expect(planSchedule([a,b], DEFAULT_PREFERENCES).ok).toBe(false);
  });
  it('tries supported soft separation before convenience and reports fixed exceptions', () => {
    const f = fact('Synthetic: preferably take at least two hours apart from calcium.', { kind:'separation',strength:'preferred',target:'calcium',targetKind:'ingredient',relation:'separate',minMinutes:120 });
    const a=item('a',{intake:intake({fixedTimes:['08:00']}),guidance:bundle([f])});
    const p=planSchedule([a,item('calcium')],DEFAULT_PREFERENCES);
    expect(p.ok).toBe(true); expect(p.times.calcium[0] >= '10:00').toBe(true);
    const fixed=planSchedule([a,item('calcium',{intake:intake({fixedTimes:['08:00']})})],DEFAULT_PREFERENCES);
    expect(fixed.ok).toBe(true); expect(fixed.notices.some(n=>n.kind==='preference'&&n.text.includes('could not fit'))).toBe(true);
  });
  it('does not match spironolactone as iron', () => expect(matchesIdentity({ ...identity, ingredients: ['spironolactone'] }, 'iron', 'ingredient')).toBe(false));
  it('warns about identifiable duplicate ingredients', () => {
    const p = planSchedule([item('a', { identity }), item('b', { identity })], DEFAULT_PREFERENCES);
    expect(p.notices.some((n) => n.kind === 'duplicate_ingredient')).toBe(true);
  });
  it('never uses rejected rules and identifies missing coverage', () => {
    const f = fact('Synthetic: take with food.', { kind: 'food', strength: 'required', value: 'with_food' });
    const p = planSchedule([item('a', { intake: intake({ fixedTimes: ['10:00'] }), guidance: bundle([f], { status: 'rejected' }) })], DEFAULT_PREFERENCES);
    expect(p.ok).toBe(true); expect(p.notices.some((n) => n.kind === 'insufficient_information')).toBe(true);
  });
  it('does not return a fallback default for an impossible routine', () => {
    const p = planSchedule([item('a')], { ...DEFAULT_PREFERENCES, unavailable: [{ start: '07:00', end: '23:00' }] });
    expect(p.ok).toBe(false); expect(p.times).toEqual({});
  });
  it('rejects an unconfirmed prescription instead of assigning defaults', () => {
    expect(planSchedule([item('a', { intake: { ...intake(), confirmed: false } as unknown as PlanningItem['intake'] })], DEFAULT_PREFERENCES).ok).toBe(false);
  });
});
