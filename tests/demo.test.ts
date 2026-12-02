import { describe, expect, it } from 'vitest';
import { createDemoState, updateDemoDose } from '../src/demo/data';
import { localDateString } from '../src/lib/dates';

const now = new Date(2026, 11, 1, 12, 30);
const today = localDateString(now);
const scheduleId = 'demo-midday-schedule';
const quantity = (state: ReturnType<typeof createDemoState>) => state.medications.find((item) => item.id === 'demo-midday')!.pill_count;

describe('isolated sample routine', () => {
  it('gives each visit fresh fictional data', () => {
    const first = createDemoState(now);
    const second = createDemoState(now);
    first.medications[0].name = 'Changed in another visit';
    first.medications[0].medication_schedules[0].days_of_week.length = 0;
    first.logs.length = 0;
    expect(second.medications[0].name).toBe('Sunrise Blend (sample)');
    expect(second.medications[0].medication_schedules[0].days_of_week).toHaveLength(7);
    expect(second.logs.length).toBeGreaterThan(0);
  });

  it('logs a dose once and reverses its inventory change on undo', () => {
    const original = createDemoState(now);
    const taken = updateDemoDose(original, scheduleId, today, 'taken', now);
    const repeated = updateDemoDose(taken, scheduleId, today, 'taken', now);
    expect(quantity(original)).toBe(4);
    expect(quantity(repeated)).toBe(3);
    expect(repeated.logs.filter((log) => log.schedule_id === scheduleId && log.log_date === today)).toHaveLength(1);
    const undone = updateDemoDose(repeated, scheduleId, today, null, now);
    expect(quantity(undone)).toBe(4);
    expect(undone.logs.some((log) => log.schedule_id === scheduleId && log.log_date === today)).toBe(false);
  });

  it('restores inventory when a taken dose becomes skipped or postponed', () => {
    const original = createDemoState(now);
    const taken = updateDemoDose(original, scheduleId, today, 'taken', now);
    for (const status of ['skipped', 'postponed'] as const) {
      const changed = updateDemoDose(taken, scheduleId, today, status, now);
      expect(quantity(changed)).toBe(4);
      expect(changed.logs.find((log) => log.schedule_id === scheduleId && log.log_date === today)?.status).toBe(status);
    }
  });

  it('keeps history on other dates when changing one day', () => {
    const original = createDemoState(now);
    const history = original.logs.filter((log) => log.log_date !== today);
    const changed = updateDemoDose(original, scheduleId, today, 'skipped', now);
    expect(changed.logs.filter((log) => log.log_date !== today)).toEqual(history);
    expect(updateDemoDose(original, 'unknown-schedule', today, 'taken', now)).toBe(original);
  });
});
