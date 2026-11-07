import { createEmptySchedule } from '@/lib/doses';
import { useState, type FormEvent } from 'react';
import { Barcode, Loader2, Sparkles, Trash2 } from 'lucide-react';
import BarcodeScanner from '@/components/onboarding/BarcodeScanner';
import Modal from '@/components/Modal';
import ScheduleEditor from '@/components/ScheduleEditor';
import { FreeLimitError } from '@/lib/entitlements';
import { lookupProduct } from '@/lib/productLookup';
import { CATEGORY_LABELS, type Medication, type MedicationCategory, type MedicationInput, type ReferenceItem, type ScheduleInput } from '@/types';

interface MedicationFormModalProps {
  medication: Medication | null;
  prefill: ReferenceItem | null;
  onClose: () => void;
  onSave: (input: MedicationInput, schedules: ScheduleInput[], existing: Medication | null) => Promise<void>;
  onDelete?: (medication: Medication) => Promise<void>;
  onUpgrade?: () => void;
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as MedicationCategory[];

const inputClass = 'input-base';


function toScheduleInputs(medication: Medication | null): ScheduleInput[] {
  if (!medication) return [];
  return medication.medication_schedules
    .filter((s) => s.is_active)
    .sort((a, b) => a.time_of_day.localeCompare(b.time_of_day))
    .map((s) => ({
      id: s.id,
      time_of_day: s.time_of_day,
      days_of_week: [...s.days_of_week],
      with_food: s.with_food,
    }));
}

export default function MedicationFormModal({
  medication,
  prefill,
  onClose,
  onSave,
  onDelete,
  onUpgrade,
}: MedicationFormModalProps) {
  const isEditing = medication !== null;
  const [name, setName] = useState(medication?.name ?? prefill?.name ?? '');
  const [category, setCategory] = useState<MedicationCategory>(medication?.category ?? prefill?.category ?? 'supplement');
  const [dosage, setDosage] = useState(medication?.dosage ?? '');
  const [form, setForm] = useState(medication?.form ?? '');
  const [color, setColor] = useState(medication?.color ?? '');
  const [imprint, setImprint] = useState(medication?.imprint ?? '');
  const [pillCount, setPillCount] = useState(medication?.pill_count?.toString() ?? '');
  const [refillThreshold, setRefillThreshold] = useState(String(medication?.refill_threshold ?? 7));
  const [notes, setNotes] = useState(medication?.notes ?? prefill?.notes ?? '');
  const [schedules, setSchedules] = useState<ScheduleInput[]>(() => {
    const existing = toScheduleInputs(medication);
    return existing.length > 0 ? existing : [createEmptySchedule()];
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [scanningBarcode, setScanningBarcode] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const busy = saving || deleting || lookingUp;

  async function handleBarcodeDetected(code: string) {
    setScanningBarcode(false);
    setLookingUp(true);
    setScanNotice(null);
    try {
      const product = await lookupProduct(code);
      if (product) {
        setName(product.standardName ?? product.name);
        setScanNotice(`Found in ${product.source}. Check the name and details below.`);
      } else {
        setScanNotice('No product matched this barcode. Enter the name yourself.');
      }
    } catch (err) {
      setScanNotice(err instanceof Error ? err.message : 'Could not look up this barcode.');
    } finally {
      setLookingUp(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    setLimitReached(false);
    event.preventDefault();
    if (busy) return;

    if (name.trim().length === 0) {
      setErrorMessage('Please enter a name.');
      return;
    }
    if (schedules.some((s) => s.days_of_week.length === 0)) {
      setErrorMessage('Each dose time needs at least one day selected.');
      return;
    }

    const pillCountValue = pillCount.trim() === '' ? null : Number(pillCount);
    const thresholdValue = Number(refillThreshold);
    if (pillCountValue !== null && (!Number.isInteger(pillCountValue) || pillCountValue < 0)) {
      setErrorMessage('Pills on hand must be a whole number, or left empty.');
      return;
    }
    if (!Number.isInteger(thresholdValue) || thresholdValue < 0) {
      setErrorMessage('The refill alert level must be a whole number.');
      return;
    }

    const input: MedicationInput = {
      name: name.trim(),
      category,
      dosage: dosage.trim() || null,
      form: form.trim() || null,
      color: color.trim() || null,
      imprint: imprint.trim() || null,
      notes: notes.trim() || null,
      pill_count: pillCountValue,
      refill_threshold: thresholdValue,
    };

    setSaving(true);
    setErrorMessage(null);
    try {
      await onSave(input, schedules, medication);
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setLimitReached(err instanceof FreeLimitError);
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!medication || !onDelete) return;
    setDeleting(true);
    setErrorMessage(null);
    try {
      await onDelete(medication);
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not delete. Please try again.');
      setDeleting(false);
    }
  }

  const footer = confirmingDelete ? (
    <>
      <button type="button" onClick={() => setConfirmingDelete(false)} disabled={busy} className="btn-secondary">
        Keep it
      </button>
      <button type="button" onClick={handleDelete} disabled={busy} className="btn-danger">
        {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        Delete permanently
      </button>
    </>
  ) : (
    <>
      {isEditing && onDelete && (
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          disabled={busy}
          className="btn-secondary !text-rose-600 sm:mr-auto"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete
        </button>
      )}
      <button type="button" onClick={onClose} disabled={busy} className="btn-secondary">
        Cancel
      </button>
      <button type="submit" form="medication-form" disabled={busy} className="btn-primary">
        {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {isEditing ? 'Save changes' : 'Add to cabinet'}
      </button>
    </>
  );

  return (
    <Modal
      title={isEditing ? 'Edit medication' : 'Add Medication'}
      description={
        confirmingDelete
          ? 'Deleting removes this item, its schedule, and its dose history.'
          : 'Track a vitamin, mineral, supplement, or prescription.'
      }
      onClose={busy ? () => {} : onClose}
      footer={footer}
      maxWidthClass="max-w-2xl"
    >
      {scanningBarcode && (
        <BarcodeScanner onDetected={handleBarcodeDetected} onClose={() => setScanningBarcode(false)} />
      )}

      <form id="medication-form" onSubmit={handleSubmit} className="space-y-6">
        {!isEditing && (
          <div>
            <button
              type="button"
              onClick={() => setScanningBarcode(true)}
              disabled={busy}
              className="btn-secondary w-full justify-center disabled:cursor-not-allowed disabled:opacity-60"
            >
              {lookingUp ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Barcode className="h-4 w-4 text-brand-600" aria-hidden="true" />}
              Scan a barcode on the box
            </button>
            {scanNotice && (
              <p role="status" className="mt-2 text-sm text-slate-600">{scanNotice}</p>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="med-name" className="label-base">Name</label>
            <input
              id="med-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Vitamin D3"
              className={inputClass}
              maxLength={120}
              required
            />
          </div>

          <div>
            <label htmlFor="med-category" className="label-base">Type</label>
            <select
              id="med-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as MedicationCategory)}
              className={inputClass}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="med-dosage" className="label-base">Strength</label>
            <input
              id="med-dosage"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder="e.g. 1000 IU or 10 mg"
              className={inputClass}
              maxLength={60}
            />
          </div>

          <div>
            <label htmlFor="med-form" className="label-base">Form</label>
            <input
              id="med-form"
              value={form}
              onChange={(e) => setForm(e.target.value)}
              placeholder="e.g. Tablet, softgel"
              className={inputClass}
              maxLength={60}
            />
          </div>

          <div>
            <label htmlFor="med-color" className="label-base">Color and shape</label>
            <input
              id="med-color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="e.g. White oval"
              className={inputClass}
              maxLength={80}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="med-imprint" className="label-base">Imprint on the pill or label</label>
            <input
              id="med-imprint"
              value={imprint}
              onChange={(e) => setImprint(e.target.value)}
              placeholder="Letters or numbers printed on it"
              className={inputClass}
              maxLength={80}
            />
          </div>

          <div>
            <label htmlFor="med-pill-count" className="label-base">Pills on hand</label>
            <input
              id="med-pill-count"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={pillCount}
              onChange={(e) => setPillCount(e.target.value)}
              placeholder="Leave empty to skip tracking"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="med-refill-threshold" className="label-base">Alert me at or below</label>
            <input
              id="med-refill-threshold"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={refillThreshold}
              onChange={(e) => setRefillThreshold(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="med-notes" className="label-base">Notes</label>
            <textarea
              id="med-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Prescriber, refill date, or anything to remember"
              className={`${inputClass} resize-none`}
              maxLength={500}
            />
          </div>
        </div>

        <section aria-labelledby="schedule-heading">
          <h3 id="schedule-heading" className="mb-3 text-sm font-semibold text-slate-900">
            Dose schedule
          </h3>
          <ScheduleEditor schedules={schedules} onChange={setSchedules} />
        </section>

        {errorMessage && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMessage}
          </p>
        )}
        {errorMessage && limitReached && onUpgrade && (
          <button
            type="button"
            onClick={onUpgrade}
            className="btn-primary w-full"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Upgrade to Premium
          </button>
        )}
      </form>
    </Modal>
  );
}
