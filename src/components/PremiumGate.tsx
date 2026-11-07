import type { ReactNode } from 'react';
import { Loader2, Lock, RefreshCw, Sparkles } from 'lucide-react';

interface PremiumGateProps {
  access: { isPremium: boolean; loadState: 'loading' | 'ready' | 'error'; refresh: () => void };
  feature: string;
  onUpgrade: () => void;
  children: ReactNode;
}

export default function PremiumGate({ access, feature, onUpgrade, children }: PremiumGateProps) {
  if (access.loadState === 'loading') {
    return (
      <div className="flex items-center justify-center gap-3 py-24 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
        Checking your plan
      </div>
    );
  }

  if (access.loadState === 'error') {
    return (
      <div role="alert" className="animate-fade-up mx-auto max-w-md rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">We could not check your plan</h2>
        <p className="mt-2 text-sm text-slate-500">Please try again in a moment.</p>
        <button type="button" onClick={access.refresh} className="btn-primary mt-6">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      </div>
    );
  }

  if (access.isPremium) return <>{children}</>;

  return (
    <div className="animate-fade-up mx-auto max-w-md rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Lock className="h-7 w-7" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">{feature} is a Premium feature</h2>
      <p className="mt-2 text-sm text-slate-500">
        Upgrade to Premium to unlock {feature.toLowerCase()} along with unlimited medications.
      </p>
      <button type="button" onClick={onUpgrade} className="btn-primary mt-6">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        See Premium plans
      </button>
    </div>
  );
}
