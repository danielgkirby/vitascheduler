import type { DailyDose, DoseLog, DoseState, Medication, MedicationSchedule, ScheduleInput } from '@/types';
import { currentMinutes, localDateString, minutesOfDay } from '@/lib/dates';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function createEmptySchedule(): ScheduleInput {
  return { id: null, time_of_day: '08:00', days_of_week: [...ALL_DAYS], with_food: false };
}

export function isUsableSchedule(schedule: MedicationSchedule): boolean {
  return schedule.is_active && minutesOfDay(schedule.time_of_day) < 24 * 60 &&
    schedule.days_of_week.length > 0 && schedule.days_of_week.every((day) => ALL_DAYS.includes(day));
}

function resolveDoseState(
  hasLog: boolean,
  dayKey: string,
  todayKey: string,
  time: string,
  nowMinutes: number,
): DoseState {
  if (hasLog) return 'logged';
  if (dayKey < todayKey) return 'missed';
  if (dayKey > todayKey) return 'upcoming';
  return minutesOfDay(time) <= nowMinutes ? 'due' : 'upcoming';
}

/** The local day a schedule started: when the schedule (or its medication) was added. */
function startDayKey(schedule: MedicationSchedule, medication: Medication): string {
  const added = schedule.created_at ?? medication.created_at;
  const date = added ? new Date(added) : null;
  return date && !Number.isNaN(date.getTime()) ? localDateString(date) : '0000-00-00';
}

export function buildDailyDoses(
  medications: Medication[],
  logs: DoseLog[],
  day: Date,
  now: Date,
): DailyDose[] {
  const dayKey = localDateString(day);
  const todayKey = localDateString(now);
  const weekday = day.getDay();
  const nowMinutes = currentMinutes(now);
  const logsBySchedule = new Map(
    logs.filter((log) => log.log_date === dayKey).map((log) => [log.schedule_id, log]),
  );
  const doses: DailyDose[] = [];

  for (const medication of medications) {
    for (const schedule of medication.medication_schedules) {
      const log = logsBySchedule.get(schedule.id) ?? null;
      const isScheduled = schedule.is_active && schedule.days_of_week.includes(weekday)
        // Before the medication was added there was nothing to take, so don't show (or count)
        // those days as missed. A dose that was actually logged still shows.
        && dayKey >= startDayKey(schedule, medication);
      if (!isScheduled && !log) continue;

      doses.push({
        key: schedule.id,
        medication,
        schedule,
        time: schedule.time_of_day,
        status: log?.status ?? null,
        logId: log?.id ?? null,
        state: resolveDoseState(log !== null, dayKey, todayKey, schedule.time_of_day, nowMinutes),
      });
    }
  }

  return doses.sort((a, b) => minutesOfDay(a.time) - minutesOfDay(b.time));
}
