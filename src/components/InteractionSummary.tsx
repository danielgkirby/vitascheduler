import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { findingKey } from '@/lib/guidance';
import type { InteractionFinding, InteractionSeverity } from '@/types';

interface InteractionSummaryProps {
  findings: InteractionFinding[];
  medicationCount: number;
}

const SEVERITY_BADGE: Record<InteractionSeverity, string> = {
  major: 'bg-rose-100 text-rose-800 ring-rose-200',
  moderate: 'bg-amber-100 text-amber-800 ring-amber-200',
  minor: 'bg-slate-100 text-slate-700 ring-slate-300',
};

export default function InteractionSummary({ findings, medicationCount }: InteractionSummaryProps) {
  if (medicationCount < 2) return null;

  if (findings.length === 0) {
    return (
      <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
        <p>No known interactions among your items. Confirm any new combination with a pharmacist.</p>
      </div>
    );
  }

  return (
    <section aria-label="Interaction check" className="animate-fade-up rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
        <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
        {findings.length} possible {findings.length === 1 ? 'interaction' : 'interactions'} to review
      </div>
      <ul className="mt-4 space-y-3">
        {findings.map((finding) => (
          <li key={findingKey(finding)} className="rounded-xl bg-white p-3.5 ring-1 ring-inset ring-amber-200">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-slate-900">
                {finding.first.name} + {finding.second.name}
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${SEVERITY_BADGE[finding.pair.severity]}`}
              >
                {finding.pair.severity}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-700">{finding.pair.summary}</p>
            {finding.timingConflict && (
              <p className="mt-1.5 text-sm font-medium text-amber-800">
                Your scheduled times are closer than {finding.pair.separate_hours} hours. Move one of them.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
