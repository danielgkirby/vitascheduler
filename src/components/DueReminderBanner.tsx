import { BellRing, X } from 'lucide-react';
import { formatTimeOfDay } from '@/lib/dates';
import type { DailyDose } from '@/types';

interface DueReminderBannerProps {
  reminders: DailyDose[];
  onDismiss: (dose: DailyDose) => void;
}

export default function DueReminderBanner({ reminders, onDismiss }: DueReminderBannerProps) {
  if (reminders.length === 0) return null;

  return (
    <section
      aria-label="Dose reminders"
      role="alert"
      className="animate-fade-up print:hidden rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5"
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
        <BellRing className="h-4 w-4 text-amber-700" aria-hidden="true" />
        {reminders.length === 1 ? 'A dose is due now' : `${reminders.length} doses are due now`}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {reminders.map((dose) => (
          <li
            key={dose.key}
            className="flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5 text-sm ring-1 ring-inset ring-amber-200"
          >
            <span className="min-w-0 truncate">
              <span className="font-medium text-slate-900">{dose.medication.name}</span>
              <span className="text-slate-500"> · {formatTimeOfDay(dose.time)}</span>
            </span>
            <button
              type="button"
              onClick={() => onDismiss(dose)}
              aria-label={`Dismiss reminder for ${dose.medication.name}`}
              className="shrink-0 rounded-md p-1 text-slate-500 transition-colors duration-200 hover:bg-slate-100 hover:text-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
