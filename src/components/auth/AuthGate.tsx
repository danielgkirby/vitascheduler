import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import WelcomeScreen from '@/components/auth/WelcomeScreen';
import OnboardingGate from '@/components/onboarding/OnboardingGate';
import { useAuthSession } from '@/hooks/useAuthSession';

export default function AuthGate({ children }: { children: ReactNode }) {
  const status = useAuthSession();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-label="Loading" />
      </div>
    );
  }

  if (status === 'signed-out') return <WelcomeScreen />;

  return <OnboardingGate>{children}</OnboardingGate>;
}
