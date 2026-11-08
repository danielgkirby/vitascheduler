import { localDateString } from '@/lib/dates';
import { buildDailyDoses } from '@/lib/doses';
import type { DailyDose, DoseLog, DoseStatus, Medication } from '@/types';

export type WeekDoseState = DoseStatus | 'missed' | 'due' | 'upcoming';

export interface WeekDose {
  key: string;
  medication: Medication;
  time: string;
  withFood: boolean;
  state: WeekDoseState;
}

export interface WeekDay {
  dateKey: string;
  date: Date;
  isToday: boolean;
  doses: WeekDose[];
}

export interface WeekTotals {
  taken: number;
  skipped: number;
  missed: number;
  percent: number | null;
}

export function startOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - start.getDay());
  return start;
}

/**
 * The Monday-to-Sunday week that contains `date` (for the day buttons on the Daily Schedule).
 * startOfWeek() starts on Sunday, so its Sunday is the one *before* Monday; here Sunday is
 * the last day, i.e. after Saturday. On a Sunday this returns the week ending today.
 */
export function mondayFirstWeek(date: Date): Date[] {
  const sunday = startOfWeek(date);
  const monday = addDays(sunday, date.getDay() === 0 ? -6 : 1);
  return Array.from({ length: 7 }, (_, offset) => addDays(monday, offset));
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function toWeekState(dose: DailyDose): WeekDoseState {
  return dose.status ?? (dose.state === 'logged' ? 'missed' : dose.state);
}

export function buildWeek(
  weekStart: Date,
  medications: Medication[],
  logs: DoseLog[],
  now: Date,
): WeekDay[] {
  const todayKey = localDateString(now);

  return Array.from({ length: 7 }, (_, offset) => {
    const date = addDays(weekStart, offset);
    const dateKey = localDateString(date);
    const doses: WeekDose[] = buildDailyDoses(medications, logs, date, now).map((dose) => ({
      key: `${dose.key}-${dateKey}`,
      medication: dose.medication,
      time: dose.time,
      withFood: dose.schedule.with_food,
      state: toWeekState(dose),
    }));
    return { dateKey, date, isToday: dateKey === todayKey, doses };
  });
}

export function summarizeWeek(days: WeekDay[]): WeekTotals {
  const doses = days.flatMap((day) => day.doses);
  const taken = doses.filter((d) => d.state === 'taken').length;
  const skipped = doses.filter((d) => d.state === 'skipped').length;
  const missed = doses.filter((d) => d.state === 'missed').length;
  const completable = doses.filter((d) => d.state !== 'upcoming').length;
  const percent = completable === 0 ? null : Math.round((taken / completable) * 100);
  return { taken, skipped, missed, percent };
}
