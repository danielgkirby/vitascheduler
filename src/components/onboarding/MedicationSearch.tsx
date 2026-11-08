import ProductNameSuggestions from '@/components/ProductNameSuggestions';
import { useRef, useState } from 'react';
import { AlertTriangle, Barcode, Camera, Loader2, Mic, MicOff, Plus, Search } from 'lucide-react';
import BarcodeScanner from '@/components/onboarding/BarcodeScanner';
import MedicationScanner from '@/components/onboarding/MedicationScanner';
import { saveOnboardingItem } from '@/lib/api';
import { findCandidateInteractions } from '@/lib/guidance';
import { matchReferenceItems } from '@/lib/referenceSearch';
import { formatTimeOfDay } from '@/lib/dates';
import { planMedication } from '@/lib/placement';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { NO_LABEL_DETAILS, findReference, type LabelDetails } from '@/lib/medicationScan';
import { lookupProduct, normalizeBarcode, type ProductMatch } from '@/lib/productLookup';
import { CATEGORY_CHIP_CLASSES } from '@/lib/categoryStyles';
import {
  CATEGORY_LABELS,
  type InteractionPair,
  type MealClock,
  type Medication,
  type MedicationInput,
  type ReferenceItem,
  type TimingGuidance,
} from '@/types';

const DEFAULT_REFILL_THRESHOLD = 7;

interface MedicationSearchProps {
  onReview: (name: string, category: MedicationInput['category']) => void;
  references: ReferenceItem[];
  medications: Medication[];
  timing: TimingGuidance[];
  pairs: InteractionPair[];
  meals: MealClock | null;
  onAdded: () => Promise<void>;
  onFailure: (operation: 'save_supplement' | 'load_routine') => void;
}

function toMedicationInput(reference: ReferenceItem, details: LabelDetails): MedicationInput {
  return {
    name: reference.name,
    category: reference.category,
    dosage: details.dosage,
    form: reference.typical_form || null,
    color: null,
    imprint: null,
    notes: reference.notes,
    pill_count: details.pillCount,
    refill_threshold: DEFAULT_REFILL_THRESHOLD,
  };
}

export default function MedicationSearch({
  onReview,
  references,
  medications,
  timing,
  pairs,
  meals,
  onAdded,
  onFailure,
}: MedicationSearchProps) {
  const barcodeRequest = useRef(0);
  const requests = useRef(new Map<string, string>());
  const [query, setQuery] = useState('');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [pendingDetails, setPendingDetails] = useState<LabelDetails>(NO_LABEL_DETAILS);
  const [scanning, setScanning] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [barcodeResult, setBarcodeResult] = useState<{ code: string; product: ProductMatch | null } | null>(null);
  const [scanningBarcode, setScanningBarcode] = useState(false);

  const voice = useVoiceInput((text) => {
    setQuery(text);
    setConfirmingId(null);
  });

  const results = matchReferenceItems(references, query);
  const cabinetNames = new Set(medications.map((m) => m.name.trim().toLowerCase()));
  const barcodeCode = normalizeBarcode(query);
  const barcodeProduct = barcodeResult?.product ?? null;
  const barcodeReference = barcodeProduct
    ? findReference(barcodeProduct.standardName ?? barcodeProduct.name, references)
    : null;

  async function handleAdd(reference: ReferenceItem, details: LabelDetails = NO_LABEL_DETAILS) {
    if (addingId) return;

    const warnings = findCandidateInteractions(reference.name, medications, pairs);
    if (warnings.length > 0 && confirmingId !== reference.id) {
      setConfirmingId(reference.id);
      setPendingDetails(details);
      setNotice(null);
      return;
    }
    const detailsToSave = confirmingId === reference.id ? pendingDetails : details;

    setAddingId(reference.id);
    setErrorMessage(null);
    setNotice(null);
    let saved = false;
    try {
      const plan = planMedication(reference.name, medications, timing, pairs, meals);
      const requestId = requests.current.get(reference.id) ?? crypto.randomUUID();
      requests.current.set(reference.id, requestId);
      await saveOnboardingItem(requestId, toMedicationInput(reference, detailsToSave), plan.schedule);
      saved = true;
      await onAdded();
      requests.current.delete(reference.id);
      setQuery('');
      setConfirmingId(null);
      setPendingDetails(NO_LABEL_DETAILS);
      const when = formatTimeOfDay(plan.schedule.time_of_day);
      setNotice(`${reference.name} added at ${when}. ${plan.reason}`);
    } catch (err) {
      onFailure(saved ? 'load_routine' : 'save_supplement');
      setErrorMessage(err instanceof Error ? err.message : 'Could not add this medication. Please try again.');
    } finally {
      setAddingId(null);
    }
  }

  async function runBarcodeLookup(code: string) {
    const request = ++barcodeRequest.current;
    setLookingUp(true);
    setErrorMessage(null);
    setNotice(null);
    try {
      const product = await lookupProduct(code);
      if (request === barcodeRequest.current) setBarcodeResult({ code, product });
    } catch (err) {
      if (request === barcodeRequest.current) setErrorMessage(err instanceof Error ? err.message : 'Could not look up this barcode.');
    } finally {
      if (request === barcodeRequest.current) setLookingUp(false);
    }
  }

  function handleBarcodeDetected(code: string) {
    setScanningBarcode(false);
    setConfirmingId(null);
    setQuery(code);
    void runBarcodeLookup(code);
  }

  function handleScanAdd(reference: ReferenceItem, details: LabelDetails) {
    setScanning(false);
    setQuery(reference.name);
    handleAdd(reference, details);
  }

  function handleScanText(text: string) {
    setScanning(false);
    setConfirmingId(null);
    setQuery(text);
  }

  return (
    <div>
      <label htmlFor="medication-search" className="sr-only">Search medications</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id="medication-search"
          type="search"
          value={query}
          onChange={(e) => {
            barcodeRequest.current++;
            setLookingUp(false);
            setQuery(e.target.value);
            setConfirmingId(null);
            setBarcodeResult(null);
          }}
          placeholder="Search medications or vitamins, e.g. vitamin D"
          autoComplete="off"
          className="h-14 w-full rounded-2xl border border-slate-300 bg-white pl-12 pr-28 text-base text-slate-900 shadow-sm transition-shadow placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
        />
        {voice.supported && (
          <button
            type="button"
            onClick={voice.toggle}
            aria-label={voice.listening ? 'Stop voice search' : 'Search by voice'}
            aria-pressed={voice.listening}
            className={`absolute right-14 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl transition-all duration-200 ${
              voice.listening
                ? 'animate-pulse bg-rose-600 text-white'
                : 'bg-brand-50 text-brand-700 hover:bg-brand-100'
            }`}
          >
            {voice.listening ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
          </button>
        )}
        <button
          type="button"
          onClick={() => setScanning(true)}
          aria-label="Scan a medication label"
          className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl bg-brand-600 text-white transition-all duration-200 hover:bg-brand-700 active:scale-95"
        >
          <Camera className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <ProductNameSuggestions query={query} onChoose={onReview} />

      {scanning && (
        <MedicationScanner
          references={references}
          onClose={() => setScanning(false)}
          onAddReference={handleScanAdd}
          onUseText={handleScanText}
        />
      )}

      {scanningBarcode && (
        <BarcodeScanner onDetected={handleBarcodeDetected} onClose={() => setScanningBarcode(false)} />
      )}

      <button
        type="button"
        onClick={() => setScanningBarcode(true)}
        className="btn-secondary mt-3 w-full justify-center"
      >
        <Barcode className="h-4 w-4 text-brand-600" aria-hidden="true" />
        Scan a product barcode
      </button>

      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-slate-500">
        {voice.listening ? 'Listening. Say the name of the medication.' : voice.error ?? ''}
      </p>

      {errorMessage && (
        <p role="alert" className="alert-error mt-2">
          {errorMessage}
        </p>
      )}
      {notice && (
        <p role="status" className="alert-success mt-2">
          {notice}
        </p>
      )}

      {barcodeCode && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => runBarcodeLookup(barcodeCode)}
            disabled={lookingUp}
            className="btn-secondary w-full justify-center disabled:cursor-not-allowed disabled:opacity-60"
          >
            {lookingUp ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Barcode className="h-4 w-4 text-brand-600" aria-hidden="true" />}
            Look up barcode {barcodeCode}
          </button>

          {barcodeResult && barcodeResult.code === barcodeCode && (
            <div role="status" className="animate-fade-up mt-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              {barcodeProduct ? (
                <>
                  <p className="text-sm text-slate-500">Found in {barcodeProduct.source}</p>
                  <p className="mt-1 font-semibold text-slate-900">{barcodeProduct.name}</p>
                  {barcodeProduct.standardName && (
                    <p className="mt-1 text-sm text-slate-500">Standard name: {barcodeProduct.standardName}</p>
                  )}
                  {barcodeReference ? (
                    <button
                      type="button"
                      onClick={() => handleAdd(barcodeReference)}
                      disabled={addingId !== null}
                      className="btn-primary mt-4 justify-center disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add {barcodeReference.name} to cabinet
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onReview(barcodeProduct.name, barcodeProduct.source === 'FDA NDC' ? 'prescription' : 'supplement');
                      }}
                      className="btn-secondary mt-4 justify-center"
                    >
                      <Search className="h-4 w-4" aria-hidden="true" />
                      Review and add this product
                    </button>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-600">No product matched this barcode. Try searching by name.</p>
              )}
            </div>
          )}
        </div>
      )}

      {query.trim() !== '' && (
        <ul className="mt-4 space-y-3">
          {results.map((reference) => {
            const plan = planMedication(reference.name, medications, timing, pairs, meals);
            const warnings = findCandidateInteractions(reference.name, medications, pairs);
            const inCabinet = cabinetNames.has(reference.name.trim().toLowerCase());
            const confirming = confirmingId === reference.id;
            const adding = addingId === reference.id;

            return (
              <li
                key={reference.id}
                className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{reference.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${CATEGORY_CHIP_CLASSES[reference.category]}`}>
                        {CATEGORY_LABELS[reference.category]}
                      </span>
                      <span className="text-sm text-slate-500">{reference.common_use}</span>
                    </div>
                    <p className="mt-2 text-sm text-cyan-800">
                      Suggested: {plan.anchorLabel} at {formatTimeOfDay(plan.schedule.time_of_day)}
                      {plan.schedule.with_food ? ', with food' : ''}
                    </p>
                    <p className={`mt-1 text-xs ${plan.unresolved ? 'font-medium text-amber-800' : 'text-slate-500'}`}>
                      {plan.unresolved ? 'Conflict: ' : ''}
                      {plan.reason}
                    </p>
                  </div>

                  {inCabinet ? (
                    <span className="shrink-0 text-sm font-medium text-slate-500">In your cabinet</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAdd(reference)}
                      disabled={addingId !== null}
                      className="btn-primary shrink-0 justify-center disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {adding ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      )}
                      {confirming ? 'Add anyway' : 'Add'}
                    </button>
                  )}
                </div>

                {confirming && warnings.length > 0 && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      Check before adding
                    </p>
                    <ul className="mt-2 space-y-2 text-sm text-amber-900">
                      {warnings.map((warning) => (
                        <li key={`${warning.partner.id}-${warning.pair.term_a}-${warning.pair.term_b}`}>
                          <span className="font-medium">With {warning.partner.name}:</span> {warning.pair.summary}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(null)}
                      className="mt-3 text-sm font-medium text-amber-900 underline underline-offset-2"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </li>
            );
          })}

          {results.length === 0 && (
            <li className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-6 text-center text-sm text-slate-500">
              No matches for &ldquo;{query.trim()}&rdquo;. Try a shorter name or a different spelling.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
