import { useCallback, useEffect, useRef, useState } from 'react';
import { formatTimeOfDay } from '@/lib/dates';
import { buildDoseNotification, showReminderNotification } from '@/lib/notifications';
import { trackReminderEvent } from '@/lib/pilot';
import type { DailyDose } from '@/types';

function playReminderTone(): void {
  try {
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.45);
    oscillator.onended = () => void ctx.close();
  } catch {
    // Browsers may block audio until the user interacts; the visual reminder still shows.
  }
}

const STORAGE_KEY = 'vita-announced-reminders';

function loadAnnounced(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveAnnounced(keys: Set<string>): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...keys]));
  } catch {
    // Storage can be unavailable (private mode); duplicates are then limited to this page session.
  }
}

export function reminderKey(dose: DailyDose, dayKey: string): string {
  return `${dose.schedule.id}-${dayKey}`;
}

export function useDoseReminders(dueDoses: DailyDose[], dayKey: string) {
  const announced = useRef<Set<string>>(loadAnnounced());
  const [pending, setPending] = useState<DailyDose[]>([]);

  useEffect(() => {
    const fresh = dueDoses.filter((dose) => !announced.current.has(reminderKey(dose, dayKey)));
    if (fresh.length === 0) return;
    fresh.forEach((dose) => announced.current.add(reminderKey(dose, dayKey)));
    saveAnnounced(announced.current);
    setPending((current) => [...current, ...fresh]);
    playReminderTone();
    // Also show a system notification (lock screen / notification shade) when the user has
    // allowed it. It silently does nothing otherwise; the in-app banner still appears.
    const notification = buildDoseNotification(fresh, dayKey, formatTimeOfDay);
    if (notification) {
      void showReminderNotification(notification).then((shown) => {
        if (shown) trackReminderEvent('reminder_shown');
      });
    }
  }, [dueDoses, dayKey]);

  const dismiss = useCallback((dose: DailyDose) => {
    const key = reminderKey(dose, dayKey);
    setPending((current) => current.filter((item) => reminderKey(item, dayKey) !== key));
  }, [dayKey]);

  const stillDue = new Set(dueDoses.map((dose) => reminderKey(dose, dayKey)));
  const visible = pending.filter((dose) => stillDue.has(reminderKey(dose, dayKey)));

  return { pending: visible, dismiss };
}
