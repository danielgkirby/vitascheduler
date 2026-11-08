import { useMemo, useState } from 'react';
import { Check, Info, Plus, Search } from 'lucide-react';
import { CATEGORY_LABELS, type Medication, type MedicationCategory, type ReferenceItem } from '@/types';
import { CATEGORY_CHIP_CLASSES, categoryFilterClasses, type CategoryFilter } from '@/lib/categoryStyles';

interface IdentifyViewProps {
  references: ReferenceItem[];
  medications: Medication[];
  onAddToCabinet: (item: ReferenceItem) => void;
}

const FILTERS: CategoryFilter[] = ['all', 'prescription', 'vitamin', 'mineral', 'supplement'];

export default function IdentifyView({ references, medications, onAddToCabinet }: IdentifyViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const cabinetNames = useMemo(
    () => new Set(medications.map((m) => m.name.trim().toLowerCase())),
    [medications],
  );

  const q = query.trim().toLowerCase();
  const results = references.filter(
    (item) =>
      (filter === 'all' || item.category === filter) &&
      (q === '' ||
        item.name.toLowerCase().includes(q) ||
        item.common_use.toLowerCase().includes(q)),
  );

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-brand-700">Reference library</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Identify</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Look up what a vitamin, mineral, or prescription is typically used for, then add it to your cabinet.
        </p>
      </header>

      <div className="flex gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
        <p>
          This library is general information, not a way to confirm a pill from its look. Check the label on your bottle
          and ask a pharmacist or clinician before making changes.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or use, e.g. blood pressure"
            aria-label="Search the reference library"
            className="input-base !pl-10"
          />
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0" role="group" aria-label="Filter by type">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/40 ${categoryFilterClasses(f, filter === f)}`}
            >
              {f === 'all' ? 'All' : CATEGORY_LABELS[f]}
            </button>
          ))}
        </div>
      </div>

      {results.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No references match your search.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {results.map((item) => {
            const inCabinet = cabinetNames.has(item.name.trim().toLowerCase());
            return (
              <li
                key={item.id}
                className="animate-fade-up flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-900">{item.name}</h2>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${CATEGORY_CHIP_CLASSES[item.category]}`}>
                    {CATEGORY_LABELS[item.category]}
                  </span>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="font-medium text-slate-500">Typically used for</dt>
                    <dd className="mt-0.5 text-slate-800">{item.common_use}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-500">Usual form</dt>
                    <dd className="mt-0.5 text-slate-800">{item.typical_form}</dd>
                  </div>
                  {item.notes && (
                    <div>
                      <dt className="font-medium text-slate-500">Good to know</dt>
                      <dd className="mt-0.5 text-slate-800">{item.notes}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-auto pt-5">
                  {inCabinet ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      In your cabinet
                    </span>
                  ) : (
                    <button type="button" onClick={() => onAddToCabinet(item)} className="btn-secondary">
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add to Cabinet
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
