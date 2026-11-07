import { describe, expect, it } from 'vitest';
import {
  buildDoseNotification,
  reminderPermissionState,
  stripReminderOpenMarker,
  type NotificationEnv,
} from '../src/lib/notifications';
import type { DailyDose } from '../src/types';

const env = (overrides: Partial<NotificationEnv> = {}): NotificationEnv => ({
  hasNotification: true,
  hasServiceWorker: true,
  permission: 'default',
  isIOS: false,
  isStandalone: false,
  ...overrides,
});

const dose = (name: string, time: string, scheduleId: string) =>
  ({ key: `${scheduleId}-${time}`, time, medication: { name }, schedule: { id: scheduleId } }) as unknown as DailyDose;

describe('reminderPermissionState', () => {
  it('asks iPhone Safari users to install before notifications exist', () => {
    expect(reminderPermissionState(env({ isIOS: true, hasNotification: false }))).toBe('needs-install');
  });

  it('uses the browser permission once the iPhone app is installed', () => {
    expect(reminderPermissionState(env({ isIOS: true, isStandalone: true, permission: 'granted' }))).toBe('granted');
  });

  it('reports unsupported browsers without notification or worker support', () => {
    expect(reminderPermissionState(env({ hasNotification: false }))).toBe('unsupported');
    expect(reminderPermissionState(env({ hasServiceWorker: false }))).toBe('unsupported');
  });

  it('stays out of the native app, which has its own notifications', () => {
    expect(reminderPermissionState(env({ isNativeApp: true, permission: 'granted' }))).toBe('unsupported');
    expect(reminderPermissionState(env({ isNativeApp: true, isIOS: true }))).toBe('unsupported');
  });

  it('passes through default, granted, and denied', () => {
    expect(reminderPermissionState(env({ permission: 'default' }))).toBe('default');
    expect(reminderPermissionState(env({ permission: 'granted' }))).toBe('granted');
    expect(reminderPermissionState(env({ permission: 'denied' }))).toBe('denied');
  });
});

describe('buildDoseNotification', () => {
  const format = (time: string) => `@${time}`;

  it('returns nothing when no doses are due', () => {
    expect(buildDoseNotification([], '2026-11-07', format)).toBeNull();
  });

  it('names the medication for a single dose', () => {
    expect(buildDoseNotification([dose('Vitamin D', '08:00', 's1')], '2026-11-07', format)).toEqual({
      title: 'Time for Vitamin D',
      body: 'Vitamin D · @08:00',
      tag: 'dose-2026-11-07-s1',
      kind: 'dose',
    });
  });

  it('combines several doses into one notification sorted by time', () => {
    const result = buildDoseNotification(
      [dose('Magnesium', '09:00', 's2'), dose('Iron', '08:00', 's1')],
      '2026-11-07',
      format,
    );
    expect(result?.title).toBe('2 doses are due');
    expect(result?.body).toBe('Iron · @08:00\nMagnesium · @09:00');
    expect(result?.tag).toBe('dose-2026-11-07-s1-s2');
  });
});

describe('stripReminderOpenMarker', () => {
  it('detects a tapped reminder and removes only its marker', () => {
    expect(stripReminderOpenMarker('https://app.test/?tab=plans&from=reminder')).toBe('https://app.test/?tab=plans');
  });

  it('ignores normal visits', () => {
    expect(stripReminderOpenMarker('https://app.test/')).toBeNull();
    expect(stripReminderOpenMarker('https://app.test/?from=email')).toBeNull();
  });
});
