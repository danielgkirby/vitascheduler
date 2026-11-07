import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Pill, RefreshCw } from 'lucide-react';
import MedicationSearch from '@/components/onboarding/MedicationSearch';
import { completeOnboarding, fetchInteractionPairs, fetchMedications, fetchReferenceItems, fetchTimingGuidance } from '@/lib/api';
import { formatTimeOfDay } from '@/lib/dates';
import { CATEGORY_LABELS, type InteractionPair, type Medication, type ReferenceItem, type TimingGuidance } from '@/types';

interface SetupData {
  references: ReferenceItem[];
  timing: TimingGuidance[];
  pairs: InteractionPair[];
  medications: Medication[];
}

interface MedicationsStepProps {
  onFinish: () => void;
}

function scheduleLabel(medication: Medication): string {
  const times = medication.medication_schedules
    .filter((s) => s.is_active)
    .map((s) => formatTimeOfDay(s.time_of_day));
  return times.length > 0 ? times.join(', ') : 'Not scheduled';
}

export default function MedicationsStep({ onFinish }: MedicationsStepProps) {
  const [data, setData] = useState<SetupData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [references, timing, pairs, medications] = await Promise.all([
        fetchReferenceItems().catch(() => []),
        fetchTimingGuidance().catch(() => []),
        fetchInteractionPairs().catch(() => []),
        fetchMedications(),
      ]);
      setData({ references, timing, pairs, medications });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load the medication list.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const refreshCabinet = useCallback(async () => {
    const medications = await fetchMedications();
    setData((prev) => (prev ? { ...prev, medications } : prev));
  }, []);

  async function handleFinish() {
    if (finishing) return;
    setFinishing(true);
    setFinishError(null);
    try {
      await completeOnboarding();
      onFinish();
    } catch (err) {
      setFinishError(err instanceof Error ? err.message : 'Could not finish setup. Please try again.');
      setFinishing(false);
    }
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p role="alert" className="text-sm text-rose-700">{loadError}</p>
        <button type="button" onClick={loadAll} className="btn-primary mt-4 justify-center">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-label="Loading" />
      </div>
    );
  }

  return (
    <section className="animate-fade-up">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Almost there</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Add your medications</h1>
      <p className="mt-3 text-base text-slate-600">
        Search for everything you take, confirm your prescribed directions, and review source-supported timing.
        You can edit doses and regenerate an item’s schedule later in My Cabinet.
      </p>

      <div className="mt-8">
        <MedicationSearch
          references={data.references}
          medications={data.medications}
          timing={data.timing}
          pairs={data.pairs}
          onAdded={refreshCabinet}
        />
      </div>

      <div className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Your cabinet</h2>
          <p className="text-sm text-slate-500">
            {data.medications.length} {data.medications.length === 1 ? 'item' : 'items'}
          </p>
        </div>

        {data.medications.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <Pill className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-3 text-sm text-slate-500">Nothing added yet. Search above to add your first item.</p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {data.medications.map((medication) => (
              <li key={medication.id} className="flex items-center justify-between gap-4 px-5 py-4 animate-fade-up">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{medication.name}</p>
                  <p className="text-sm text-slate-500">{CATEGORY_LABELS[medication.category]}</p>
                </div>
                <p className="shrink-0 text-sm font-medium text-brand-700">{scheduleLabel(medication)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {finishError && (
        <p role="alert" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {finishError}
        </p>
      )}

      <div className="mt-10 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          Pharmacist review is still recommended before changing your routine.
        </p>
        <button
          type="button"
          onClick={handleFinish}
          disabled={finishing}
          className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-50"
        >
          {finishing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Finish setup
        </button>
      </div>
    </section>
  );
}
