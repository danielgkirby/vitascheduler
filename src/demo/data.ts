import { localDateString } from '@/lib/dates';
import { addDays } from '@/lib/week';
import type { DoseLog, DoseStatus, Medication, MedicationCategory } from '@/types';

export interface DemoState {
  medications: Medication[];
  logs: DoseLog[];
}

/** A stable sample clock keeps both due and upcoming items available to explore. */
export function demoNow(): Date {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 30);
}

export function createDemoState(now: Date): DemoState {
  const createdAt = addDays(now, -14).toISOString();
  const item = (id: string, name: string, category: MedicationCategory, time: string, count: number): Medication => ({
    id, name, category, dosage: 'Sample amount', form: 'capsule', color: null, imprint: null,
    notes: 'Fictional product for exploring the demo. Not a recommendation.',
    pill_count: count, refill_threshold: 7, created_at: createdAt,
    medication_schedules: [{
      id: `${id}-schedule`, medication_id: id, time_of_day: time,
      days_of_week: [0, 1, 2, 3, 4, 5, 6], with_food: false, is_active: true,
    }],
  });
  const medications = [
    item('demo-morning', 'Sunrise Blend (sample)', 'vitamin', '08:00:00', 18),
    item('demo-midday', 'Midday Mineral (sample)', 'mineral', '12:00:00', 4),
    item('demo-evening', 'Evening Blend (sample)', 'supplement', '20:00:00', 24),
  ];
  const logs: DoseLog[] = [{
    id: 'demo-today-morning', schedule_id: medications[0].medication_schedules[0].id,
    log_date: localDateString(now), status: 'taken', logged_at: now.toISOString(),
  }];
  for (let offset = 1; offset <= 7; offset++) {
    const day = addDays(now, -offset);
    medications.forEach((medication, index) => {
      logs.push({
        id: `demo-history-${offset}-${index}`, schedule_id: medication.medication_schedules[0].id,
        log_date: localDateString(day), status: offset === 2 && index === 1 ? 'skipped' : 'taken',
        logged_at: day.toISOString(),
      });
    });
  }
  return { medications, logs };
}

/** Apply actions only to this visitor's in-memory sample state. */
export function updateDemoDose(
  state: DemoState, scheduleId: string, dayKey: string, status: DoseStatus | null, now: Date,
): DemoState {
  const medication = state.medications.find((item) => item.medication_schedules.some((schedule) => schedule.id === scheduleId));
  if (!medication) return state;
  const previous = state.logs.find((log) => log.schedule_id === scheduleId && log.log_date === dayKey);
  const adjustment = Number(previous?.status === 'taken') - Number(status === 'taken');
  const logs = state.logs.filter((log) => log.schedule_id !== scheduleId || log.log_date !== dayKey);
  if (status) logs.push({
    id: `demo-log-${scheduleId}-${dayKey}`, schedule_id: scheduleId, log_date: dayKey,
    status, logged_at: now.toISOString(),
  });
  return {
    medications: state.medications.map((item) => item.id === medication.id && item.pill_count !== null
      ? { ...item, pill_count: Math.max(0, item.pill_count + adjustment) } : item),
    logs,
  };
}
