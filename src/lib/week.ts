import { currentMinutes, localDateString, minutesOfDay } from '@/lib/dates';
import type { DoseLog, DoseStatus, Medication } from '@/types';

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

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function resolveState(
  log: DoseLog | undefined,
  dateKey: string,
  time: string,
  todayKey: string,
  nowMinutes: number,
): WeekDoseState {
  if (log) return log.status;
  if (dateKey < todayKey) return 'missed';
  if (dateKey === todayKey && minutesOfDay(time) <= nowMinutes) return 'due';
  return 'upcoming';
}

export function buildWeek(
  weekStart: Date,
  medications: Medication[],
  logs: DoseLog[],
  now: Date,
): WeekDay[] {
  const todayKey = localDateString(now);
  const nowMinutes = currentMinutes(now);
  const logIndex = new Map(logs.map((log) => [`${log.schedule_id}|${log.log_date}`, log]));

  return Array.from({ length: 7 }, (_, offset) => {
    const date = addDays(weekStart, offset);
    const dateKey = localDateString(date);
    const weekday = date.getDay();
    const doses: WeekDose[] = [];

    for (const medication of medications) {
      for (const schedule of medication.medication_schedules) {
        const log = logIndex.get(`${schedule.id}|${dateKey}`);
        const isScheduledDay = schedule.is_active && schedule.days_of_week.includes(weekday);
        if (!isScheduledDay && !log) continue;

        doses.push({
          key: `${schedule.id}-${dateKey}`,
          medication,
          time: schedule.time_of_day,
          withFood: schedule.with_food,
          state: resolveState(log, dateKey, schedule.time_of_day, todayKey, nowMinutes),
        });
      }
    }

    doses.sort((a, b) => minutesOfDay(a.time) - minutesOfDay(b.time));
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
