import { useCallback, useEffect, useState } from 'react';
import { fetchProfile } from '@/lib/api';

export type OnboardingStage = 'loading' | 'error' | 'who' | 'medications' | 'complete';

export function useOnboardingState() {
  const [stage, setStage] = useState<OnboardingStage>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStage('loading');
    setErrorMessage(null);
    try {
      const profile = await fetchProfile();
      if (!profile) setStage('who');
      else if (!profile.onboarding_completed) setStage('medications');
      else setStage('complete');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
      setStage('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { stage, errorMessage, setStage, retry: load };
}
