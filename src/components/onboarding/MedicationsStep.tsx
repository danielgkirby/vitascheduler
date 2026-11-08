import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Pill, Plus, RefreshCw } from 'lucide-react';
import MedicationFormModal from '@/components/MedicationFormModal';
import MedicationSearch from '@/components/onboarding/MedicationSearch';
import SupplementForm from '@/components/onboarding/SupplementForm';
import {
  completeOnboarding,
  fetchInteractionPairs,
  fetchMedications,
  fetchProfile,
  fetchReferenceItems,
  fetchTimingGuidance,
  saveMedication,
} from '@/lib/api';
import { formatTimeOfDay, WEEKDAY_LABELS } from '@/lib/dates';
import { syncDoseNotifications } from '@/lib/doseNotifications';
import { isUsableSchedule } from '@/lib/doses';
import { mealStepDone, toMealClock } from '@/lib/mealTimes';
import { trackAccountEvent, type PilotOperation } from '@/lib/pilot';
import { CATEGORY_CHIP_CLASSES } from '@/lib/categoryStyles';
import {
  CATEGORY_LABELS,
  type InteractionPair,
  type MealClock,
  type Medication,
  type MedicationCategory,
  type ReferenceItem,
  type TimingGuidance,
} from '@/types';

interface SetupData {
  references: ReferenceItem[];
  timing: TimingGuidance[];
  pairs: InteractionPair[];
  medications: Medication[];
  meals: MealClock | null;
}

interface MedicationsStepProps {
  isPilot: boolean;
  userId: string;
  onBack: () => void;
  onFinish: () => void;
}

function scheduleLabel(medication: Medication): string {
  const times = medication.medication_schedules
    .filter(isUsableSchedule)
    .map((s) => {
      const days = s.days_of_week.length === 7 ? 'Every day' : s.days_of_week.map((day) => WEEKDAY_LABELS[day]).join(', ');
      return `${formatTimeOfDay(s.time_of_day)} · ${days}`;
    });
  return times.length > 0 ? times.join(', ') : 'Not scheduled';
}

export default function MedicationsStep({ isPilot, userId, onBack, onFinish }: MedicationsStepProps) {
  const [data, setData] = useState<SetupData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  // Product picked from the name suggestions, used to pre-fill the add form
  const [productCategory, setProductCategory] = useState<MedicationCategory>('supplement');
  const [productName, setProductName] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const onFailure = useCallback((operation: PilotOperation) => {
    trackAccountEvent(userId, { event: 'operation_failed', operation });
  }, [userId]);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [references, timing, pairs, medications, profile] = await Promise.all([
        fetchReferenceItems(),
        fetchTimingGuidance(),
        fetchInteractionPairs(),
        fetchMedications(),
        fetchProfile(),
      ]);
      const meals = profile ? toMealClock(profile) : null;
      if (!profile || !mealStepDone(profile)) {
        throw new Error('Set your meal times before adding medications.');
      }
      setData({ references, timing, pairs, medications, meals });
    } catch (err) {
      onFailure('load_routine');
      setLoadError(err instanceof Error ? err.message : 'Could not load the medication list.');
    }
  }, [onFailure]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // iPhone app: schedule local dose notifications as soon as onboarding has a usable schedule (PR #8).
  useEffect(() => {
    if (!data?.medications.some((item) => item.medication_schedules.some(isUsableSchedule))) return;
    void syncDoseNotifications().catch((error) => console.warn('Could not update dose notifications', error));
  }, [data?.medications]);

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
      onFailure('complete_onboarding');
      setFinishError(err instanceof Error ? err.message : 'Could not finish setup. Please try again.');
      setFinishing(false);
    }
  }

  if (loadError) {
    return (
      <div className="card-surface text-center">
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

  const canFinish = data.medications.some((item) => item.name.trim() && item.medication_schedules.some(isUsableSchedule));

  return (
    <section className="animate-fade-up">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Almost there</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
        {isPilot ? 'Set up your supplement routine' : 'Add your medications'}
      </h1>
      <p className="mt-3 text-base text-slate-600">
        {isPilot
          ? 'Start with one supplement and confirm when you take it. You can add more later in My Cabinet.'
          : 'Search for everything you take. Each item is placed at a suitable time of day and checked against the rest of your cabinet. You can edit doses and schedules later in My Cabinet.'}
      </p>

      {isPilot ? (
        !canFinish && (
          <div className="mt-8">
            <SupplementForm {...data} onAdded={refreshCabinet} onFailure={onFailure} />
          </div>
        )
      ) : (
        // Shown even without meal times: placement then uses default times of day.
        <div className="mt-8">
          <MedicationSearch
            {...data}
            meals={data.meals}
            onReview={(name, category) => { setProductCategory(category); setProductName(name); setFormOpen(true); }}
            onAdded={refreshCabinet}
            onFailure={onFailure}
          />
        </div>
      )}

      <div className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="text-lg font-semibold text-slate-900">Your cabinet</h2>
            <p className="text-sm text-slate-500">
              {data.medications.length} {data.medications.length === 1 ? 'item' : 'items'}
            </p>
          </div>
          {!isPilot && data.medications.length > 0 && (
            <button type="button" onClick={() => { setProductName(null); setFormOpen(true); }} className="btn-secondary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Medications
            </button>
          )}
        </div>

        {data.medications.length === 0 ? (
          <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <Pill className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-3 text-sm text-slate-500">Nothing added yet. Search above to add your first item.</p>
            {!isPilot && (
              <button type="button" onClick={() => { setProductName(null); setFormOpen(true); }} className="btn-secondary mt-5">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Medications
              </button>
            )}
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {data.medications.map((medication) => (
              <li key={medication.id} className="animate-fade-up flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{medication.name}</p>
                  <span className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${CATEGORY_CHIP_CLASSES[medication.category]}`}>
                    {CATEGORY_LABELS[medication.category]}
                  </span>
                </div>
                <p className="shrink-0 text-sm font-medium text-cyan-800">{scheduleLabel(medication)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {formOpen && (
        <MedicationFormModal
          medication={null}
          prefill={productName ? { id: 'lookup', name: productName, category: productCategory, common_use: '', typical_form: '', notes: null } : null}
          onClose={() => setFormOpen(false)}
          onSave={async (input, schedules) => {
            await saveMedication(input, schedules, null);
            await refreshCabinet();
          }}
        />
      )}

      {finishError && (
        <p role="alert" className="alert-error mt-6">
          {finishError}
        </p>
      )}

      <p className="mt-10 flex items-center gap-2 text-sm text-slate-500">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
        Pharmacist review is still recommended before changing your routine.
      </p>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" onClick={onBack} disabled={finishing} className="btn-secondary justify-center">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </button>
        <button
          type="button"
          onClick={handleFinish}
          disabled={!canFinish || finishing}
          className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-50"
        >
          {finishing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Finish setup
        </button>
      </div>
    </section>
  );
}
