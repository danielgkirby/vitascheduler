import { useState } from 'react';
import { Check, Loader2, User, Users } from 'lucide-react';
import { saveHelpingFor } from '@/lib/api';
import type { HelpingFor } from '@/types';

const OPTIONS: { value: HelpingFor; title: string; body: string; icon: typeof User }[] = [
  {
    value: 'self',
    title: 'Yourself',
    body: 'You manage your own medications and supplements.',
    icon: User,
  },
  {
    value: 'someone_else',
    title: 'For someone else',
    body: 'You are a caregiver or family member managing medications for another person.',
    icon: Users,
  },
];

interface WhoStepProps {
  onSaved: () => void;
  onFailure: () => void;
}

export default function WhoStep({ onSaved, onFailure }: WhoStepProps) {
  const [selected, setSelected] = useState<HelpingFor | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleContinue() {
    if (!selected || saving) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      await saveHelpingFor(selected);
      onSaved();
    } catch (err) {
      onFailure();
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setSaving(false);
    }
  }

  return (
    <section className="animate-fade-up">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Let&apos;s personalize your plan</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Who are you helping?</h1>
      <p className="mt-3 text-base text-slate-600">
        This helps us set up the right reminders and wording for your cabinet.
      </p>

      <div role="radiogroup" aria-label="Who are you helping" className="mt-8 grid gap-4 sm:grid-cols-2">
        {OPTIONS.map(({ value, title, body, icon: Icon }) => {
          const active = selected === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSelected(value)}
              className={`group relative rounded-2xl border-2 bg-white p-6 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/40 ${
                active ? 'border-brand-600 shadow-md' : 'border-slate-200'
              }`}
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                  active ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-600'
                }`}
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-4 text-lg font-semibold text-slate-900">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{body}</p>
              {active && (
                <span className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white">
                  <Check className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {errorMessage && (
        <p role="alert" className="alert-error mt-6">
          {errorMessage}
        </p>
      )}

      <div className="mt-8 flex justify-end">
        <button
          type="button"
          onClick={handleContinue}
          disabled={!selected || saving}
          className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Continue
        </button>
      </div>
    </section>
  );
}
