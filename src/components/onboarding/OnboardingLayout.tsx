import type { ReactNode } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

const STEPS = ['Account', 'Who you are helping', 'Meal times', 'Your medications'];

export default function OnboardingLayout({ step, children, isPilot = false, onBack }: { step: number; children: ReactNode; isPilot?: boolean; onBack?: () => void }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50/60 via-slate-50 to-slate-50 text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:h-20 sm:px-6">
          <img
            src="/vitascheduler-logo.png"
            alt="VitaScheduler logo"
            className="h-9 w-auto object-contain sm:h-12"
          />
          <p className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 sm:text-sm">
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
                <li key={label} className="min-w-0 flex-1" aria-current={current ? 'step' : undefined}>
                  <div
                    className={`h-1.5 rounded-full transition-colors duration-300 ${
                      done || current ? 'bg-brand-600' : 'bg-slate-200'
                    }`}
                  />
                  <p
                    className={`mt-2 flex items-center gap-1 truncate text-xs font-medium ${
                      current ? 'text-brand-800' : done ? 'text-slate-700' : 'text-slate-500'
                    }`}
                  >
                    {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />}
                    <span className="truncate">{isPilot && number === 4 ? 'Your routine' : label}</span>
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
