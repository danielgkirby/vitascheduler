import { Capacitor } from '@capacitor/core';
import type { DailyDose } from '@/types';

/**
 * Where this device stands on showing system (lock-screen) dose reminders.
 * - unsupported:   the browser has no Notification or service worker support, or this is
 *                  the native iPhone app, which schedules its own local notifications
 *                  (see doseNotifications.ts) — showing web ones too would double up.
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
  /** Running inside the Capacitor native app rather than a browser. */
  isNativeApp?: boolean;
}

export const SERVICE_WORKER_URL = '/sw.js';
const NOTIFICATION_ICON = '/icons/icon-192.png';

export function reminderPermissionState(env: NotificationEnv): ReminderPermission {
  // The native app has its own notifications, so the web ones stay out of the way there.
  if (env.isNativeApp) return 'unsupported';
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
    isNativeApp: Capacitor.isNativePlatform(),
  };
}

function inNativeApp(): boolean {
  return typeof window !== 'undefined' && Capacitor.isNativePlatform();
}

export interface ReminderNotification {
  title: string;
  body: string;
  tag: string;
  /** 'dose' for real dose reminders; taps on those are counted. Test notifications leave it out. */
  kind?: 'dose';
}

/** The service worker adds ?from=reminder when a tapped dose reminder has to open a new window. */
const OPENED_FROM_PARAM = 'from';
const OPENED_FROM_VALUE = 'reminder';
const OPENED_MESSAGE = 'reminder-opened';

/** Returns the URL without the reminder marker if it has one, otherwise null. */
export function stripReminderOpenMarker(href: string): string | null {
  const url = new URL(href);
  if (url.searchParams.get(OPENED_FROM_PARAM) !== OPENED_FROM_VALUE) return null;
  url.searchParams.delete(OPENED_FROM_PARAM);
  return url.href;
}

/**
 * Calls onOpen when the user got here by tapping a dose reminder: either the app was
 * already open (the service worker sends a message) or it was opened fresh (URL marker).
 * Returns a cleanup function.
 */
export function listenForReminderOpens(onOpen: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const cleaned = stripReminderOpenMarker(window.location.href);
  if (cleaned) {
    window.history.replaceState(window.history.state, '', cleaned);
    onOpen();
  }
  if (!('serviceWorker' in navigator)) return () => {};
  const onMessage = (event: MessageEvent) => {
    if ((event.data as { type?: string } | null)?.type === OPENED_MESSAGE) onOpen();
  };
  navigator.serviceWorker.addEventListener('message', onMessage);
  return () => navigator.serviceWorker.removeEventListener('message', onMessage);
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
  return { title, body, tag, kind: 'dose' };
}

export function registerReminderServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || inNativeApp()) return;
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
  if (inNativeApp() || !('Notification' in window) || window.Notification.permission !== 'granted') return false;
  const options: NotificationOptions = {
    body: notification.body,
    tag: notification.tag,
    icon: NOTIFICATION_ICON,
    badge: NOTIFICATION_ICON,
    data: { url: '/', kind: notification.kind ?? null },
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
