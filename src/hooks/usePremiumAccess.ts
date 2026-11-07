import { useCallback, useEffect, useState } from 'react';
import { useCheckoutPolling } from '@/hooks/useCheckoutPolling';
import { fetchPurchases } from '@/lib/billing';
import { hasPremiumAccess } from '@/lib/entitlements';

type AccessState = 'loading' | 'ready' | 'error';

export function usePremiumAccess() {
  const [isPremium, setIsPremium] = useState(false);
  const [loadState, setLoadState] = useState<AccessState>('loading');

  const load = useCallback(async () => {
    setLoadState('loading');
    try {
      const purchases = await fetchPurchases();
      setIsPremium(hasPremiumAccess(purchases));
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, []);

  const pollQuietly = useCallback(async () => {
    try {
      const purchases = await fetchPurchases();
      setIsPremium(hasPremiumAccess(purchases));
    } catch {
      // Keep the last known status; the next poll or a manual refresh will retry.
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useCheckoutPolling(pollQuietly, isPremium);

  return { isPremium, loadState, refresh: load };
}
