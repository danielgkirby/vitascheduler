import { Check, Clock, Undo2, Utensils, X } from 'lucide-react';
import GuidanceNotes from '@/components/GuidanceNotes';
import { CATEGORY_LABELS, type DailyDose, type DoseStatus, type MedicationGuidance } from '@/types';
import { formatTimeOfDay } from '@/lib/dates';
import { CATEGORY_CHIP_CLASSES, CATEGORY_DOT_CLASSES } from '@/lib/categoryStyles';

const STATE_LABELS: Record<DailyDose['state'], string> = {
  missed: 'Missed',
  due: 'Due now',
  upcoming: 'Upcoming',
  logged: 'Logged',
};

interface DoseRowProps {
  dose: DailyDose;
  guidance: MedicationGuidance | undefined;
  busy: boolean;
  onRecord: (status: DoseStatus) => void;
  onUndo: () => void;
}

export default function DoseRow({ dose, guidance, busy, onRecord, onUndo }: DoseRowProps) {
  const { medication, schedule } = dose;
  const detail = [medication.dosage, medication.form].filter(Boolean).join(' · ');
  const isTaken = dose.status === 'taken';
  const isSkipped = dose.state === 'logged' && dose.status === 'skipped';
  const isPostponed = dose.state === 'logged' && dose.status === 'postponed';

  return (
    <li
      className={`animate-fade-up flex flex-col gap-4 rounded-xl border bg-white p-4 transition-colors duration-200 sm:flex-row sm:items-center sm:justify-between ${
        dose.state === 'due' ? 'border-amber-300 shadow-sm shadow-amber-100' : 'border-slate-200'
      }`}
    >
      <div className="flex min-w-0 items-start gap-4">
        <input
          type="checkbox"
          checked={isTaken}
          disabled={busy}
          onChange={(e) => (e.target.checked ? onRecord('taken') : onUndo())}
          aria-label={`Mark ${medication.name} as taken`}
          className="mt-3 h-5 w-5 shrink-0 cursor-pointer rounded border-slate-300 text-brand-600 transition-transform duration-150 focus:ring-2 focus:ring-brand-500/30 active:scale-90 disabled:cursor-not-allowed disabled:opacity-50"
        />

        <div
          className={`flex w-20 shrink-0 flex-col items-center rounded-lg px-2 py-2 text-center ${
            dose.state === 'due'
              ? 'bg-amber-100 text-amber-800'
              : dose.state === 'missed'
                ? 'bg-rose-100 text-rose-800'
                : 'bg-cyan-50 text-cyan-800'
          }`}
        >
          <span className="text-sm font-semibold">{formatTimeOfDay(dose.time)}</span>
          <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wide opacity-80">
            {STATE_LABELS[dose.state]}
          </span>
        </div>

        <div className="min-w-0">
          <p className={`truncate font-semibold ${isTaken ? 'text-slate-500 line-through decoration-slate-300' : 'text-slate-900'}`}>
            {medication.name}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${CATEGORY_CHIP_CLASSES[medication.category]}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${CATEGORY_DOT_CLASSES[medication.category]}`} aria-hidden="true" />
              {CATEGORY_LABELS[medication.category]}
            </span>
            {detail && <span className="text-sm text-slate-500">{detail}</span>}
          </div>
          {schedule.with_food && (
            <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
              Take with food
            </p>
          )}
          <GuidanceNotes medicationId={medication.id} guidance={guidance} />
        </div>
      </div>

      <div className="print:hidden flex shrink-0 items-center gap-2 sm:justify-end">
        {isTaken && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700">
            <Check className="h-4 w-4" aria-hidden="true" />
            Taken
          </span>
        )}
        {isSkipped && (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-600">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Skipped
            </span>
            <button type="button" onClick={onUndo} disabled={busy} className="btn-secondary !px-3 !py-2 text-xs">
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo
            </button>
          </>
        )}
        {isPostponed && (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1.5 text-sm font-medium text-teal-700">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Postponed
            </span>
            <button type="button" onClick={onUndo} disabled={busy} className="btn-secondary !px-3 !py-2 text-xs">
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo
            </button>
          </>
        )}
        {dose.state === 'due' && (
          <button
            type="button"
            onClick={() => onRecord('postponed')}
            disabled={busy}
            className="btn-secondary !px-3 !py-2 text-sm"
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            Postpone
          </button>
        )}
        {dose.state !== 'logged' && (
          <button
            type="button"
            onClick={() => onRecord('skipped')}
            disabled={busy}
            className="btn-secondary !px-3 !py-2 text-sm"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Skip
          </button>
        )}
      </div>
    </li>
  );
}
