import { useCallback, useEffect, useState } from 'react';
import { fetchHealthGoals } from '@/lib/api';
import type { HealthGoal } from '@/types';

export type GoalsLoadState = 'loading' | 'ready' | 'error';

export function useHealthGoals() {
  const [goals, setGoals] = useState<HealthGoal[]>([]);
  const [loadState, setLoadState] = useState<GoalsLoadState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoadState('loading');
    try {
      setGoals(await fetchHealthGoals());
      setErrorMessage(null);
      setLoadState('ready');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    (async () => {
      await refresh();
    })();
  }, [refresh]);

  return { goals, loadState, errorMessage, refresh };
}
