import { BellRing, X } from 'lucide-react';
import type { DueAlert } from '@/hooks/useDoseReminders';

interface ReminderBannerProps {
  alerts: DueAlert[];
  onDismiss: (key: string) => void;
}

export default function ReminderBanner({ alerts, onDismiss }: ReminderBannerProps) {
  if (alerts.length === 0) return null;

  return (
    <section aria-label="Dose reminders" className="space-y-2">
      {alerts.map((alert) => (
        <div
          key={alert.key}
          role="alert"
          className="animate-fade-up flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <BellRing className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <p className="flex-1 text-sm font-medium">
            Time for <span className="font-semibold">{alert.name}</span>
          </p>
          <button
            type="button"
            onClick={() => onDismiss(alert.key)}
            aria-label={`Dismiss reminder for ${alert.name}`}
            className="rounded-lg p-1.5 text-amber-700 transition-colors duration-200 hover:bg-amber-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </section>
  );
}
