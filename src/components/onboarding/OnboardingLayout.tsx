import type { ReactNode } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

const STEPS = ['Account', 'Who you are helping', 'Meal times', 'Your medications'];

export default function OnboardingLayout({ step, children, isPilot = false, onBack }: { step: number; children: ReactNode; isPilot?: boolean; onBack?: () => void }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-3xl items-center justify-between px-4 sm:px-6">
          <img
            src="/vitascheduler-logo.png"
            alt="VitaScheduler logo"
            className="h-10 w-auto object-contain sm:h-12"
          />
          <p className="text-sm font-medium text-slate-500">
            Step {step} of {STEPS.length}
          </p>
        </div>
        <div className="mx-auto max-w-3xl px-4 pb-4 sm:px-6">
          <ol className="flex gap-2" aria-label="Setup progress">
            {STEPS.map((label, index) => {
              const number = index + 1;
              const done = number < step;
              const current = number === step;
              return (
                <li key={label} className="flex-1">
                  <div
                    className={`h-1.5 rounded-full transition-colors duration-300 ${
                      done || current ? 'bg-brand-600' : 'bg-slate-200'
                    }`}
                  />
                  <p
                    className={`mt-2 flex items-center gap-1 text-xs font-medium ${
                      current ? 'text-brand-700' : done ? 'text-slate-600' : 'text-slate-400'
                    }`}
                  >
                    {done && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    {isPilot && number === 4 ? 'Your routine' : label}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        {onBack && (
          <button type="button" onClick={onBack} className="btn-secondary mb-6">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
        )}
        {children}
      </main>
    </div>
  );
}
