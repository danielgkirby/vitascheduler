import ProductNameSuggestions from '@/components/ProductNameSuggestions';
import { createEmptySchedule } from '@/lib/doses';
import { useEffect, useState, type FormEvent } from 'react';
import { Barcode, Loader2, Sparkles, Trash2 } from 'lucide-react';
import BarcodeScanner from '@/components/onboarding/BarcodeScanner';
import Modal from '@/components/Modal';
import ScheduleEditor from '@/components/ScheduleEditor';
import ProductSearch from '@/components/ProductSearch';
import OfficialGuidance from '@/components/OfficialGuidance';
import type { IntelligenceContext } from '@/hooks/useIntelligence';
import { IntakeSchema, DEFAULT_PREFERENCES, type GuidanceBundle, type Identity, type Intake } from '@intelligence/schema';
import { checkConfirmedSchedule, planAffected } from '@/lib/planner';
import type { Notice } from '@intelligence/scheduler';
import { FreeLimitError } from '@/lib/entitlements';
import { lookupProduct } from '@/lib/productLookup';
import { CATEGORY_LABELS, type Medication, type MedicationCategory, type MedicationInput, type ReferenceItem, type ScheduleInput } from '@/types';

interface MedicationFormModalProps {
  medications?: Medication[];
  intelligence?: IntelligenceContext;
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
  medications = [],
  intelligence,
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

  const [sourceBusy, setSourceBusy] = useState(false);
  const initialBundle = medication?.catalog_key ? intelligence?.bundles.get(medication.catalog_key) ?? null : null;
  const [identity, setIdentity] = useState<Identity | null>(initialBundle?.identity ?? medication?.intake?.identity ?? null);
  const [bundle, setBundle] = useState<GuidanceBundle | null>(initialBundle);
  const advanced = Boolean(intelligence?.ready && (bundle || medication?.intake));
  const [prescribedDose, setPrescribedDose] = useState(medication?.intake?.prescribedDose ?? '');
  const [perDay, setPerDay] = useState(medication?.intake?.perDay ?? 0);
  const [days, setDays] = useState(medication?.intake?.daysOfWeek ?? [0, 1, 2, 3, 4, 5, 6]);
  const [fixedTimes, setFixedTimes] = useState(medication?.intake?.fixedTimes.join(', ') ?? '');
  const [instructions, setInstructions] = useState(medication?.intake?.instructions ?? '');
  const [confirmed, setConfirmed] = useState(medication?.intake?.confirmed ?? false);
  const [routine, setRoutine] = useState(intelligence?.preferences ?? DEFAULT_PREFERENCES);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  const [explanations, setExplanations] = useState<string[]>(medication?.intake?.explanations ?? []);
  useEffect(() => {
    if (initialBundle && !bundle && identity?.key === medication?.catalog_key) setBundle(initialBundle);
  }, [initialBundle, bundle, identity, medication?.catalog_key]);

  function intakeValue(): Intake {
    return IntakeSchema.parse({ prescribedDose, perDay, daysOfWeek: days, fixedTimes: fixedTimes.split(',').map((s) => s.trim()).filter(Boolean), instructions, confirmed, identity, explanations });
  }
  function generate() {
    try {
      const plan = planAffected(name, identity, intakeValue(), bundle, medications, intelligence?.bundles ?? new Map(), routine, medication?.id);
      setIssues(plan.issues); setNotices(plan.notices);
      if (!plan.ok) return;
      setExplanations(plan.explanations.candidate);
      setSchedules(plan.times.candidate.map((time) => ({ id: null, time_of_day: time, days_of_week: [...days], with_food: bundle?.source.scope === 'product' && bundle.status === 'validated' && Boolean(bundle.extraction?.facts.some((f) => f.kind === 'food' && f.value === 'with_food' && f.strength === 'required')) })));
      setErrorMessage(null);
    } catch { setErrorMessage('Enter and confirm your prescribed dose, frequency, and days before generating.'); }
  }

  const busy = saving || deleting || lookingUp;

  async function handleBarcodeDetected(code: string) {
    setScanningBarcode(false);
    setLookingUp(true);
    setScanNotice(null);
    try {
      const product = await lookupProduct(code);
      if (product) {
        setName(product.standardName ?? product.name);
        setIdentity(null);
        setBundle(null);
        setExplanations([]);
        setConfirmed(false);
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
    if (busy || sourceBusy) return;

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

    let schedulesToSave = schedules;
    if (advanced) {
      try {
        const intake = intakeValue();
        const scheduleCheck = checkConfirmedSchedule(intake, schedules);
        if (scheduleCheck.error) { setErrorMessage(scheduleCheck.error); return; }
        const plan = planAffected(name, identity, { ...intake, fixedTimes: scheduleCheck.times }, bundle, medications, intelligence?.bundles ?? new Map(), routine, medication?.id);
        setIssues(plan.issues); setNotices(plan.notices);
        if (!plan.ok) { setErrorMessage('Timing conflicts remain. Confirm the listed rules with your pharmacist or prescriber.'); return; }
        input.intake = { ...intake, sourceHash: bundle?.source.hash ?? null, explanations: ['Saved the clock times checked against your confirmed directions.', ...plan.explanations.candidate.slice(1)] };
        input.catalog_key = bundle?.identity.key ?? null;
        if (bundle?.status === 'validated' && bundle.source.scope === 'product' && bundle.extraction?.facts.some((f) => f.kind === 'food' && f.strength === 'required' && f.value === 'with_food')) {
          schedulesToSave = schedules.map((schedule) => ({ ...schedule, with_food: true }));
        }
      } catch { setErrorMessage('Enter and confirm your prescribed dose and frequency.'); return; }
    }

    setSaving(true);
    setErrorMessage(null);
    try {
      if (advanced) await intelligence?.savePreferences(routine);
      await onSave(input, schedulesToSave, medication);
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
      <button type="submit" form="medication-form" disabled={busy || sourceBusy} className="btn-primary">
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

        {intelligence?.ready && (
          <>
            <ProductSearch onBusyChange={setSourceBusy} onSelect={(item, guidance, prefillFields) => {
              setIdentity(item); setBundle(guidance); setExplanations([]); setConfirmed(false);
              if (item) { setName(item.name); setCategory(item.kind === 'medication' ? 'prescription' : 'supplement'); setForm(item.form ?? prefillFields?.form ?? ''); setDosage(item.strength ?? prefillFields?.strength ?? ''); }
            }} />
            {identity && <div className="rounded-xl bg-brand-50 p-4 text-sm"><p className="font-medium">Proposed match: {identity.name}</p><p className="text-xs">{[identity.rxcui && `RxCUI ${identity.rxcui}`, identity.ndc && `NDC ${identity.ndc}`, identity.setId && `SET ID ${identity.setId}`, identity.dsldId && `DSLD ${identity.dsldId}`].filter(Boolean).join(' · ')}</p><OfficialGuidance bundle={bundle} /></div>}
          </>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="med-name" className="label-base">Name</label>
            <input
              id="med-name"
              value={name}
              onChange={(e) => { setName(e.target.value); setIdentity(null); setBundle(null); setExplanations([]); setConfirmed(false); }}
              placeholder="e.g. Vitamin D3"
              className={inputClass}
              maxLength={120}
              required
            />
              <ProductNameSuggestions query={name} onChoose={(next, nextCategory) => { setName(next); setCategory(nextCategory); setIdentity(null); setBundle(null); setExplanations([]); setConfirmed(false); }} />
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
              readOnly={identity?.kind === 'medication'}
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
              readOnly={identity?.kind === 'medication' || Boolean(identity?.dsldId)}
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

        {advanced && <section className="space-y-4 rounded-xl border p-4">
          <h3 className="font-semibold">Your prescribed directions</h3>
          <label className="label-base" htmlFor="prescribed-dose">Dose per administration (from your prescription or product directions)</label>
          <input id="prescribed-dose" className="input-base" value={prescribedDose} onChange={(e) => { setPrescribedDose(e.target.value); setConfirmed(false); }} placeholder="For example: 1 tablet" maxLength={120} required />
          <label className="label-base" htmlFor="frequency">Doses on each selected day</label><select id="frequency" className="input-base" value={perDay} onChange={(e) => { setPerDay(Number(e.target.value)); setConfirmed(false); }} required><option value={0}>Choose your prescribed frequency</option>{[1,2,3,4,5,6,7,8].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          <div className="flex flex-wrap gap-2" aria-label="Prescribed weekdays">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d, index) => <button type="button" aria-pressed={days.includes(index)} key={d} className={days.includes(index) ? 'btn-primary' : 'btn-secondary'} onClick={() => { setDays(days.includes(index) ? days.filter((x) => x !== index) : [...days, index].sort()); setConfirmed(false); }}>{d}</button>)}</div>
          <label className="label-base" htmlFor="fixed-times">Fixed prescription times (comma-separated, 24-hour clock)</label><input id="fixed-times" className="input-base" value={fixedTimes} onChange={(e) => { setFixedTimes(e.target.value); setConfirmed(false); }} placeholder="08:00, 20:00 — leave blank if flexible" />
          <label className="label-base" htmlFor="prescribed-instructions">Fixed instructions from your prescriber</label><textarea id="prescribed-instructions" className="input-base" value={instructions} onChange={(e) => { setInstructions(e.target.value); setConfirmed(false); }} maxLength={1000} />
          <p className="text-xs text-slate-500">The app does not interpret free-text prescriptions. Enter any required clock times above; it will preserve them.</p>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />I confirmed the dose, frequency, days, and fixed times against my directions.</label>
          <details><summary className="cursor-pointer text-sm font-medium">Wake time, meals, and unavailable times</summary><div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs">Wake time<input type="time" className="input-base" value={routine.wake} onChange={(e) => setRoutine({ ...routine, wake: e.target.value })} /></label>
            <label className="text-xs">Bedtime<input type="time" className="input-base" value={routine.bedtime} onChange={(e) => setRoutine({ ...routine, bedtime: e.target.value })} /></label>
            <label className="text-xs sm:col-span-2">Approximate meals, comma-separated<input className="input-base" value={routine.meals.join(',')} onChange={(e) => setRoutine({ ...routine, meals: e.target.value.split(',') })} /></label>
            <label className="text-xs sm:col-span-2">Unavailable windows (HH:MM-HH:MM, comma-separated)<input className="input-base" value={routine.unavailable.map((u) => `${u.start}-${u.end}`).join(',')} onChange={(e) => setRoutine({ ...routine, unavailable: e.target.value ? e.target.value.split(',').map((s) => { const [start, end] = s.trim().split('-'); return { start: start ?? '', end: end ?? '' }; }) : [] })} /></label>
            <button type="button" className="btn-secondary" onClick={async () => { try { await intelligence?.savePreferences(routine); setErrorMessage(null); } catch { setErrorMessage('Could not save your routine. Check each time.'); } }}>Save private routine</button>
          </div></details>
          <button type="button" className="btn-primary" onClick={generate} disabled={sourceBusy}>Generate / regenerate this item’s schedule</button>
          {issues.length > 0 && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800"><p className="font-semibold">Unresolved timing rules</p><ul>{issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul></div>}
          {notices.map((notice, i) => <p key={i} className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900"><strong>{notice.kind.replace(/_/g, ' ')}: </strong>{notice.text}{notice.sourceUrl && <a className="ml-1 underline" href={notice.sourceUrl} target="_blank" rel="noreferrer">Source</a>}</p>)}
          {explanations.length > 0 && <div data-testid="schedule-explanation" className="text-xs"><p className="font-medium">Why this time?</p>{explanations.map((text, i) => <p key={i}>{text}</p>)}</div>}
        </section>}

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
