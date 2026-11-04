import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '@/components/Modal';
import { saveWeight } from '@/lib/api';

interface WeightDialogProps {
  currentWeight: number | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const MAX_WEIGHT_LBS = 999.9;
// Up to 3 digits, optionally followed by one decimal place (e.g. "165" or "165.5").
const WEIGHT_PATTERN = /^\d{0,3}(\.\d?)?$/;

export default function WeightDialog({ currentWeight, onClose, onSaved }: WeightDialogProps) {
  const [value, setValue] = useState(currentWeight !== null ? String(currentWeight) : '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const weight = Number(value);
    if (!value.trim() || !Number.isFinite(weight) || weight <= 0 || weight > MAX_WEIGHT_LBS) {
      setErrorMessage(`Enter a weight between 0.1 and ${MAX_WEIGHT_LBS} pounds.`);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await saveWeight(Math.round(weight * 10) / 10);
      onSaved('Your weight has been saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save your weight. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Weight"
      description="Used to keep your health details current."
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary justify-center">
            Cancel
          </button>
          <button type="submit" form="weight-form" disabled={submitting} className="btn-primary justify-center">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save weight
          </button>
        </>
      }
    >
      <form id="weight-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="weight-input" className="label-base">
            Weight (lbs)
          </label>
          <input
            id="weight-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(e) => {
              if (WEIGHT_PATTERN.test(e.target.value)) setValue(e.target.value);
            }}
            placeholder="e.g. 165.5"
            className="input-base"
            autoFocus
          />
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
