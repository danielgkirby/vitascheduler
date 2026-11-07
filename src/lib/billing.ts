import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { BillingPlan, Purchase, PurchaseStatus } from '@/types';

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  pending: 'Processing',
  active: 'Active',
  past_due: 'Payment past due',
  canceled: 'Canceled',
  incomplete: 'Incomplete',
};

export function formatPlanPrice(plan: BillingPlan): string {
  const amount = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: plan.currency.toUpperCase(),
  }).format(plan.amount_cents / 100);
  if (plan.interval === 'month') return `${amount} / month`;
  if (plan.interval === 'year') return `${amount} / year`;
  return `${amount} once`;
}

export function formatBillingDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export async function fetchBillingPlans(): Promise<BillingPlan[]> {
  const { data, error } = await supabase
    .from('billing_plans')
    .select('id, name, description, amount_cents, currency, interval')
    .order('sort_order', { ascending: true });
  if (error) {
    console.error('Could not load plans:', error);
    throw new Error('Could not load plans. Please try again.');
  }
  return (data ?? []) as BillingPlan[];
}

export async function fetchPurchases(): Promise<Purchase[]> {
  const { data, error } = await supabase
    .from('purchases')
    .select('id, plan_id, mode, status, current_period_end, created_at')
    .order('created_at', { ascending: false });
  if (error) {
    console.error('Could not load your purchases:', error);
    throw new Error('Could not load your purchases. Please try again.');
  }
  return (data ?? []) as Purchase[];
}

const CHECKOUT_FALLBACK_ERROR = 'Could not start checkout. Please try again.';

export async function startCheckout(planId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ url?: string; error?: string }>('create-checkout', {
    body: { planId },
  });

  if (error) {
    const body = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new Error((body as { error?: string } | null)?.error ?? CHECKOUT_FALLBACK_ERROR);
  }
  if (!data?.url) throw new Error(data?.error ?? CHECKOUT_FALLBACK_ERROR);
  return data.url;
}
