import { describe, expect, it } from 'vitest';
import { DOSE_NOTIFICATION_LIMIT, planDoseNotifications } from '../src/lib/doseNotificationPlan';
import type { DoseLog, Medication, MedicationSchedule } from '../src/types';

function medication(schedules: Partial<MedicationSchedule>[]): Medication {
  return {
    id: 'med-1',
    name: 'Test item',
    medication_schedules: schedules.map((schedule, index) => ({
      id: `schedule-${index}`,
      medication_id: 'med-1',
      time_of_day: '08:00',
      days_of_week: [0, 1, 2, 3, 4, 5, 6],
      with_food: false,
      is_active: true,
      ...schedule,
    })),
  } as Medication;
}

const now = new Date(2026, 10, 7, 7, 0);

describe('iPhone dose notification plan', () => {
  it('selects only future occurrences on scheduled weekdays within seven days', () => {
    const plan = planDoseNotifications([
      medication([{ days_of_week: [0, 6], time_of_day: '08:00' }]),
    ], [], now);
    expect(plan.map((item) => item.at.getDay())).toEqual([6, 0]);
    expect(plan[0].at.getHours()).toBe(8);
    expect(planDoseNotifications([medication([{ time_of_day: '06:00' }])], [], now)).toHaveLength(6);
  });

  it.each(['taken', 'skipped', 'postponed'] as const)('suppresses an early %s log for that date', (status) => {
    const logs = [{ schedule_id: 'schedule-0', log_date: '2026-11-07', status }] as DoseLog[];
    const plan = planDoseNotifications([medication([{}])], logs, now);
    expect(plan).toHaveLength(6);
    expect(plan[0].at.getDate()).toBe(8);
  });

  it('reflects edited times, disabled schedules, and deletion', () => {
    const original = planDoseNotifications([medication([{}])], [], now);
    const edited = planDoseNotifications([medication([{ time_of_day: '09:30' }])], [], now);
    expect(edited[0].at.getHours()).toBe(9);
    expect(edited[0].at.getMinutes()).toBe(30);
    expect(edited[0].id).toBe(original[0].id);
    expect(planDoseNotifications([medication([{ is_active: false }])], [], now)).toEqual([]);
    expect(planDoseNotifications([], [], now)).toEqual([]);
  });

  it('keeps the earliest 60 alerts when the routine is busy', () => {
    const schedules = Array.from({ length: 12 }, (_, index) => ({
      id: `slot-${index}`,
      time_of_day: `${String(index + 8).padStart(2, '0')}:00`,
    }));
    const plan = planDoseNotifications([medication(schedules)], [], now);
    expect(plan).toHaveLength(DOSE_NOTIFICATION_LIMIT);
    expect(plan[0].at.getDate()).toBe(7);
    expect(plan.at(-1)?.at.getDate()).toBe(11);
    expect(new Set(plan.map((item) => item.id)).size).toBe(DOSE_NOTIFICATION_LIMIT);
  });
});
