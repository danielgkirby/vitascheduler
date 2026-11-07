import { useEffect, useState } from 'react';
import { Bell, BellOff, Share, Smartphone } from 'lucide-react';
import {
  readNotificationEnv,
  reminderPermissionState,
  requestReminderPermission,
  showReminderNotification,
  type ReminderPermission,
} from '@/lib/notifications';
import { trackReminderEvent } from '@/lib/pilot';

function currentState(): ReminderPermission {
  return reminderPermissionState(readNotificationEnv());
}

export default function ReminderPermissionCard() {
  const [state, setState] = useState<ReminderPermission>(currentState);
  const [asking, setAsking] = useState(false);
  const [testResult, setTestResult] = useState<'sent' | 'failed' | null>(null);

  // The user may change the permission in browser settings and come back to the tab.
  useEffect(() => {
    const refresh = () => setState(currentState());
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const enable = async () => {
    setAsking(true);
    try {
      const next = await requestReminderPermission();
      setState(next);
      if (next === 'granted') trackReminderEvent('reminders_enabled');
    } finally {
      setAsking(false);
    }
  };

  const sendTest = async () => {
    const sent = await showReminderNotification({
      title: 'VitaScheduler reminders are on',
      body: 'You will get a notification like this when a dose is due.',
      tag: 'reminder-test',
    });
    setTestResult(sent ? 'sent' : 'failed');
  };

  if (state === 'unsupported') return null;

  if (state === 'granted') {
    return (
      <section aria-label="Phone reminders" className="animate-fade-up print:hidden flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm">
        <span className="flex items-center gap-2 text-slate-700">
          <Bell className="h-4 w-4 text-brand-600" aria-hidden="true" />
          Reminders are on for this device
        </span>
        <span className="flex items-center gap-3">
          {testResult === 'sent' && <span className="text-slate-500">Sent</span>}
          {testResult === 'failed' && <span className="text-rose-700">Could not send</span>}
          <button type="button" className="font-medium text-brand-700 hover:text-brand-800" onClick={sendTest}>
            Send a test
          </button>
        </span>
      </section>
    );
  }

  if (state === 'needs-install') {
    return (
      <section aria-label="Phone reminders" className="animate-fade-up print:hidden rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:p-5">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <Smartphone className="h-4 w-4 text-brand-600" aria-hidden="true" />
          Get dose reminders on your iPhone
        </div>
        <p className="mt-1.5 text-slate-600">
          Tap <Share className="inline h-4 w-4 align-text-bottom" aria-label="Share" /> then <strong>Add to Home Screen</strong>.
          Open VitaScheduler from your Home Screen to turn on reminders.
        </p>
      </section>
    );
  }

  if (state === 'denied') {
    return (
      <section aria-label="Phone reminders" className="animate-fade-up print:hidden rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:p-5">
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <BellOff className="h-4 w-4 text-slate-500" aria-hidden="true" />
          Notifications are blocked
        </div>
        <p className="mt-1.5 text-slate-600">
          To get dose reminders, allow notifications for this site in your browser or phone settings.
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Phone reminders" className="animate-fade-up print:hidden flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <div className="flex items-center gap-2 font-semibold text-slate-900">
          <Bell className="h-4 w-4 text-brand-600" aria-hidden="true" />
          Get reminders on this device
        </div>
        <p className="mt-1 text-slate-600">We will notify you when a dose is due while VitaScheduler is open.</p>
      </div>
      <button type="button" className="btn-primary shrink-0" onClick={enable} disabled={asking}>
        {asking ? 'Waiting…' : 'Turn on reminders'}
      </button>
    </section>
  );
}
