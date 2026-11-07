import { SLOT_LABELS, findingKey } from '@/lib/guidance';
import type { InteractionFinding, MedicationGuidance } from '@/types';

interface GuidanceNotesProps {
  medicationId: string;
  guidance: MedicationGuidance | undefined;
}

const SEVERITY_TEXT: Record<InteractionFinding['pair']['severity'], string> = {
  major: 'text-rose-700',
  moderate: 'text-amber-700',
  minor: 'text-slate-600',
};

export default function GuidanceNotes({ medicationId, guidance }: GuidanceNotesProps) {
  if (!guidance) return null;
  const { timing, interactions } = guidance;
  if (!timing && interactions.length === 0) return null;

  return (
    <div className="mt-1.5 flex flex-col gap-1 text-xs">
      {timing && (
        <p className="text-slate-500">
          Suggested: {SLOT_LABELS[timing.time_slot]}
          {timing.with_food ? ', with food' : ''}
        </p>
      )}
      {interactions.map((finding) => {
        const other = finding.first.id === medicationId ? finding.second : finding.first;
        const severityLabel = finding.pair.severity.charAt(0).toUpperCase() + finding.pair.severity.slice(1);
        return (
          <div key={findingKey(finding)} className={`flex flex-col gap-1 font-medium ${SEVERITY_TEXT[finding.pair.severity]}`}>
            {finding.timingConflict && <p>Keep {finding.pair.separate_hours} hours apart from {other.name}</p>}
            <p>{severityLabel} interaction with {other.name}</p>
          </div>
        );
      })}
    </div>
  );
}
