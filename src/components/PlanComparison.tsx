import { Check } from 'lucide-react';

interface PlanComparisonProps {
  isPremium: boolean;
  freeLimit: number;
}

const FREE_FEATURES = ['Daily schedule and dose check-offs', 'Medication identification', 'Refill alerts and reminders', 'Share your schedule'];
const PREMIUM_FEATURES = ['Unlimited medications', 'Weekly view', 'Health recommendations'];

function FeatureList({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function PlanComparison({ isPremium, freeLimit }: PlanComparisonProps) {
  return (
    <section aria-label="Free and Premium features" className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Free</h2>
          {!isPremium && (
            <span className="rounded-full bg-brand-600 px-2.5 py-1 text-xs font-medium text-white">Your plan</span>
          )}
        </div>
        <p className="mt-2 text-sm text-slate-500">Up to {freeLimit} medications in your cabinet.</p>
        <FeatureList items={FREE_FEATURES} />
      </div>
      <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Premium</h2>
          {isPremium && (
            <span className="rounded-full bg-brand-600 px-2.5 py-1 text-xs font-medium text-white">Your plan</span>
          )}
        </div>
        <p className="mt-2 text-sm text-slate-500">Everything in Free, plus:</p>
        <FeatureList items={PREMIUM_FEATURES} />
      </div>
    </section>
  );
}
