import { useState } from 'react';
import {
  Bone,
  Brain,
  Droplet,
  Gauge,
  HeartPulse,
  Hourglass,
  Info,
  Leaf,
  Loader2,
  Moon,
  Palette,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { useHealthGoals } from '@/hooks/useHealthGoals';
import { CATEGORY_CHIP_CLASSES } from '@/lib/categoryStyles';
import { CATEGORY_LABELS, type HealthGoal } from '@/types';

const GOAL_ICONS: Record<string, typeof Hourglass> = {
  'anti-aging': Hourglass,
  'weight-management': Scale,
  diabetes: Droplet,
  cholesterol: HeartPulse,
  'blood-pressure': Gauge,
  'brain-health': Brain,
  'anti-gray-hair': Palette,
  'anti-cancer': ShieldCheck,
  'better-sleep': Moon,
  'bone-health': Bone,
  'gut-health': Sprout,
  'liver-health': Leaf,
};

export default function RecommendationsView() {
  const { goals, loadState, errorMessage, refresh } = useHealthGoals();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const selected = goals.find((goal) => goal.slug === selectedSlug) ?? null;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-purple-700">Personal guidance</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Recommendations</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Choose a goal to see vitamins, minerals, supplements, and medicines that are commonly discussed for it.
        </p>
      </header>

      <div className="flex gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
        <p>
          These are general starting points, not a diagnosis or a prescription. Talk with a doctor or pharmacist before
          starting, stopping, or combining any medicine or supplement.
        </p>
      </div>

      {loadState === 'loading' && (
        <div className="flex items-center justify-center gap-3 py-24 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-purple-600" aria-hidden="true" />
          Loading recommendations
        </div>
      )}

      {loadState === 'error' && (
        <div className="animate-fade-up mx-auto max-w-md rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">We could not load recommendations</h2>
          <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>
          <button type="button" onClick={refresh} className="btn-primary mt-6">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {loadState === 'ready' && (
        <>
          <div role="group" aria-label="Choose a health goal" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {goals.map((goal) => {
              const Icon = GOAL_ICONS[goal.slug] ?? ShieldCheck;
              const active = goal.slug === selectedSlug;
              return (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setSelectedSlug(goal.slug)}
                  aria-pressed={active}
                  className={`flex flex-col items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-200 ${
                    active
                      ? 'border-purple-700 bg-purple-700 text-white shadow-md'
                      : 'border-slate-200 bg-white text-slate-800 shadow-sm hover:-translate-y-0.5 hover:border-purple-300 hover:shadow-md'
                  } focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-purple-600/30`}
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      active ? 'bg-white/15' : 'bg-purple-50'
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${active ? 'text-white' : 'text-purple-600'}`} aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold">{goal.title}</span>
                </button>
              );
            })}
          </div>

          {selected ? (
            <GoalDetail goal={selected} />
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
              Select a goal above to see recommendations.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function GoalDetail({ goal }: { goal: HealthGoal }) {
  return (
    <section aria-labelledby="goal-title" className="animate-fade-up space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 id="goal-title" className="text-xl font-semibold text-slate-900">
          {goal.title}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{goal.summary}</p>
        <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <span className="font-medium text-slate-900">About the evidence: </span>
          {goal.evidence_note}
        </p>
      </div>

      {goal.recommendations.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
          No recommendations are listed for this goal yet.
        </p>
      ) : (
        <ol className="grid gap-4 sm:grid-cols-2">
          {goal.recommendations.map((rec, index) => (
            <li
              key={rec.reference.id}
              className="animate-fade-up flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-purple-50 text-sm font-semibold text-purple-800">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{rec.reference.name}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${CATEGORY_CHIP_CLASSES[rec.reference.category]}`}
                    >
                      {CATEGORY_LABELS[rec.reference.category]}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{rec.rationale}</p>
                </div>
              </div>
              <dl className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm">
                <div>
                  <dt className="font-medium text-slate-500">Typically used for</dt>
                  <dd className="mt-0.5 text-slate-800">{rec.reference.common_use}</dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Usual form</dt>
                  <dd className="mt-0.5 text-slate-800">{rec.reference.typical_form}</dd>
                </div>
                {rec.reference.notes && (
                  <div>
                    <dt className="font-medium text-slate-500">Good to know</dt>
                    <dd className="mt-0.5 text-slate-800">{rec.reference.notes}</dd>
                  </div>
                )}
              </dl>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
