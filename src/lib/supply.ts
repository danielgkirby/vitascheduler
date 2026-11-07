import type { Medication } from '@/types';

export function isRunningLow(medication: Medication): boolean {
  return medication.pill_count !== null && medication.pill_count <= medication.refill_threshold;
}

export function daysRemaining(medication: Medication): number | null {
  if (medication.pill_count === null) return null;
  const dosesPerDay = medication.medication_schedules
    .filter((s) => s.is_active)
    .reduce((sum, s) => sum + s.days_of_week.length / 7, 0);
  if (dosesPerDay === 0) return null;
  return Math.floor(medication.pill_count / dosesPerDay);
}
