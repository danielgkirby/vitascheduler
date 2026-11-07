import { useEffect, useRef, useState } from 'react';
import type { DailyDose } from '@/types';

export type NotificationPermissionState = NotificationPermission | 'unsupported';

export interface DueAlert {
  key: string;
  name: string;
  time: string;
}

export function useDoseReminders(doses: DailyDose[]) {
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const [alerts, setAlerts] = useState<DueAlert[]>([]);
  const announced = useRef<Set<string>>(new Set());

  useEffect(() => {
    const newlyDue = doses.filter((dose) => dose.state === 'due' && !announced.current.has(dose.key));
    if (newlyDue.length === 0) return;

    newlyDue.forEach((dose) => announced.current.add(dose.key));
    setAlerts((prev) => [
      ...prev,
      ...newlyDue.map((dose) => ({
        key: dose.key,
        name: dose.medication.name,
        time: dose.time,
      })),
    ]);

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      newlyDue.forEach((dose) => {
        new Notification('VitaScheduler reminder', {
          body: `Time for ${dose.medication.name}`,
          tag: dose.key,
        });
      });
    }
  }, [doses]);

  async function requestPermission() {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    setPermission(result);
  }

  function dismissAlert(key: string) {
    setAlerts((prev) => prev.filter((alert) => alert.key !== key));
  }

  return { permission, requestPermission, alerts, dismissAlert };
}
