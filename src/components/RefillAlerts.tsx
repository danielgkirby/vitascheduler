import { BellRing } from 'lucide-react';
import { isRunningLow } from '@/lib/supply';
import type { Medication } from '@/types';

export default function RefillAlerts({ medications }: { medications: Medication[] }) {
  const low = medications.filter(isRunningLow);
  if (low.length === 0) return null;

  return (
    <section
      aria-label="Refill alerts"
      role="status"
      className="animate-fade-up rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:p-5"
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
        <BellRing className="h-4 w-4 text-rose-600" aria-hidden="true" />
        {low.length} {low.length === 1 ? 'item is' : 'items are'} running low
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {low.map((medication) => (
          <li
            key={medication.id}
            className="flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5 text-sm ring-1 ring-inset ring-rose-200"
          >
            <span className="truncate font-medium text-slate-900">{medication.name}</span>
            <span className="shrink-0 font-medium text-rose-700">
              {medication.pill_count} {medication.pill_count === 1 ? 'pill' : 'pills'} left
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
