import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalNotificationSchema } from '@capacitor/local-notifications';
import type { DoseLog, Medication } from '../src/types';

const fixture = vi.hoisted(() => ({
  medications: [] as Medication[],
  logs: [] as DoseLog[],
  pending: [] as LocalNotificationSchema[],
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
}));

vi.mock('@/lib/api', () => ({
  fetchMedications: vi.fn(async () => fixture.medications),
  fetchDoseLogsInRange: vi.fn(async () => fixture.logs),
}));

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: vi.fn(async () => ({ display: 'granted' })),
    getPending: vi.fn(async () => ({ notifications: fixture.pending })),
    cancel: vi.fn(async ({ notifications }: { notifications: { id: number }[] }) => {
      const ids = new Set(notifications.map((item) => item.id));
      fixture.pending = fixture.pending.filter((item) => !ids.has(item.id));
    }),
    schedule: vi.fn(async ({ notifications }: { notifications: LocalNotificationSchema[] }) => {
      fixture.pending.push(...notifications);
      return { notifications };
    }),
  },
}));

import { LocalNotifications } from '@capacitor/local-notifications';
import { clearDoseNotifications, syncDoseNotifications } from '../src/lib/doseNotifications';

function scheduledMedication(time = '08:00'): Medication {
  return {
    id: 'med-1', name: 'Private name', medication_schedules: [{
      id: 'schedule-1', medication_id: 'med-1', time_of_day: time,
      days_of_week: [0, 1, 2, 3, 4, 5, 6], with_food: false, is_active: true,
    }],
  } as Medication;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 7, 7, 0));
  fixture.medications = [scheduledMedication()];
  fixture.logs = [];
  fixture.pending = [];
  vi.clearAllMocks();
});

afterAll(() => vi.useRealTimers());

describe('native notification reconciliation', () => {
  it('replaces edited times, suppresses an early log, and removes deleted schedules', async () => {
    await syncDoseNotifications();
    expect(fixture.pending).toHaveLength(7);
    expect(fixture.pending[0].body).toBe('Time for a scheduled dose.');
    expect(JSON.stringify(fixture.pending)).not.toContain('Private name');

    fixture.medications = [scheduledMedication('09:30')];
    await syncDoseNotifications();
    expect(fixture.pending).toHaveLength(7);
    expect(fixture.pending[0].schedule?.at).toEqual(new Date(2026, 10, 7, 9, 30));
    expect(LocalNotifications.cancel).toHaveBeenCalled();

    fixture.logs = [{ schedule_id: 'schedule-1', log_date: '2026-11-07', status: 'taken' }] as DoseLog[];
    await syncDoseNotifications();
    expect(fixture.pending).toHaveLength(6);
    expect(fixture.pending[0].schedule?.at).toEqual(new Date(2026, 10, 8, 9, 30));

    fixture.medications = [];
    await syncDoseNotifications();
    expect(fixture.pending).toEqual([]);
  });

  it('clears pending alerts on sign-out', async () => {
    await syncDoseNotifications();
    await clearDoseNotifications();
    expect(fixture.pending).toEqual([]);
  });
});
