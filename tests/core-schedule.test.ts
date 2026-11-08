import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentMinutes, localDateString, minutesOfDay } from '../src/lib/dates';
import { buildDailyDoses, isUsableSchedule } from '../src/lib/doses';
import { addDays, buildWeek, mondayFirstWeek, startOfWeek, summarizeWeek } from '../src/lib/week';
import { daysRemaining, isRunningLow } from '../src/lib/supply';
import { buildDaySummary, shareSchedule } from '../src/lib/shareSchedule';
import {
  describeMealTimes,
  hasAnyMealTime,
  hasMealTimes,
  mealStepDone,
  mealTimeOptions,
  sleepTimeOptions,
  toMealClock,
} from '../src/lib/mealTimes';
import { planMedication } from '../src/lib/placement';
import type { DoseLog, DoseStatus, Medication, TimingGuidance } from '../src/types';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

function med(
  name: string,
  schedules: Array<{ id: string; time: string; days?: number[]; active?: boolean; withFood?: boolean }>,
  extra: Partial<Medication> = {},
): Medication {
  return {
    id: name,
    name,
    category: 'supplement',
    dosage: null,
    form: null,
    color: null,
    imprint: null,
    notes: null,
    pill_count: null,
    refill_threshold: 7,
    created_at: '2026-11-01T00:00:00Z',
    medication_schedules: schedules.map((s) => ({
      id: s.id,
      medication_id: name,
      time_of_day: s.time,
      days_of_week: s.days ?? EVERY_DAY,
      with_food: s.withFood ?? false,
      is_active: s.active ?? true,
    })),
    ...extra,
  } as Medication;
}

const log = (scheduleId: string, date: string, status: DoseStatus): DoseLog => ({
  id: `${scheduleId}-${date}`,
  schedule_id: scheduleId,
  log_date: date,
  status,
  logged_at: `${date}T12:00:00Z`,
});

// Wednesday 4 Nov 2026, 12:30 local time
const NOW = new Date(2026, 10, 4, 12, 30);

describe('dates', () => {
  it('reads times with or without seconds', () => {
    expect(minutesOfDay('08:30')).toBe(510);
    expect(minutesOfDay('08:30:00')).toBe(510);
    expect(minutesOfDay('00:00')).toBe(0);
  });

  it('uses the local calendar day, not UTC', () => {
    // 11:30 PM local is still the same local day even if UTC has rolled over
    expect(localDateString(new Date(2026, 10, 4, 23, 30))).toBe('2026-11-04');
    expect(localDateString(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
    expect(currentMinutes(new Date(2026, 10, 4, 23, 59))).toBe(23 * 60 + 59);
  });
});

describe('buildDailyDoses (what the Today screen shows)', () => {
  const meds = [
    med('Vitamin D', [{ id: 'vd', time: '08:00:00' }]),
    med('Magnesium', [{ id: 'mg', time: '21:00:00' }]),
    med('Iron', [{ id: 'fe', time: '12:30:00' }]),
  ];

  it('marks earlier doses due, later ones upcoming, and sorts by time', () => {
    const doses = buildDailyDoses(meds, [], NOW, NOW);
    expect(doses.map((d) => [d.medication.name, d.state])).toEqual([
      ['Vitamin D', 'due'],
      ['Iron', 'due'], // exactly now counts as due
      ['Magnesium', 'upcoming'],
    ]);
  });

  it('shows a logged dose as logged with its status', () => {
    const [vd] = buildDailyDoses(meds, [log('vd', '2026-11-04', 'taken')], NOW, NOW);
    expect(vd.state).toBe('logged');
    expect(vd.status).toBe('taken');
  });

  it('ignores logs from other days', () => {
    const [vd] = buildDailyDoses(meds, [log('vd', '2026-11-03', 'taken')], NOW, NOW);
    expect(vd.state).toBe('due');
  });

  it('marks unlogged doses on past days as missed and future days as upcoming', () => {
    expect(buildDailyDoses(meds, [], addDays(NOW, -1), NOW).every((d) => d.state === 'missed')).toBe(true);
    expect(buildDailyDoses(meds, [], addDays(NOW, 1), NOW).every((d) => d.state === 'upcoming')).toBe(true);
  });

  it('only includes schedules for that weekday', () => {
    const weekdays = [med('Zinc', [{ id: 'zn', time: '09:00', days: [1, 3, 5] }])]; // Mon, Wed, Fri
    expect(buildDailyDoses(weekdays, [], NOW, NOW)).toHaveLength(1); // Wednesday
    expect(buildDailyDoses(weekdays, [], addDays(NOW, 1), NOW)).toHaveLength(0); // Thursday
  });

  it('hides paused schedules, but still shows a dose that was logged before pausing', () => {
    const paused = [med('Zinc', [{ id: 'zn', time: '09:00', active: false }])];
    expect(buildDailyDoses(paused, [], NOW, NOW)).toHaveLength(0);
    expect(buildDailyDoses(paused, [log('zn', '2026-11-04', 'taken')], NOW, NOW)).toHaveLength(1);
  });

  it('rejects unusable schedules', () => {
    const base = med('X', [{ id: 'x', time: '08:00' }]).medication_schedules[0];
    expect(isUsableSchedule(base)).toBe(true);
    expect(isUsableSchedule({ ...base, days_of_week: [] })).toBe(false);
    expect(isUsableSchedule({ ...base, days_of_week: [7] })).toBe(false);
    expect(isUsableSchedule({ ...base, is_active: false })).toBe(false);
    expect(isUsableSchedule({ ...base, time_of_day: '24:00' })).toBe(false);
  });
});

describe('week view', () => {
  it('starts weeks on Sunday and always has 7 different days, even across a clock change', () => {
    // US clocks fall back on Sunday 1 Nov 2026
    const start = startOfWeek(NOW);
    expect(localDateString(start)).toBe('2026-11-01');
    const days = buildWeek(start, [], [], NOW).map((d) => d.dateKey);
    expect(days).toEqual(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07']);
    // Spring forward (8 Mar 2026) too
    const spring = buildWeek(startOfWeek(new Date(2026, 2, 10)), [], [], NOW).map((d) => d.dateKey);
    expect(new Set(spring).size).toBe(7);
  });

  it('marks today and summarizes taken, skipped and missed', () => {
    const meds = [med('Vitamin D', [{ id: 'vd', time: '08:00' }])];
    const logs = [log('vd', '2026-11-01', 'taken'), log('vd', '2026-11-02', 'skipped'), log('vd', '2026-11-03', 'taken')];
    const week = buildWeek(startOfWeek(NOW), meds, logs, NOW);
    expect(week.find((d) => d.isToday)?.dateKey).toBe('2026-11-04');
    // Sun taken, Mon skipped, Tue taken, Wed due (unlogged), Thu-Sat upcoming
    const totals = summarizeWeek(week);
    expect(totals).toMatchObject({ taken: 2, skipped: 1, missed: 0 });
    // 2 taken out of 4 non-upcoming doses (taken, skipped, taken, due-today)
    expect(totals.percent).toBe(50);
  });

  it('has no percentage when nothing could have been taken yet', () => {
    expect(summarizeWeek(buildWeek(startOfWeek(NOW), [], [], NOW)).percent).toBeNull();
  });
});

describe('supply and refills', () => {
  it('flags running low at or below the refill threshold', () => {
    expect(isRunningLow(med('A', [], { pill_count: 7, refill_threshold: 7 }))).toBe(true);
    expect(isRunningLow(med('A', [], { pill_count: 8, refill_threshold: 7 }))).toBe(false);
    expect(isRunningLow(med('A', [], { pill_count: null }))).toBe(false);
  });

  it('estimates days left from how often it is taken', () => {
    expect(daysRemaining(med('A', [{ id: 'a', time: '08:00' }, { id: 'b', time: '20:00' }], { pill_count: 30 }))).toBe(15);
    expect(daysRemaining(med('A', [{ id: 'a', time: '08:00', days: [1, 3, 5] }], { pill_count: 30 }))).toBe(70);
    expect(daysRemaining(med('A', [{ id: 'a', time: '08:00', active: false }], { pill_count: 30 }))).toBeNull();
    expect(daysRemaining(med('A', [{ id: 'a', time: '08:00' }], { pill_count: null }))).toBeNull();
  });
});

describe('sharing a day', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('says when nothing is scheduled', () => {
    expect(buildDaySummary('Wednesday', [])).toBe('Wednesday\nNothing scheduled.');
  });

  it('uses the share sheet when available and reports a dismissed sheet', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { share, clipboard: { writeText: vi.fn() } });
    expect(await shareSchedule('t', 'x')).toBe('shared');

    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new DOMException('no', 'AbortError')), clipboard: { writeText: vi.fn() } });
    expect(await shareSchedule('t', 'x')).toBe('dismissed');
  });

  it('falls back to copying when there is no share sheet or it fails', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await shareSchedule('t', 'hello')).toBe('copied');
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new Error('not allowed')), clipboard: { writeText } });
    expect(await shareSchedule('t', 'hello')).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('hello');
  });
});

describe('meal times', () => {
  it('offers half-hour options inside each meal window', () => {
    const breakfast = mealTimeOptions('breakfast').map((o) => o.value);
    expect(breakfast[0]).toBe('05:00');
    expect(breakfast.at(-1)).toBe('11:30');
    expect(breakfast.every((v) => v.endsWith(':00') || v.endsWith(':30'))).toBe(true);
    expect(sleepTimeOptions('bedtime').at(-1)?.value).toBe('23:30');
  });

  it('builds a meal clock when all three meals are set', () => {
    expect(toMealClock({ breakfast_time: '07:00:00', lunch_time: '12:00', dinner_time: '18:30:00' })).toEqual({
      breakfast: '07:00',
      lunch: '12:00',
      dinner: '18:30',
    });
  });

  it('keeps the other meals when one is "None"', () => {
    const skippedBreakfast = { breakfast_time: null, lunch_time: '12:00', dinner_time: '18:30:00' };
    expect(hasMealTimes(skippedBreakfast)).toBe(false);
    expect(hasAnyMealTime(skippedBreakfast)).toBe(true);
    expect(toMealClock(skippedBreakfast)).toEqual({ lunch: '12:00', dinner: '18:30' });
  });

  it('has no meal clock when every meal is "None"', () => {
    const none = { breakfast_time: null, lunch_time: null, dinner_time: null };
    expect(hasAnyMealTime(none)).toBe(false);
    expect(toMealClock(none)).toBeNull();
  });

  it('counts the meal step as done with any meal time or "no regular meals"', () => {
    const none = { breakfast_time: null, lunch_time: null, dinner_time: null };
    expect(mealStepDone({ ...none, meal_times_skipped: false })).toBe(false); // never answered
    expect(mealStepDone({ ...none, meal_times_skipped: true })).toBe(true); // "None" for all three
    expect(mealStepDone({ ...none, dinner_time: '18:30', meal_times_skipped: false })).toBe(true);
  });

  it('describes skipped meals as None on the profile screen', () => {
    expect(describeMealTimes({ breakfast_time: null, lunch_time: '12:00', dinner_time: '18:30' })).toMatch(
      /^Breakfast None · Lunch 12:00\s?PM · Dinner 6:30\s?PM$/,
    );
    expect(describeMealTimes({ breakfast_time: null, lunch_time: null, dinner_time: null })).toBeNull();
  });
});

describe('placing a new medication around meals', () => {
  const morning: TimingGuidance[] = [{ term: 'vitamin d', time_slot: 'morning', with_food: true, rationale: 'Take with breakfast.' }];
  const bedtime: TimingGuidance[] = [{ term: 'magnesium', time_slot: 'bedtime', with_food: false, rationale: 'Take before bed.' }];

  it('anchors to the right meal when the person eats it', () => {
    const plan = planMedication('Vitamin D', [], morning, [], { breakfast: '07:30', lunch: '12:00', dinner: '18:30' });
    expect(plan.schedule.time_of_day).toBe('07:30');
    expect(plan.anchorLabel).toBe('Breakfast');
  });

  it('falls back to the default time when the person skips that meal', () => {
    const plan = planMedication('Vitamin D', [], morning, [], { lunch: '12:00', dinner: '18:30' });
    expect(plan.schedule.time_of_day).toBe('08:00'); // default morning slot
  });

  it('places bedtime doses three hours after dinner, or at the default bedtime without dinner', () => {
    expect(planMedication('Magnesium', [], bedtime, [], { dinner: '18:30' }).schedule.time_of_day).toBe('21:30');
    expect(planMedication('Magnesium', [], bedtime, [], { breakfast: '07:00' }).schedule.time_of_day).toBe('21:30');
    expect(planMedication('Magnesium', [], bedtime, [], { dinner: '20:00' }).schedule.time_of_day).toBe('23:00');
  });

  it('spreads unknown items only across meals the person eats', () => {
    const plan = planMedication('Mystery supplement', [], [], [], { dinner: '19:00' });
    expect(plan.schedule.time_of_day).toBe('19:00');
    expect(plan.anchorLabel).toBe('Dinner');
  });

  it('works with no meal times at all', () => {
    expect(planMedication('Mystery supplement', [], [], [], null).schedule.time_of_day).toBe('08:00');
  });
});

describe('day buttons on the Daily Schedule (Monday to Sunday)', () => {
  const keys = (days: Date[]) => days.map(localDateString);

  it('puts Sunday AFTER Saturday, as the next day, not the Sunday before', () => {
    // Saturday 7 Nov 2026: tapping "Sunday" must open Sunday 8 Nov (tomorrow), not 1 Nov
    const week = mondayFirstWeek(new Date(2026, 10, 7, 17, 0));
    expect(keys(week)).toEqual(['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']);
    expect(week.map((d) => d.getDay())).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it("shows tomorrow's doses as upcoming, not missed, when you tap the next day", () => {
    const now = new Date(2026, 10, 7, 17, 0); // Saturday 5 PM
    const sunday = mondayFirstWeek(now)[6];
    const doses = buildDailyDoses([med('Vitamin D2', [{ id: 'd2', time: '13:32' }])], [], sunday, now);
    expect(doses.map((d) => d.state)).toEqual(['upcoming']);
  });

  it('on a Sunday, shows the week ending today', () => {
    expect(keys(mondayFirstWeek(new Date(2026, 10, 8, 9, 0)))[6]).toBe('2026-11-08');
    expect(keys(mondayFirstWeek(new Date(2026, 10, 8, 9, 0)))[0]).toBe('2026-11-02');
  });

  it('on a Monday, starts today', () => {
    expect(keys(mondayFirstWeek(new Date(2026, 10, 9, 9, 0)))[0]).toBe('2026-11-09');
  });

  it('always contains today, every day of the week, including across a clock change', () => {
    for (let day = 0; day < 14; day++) {
      const now = new Date(2026, 9, 26 + day, 12, 0); // 26 Oct - 8 Nov 2026 (US clocks change 1 Nov)
      const week = keys(mondayFirstWeek(now));
      expect(week).toContain(localDateString(now));
      expect(new Set(week).size).toBe(7);
    }
  });
});

describe('days before a medication was added', () => {
  // Added on Saturday 7 Nov 2026 at 3 PM local time; it is now Saturday 5 PM.
  const now = new Date(2026, 10, 7, 17, 0);
  const added = new Date(2026, 10, 7, 15, 0).toISOString();
  const vitamin = med('Vitamin D2', [{ id: 'd2', time: '08:00' }], { created_at: added });

  it('shows nothing (not "missed") on days before it was added', () => {
    expect(buildDailyDoses([vitamin], [], new Date(2026, 10, 2), now)).toEqual([]); // Monday
    expect(buildDailyDoses([vitamin], [], new Date(2026, 10, 6), now)).toEqual([]); // yesterday
  });

  it('shows it from the day it was added onward', () => {
    expect(buildDailyDoses([vitamin], [], now, now).map((d) => d.state)).toEqual(['due']);
    expect(buildDailyDoses([vitamin], [], new Date(2026, 10, 8), now).map((d) => d.state)).toEqual(['upcoming']);
  });

  it('uses when the schedule itself was added, if a time was added later', () => {
    const later = med('Iron', [{ id: 'fe', time: '08:00' }], { created_at: '2026-10-01T12:00:00Z' });
    later.medication_schedules[0].created_at = added;
    expect(buildDailyDoses([later], [], new Date(2026, 10, 5), now)).toEqual([]);
  });

  it('still shows a dose that was actually logged before that day', () => {
    const logs = [log('d2', '2026-11-05', 'taken')];
    expect(buildDailyDoses([vitamin], logs, new Date(2026, 10, 5), now).map((d) => d.status)).toEqual(['taken']);
  });

  it("doesn't drag the week's percentage down with days before it was added", () => {
    const week = buildWeek(startOfWeek(now), [vitamin], [], now);
    expect(summarizeWeek(week)).toMatchObject({ missed: 0, percent: 0 }); // only today counts (due, not taken)
    expect(week.filter((d) => d.doses.length > 0).map((d) => d.dateKey)).toEqual(['2026-11-07']);
  });
});
