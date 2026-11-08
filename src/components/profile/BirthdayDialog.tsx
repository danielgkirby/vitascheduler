import { useMemo, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '@/components/Modal';
import { saveBirthDate } from '@/lib/api';
import { ageOn, birthDateError, birthDateLimits, MAX_AGE } from '@/lib/birthday';

interface BirthdayDialogProps {
  currentBirthDate: string | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export default function BirthdayDialog({ currentBirthDate, onClose, onSaved }: BirthdayDialogProps) {
  const today = useMemo(() => new Date(), []);
  const limits = birthDateLimits(today);
  const [value, setValue] = useState(currentBirthDate ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Live age preview so people can spot a wrong year before saving.
  const previewAge = value && !birthDateError(value, today) ? ageOn(value, today) : null;

  async function save(next: string | null, message: string) {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await saveBirthDate(next);
      onSaved(message);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save your birthday. Please try again.');
      setSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const problem = birthDateError(value, today);
    if (problem) {
      setErrorMessage(problem);
      return;
    }
    await save(value, 'Your birthday has been saved.');
  }

  return (
    <Modal
      title="Birthday"
      description={`Used to show your age (up to ${MAX_AGE}). Only you can see it.`}
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <>
          {currentBirthDate && (
            <button type="button" onClick={() => save(null, 'Your birthday has been removed.')} disabled={submitting} className="btn-secondary justify-center sm:mr-auto">
              Remove
            </button>
          )}
          <button type="button" onClick={onClose} className="btn-secondary justify-center">
            Cancel
          </button>
          <button type="submit" form="birthday-form" disabled={submitting} className="btn-primary justify-center">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save birthday
          </button>
        </>
      }
    >
      <form id="birthday-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="birthday-input" className="label-base">
            Birthday
          </label>
          <input
            id="birthday-input"
            type="date"
            min={limits.min}
            max={limits.max}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setErrorMessage(null);
            }}
            className="input-base"
            autoFocus
          />
          <p className="mt-2 text-sm text-slate-500" aria-live="polite">
            {previewAge !== null ? `You're ${previewAge} ${previewAge === 1 ? 'year' : 'years'} old.` : ' '}
          </p>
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
