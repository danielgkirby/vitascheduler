import { SLOT_LABELS, findingKey } from '@/lib/guidance';
import type { InteractionFinding, MedicationGuidance } from '@/types';
import OfficialGuidance from '@/components/OfficialGuidance';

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

  return (
    <div className="mt-1.5 flex flex-col gap-1 text-xs">
      {guidance.prescribedDose && <p>Prescribed dose: {guidance.prescribedDose}</p>}
      <OfficialGuidance bundle={guidance.official} />
      {Boolean(guidance.explanations?.length) && <details><summary className="cursor-pointer font-medium">Why this time?</summary>{guidance.explanations?.map((text, i) => <p key={i}>{text}</p>)}</details>}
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
            <p>Unverified reference warning ({severityLabel}) with {other.name}; confirm against official sources.</p>
          </div>
        );
      })}
    </div>
  );
}
