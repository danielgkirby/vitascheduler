import { useMemo, useState } from 'react';
import { BellRing, Clock, Pill, Plus, Search, Utensils } from 'lucide-react';
import GuidanceNotes from '@/components/GuidanceNotes';
import InteractionSummary from '@/components/InteractionSummary';
import RefillAlerts from '@/components/RefillAlerts';
import type { Plan } from '@/lib/placement';
import { identifyReference } from '@/lib/guidance';
import { daysRemaining, isRunningLow } from '@/lib/supply';
import { CATEGORY_LABELS, type InteractionFinding, type Medication, type MedicationCategory, type MedicationGuidance, type ReferenceItem } from '@/types';
import { formatTimeOfDay, WEEKDAY_LABELS } from '@/lib/dates';

interface CabinetViewProps {
  medications: Medication[];
  references: ReferenceItem[];
  guidance: Map<string, MedicationGuidance>;
  findings: InteractionFinding[];
  sourceReview?: Plan;
  onAdd: () => void;
  onEdit: (medication: Medication) => void;
}

const FILTERS: ('all' | MedicationCategory)[] = ['all', 'prescription', 'vitamin', 'mineral', 'supplement', 'other'];

const CATEGORY_STYLES: Record<MedicationCategory, string> = {
  prescription: 'bg-sky-50 text-sky-700 ring-sky-200',
  vitamin: 'bg-amber-50 text-amber-700 ring-amber-200',
  mineral: 'bg-slate-100 text-slate-700 ring-slate-300',
  supplement: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  other: 'bg-zinc-100 text-zinc-700 ring-zinc-300',
};

export default function CabinetView({ medications, references, guidance, findings, sourceReview, onAdd, onEdit }: CabinetViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | MedicationCategory>('all');

  const q = query.trim().toLowerCase();
  const visible = medications.filter(
    (m) =>
      (filter === 'all' || m.category === filter) &&
      (q === '' || m.name.toLowerCase().includes(q) || (m.notes ?? '').toLowerCase().includes(q)),
  );

  const identified = useMemo(
    () => new Map(medications.map((m) => [m.id, identifyReference(m, references)])),
    [medications, references],
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-brand-700">Your collection</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">My Cabinet</h1>
          <p className="mt-1 text-sm text-slate-500">
            {medications.length} {medications.length === 1 ? 'item' : 'items'} tracked
          </p>
        </div>
        {medications.length > 0 && (
          <button type="button" onClick={onAdd} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add medication
          </button>
        )}
      </header>

      <InteractionSummary findings={findings} medicationCount={medications.length} />
      {sourceReview && <InteractionSummary findings={findings} medicationCount={medications.length} sourceReview={sourceReview} />}

      <RefillAlerts medications={medications} />

      {medications.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your cabinet"
              aria-label="Search your cabinet"
              className="input-base !pl-10"
            />
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Filter by type">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-200 ${
                  filter === f
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'border border-slate-300 bg-white text-slate-600 hover:border-slate-400'
                }`}
              >
                {f === 'all' ? 'All' : CATEGORY_LABELS[f]}
              </button>
            ))}
          </div>
        </div>
      )}

      {medications.length === 0 ? (
        <div className="animate-fade-up flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Pill className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Start your cabinet</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Add the vitamins, minerals, and prescriptions you take, then set the times you take them.
          </p>
          <button type="button" onClick={onAdd} className="btn-primary mt-6">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add your first medication
          </button>
        </div>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No items match your search or filter.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((medication) => (
            <MedicationCard
              key={medication.id}
              medication={medication}
              reference={identified.get(medication.id) ?? null}
              guidance={guidance.get(medication.id)}
              onEdit={() => onEdit(medication)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function describeDays(days: number[]): string {
  if (days.length === 7) return 'Every day';
  const weekdays = [1, 2, 3, 4, 5];
  if (days.length === 5 && weekdays.every((d) => days.includes(d))) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  return [...days].sort((a, b) => a - b).map((d) => WEEKDAY_LABELS[d]).join(', ');
}

function SupplyLine({ medication }: { medication: Medication }) {
  const low = isRunningLow(medication);
  const days = daysRemaining(medication);
  return (
    <p className={`mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium ${low ? 'text-rose-700' : 'text-slate-500'}`}>
      {low && <BellRing className="h-3.5 w-3.5" aria-hidden="true" />}
      {medication.pill_count} left
      {days !== null && ` · about ${days} ${days === 1 ? 'day' : 'days'}`}
    </p>
  );
}

function MedicationCard({
  medication,
  reference,
  guidance,
  onEdit,
}: {
  medication: Medication;
  reference: ReferenceItem | null;
  guidance: MedicationGuidance | undefined;
  onEdit: () => void;
}) {
  const schedules = medication.medication_schedules
    .filter((s) => s.is_active)
    .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day));
  const details = [medication.dosage, medication.form].filter(Boolean).join(' · ');

  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        className="group flex h-full w-full flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-slate-900 group-hover:text-brand-700">
              {medication.name}
            </p>
            {details && <p className="mt-0.5 truncate text-sm text-slate-500">{details}</p>}
            {medication.pill_count !== null && <SupplyLine medication={medication} />}
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${CATEGORY_STYLES[medication.category]}`}
          >
            {CATEGORY_LABELS[medication.category]}
          </span>
        </div>

        <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
          {schedules.length === 0 ? (
            <p className="text-sm text-slate-400">No dose times set</p>
          ) : (
            schedules.map((schedule) => (
              <div key={schedule.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                  <Clock className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  {formatTimeOfDay(schedule.time_of_day)}
                </span>
                <span className="flex items-center gap-2 text-slate-500">
                  {schedule.with_food && <Utensils className="h-3.5 w-3.5 text-emerald-600" aria-label="With food" />}
                  {describeDays(schedule.days_of_week)}
                </span>
              </div>
            ))
          )}
          <GuidanceNotes medicationId={medication.id} guidance={guidance} />
        </div>

        <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-xs">
          {reference ? (
            <>
              <p className="font-medium text-slate-700">Identified as {reference.name}</p>
              <p className="mt-0.5 line-clamp-2 text-slate-500">{reference.common_use}</p>
            </>
          ) : (
            <p className="text-slate-500">Not in the reference library. Check the label or ask a pharmacist.</p>
          )}
        </div>
      </button>
    </li>
  );
}
