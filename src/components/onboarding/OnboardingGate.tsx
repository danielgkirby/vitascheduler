import { useEffect, type ReactNode } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import OnboardingLayout from '@/components/onboarding/OnboardingLayout';
import WhoStep from '@/components/onboarding/WhoStep';
import MealTimeStep from '@/components/onboarding/MealTimeStep';
import MedicationsStep from '@/components/onboarding/MedicationsStep';
import { useOnboardingState } from '@/hooks/useOnboardingState';
import { trackAccountEvent, type PilotOperation } from '@/lib/pilot';

export default function OnboardingGate({ children, userId }: { children: ReactNode; userId: string }) {
  const { isPilot, stage, errorMessage, setStage, retry } = useOnboardingState(userId);

  useEffect(() => {
    if (stage === 'who' || stage === 'meals' || stage === 'medications') {
      trackAccountEvent(userId, { event: 'step_view', step: stage === 'medications' ? 'routine' : stage });
    }
  }, [stage, userId]);

  function onFailure(operation: PilotOperation) {
    trackAccountEvent(userId, { event: 'operation_failed', operation });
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
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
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

  if (stage === 'who') {
    return (
      <OnboardingLayout step={2}>
        <WhoStep onSaved={() => setStage('meals')} onFailure={() => onFailure('save_who')} />
      </OnboardingLayout>
    );
  }

  if (stage === 'meals') {
    return (
      <OnboardingLayout step={3} onBack={() => setStage('who')}>
        <MealTimeStep canSkip={isPilot} onSaved={() => setStage('medications')} onFailure={onFailure} />
      </OnboardingLayout>
    );
  }

  if (stage === 'medications') {
    return (
      <OnboardingLayout step={4} isPilot={isPilot} onBack={() => setStage('meals')}>
        <MedicationsStep isPilot={isPilot} userId={userId} onFinish={openToday} />
      </OnboardingLayout>
    );
  }

  return <>{children}</>;
}
