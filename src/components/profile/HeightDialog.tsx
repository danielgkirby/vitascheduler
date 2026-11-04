import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '@/components/Modal';
import { saveHeight } from '@/lib/api';
import { splitHeight } from '@/lib/height';

interface HeightDialogProps {
  currentHeight: number | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const MAX_FEET = 9;

export default function HeightDialog({ currentHeight, onClose, onSaved }: HeightDialogProps) {
  const initial = currentHeight !== null ? splitHeight(currentHeight) : null;
  const [feet, setFeet] = useState(initial ? String(initial.feet) : '');
  const [inches, setInches] = useState(initial ? String(initial.inches) : '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const ft = feet.trim() ? Number(feet) : 0;
    const inch = inches.trim() ? Number(inches) : 0;
    const valid =
      (feet.trim() || inches.trim()) &&
      Number.isInteger(ft) && ft >= 0 && ft <= MAX_FEET &&
      Number.isFinite(inch) && inch >= 0 && inch < 12;
    const total = Math.round((ft * 12 + inch) * 10) / 10;
    if (!valid || total <= 0) {
      setErrorMessage('Enter your height in feet (0–9) and inches (0–11.9).');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await saveHeight(total);
      onSaved('Your height has been saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save your height. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Height"
      description="Used to keep your health details current."
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary justify-center">
            Cancel
          </button>
          <button type="submit" form="height-form" disabled={submitting} className="btn-primary justify-center">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save height
          </button>
        </>
      }
    >
      <form id="height-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="height-feet-input" className="label-base">
              Feet
            </label>
            <input
              id="height-feet-input"
              type="number"
              inputMode="numeric"
              min="0"
              max={MAX_FEET}
              step="1"
              value={feet}
              onChange={(e) => setFeet(e.target.value)}
              placeholder="e.g. 5"
              className="input-base"
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="height-inches-input" className="label-base">
              Inches
            </label>
            <input
              id="height-inches-input"
              type="number"
              inputMode="decimal"
              min="0"
              max="11.9"
              step="0.1"
              value={inches}
              onChange={(e) => setInches(e.target.value)}
              placeholder="e.g. 10"
              className="input-base"
            />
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
