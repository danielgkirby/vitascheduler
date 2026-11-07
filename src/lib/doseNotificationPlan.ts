import { localDateString, minutesOfDay } from '@/lib/dates';
import { isUsableSchedule } from '@/lib/doses';
import type { DoseLog, Medication } from '@/types';

export const DOSE_NOTIFICATION_KIND = 'vita-dose-v1';
export const DOSE_NOTIFICATION_LIMIT = 60;
const DAYS_TO_SCHEDULE = 7;

export interface PlannedDoseNotification {
  id: number;
  key: string;
  at: Date;
}

function numericId(key: string): number {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash & 0x7fffffff;
}

export function planDoseNotifications(
  medications: Medication[],
  logs: DoseLog[],
  now: Date,
): PlannedDoseNotification[] {
  const handled = new Set(logs.map((log) => `${log.schedule_id}:${log.log_date}`));
  const candidates: Omit<PlannedDoseNotification, 'id'>[] = [];

  for (let offset = 0; offset < DAYS_TO_SCHEDULE; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const dayKey = localDateString(day);
    for (const medication of medications) {
      for (const schedule of medication.medication_schedules) {
        if (!isUsableSchedule(schedule) || !schedule.days_of_week.includes(day.getDay())) continue;
        const key = `${schedule.id}:${dayKey}`;
        if (handled.has(key)) continue;
        const minutes = minutesOfDay(schedule.time_of_day);
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60);
        if (at <= now) continue;
        candidates.push({ key, at });
      }
    }
  }

  candidates.sort((a, b) => a.at.getTime() - b.at.getTime() || a.key.localeCompare(b.key));
  const usedIds = new Set<number>();
  return candidates.slice(0, DOSE_NOTIFICATION_LIMIT).map(({ key, at }) => {
    let id = numericId(key);
    while (usedIds.has(id)) id = (id + 1) & 0x7fffffff;
    usedIds.add(id);
    return { id, key, at };
  });
}
