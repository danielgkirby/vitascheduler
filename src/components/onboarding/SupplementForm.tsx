import type { ProductMatch } from '@/lib/productLookup';
import ProductNameSuggestions from '@/components/ProductNameSuggestions';
import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import ScheduleEditor from '@/components/ScheduleEditor';
import { saveOnboardingItem } from '@/lib/api';
import { createEmptySchedule } from '@/lib/doses';
import { planMedication } from '@/lib/placement';
import { matchReferenceItems } from '@/lib/referenceSearch';
import type { InteractionPair, MealClock, Medication, ReferenceItem, TimingGuidance } from '@/types';

interface SupplementFormProps {
  onReview: (name: string, product?: ProductMatch) => void;
  references: ReferenceItem[];
  medications: Medication[];
  timing: TimingGuidance[];
  pairs: InteractionPair[];
  meals: MealClock | null;
  onAdded: () => Promise<void>;
  onFailure: (operation: 'save_supplement' | 'load_routine') => void;
}

const MAX_NAME_LENGTH = 100;

export default function SupplementForm({ onReview, references, medications, timing, pairs, meals, onAdded, onFailure }: SupplementFormProps) {
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<{ name: string; reference: ReferenceItem | null } | null>(null);
  const [schedule, setSchedule] = useState(createEmptySchedule);
  const [requestId] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const results = matchReferenceItems(references.filter(({ category }) => category !== 'prescription'), query);

  function select(name: string, reference: ReferenceItem | null) {
    setSelection({ name, reference });
    setSchedule(planMedication(name, medications, timing, pairs, meals).schedule);
    setError(null);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !selection || !schedule.time_of_day || schedule.days_of_week.length === 0) return;
    setSaving(true);
    setError(null);
    let saved = false;
    try {
      const { name, reference } = selection;
      await saveOnboardingItem(requestId, {
        name,
        category: reference?.category ?? 'supplement',
        dosage: null,
        form: reference?.typical_form || null,
        color: null,
        imprint: null,
        notes: reference?.notes ?? null,
        pill_count: null,
        refill_threshold: 7,
      }, schedule);
      saved = true;
      await onAdded();
    } catch (err) {
      onFailure(saved ? 'load_routine' : 'save_supplement');
      setError(err instanceof Error ? err.message : 'Could not save your routine. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSave}>
      <fieldset disabled={saving} className="space-y-4">
        {selection ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-900">{selection.name}</h2>
              <button type="button" className="btn-secondary" onClick={() => setSelection(null)}>Change supplement</button>
            </div>
<button type="button" className="btn-secondary" onClick={() => onReview(selection.name)}>Review product label and directions</button>
            <p className="text-sm text-slate-600">Confirm or change the time and days you take it.</p>
            <ScheduleEditor single schedules={[schedule]} onChange={([next]) => setSchedule(next)} />
            <button type="submit" className="btn-primary" disabled={saving || !schedule.time_of_day || schedule.days_of_week.length === 0}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Save supplement and schedule
            </button>
          </>
        ) : (
          <>
            <div>
              <label htmlFor="supplement-search" className="label-base">Search supplements or enter a custom name</label>
              <input
                id="supplement-search"
                type="search"
                className="input-base"
                value={query}
                maxLength={MAX_NAME_LENGTH}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="e.g. Vitamin D"
                autoComplete="off"
              />
            </div>
            <ProductNameSuggestions query={selection ? '' : query} supplementsOnly onChoose={(name, _category, match) => onReview(name, match?.identity ? { name, source: 'NIH DSLD', standardName: null, identity: match.identity } : undefined)} />
            {query.trim() && (
              <ul className="space-y-2">
                {results.map((reference) => (
                  <li key={reference.id}>
                    <button type="button" className="btn-secondary w-full justify-start text-left" onClick={() => select(reference.name, reference)}>
                      {reference.name}
                    </button>
                  </li>
                ))}
                <li>
                  <button type="button" className="btn-secondary w-full justify-start text-left" onClick={() => select(query.trim(), null)}>
                    Use custom name “{query.trim()}”
                  </button>
                </li>
              </ul>
            )}
          </>
        )}
      </fieldset>
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
    </form>
  );
}
