import GuidanceNotes from '@/components/GuidanceNotes';
import { CATEGORY_LABELS, type MedicationGuidance } from '@/types';
import { formatTimeOfDay } from '@/lib/dates';
import type { WeekDay, WeekDose, WeekDoseState } from '@/lib/week';

const STATE_STYLES: Record<WeekDoseState, { label: string; className: string }> = {
  taken: { label: 'Taken', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  skipped: { label: 'Skipped', className: 'bg-slate-100 text-slate-600 ring-slate-300' },
  postponed: { label: 'Postponed', className: 'bg-teal-50 text-teal-700 ring-teal-200' },
  missed: { label: 'Missed', className: 'bg-rose-50 text-rose-700 ring-rose-200' },
  due: { label: 'Due', className: 'bg-amber-50 text-amber-800 ring-amber-200' },
  upcoming: { label: 'Upcoming', className: 'bg-sky-50 text-sky-700 ring-sky-200' },
};

function DoseLine({ dose, guidance }: { dose: WeekDose; guidance: MedicationGuidance | undefined }) {
  const style = STATE_STYLES[dose.state];
  return (
    <li className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-2 ring-1 ring-inset ring-slate-200">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-slate-900">{dose.medication.name}</p>
        <p className="text-xs text-slate-500">
          {formatTimeOfDay(dose.time)} · {CATEGORY_LABELS[dose.medication.category]}
        </p>
        <GuidanceNotes medicationId={dose.medication.id} guidance={guidance} />
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${style.className}`}>
        {style.label}
      </span>
    </li>
  );
}

export default function WeekDayCard({
  day,
  guidance,
}: {
  day: WeekDay;
  guidance: Map<string, MedicationGuidance>;
}) {
  const weekdayLabel = day.date.toLocaleDateString([], { weekday: 'short' });
  const dayNumber = day.date.getDate();

  return (
    <li
      className={`animate-fade-up flex flex-col rounded-2xl border bg-slate-50/60 p-4 ${
        day.isToday ? 'border-brand-400 ring-4 ring-brand-500/10' : 'border-slate-200'
      }`}
    >
      <div className="mb-3 flex items-baseline justify-between">
        <p className={`text-sm font-semibold ${day.isToday ? 'text-brand-700' : 'text-slate-700'}`}>
          {weekdayLabel} <span className="font-normal text-slate-500">{dayNumber}</span>
        </p>
        {day.isToday && (
          <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-medium text-white">Today</span>
        )}
      </div>

      {day.doses.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-400">No doses</p>
      ) : (
        <ul className="space-y-2">
          {day.doses.map((dose) => (
            <DoseLine key={dose.key} dose={dose} guidance={guidance.get(dose.medication.id)} />
          ))}
        </ul>
      )}
    </li>
  );
}
