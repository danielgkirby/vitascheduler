import { ShieldAlert } from 'lucide-react';
import { findingKey } from '@/lib/guidance';
import type { InteractionFinding, InteractionSeverity } from '@/types';
import type { Plan } from '@/lib/placement';

interface InteractionSummaryProps {
  sourceReview?: Plan;
  findings: InteractionFinding[];
  medicationCount: number;
}

const SEVERITY_BADGE: Record<InteractionSeverity, string> = {
  major: 'bg-rose-100 text-rose-800 ring-rose-200',
  moderate: 'bg-amber-100 text-amber-800 ring-amber-200',
  minor: 'bg-slate-100 text-slate-700 ring-slate-300',
};

export default function InteractionSummary({ findings, medicationCount, sourceReview }: InteractionSummaryProps) {
  if (sourceReview && medicationCount > 0) {
    const notices = sourceReview.notices.filter((notice) =>
      notice.kind !== 'no_interaction_found' &&
      !(notice.kind === 'insufficient_information' && notice.text.endsWith('Times follow your entered directions only.')),
    );
    if (!sourceReview.issues.length && !notices.length) return null;
    return <section aria-label="Official interaction review" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
      <h2 className="font-semibold">Items to review</h2>
      {sourceReview.issues.map((text, i) => <p role="alert" className="text-rose-800" key={`issue-${i}`}>{text}</p>)}
      {notices.map((notice, i) => <p key={i}><strong>{notice.kind.replace(/_/g, ' ')}: </strong>{notice.text}{notice.sourceUrl && <a href={notice.sourceUrl} target="_blank" rel="noreferrer" className="ml-1 underline">Source</a>}</p>)}
    </section>;
  }
  if (medicationCount < 2) return null;

  if (findings.length === 0) {
    return (
      <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <p>No interaction found in the limited reference list. Official-source checks may be incomplete; this does not establish safety.</p>
      </div>
    );
  }

  return (
    <section aria-label="Interaction check" className="animate-fade-up rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
        <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
        {findings.length} unverified reference {findings.length === 1 ? 'warning' : 'warnings'} to review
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
                The limited reference list flags these times. Confirm the current official source and your prescribed directions before changing timing.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
