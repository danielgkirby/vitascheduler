import { useCallback, useEffect, useState } from 'react';
import { fetchPilotCohort, fetchProfile } from '@/lib/api';
import { hasMealTimes } from '@/lib/mealTimes';
import { trackAccountEvent } from '@/lib/pilot';

export type OnboardingStage = 'loading' | 'error' | 'who' | 'meals' | 'medications' | 'complete';

export function useOnboardingState(userId: string) {
  const [isPilot, setIsPilot] = useState(false);
  const [stage, setStage] = useState<OnboardingStage>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStage('loading');
    setErrorMessage(null);
    try {
      const [profile, cohort] = await Promise.all([fetchProfile(), fetchPilotCohort()]);
      setIsPilot(cohort !== null);
      if (!profile) setStage('who');
      else if (!profile.onboarding_completed) {
        setStage(hasMealTimes(profile) || profile.meal_times_skipped ? 'medications' : 'meals');
      } else setStage('complete');
    } catch (err) {
      trackAccountEvent(userId, { event: 'operation_failed', operation: 'load_profile' });
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
      setStage('error');
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  return { isPilot, stage, errorMessage, setStage, retry: load };
}
