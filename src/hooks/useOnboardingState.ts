import { useCallback, useEffect, useState } from 'react';
import { fetchProfile } from '@/lib/api';
import { hasMealTimes } from '@/lib/mealTimes';

export type OnboardingStage = 'loading' | 'error' | 'who' | 'meals' | 'medications' | 'complete';

export function useOnboardingState() {
  const [stage, setStage] = useState<OnboardingStage>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStage('loading');
    setErrorMessage(null);
    try {
      const profile = await fetchProfile();
      if (!profile) setStage('who');
      else if (!profile.onboarding_completed) setStage(hasMealTimes(profile) ? 'medications' : 'meals');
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
