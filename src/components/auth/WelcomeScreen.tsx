import { useEffect, useState } from 'react';
import { ArrowLeft, BellRing, CalendarCheck, ShieldAlert } from 'lucide-react';
import AuthForm, { type AuthMode } from '@/components/auth/AuthForm';
import { clearLinkError, peekLinkError } from '@/lib/passwordRecovery';
import { getPilotVisit, recordVisitEvent } from '@/lib/pilot';

const HIGHLIGHTS = [
  { icon: CalendarCheck, title: 'Daily Routine, Organized', body: 'See every dose for today and this week, grouped by time of day.' },
  { icon: ShieldAlert, title: 'Drug Interaction Checks', body: 'Know which items in your cabinet should be spaced apart or reviewed.' },
  { icon: BellRing, title: 'Refill Alerts', body: 'Get a heads-up before your pills run out.' },
];

type WelcomeView = 'welcome' | AuthMode;

const VIEW_TEXT: Record<AuthMode, { title: string; subtitle: string }> = {
  signup: { title: 'Create your account', subtitle: 'Enter your email and a password to begin.' },
  login: { title: 'Welcome back', subtitle: 'Log in to see today’s routine.' },
  reset: { title: 'Reset your password', subtitle: 'Enter your account email and we’ll send you a link to choose a new password.' },
};

export default function WelcomeScreen() {
  // An expired or invalid email link opens straight to log in with an explanation.
  const [linkError] = useState(peekLinkError);
  const [view, setView] = useState<WelcomeView>(() => (linkError ? 'login' : 'welcome'));
  const [visit] = useState(getPilotVisit);

  useEffect(() => {
    clearLinkError();
  }, []);

  useEffect(() => {
    if (view === 'welcome') void recordVisitEvent(visit, { event: 'landing_view' });
    if (view === 'signup') {
      void recordVisitEvent(visit, { event: 'onboarding_started' }).then(() =>
        recordVisitEvent(visit, { event: 'step_view', step: 'signup' }),
      );
    }
    if (view === 'login') void recordVisitEvent(visit, { event: 'step_view', step: 'signin' });
  }, [view, visit]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-6xl items-center px-4 sm:h-24 sm:px-6">
          <img
            src="/vitascheduler-logo.png"
            alt="VitaScheduler logo"
            className="h-12 w-auto object-contain sm:h-16"
          />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-12 px-4 py-8 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:items-start md:gap-16 md:py-20">
        <section className="animate-fade-up md:col-span-2 md:row-start-1">
          <p className="text-base font-semibold uppercase tracking-wider text-brand-700 sm:text-lg">
            Your personal health planner
          </p>
          <h1 className="mt-4 text-[2.5rem] font-semibold leading-[1.1] tracking-tight text-slate-900 sm:text-6xl md:whitespace-nowrap md:text-[clamp(2rem,3.4vw,2.875rem)]">
            Take the Right Supplements at the Right Time
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-600 sm:text-xl">
            VitaScheduler keeps your vitamins, minerals, and prescriptions in one cabinet, builds your daily routine
            around them, and flags anything that needs attention.
          </p>
        </section>

        <section
          aria-label="Account access"
          className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 md:col-start-2 md:row-start-2"
          style={{ animationDelay: '120ms' }}
        >
          {view === 'welcome' ? (
            <div>
              <h2 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Get Started</h2>
              <p className="mt-2 mb-6 text-base text-slate-500">Create an account to save your schedule.</p>
              <div className="space-y-3">
                <button type="button" onClick={() => setView('signup')} className="btn-primary w-full justify-center bg-[#0057B8] hover:bg-[#00479A]">
                  Create New Account
                </button>
                <button type="button" onClick={() => setView('login')} className="btn-secondary w-full justify-center">
                  I already have an account
                </button>
                <a href="/?demo=1" className="btn-secondary w-full justify-center">
                  Explore demo - no account needed
                </a>
                <p className="text-center text-sm text-slate-500">Try a fictional routine. Changes are not saved.</p>
              </div>
              <p className="mt-6 text-center text-sm text-slate-500">
                Forgot your password?{' '}
                <button
                  type="button"
                  onClick={() => setView('reset')}
                  className="font-semibold text-brand-700 transition-colors hover:text-brand-800"
                >
                  Reset it here
                </button>
              </p>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setView('welcome')}
                className="mb-4 inline-flex items-center gap-1 text-base font-medium text-slate-500 transition-colors hover:text-slate-800"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
              <h2 className="text-2xl font-semibold text-slate-900 sm:text-3xl">{VIEW_TEXT[view].title}</h2>
              <p className="mt-2 mb-6 text-base text-slate-500">{VIEW_TEXT[view].subtitle}</p>
              <AuthForm mode={view} visit={visit} onModeChange={setView} initialError={linkError} />
            </div>
          )}
        </section>

        <ul className="animate-fade-up space-y-6 md:col-start-1 md:row-start-2 md:mt-2" style={{ animationDelay: '60ms' }}>
          {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-lg font-semibold text-slate-900 sm:text-xl">{title}</p>
                <p className="mt-1 text-base leading-relaxed text-slate-600 sm:text-lg">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
