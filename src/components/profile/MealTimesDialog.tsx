import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '@/components/Modal';
import { saveMealTimes, saveSleepTimes } from '@/lib/api';
import { MEAL_LABELS, mealTimeOptions, sleepTimeOptions } from '@/lib/mealTimes';
import type { MealKey, MealTimes, SleepTimes } from '@/types';

const MEALS: MealKey[] = ['breakfast', 'lunch', 'dinner'];

interface MealTimesDialogProps {
  current: MealTimes;
  mealsOptional: boolean;
  sleep: SleepTimes;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function toInputValue(time: string | null): string {
  return time ? time.slice(0, 5) : '';
}

export default function MealTimesDialog({ current, mealsOptional, sleep, onClose, onSaved }: MealTimesDialogProps) {
  const [values, setValues] = useState<Record<MealKey, string>>({
    breakfast: toInputValue(current.breakfast_time),
    lunch: toInputValue(current.lunch_time),
    dinner: toInputValue(current.dinner_time),
  });
  const [sleepValues, setSleepValues] = useState({
    wake: toInputValue(sleep.wake_time),
    bedtime: toInputValue(sleep.bedtime),
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const sleepOnly = mealsOptional && MEALS.every((meal) => !values[meal]);
    if (!sleepOnly && MEALS.some((meal) => !values[meal])) {
      setErrorMessage('Choose a time for breakfast, lunch, and dinner.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      if (!sleepOnly) {
        await saveMealTimes({
          breakfast_time: values.breakfast,
          lunch_time: values.lunch,
          dinner_time: values.dinner,
        });
      }
      await saveSleepTimes({
        wake_time: sleepValues.wake || null,
        bedtime: sleepValues.bedtime || null,
      });
      onSaved(sleepOnly ? 'Your sleep times have been saved.' : 'Your meal and sleep times have been saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save your meal times. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Meal times"
      description="New medications are suggested around these times. Existing schedules stay as they are."
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary justify-center">
            Cancel
          </button>
          <button type="submit" form="meal-times-form" disabled={submitting} className="btn-primary justify-center">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save meal times
          </button>
        </>
      }
    >
      <form id="meal-times-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {MEALS.map((meal) => (
          <div key={meal}>
            <label htmlFor={`meal-${meal}`} className="label-base">
              {MEAL_LABELS[meal]}
            </label>
            <select
              id={`meal-${meal}`}
              value={values[meal]}
              onChange={(e) => setValues((prev) => ({ ...prev, [meal]: e.target.value }))}
              className="input-base"
            >
              <option value="">Choose a time</option>
              {mealTimeOptions(meal).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        ))}
        <div className="border-t border-slate-200 pt-4">
          <p className="text-sm font-medium text-slate-700">Sleep (optional)</p>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sleep-wake" className="label-base">Wake-up time</label>
              <select
                id="sleep-wake"
                value={sleepValues.wake}
                onChange={(e) => setSleepValues((prev) => ({ ...prev, wake: e.target.value }))}
                className="input-base"
              >
                <option value="">Not set</option>
                {sleepTimeOptions('wake').map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sleep-bedtime" className="label-base">Bedtime</label>
              <select
                id="sleep-bedtime"
                value={sleepValues.bedtime}
                onChange={(e) => setSleepValues((prev) => ({ ...prev, bedtime: e.target.value }))}
                className="input-base"
              >
                <option value="">Not set</option>
                {sleepTimeOptions('bedtime').map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        {errorMessage && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMessage}
          </p>
        )}
      </form>
    </Modal>
  );
}
