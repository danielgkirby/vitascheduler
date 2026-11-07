import { useState } from 'react';
import { ArrowLeft, BellRing, CalendarCheck, ShieldAlert } from 'lucide-react';
import AuthForm, { type AuthMode } from '@/components/auth/AuthForm';

const HIGHLIGHTS = [
  { icon: CalendarCheck, title: 'Daily routine, organized', body: 'See every dose for today and this week, grouped by time of day.' },
  { icon: ShieldAlert, title: 'Interaction checks', body: 'Know which items in your cabinet should be spaced apart or reviewed.' },
  { icon: BellRing, title: 'Refill alerts', body: 'Get a heads-up before your pills run out.' },
];

type WelcomeView = 'welcome' | AuthMode;

export default function WelcomeScreen() {
  const [view, setView] = useState<WelcomeView>('welcome');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-6xl items-center px-4 sm:h-24 sm:px-6">
          <img
            src="/VitaScheduler_Blue_Wellness_Logo copy.png"
            alt="VitaScheduler logo"
            className="h-12 w-auto object-contain sm:h-16"
          />
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:items-center md:gap-16 md:py-20">
        <section className="animate-fade-up">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Your personal health planner</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-4xl md:text-5xl">
            Take the right supplements at the right time.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            VitaScheduler keeps your vitamins, minerals, and prescriptions in one cabinet, builds your daily routine
            around them, and flags anything that needs attention.
          </p>

          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-slate-900">{title}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-label="Account access"
          className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          style={{ animationDelay: '120ms' }}
        >
          {view === 'welcome' ? (
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Get started</h2>
              <p className="mt-1 mb-6 text-sm text-slate-500">It takes less than a minute to set up your cabinet.</p>
              <div className="space-y-3">
                <button type="button" onClick={() => setView('signup')} className="btn-primary w-full justify-center">
                  Create Account
                </button>
                <button type="button" onClick={() => setView('login')} className="btn-secondary w-full justify-center">
                  I already have an account
                </button>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setView('welcome')}
                className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
              <h2 className="text-xl font-semibold text-slate-900">
                {view === 'signup' ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="mt-1 mb-6 text-sm text-slate-500">
                {view === 'signup' ? 'Enter your email and a password to begin.' : 'Log in to see today’s routine.'}
              </p>
              <AuthForm mode={view} onModeChange={setView} />
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
