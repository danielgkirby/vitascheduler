import { useId, useState } from 'react';
import { Loader2, Sunrise, Sun, Moon } from 'lucide-react';
import { saveMealTimes } from '@/lib/api';
import { MEAL_LABELS, NONE_MEAL_VALUE, mealTimeOptions } from '@/lib/mealTimes';
import type { MealKey, MealTimes } from '@/types';

const MEALS: { key: MealKey; icon: typeof Sunrise }[] = [
  { key: 'breakfast', icon: Sunrise },
  { key: 'lunch', icon: Sun },
  { key: 'dinner', icon: Moon },
];

interface MealTimeStepProps {
  canSkip: boolean;
  onSaved: () => void;
  onFailure: (operation: 'save_meals' | 'skip_meals') => void;
}

function toStoredTime(selection: string): string | null {
  return selection === NONE_MEAL_VALUE ? null : selection;
}

export default function MealTimeStep({ canSkip, onSaved, onFailure }: MealTimeStepProps) {
  const [selected, setSelected] = useState<Record<MealKey, string>>({ breakfast: '', lunch: '', dinner: '' });
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const idPrefix = useId();

  const complete = MEALS.every(({ key }) => selected[key] !== '');

  async function handleContinue(skip: boolean) {
    if ((!skip && !complete) || saving) return;
    setSaving(true);
    setErrorMessage(null);
    const times: MealTimes = {
      breakfast_time: toStoredTime(selected.breakfast),
      lunch_time: toStoredTime(selected.lunch),
      dinner_time: toStoredTime(selected.dinner),
    };
    try {
      await saveMealTimes(skip ? null : times);
      onSaved();
    } catch (err) {
      onFailure(skip ? 'skip_meals' : 'save_meals');
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setSaving(false);
    }
  }

  return (
    <section className="animate-fade-up">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Your daily routine</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">When do you eat?</h1>
      <p className="mt-3 text-base text-slate-600">
        Choose a typical time for each meal. We use these to place your medications around your day. Pick None for any
        meal you skip.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {MEALS.map(({ key, icon: Icon }) => {
          const fieldId = `${idPrefix}-${key}`;
          return (
            <div key={key} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <label htmlFor={fieldId} className="label-base mt-4">
                {/* Name the meal: the placeholder text disappears once a time is picked */}
                {MEAL_LABELS[key]} time
              </label>
              <select
                id={fieldId}
                value={selected[key]}
                onChange={(e) => setSelected((prev) => ({ ...prev, [key]: e.target.value }))}
                className="input-base"
              >
                <option value="">
                  {MEAL_LABELS[key]}
                </option>
                <option value={NONE_MEAL_VALUE}>None</option>
                {mealTimeOptions(key).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      {errorMessage && (
        <p role="alert" className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      <div className="mt-8 flex flex-wrap justify-end gap-3">
        {canSkip && (
          <button
            type="button"
            onClick={() => handleContinue(true)}
            disabled={saving}
            className="btn-secondary justify-center"
          >
            Skip meal times
          </button>
        )}
        <button
          type="button"
          onClick={() => handleContinue(false)}
          disabled={!complete || saving}
          className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Continue
        </button>
      </div>
    </section>
  );
}
