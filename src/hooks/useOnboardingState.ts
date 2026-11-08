import { useCallback, useEffect, useState } from 'react';
import { fetchPilotCohort, fetchProfile } from '@/lib/api';
import { hasMealTimes } from '@/lib/mealTimes';
import { trackAccountEvent } from '@/lib/pilot';
import type { MealTimes } from '@/types';

export type OnboardingStage = 'loading' | 'error' | 'meals' | 'medications' | 'complete';

export function useOnboardingState(userId: string) {
  const [isPilot, setIsPilot] = useState(false);
  const [stage, setStage] = useState<OnboardingStage>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedMealTimes, setSavedMealTimes] = useState<MealTimes | null>(null);

  const load = useCallback(async () => {
    setStage('loading');
    setErrorMessage(null);
    try {
      const [profile, cohort] = await Promise.all([fetchProfile(), fetchPilotCohort()]);
      setIsPilot(cohort !== null);
      setSavedMealTimes(
        profile && { breakfast_time: profile.breakfast_time, lunch_time: profile.lunch_time, dinner_time: profile.dinner_time },
      );
      if (!profile) setStage('meals');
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

  return { isPilot, stage, errorMessage, savedMealTimes, setSavedMealTimes, setStage, retry: load };
}
