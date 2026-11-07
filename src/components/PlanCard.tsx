import { Loader2 } from 'lucide-react';
import { formatPlanPrice } from '@/lib/billing';
import type { BillingPlan } from '@/types';

interface PlanCardProps {
  plan: BillingPlan;
  owned: boolean;
  checkingOut: boolean;
  disabled: boolean;
  onChoose: (plan: BillingPlan) => void;
}

export default function PlanCard({ plan, owned, checkingOut, disabled, onChoose }: PlanCardProps) {
  const isRecurring = plan.interval !== null;
  const buttonLabel = owned ? 'Current plan' : isRecurring ? 'Subscribe' : 'Buy now';

  return (
    <article className="animate-fade-up flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow duration-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">{plan.name}</h2>
        <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
          {isRecurring ? 'Recurring' : 'One-time'}
        </span>
      </div>
      <p className="mt-2 flex-1 text-sm text-slate-500">{plan.description}</p>
      <p className="mt-6 text-3xl font-semibold tracking-tight text-slate-900">{formatPlanPrice(plan)}</p>

      <button
        type="button"
        onClick={() => onChoose(plan)}
        disabled={owned || disabled}
        className="btn-primary mt-6 w-full justify-center disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {checkingOut && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {checkingOut ? 'Opening checkout' : buttonLabel}
      </button>
    </article>
  );
}
