import { useCallback, useEffect, useState } from 'react';
import { useCheckoutPolling } from '@/hooks/useCheckoutPolling';
import { supabase } from '@/lib/supabase';

async function fetchPremiumAccess(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_premium');
  if (error) throw error;
  return data === true;
}

type AccessState = 'loading' | 'ready' | 'error';

export function usePremiumAccess() {
  const [isPremium, setIsPremium] = useState(false);
  const [loadState, setLoadState] = useState<AccessState>('loading');

  const load = useCallback(async () => {
    setLoadState('loading');
    try {
      setIsPremium(await fetchPremiumAccess());
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, []);

  const pollQuietly = useCallback(async () => {
    try {
      setIsPremium(await fetchPremiumAccess());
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
