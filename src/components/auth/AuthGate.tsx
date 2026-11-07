import { useEffect, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import ResetPasswordScreen from '@/components/auth/ResetPasswordScreen';
import WelcomeScreen from '@/components/auth/WelcomeScreen';
import OnboardingGate from '@/components/onboarding/OnboardingGate';
import { useAuthSession } from '@/hooks/useAuthSession';
import { usePasswordRecovery } from '@/hooks/usePasswordRecovery';
import { clearPilotVisit, flushAccountEvents, setPilotAnalyticsAccount } from '@/lib/pilot';
import { clearDoseNotifications } from '@/lib/doseNotifications';

export default function AuthGate({ children }: { children: (userId: string) => ReactNode }) {
  const userId = useAuthSession();
  const { recovering, finishRecovery } = usePasswordRecovery();

  useEffect(() => {
    setPilotAnalyticsAccount(userId ?? null);
    if (!userId) {
      if (userId === null) {
        void clearDoseNotifications().catch((error) => console.warn('Could not clear dose notifications', error));
      }
      return;
    }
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

  // Opened from a "reset your password" email: Supabase has signed the user in,
  // but they must choose a new password before using the app.
  if (recovering) return <ResetPasswordScreen onDone={finishRecovery} />;

  return <OnboardingGate key={userId} userId={userId}>{children(userId)}</OnboardingGate>;
}
