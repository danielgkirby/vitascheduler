import { useState } from 'react';
import { Camera, Loader2, Plus, Search, X } from 'lucide-react';
import ScanCamera from '@/components/onboarding/ScanCamera';
import { interpretLabel, readLabelText, type LabelDetails, type LabelReading } from '@/lib/medicationScan';
import { CATEGORY_CHIP_CLASSES } from '@/lib/categoryStyles';
import { CATEGORY_LABELS, type ReferenceItem } from '@/types';

type Phase =
  | { name: 'camera' }
  | { name: 'reading' }
  | { name: 'review'; reading: LabelReading; prepared: HTMLCanvasElement }
  | { name: 'error'; message: string };

interface MedicationScannerProps {
  references: ReferenceItem[];
  onClose: () => void;
  onAddReference: (reference: ReferenceItem, details: LabelDetails) => void;
  onUseText: (text: string) => void;
}

export default function MedicationScanner({ references, onClose, onAddReference, onUseText }: MedicationScannerProps) {
  const [phase, setPhase] = useState<Phase>({ name: 'camera' });

  async function handleCapture(image: HTMLCanvasElement) {
    setPhase({ name: 'reading' });
    try {
      const { text, prepared } = await readLabelText(image);
      if (!text.trim()) {
        setPhase({ name: 'error', message: 'We could not find any printed text. Try again with the label filling the frame.' });
        return;
      }
      setPhase({ name: 'review', reading: interpretLabel(text, references), prepared });
    } catch {
      setPhase({ name: 'error', message: 'Something went wrong while reading the label. Please try again.' });
    }
  }

  if (phase.name === 'camera') {
    return <ScanCamera onCapture={handleCapture} onClose={onClose} />;
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 text-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <p className="text-base font-semibold">Label scan</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        {phase.name === 'reading' && (
          <div className="animate-fade-up text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-600" aria-hidden="true" />
            <p className="mt-4 text-base font-medium text-slate-900">Reading the label</p>
            <p className="mt-1 text-sm text-slate-500">This usually takes a few seconds.</p>
          </div>
        )}

        {phase.name === 'error' && (
          <div className="animate-fade-up rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
            <p role="alert" className="text-sm text-rose-700">{phase.message}</p>
            <button type="button" onClick={() => setPhase({ name: 'camera' })} className="btn-primary mt-5 justify-center">
              <Camera className="h-4 w-4" aria-hidden="true" />
              Retake photo
            </button>
          </div>
        )}

        {phase.name === 'review' && (
          <>
            <ReviewCard
              reading={phase.reading}
              onAdd={(reference) => onAddReference(reference, phase.reading)}
              onSearchText={(text) => onUseText(text)}
              onRetake={() => setPhase({ name: 'camera' })}
            />
            {import.meta.env.DEV && (
              <details className="mt-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                <summary className="cursor-pointer font-semibold">Debug: OCR input and raw text</summary>
                <img src={phase.prepared.toDataURL('image/png')} alt="Preprocessed label" className="mt-3 w-full rounded-lg" />
                <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap">{phase.reading.text}</pre>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
}

interface ReviewCardProps {
  reading: LabelReading;
  onAdd: (reference: ReferenceItem) => void;
  onSearchText: (text: string) => void;
  onRetake: () => void;
}

function ReviewCard({ reading, onAdd, onSearchText, onRetake }: ReviewCardProps) {
  const { reference, dosage, pillCount, firstLine } = reading;

  if (!reference) {
    return (
      <div className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-base font-semibold text-slate-900">We could not match this label</p>
        <p className="mt-2 text-sm text-slate-600">
          {firstLine ? (
            <>
              We read <span className="font-medium text-slate-900">&ldquo;{firstLine}&rdquo;</span>, but it is not in our
              medication library yet.
            </>
          ) : (
            'The text was hard to read.'
          )}{' '}
          You can search for the name instead, or retake the photo.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {firstLine && (
            <button type="button" onClick={() => onSearchText(firstLine)} className="btn-primary justify-center">
              <Search className="h-4 w-4" aria-hidden="true" />
              Search for this name
            </button>
          )}
          <button type="button" onClick={onRetake} className="btn-secondary justify-center">
            Retake photo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-brand-700">We found</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{reference.name}</p>
      <span className={`mt-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${CATEGORY_CHIP_CLASSES[reference.category]}`}>
        {CATEGORY_LABELS[reference.category]}
      </span>

      <dl className="mt-5 space-y-3 text-sm">
        <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
          <dt className="text-slate-500">Strength on label</dt>
          <dd className="font-medium text-slate-900">{dosage ?? 'Not detected'}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
          <dt className="text-slate-500">Quantity on label</dt>
          <dd className="font-medium text-slate-900">{pillCount ? `${pillCount} pills` : 'Not detected'}</dd>
        </div>
        <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
          <dt className="text-slate-500">Typically used for</dt>
          <dd className="text-right text-slate-900">{reference.common_use}</dd>
        </div>
      </dl>

      <p className="mt-4 text-xs text-slate-500">
        Always compare this with the label on your bottle. Confirm with a pharmacist if anything differs.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => onAdd(reference)} className="btn-primary justify-center">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add to Cabinet
        </button>
        <button type="button" onClick={onRetake} className="btn-secondary justify-center">
          Retake photo
        </button>
      </div>
    </div>
  );
}
