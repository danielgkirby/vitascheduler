import { useEffect, type ReactNode } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import OnboardingLayout from '@/components/onboarding/OnboardingLayout';
import MealTimeStep from '@/components/onboarding/MealTimeStep';
import MedicationsStep from '@/components/onboarding/MedicationsStep';
import { useOnboardingState } from '@/hooks/useOnboardingState';
import { signOut } from '@/lib/auth';
import { trackAccountEvent, type PilotOperation } from '@/lib/pilot';

export default function OnboardingGate({ children, userId }: { children: ReactNode; userId: string }) {
  const { isPilot, stage, errorMessage, savedMealTimes, setSavedMealTimes, setStage, retry } = useOnboardingState(userId);

  useEffect(() => {
    if (stage === 'meals' || stage === 'medications') {
      trackAccountEvent(userId, { event: 'step_view', step: stage === 'medications' ? 'routine' : stage });
    }
  }, [stage, userId]);

  function onFailure(operation: PilotOperation) {
    trackAccountEvent(userId, { event: 'operation_failed', operation });
  }

  function backToAccount() {
    signOut().catch((err) => console.error('Could not return to the account screen:', err));
  }

  function openToday() {
    const url = new URL(window.location.href);
    url.searchParams.delete('tab');
    window.history.replaceState(null, '', url);
    setStage('complete');
  }

  if (stage === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-label="Loading" />
      </div>
    );
  }

  if (stage === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="card-surface max-w-sm text-center">
          <p role="alert" className="text-sm text-rose-700">
            {errorMessage ?? 'We could not load your account.'}
          </p>
          <button type="button" onClick={retry} className="btn-primary mt-4 justify-center">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'meals') {
    return (
      <OnboardingLayout step={2}>
        <MealTimeStep
          canSkip={isPilot}
          savedTimes={savedMealTimes}
          onBack={backToAccount}
          onSaved={(times) => {
            setSavedMealTimes(times);
            setStage('medications');
          }}
          onFailure={onFailure}
        />
      </OnboardingLayout>
    );
  }

  if (stage === 'medications') {
    return (
      <OnboardingLayout step={3} isPilot={isPilot}>
        <MedicationsStep isPilot={isPilot} userId={userId} onBack={() => setStage('meals')} onFinish={openToday} />
      </OnboardingLayout>
    );
  }

  return <>{children}</>;
}
