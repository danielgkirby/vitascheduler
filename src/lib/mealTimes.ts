import { formatTimeOfDay } from '@/lib/dates';
import type { MealKey, MealTimes } from '@/types';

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

export function mealTimeOptions(meal: MealKey): MealTimeOption[] {
  const { start, end } = MEAL_TIME_RANGES[meal];
  const options: MealTimeOption[] = [];
  for (let minutes = toMinutes(start); minutes <= toMinutes(end); minutes += 30) {
    const value = fromMinutes(minutes);
    options.push({ value, label: formatTimeOfDay(value) });
  }
  return options;
}

export function hasMealTimes(times: MealTimes): boolean {
  return Boolean(times.breakfast_time && times.lunch_time && times.dinner_time);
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
