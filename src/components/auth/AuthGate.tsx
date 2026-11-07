import { useEffect, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import WelcomeScreen from '@/components/auth/WelcomeScreen';
import OnboardingGate from '@/components/onboarding/OnboardingGate';
import { useAuthSession } from '@/hooks/useAuthSession';
import { clearPilotVisit, flushAccountEvents, setPilotAnalyticsAccount } from '@/lib/pilot';

export default function AuthGate({ children }: { children: (userId: string) => ReactNode }) {
  const userId = useAuthSession();

  useEffect(() => {
    setPilotAnalyticsAccount(userId ?? null);
    if (!userId) return;
    clearPilotVisit();
    const flush = () => { void flushAccountEvents(userId); };
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [userId]);

  if (userId === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-label="Loading" />
      </div>
    );
  }

  if (!userId) return <WelcomeScreen />;

  return <OnboardingGate key={userId} userId={userId}>{children(userId)}</OnboardingGate>;
}
