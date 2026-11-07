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

export function hasMealTimes(times: MealTimes): boolean {
  return Boolean(times.breakfast_time && times.lunch_time && times.dinner_time);
}

export function toMealClock(times: MealTimes): MealClock | null {
  if (!hasMealTimes(times)) return null;
  return {
    breakfast: times.breakfast_time!.slice(0, 5),
    lunch: times.lunch_time!.slice(0, 5),
    dinner: times.dinner_time!.slice(0, 5),
  };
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
