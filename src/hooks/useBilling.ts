import { useCallback, useEffect, useState } from 'react';
import { useCheckoutPolling } from '@/hooks/useCheckoutPolling';
import { fetchBillingPlans, fetchPurchases } from '@/lib/billing';
import { hasPremiumAccess } from '@/lib/entitlements';
import type { BillingPlan, Purchase } from '@/types';

type LoadState = 'loading' | 'ready' | 'error';

export function useBilling() {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadState('loading');
    setErrorMessage(null);
    try {
      const [nextPlans, nextPurchases] = await Promise.all([fetchBillingPlans(), fetchPurchases()]);
      setPlans(nextPlans);
      setPurchases(nextPurchases);
      setLoadState('ready');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pollPurchases = useCallback(async () => {
    try {
      setPurchases(await fetchPurchases());
    } catch {
      // Keep the last known purchases; the next poll or a manual refresh will retry.
    }
  }, []);

  useCheckoutPolling(pollPurchases, hasPremiumAccess(purchases));

  return { plans, purchases, loadState, errorMessage, refresh: load };
}
