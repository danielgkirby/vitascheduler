import type { DailyDose } from '@/types';

/**
 * Where this device stands on showing system (lock-screen) dose reminders.
 * - unsupported:   the browser has no Notification or service worker support.
 * - needs-install: iPhone/iPad Safari only allows web notifications after
 *                  "Add to Home Screen" and opening the app from that icon.
 * - default:       supported, but the user hasn't been asked yet.
 * - granted / denied: the user's answer to the browser permission prompt.
 */
export type ReminderPermission = 'unsupported' | 'needs-install' | 'default' | 'granted' | 'denied';

export interface NotificationEnv {
  hasNotification: boolean;
  hasServiceWorker: boolean;
  permission?: NotificationPermission;
  isIOS: boolean;
  isStandalone: boolean;
}

export const SERVICE_WORKER_URL = '/sw.js';
const NOTIFICATION_ICON = '/icons/icon-192.png';

export function reminderPermissionState(env: NotificationEnv): ReminderPermission {
  // Check iOS first: outside the installed app Safari hides the Notification API entirely,
  // so "unsupported" would be misleading — installing the app fixes it.
  if (env.isIOS && !env.isStandalone) return 'needs-install';
  if (!env.hasNotification || !env.hasServiceWorker) return 'unsupported';
  return env.permission ?? 'default';
}

export function readNotificationEnv(): NotificationEnv {
  if (typeof window === 'undefined') {
    return { hasNotification: false, hasServiceWorker: false, isIOS: false, isStandalone: false };
  }
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isIOS = /iPad|iPhone|iPod/.test(nav.userAgent)
    // iPadOS reports itself as a Mac; touch support gives it away.
    || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
  const hasNotification = 'Notification' in window;
  return {
    hasNotification,
    hasServiceWorker: 'serviceWorker' in nav,
    permission: hasNotification ? window.Notification.permission : undefined,
    isIOS,
    isStandalone,
  };
}

export interface ReminderNotification {
  title: string;
  body: string;
  tag: string;
}

/** Turns the doses that just came due into one notification (one buzz, not one per pill). */
export function buildDoseNotification(
  doses: DailyDose[],
  dayKey: string,
  formatTime: (time: string) => string,
): ReminderNotification | null {
  if (doses.length === 0) return null;
  const sorted = [...doses].sort((a, b) => a.time.localeCompare(b.time) || a.medication.name.localeCompare(b.medication.name));
  const title = sorted.length === 1 ? `Time for ${sorted[0].medication.name}` : `${sorted.length} doses are due`;
  const body = sorted.map((dose) => `${dose.medication.name} · ${formatTime(dose.time)}`).join('\n');
  // Same tag => the OS replaces rather than stacks a duplicate if this batch is shown twice.
  const tag = `dose-${dayKey}-${sorted.map((dose) => dose.schedule.id).join('-')}`;
  return { title, body, tag };
}

export function registerReminderServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(SERVICE_WORKER_URL).catch(() => {
      // Reminders fall back to the in-app banner; nothing else depends on the worker.
    });
  });
}

/** Must be called from a click/tap — browsers ignore permission prompts that aren't user-initiated. */
export async function requestReminderPermission(): Promise<ReminderPermission> {
  if ('Notification' in window) {
    try {
      await window.Notification.requestPermission();
    } catch {
      // Older Safari only supports the callback form; treat a throw as "not answered".
    }
  }
  return reminderPermissionState(readNotificationEnv());
}

export async function showReminderNotification(notification: ReminderNotification): Promise<boolean> {
  if (!('Notification' in window) || window.Notification.permission !== 'granted') return false;
  const options: NotificationOptions = {
    body: notification.body,
    tag: notification.tag,
    icon: NOTIFICATION_ICON,
    badge: NOTIFICATION_ICON,
    data: { url: '/' },
  };
  try {
    // Prefer the service worker: Android Chrome throws on `new Notification()` and only
    // allows notifications shown through a worker registration.
    const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (registration) {
      await registration.showNotification(notification.title, options);
    } else {
      new window.Notification(notification.title, options);
    }
    return true;
  } catch {
    return false;
  }
}
