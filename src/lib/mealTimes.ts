import { formatTimeOfDay } from '@/lib/dates';
import type { MealClock, MealKey, MealTimes } from '@/types';

export const NONE_MEAL_VALUE = 'none';

export const MEAL_LABELS: Record<MealKey, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
};

const MEAL_TIME_RANGES: Record<MealKey, { start: string; end: string }> = {
  breakfast: { start: '05:00', end: '11:30' },
  lunch: { start: '10:00', end: '15:30' },
  dinner: { start: '15:00', end: '23:30' },
};

export interface MealTimeOption {
  value: string;
  label: string;
}

const SLEEP_TIME_RANGES: Record<'wake' | 'bedtime', { start: string; end: string }> = {
  wake: { start: '04:00', end: '12:00' },
  bedtime: { start: '19:00', end: '23:30' },
};

function timeOptionsBetween({ start, end }: { start: string; end: string }): MealTimeOption[] {
  const options: MealTimeOption[] = [];
  for (let minutes = toMinutes(start); minutes <= toMinutes(end); minutes += 30) {
    const value = fromMinutes(minutes);
    options.push({ value, label: formatTimeOfDay(value) });
  }
  return options;
}

export function mealTimeOptions(meal: MealKey): MealTimeOption[] {
  return timeOptionsBetween(MEAL_TIME_RANGES[meal]);
}

export function sleepTimeOptions(kind: 'wake' | 'bedtime'): MealTimeOption[] {
  return timeOptionsBetween(SLEEP_TIME_RANGES[kind]);
}

const MEAL_KEYS: MealKey[] = ['breakfast', 'lunch', 'dinner'];

function mealTime(times: MealTimes, meal: MealKey): string | null {
  return times[`${meal}_time`];
}

/** True when every meal has a time. */
export function hasMealTimes(times: MealTimes): boolean {
  return MEAL_KEYS.every((meal) => Boolean(mealTime(times, meal)));
}

/** True when at least one meal has a time (people may pick "None" for meals they skip). */
export function hasAnyMealTime(times: MealTimes): boolean {
  return MEAL_KEYS.some((meal) => Boolean(mealTime(times, meal)));
}

/**
 * Whether the onboarding meal step is done: the person gave at least one meal time, or
 * answered that they have no regular meals / skipped the step (meal_times_skipped).
 * Must match the database rule in save_onboarding_item and complete_onboarding.
 */
export function mealStepDone(profile: MealTimes & { meal_times_skipped: boolean }): boolean {
  return profile.meal_times_skipped || hasAnyMealTime(profile);
}

/** Dropdown selections for saved meal times; a meal without a time was saved as "None". */
export function mealSelections(times: MealTimes | null): Record<MealKey, string> {
  const blank = { breakfast: '', lunch: '', dinner: '' };
  if (!times || !hasAnyMealTime(times)) return blank;
  return {
    breakfast: mealTime(times, 'breakfast') ?? NONE_MEAL_VALUE,
    lunch: mealTime(times, 'lunch') ?? NONE_MEAL_VALUE,
    dinner: mealTime(times, 'dinner') ?? NONE_MEAL_VALUE,
  };
}

/** The meals the person eats, or null if they gave no meal times at all. */
export function toMealClock(times: MealTimes): MealClock | null {
  const clock: MealClock = {};
  for (const meal of MEAL_KEYS) {
    const time = mealTime(times, meal);
    if (time) clock[meal] = time.slice(0, 5);
  }
  return Object.keys(clock).length > 0 ? clock : null;
}

/** e.g. "Breakfast None · Lunch 12:00 PM · Dinner 6:30 PM", or null when nothing is set. */
export function describeMealTimes(times: MealTimes): string | null {
  if (!hasAnyMealTime(times)) return null;
  return MEAL_KEYS.map((meal) => {
    const time = mealTime(times, meal);
    return `${MEAL_LABELS[meal]} ${time ? formatTimeOfDay(time) : 'None'}`;
  }).join(' · ');
}

function toMinutes(time: string): number {
  const [hh, mm] = time.split(':').map(Number);
  return hh * 60 + mm;
}

function fromMinutes(total: number): string {
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}
