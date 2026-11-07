import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import PlanCard from '@/components/PlanCard';
import PlanComparison from '@/components/PlanComparison';
import { PURCHASE_STATUS_LABELS, formatBillingDate, startCheckout } from '@/lib/billing';
import { FREE_MEDICATION_LIMIT, hasPremiumAccess } from '@/lib/entitlements';
import { useBilling } from '@/hooks/useBilling';
import type { BillingPlan, Purchase } from '@/types';

type BillingMode = 'subscription' | 'one_time';

interface CheckoutNotice {
  tone: 'success' | 'canceled';
  message: string;
}

function readCheckoutNotice(): CheckoutNotice | null {
  const status = new URLSearchParams(window.location.search).get('checkout');
  if (status === 'success') {
    return {
      tone: 'success',
      message: 'Thank you. Your payment is being confirmed and your access will update in a moment.',
    };
  }
  if (status === 'canceled') {
    return { tone: 'canceled', message: 'Checkout was canceled. You have not been charged.' };
  }
  return null;
}

function describePurchase(purchase: Purchase, plans: BillingPlan[]): string {
  const plan = plans.find((item) => item.id === purchase.plan_id);
  return plan?.name ?? 'Plan';
}

function purchaseDetail(purchase: Purchase): string {
  if (purchase.mode === 'subscription' && purchase.current_period_end && purchase.status === 'active') {
    return `Renews ${formatBillingDate(purchase.current_period_end)}`;
  }
  if (purchase.mode === 'subscription' && purchase.current_period_end) {
    return `Access until ${formatBillingDate(purchase.current_period_end)}`;
  }
  return `Purchased ${formatBillingDate(purchase.created_at)}`;
}

const MODE_OPTIONS: { id: BillingMode; label: string }[] = [
  { id: 'subscription', label: 'Subscription' },
  { id: 'one_time', label: 'One-time' },
];

export default function PlansView() {
  const { plans, purchases, loadState, errorMessage, refresh } = useBilling();
  const [mode, setMode] = useState<BillingMode>('subscription');
  const [notice] = useState<CheckoutNotice | null>(() => readCheckoutNotice());
  const [checkingOutId, setCheckingOutId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    if (notice) window.history.replaceState(null, '', window.location.pathname);
  }, [notice]);

  const visiblePlans = plans.filter((plan) => (mode === 'subscription' ? plan.interval !== null : plan.interval === null));
  const ownedPlanIds = new Set(purchases.filter((p) => p.status === 'active').map((p) => p.plan_id));
  const hasPending = purchases.some((p) => p.status === 'pending');
  const isPremium = hasPremiumAccess(purchases);

  async function handleChoose(plan: BillingPlan) {
    setCheckingOutId(plan.id);
    setCheckoutError(null);
    try {
      const url = await startCheckout(plan.id);
      window.location.assign(url);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Could not start checkout. Please try again.');
      setCheckingOutId(null);
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-brand-700">Membership</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Plans and billing</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Choose a monthly or yearly subscription, or pay once for lifetime access. Payments are handled securely by
          Stripe.
        </p>
      </header>

      {notice && (
        <div
          role="status"
          className={`animate-fade-up flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
            notice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          {notice.tone === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          )}
          <p>{notice.message}</p>
        </div>
      )}

      {loadState === 'loading' && (
        <div className="flex items-center justify-center gap-3 py-24 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
          Loading plans
        </div>
      )}

      {loadState === 'error' && (
        <div className="animate-fade-up mx-auto max-w-md rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">We could not load plans</h2>
          <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>
          <button type="button" onClick={refresh} className="btn-primary mt-6">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {loadState === 'ready' && (
        <>
          <PlanComparison isPremium={isPremium} freeLimit={FREE_MEDICATION_LIMIT} />

          {checkoutError && (
            <div role="alert" className="animate-fade-up flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{checkoutError}</p>
            </div>
          )}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div role="group" aria-label="Billing type" className="inline-flex w-full rounded-xl bg-slate-100 p-1 sm:w-auto">
              {MODE_OPTIONS.map((option) => {
                const selected = option.id === mode;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setMode(option.id)}
                    className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 sm:flex-none ${
                      selected ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            {hasPending && (
              <button type="button" onClick={refresh} className="inline-flex items-center gap-2 text-sm font-medium text-brand-700 hover:underline">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Refresh status
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {visiblePlans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                owned={ownedPlanIds.has(plan.id)}
                checkingOut={checkingOutId === plan.id}
                disabled={checkingOutId !== null}
                onChoose={handleChoose}
              />
            ))}
          </div>

          <section aria-labelledby="purchases-heading" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 id="purchases-heading" className="text-base font-semibold text-slate-900">Your purchases</h2>
            {purchases.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">You have no purchases yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {purchases.map((purchase) => (
                  <li key={purchase.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{describePurchase(purchase, plans)}</p>
                      <p className="text-xs text-slate-500">{purchaseDetail(purchase)}</p>
                    </div>
                    <span className="self-start rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 sm:self-auto">
                      {PURCHASE_STATUS_LABELS[purchase.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
