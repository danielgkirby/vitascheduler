import { DEFAULT_PREFERENCES, type GuidanceBundle, type Identity, type Intake, type SchedulePreferences } from '@intelligence/schema';
import { planSchedule, type PlanningItem } from '@/lib/placement';
import type { Medication, ScheduleInput } from '@/types';

export function checkConfirmedSchedule(intake: Intake, schedules: ScheduleInput[]): { times: string[]; error?: string } {
  const times = [...new Set(schedules.map((s) => s.time_of_day.slice(0, 5)))].sort();
  if (times.length !== intake.perDay || intake.daysOfWeek.some((day) => schedules.filter((s) => s.days_of_week.includes(day)).length !== intake.perDay) || schedules.some((s) => s.days_of_week.some((day) => !intake.daysOfWeek.includes(day)))) {
    return { times, error: 'Dose times must match the frequency and days you confirmed.' };
  }
  if (intake.fixedTimes.length && [...intake.fixedTimes].sort().join(',') !== times.join(',')) {
    return { times, error: 'Dose times must preserve your confirmed fixed prescription times. Update and reconfirm the prescribed directions if they have changed.' };
  }
  return { times };
}

export function existingPlanningItems(medications: Medication[], bundles: Map<string, GuidanceBundle>, excludeId?: string): PlanningItem[] {
  return medications.filter((m) => m.id !== excludeId).flatMap((medication) => {
    const bundle = medication.catalog_key ? bundles.get(medication.catalog_key) ?? null : null;
    return medication.medication_schedules.filter((s) => s.is_active && s.days_of_week.length).map((schedule) => ({
      id: `${medication.id}:${schedule.id}`, group: medication.id, name: medication.name,
      identity: bundle?.identity ?? medication.intake?.identity ?? null, guidance: bundle,
      intake: { prescribedDose: medication.intake?.prescribedDose ?? medication.dosage ?? 'Existing prescribed dose', perDay: 1,
        daysOfWeek: schedule.days_of_week, fixedTimes: [schedule.time_of_day.slice(0, 5)], instructions: '', confirmed: true as const,
        identity: bundle?.identity ?? null, explanations: [] },
    }));
  });
}
export function planAffected(name: string, identity: Identity | null, intake: Intake, guidance: GuidanceBundle | null,
  medications: Medication[], bundles: Map<string, GuidanceBundle>, preferences: SchedulePreferences = DEFAULT_PREFERENCES, excludeId?: string) {
  return planSchedule([...existingPlanningItems(medications, bundles, excludeId), { id: 'candidate', name, identity, intake, guidance }], preferences);
}
