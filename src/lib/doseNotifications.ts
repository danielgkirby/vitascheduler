import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema, type PendingLocalNotificationSchema } from '@capacitor/local-notifications';
import { fetchDoseLogsInRange, fetchMedications } from '@/lib/api';
import { localDateString } from '@/lib/dates';
import { DOSE_NOTIFICATION_KIND, planDoseNotifications } from '@/lib/doseNotificationPlan';

const TITLE = 'Dose reminder';
const BODY = 'Time for a scheduled dose.';
let work = Promise.resolve();

export function onIos(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
}

function owned(notification: PendingLocalNotificationSchema): boolean {
  return notification.extra?.kind === DOSE_NOTIFICATION_KIND;
}

async function clearPending(): Promise<void> {
  const { notifications } = await LocalNotifications.getPending();
  const ours = notifications.filter(owned);
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) });
}

function enqueue(task: () => Promise<void>): Promise<void> {
  const next = work.then(task);
  work = next.catch(() => undefined);
  return next;
}

export function clearDoseNotifications(): Promise<void> {
  if (!onIos()) return Promise.resolve();
  return enqueue(clearPending);
}

export function syncDoseNotifications(): Promise<void> {
  if (!onIos()) return Promise.resolve();
  return enqueue(async () => {
    const now = new Date();
    const lastDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6);
    const [medications, logs] = await Promise.all([
      fetchMedications(),
      fetchDoseLogsInRange(localDateString(now), localDateString(lastDay)),
    ]);
    const hasSchedule = medications.some((medication) => medication.medication_schedules.some((schedule) => schedule.is_active));
    if (!hasSchedule) {
      await clearPending();
      return;
    }

    let permission = await LocalNotifications.checkPermissions();
    if (permission.display === 'prompt' || permission.display === 'prompt-with-rationale') {
      permission = await LocalNotifications.requestPermissions();
    }
    if (permission.display !== 'granted') {
      await clearPending();
      return;
    }

    const desired = planDoseNotifications(medications, logs, new Date());
    const { notifications } = await LocalNotifications.getPending();
    const pending = notifications.filter(owned);
    const byId = new Map(desired.map((item) => [item.id, item]));
    const stale = pending.filter((item) => {
      const planned = byId.get(item.id);
      return !planned || item.extra?.key !== planned.key || item.extra?.at !== planned.at.toISOString();
    });
    if (stale.length) await LocalNotifications.cancel({ notifications: stale.map(({ id }) => ({ id })) });

    const currentIds = new Set(pending.filter((item) => !stale.includes(item)).map((item) => item.id));
    const missing: LocalNotificationSchema[] = desired
      .filter((item) => !currentIds.has(item.id))
      .map((item) => ({
        id: item.id,
        title: TITLE,
        body: BODY,
        schedule: { at: item.at },
        extra: { kind: DOSE_NOTIFICATION_KIND, key: item.key, at: item.at.toISOString() },
        foreground: false,
        sound: 'default',
      }));
    if (missing.length) await LocalNotifications.schedule({ notifications: missing });
  });
}
