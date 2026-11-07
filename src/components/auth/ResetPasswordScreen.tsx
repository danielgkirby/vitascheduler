import { useState, type FormEvent } from 'react';
import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import PasswordRequirements from '@/components/auth/PasswordRequirements';
import PasswordInput from '@/components/auth/PasswordInput';
import { setNewPassword, signOut } from '@/lib/auth';
import { passwordRuleError } from '@/lib/passwordRules';

interface ResetPasswordScreenProps {
  /** Called once the new password is saved and the user continues into the app. */
  onDone: () => void;
}

export default function ResetPasswordScreen({ onDone }: ResetPasswordScreenProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const ruleError = passwordRuleError(password);
    if (ruleError) {
      setErrorMessage(ruleError);
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('The two passwords do not match.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await setNewPassword(password);
      setPassword('');
      setConfirmPassword('');
      setSaved(true);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function cancel() {
    // Signing out ends the reset session; usePasswordRecovery clears its flag on SIGNED_OUT.
    try {
      await signOut();
    } catch {
      onDone();
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-6xl items-center px-4 sm:h-24 sm:px-6">
          <img src="/vitascheduler-logo.png" alt="VitaScheduler logo" className="h-12 w-auto object-contain sm:h-16" />
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 py-10 sm:px-6 md:py-20">
        <section
          aria-label="Set a new password"
          className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          {saved ? (
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
              <h1 className="mt-3 text-xl font-semibold text-slate-900">Password updated</h1>
              <p className="mt-1 mb-6 text-sm text-slate-500">Use your new password the next time you log in.</p>
              <button type="button" onClick={onDone} className="btn-primary w-full justify-center">
                Continue to VitaScheduler
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <KeyRound className="h-6 w-6 text-brand-600" aria-hidden="true" />
                <h1 className="mt-3 text-xl font-semibold text-slate-900">Set a new password</h1>
                <p className="mt-1 text-sm text-slate-500">Choose a password you haven’t used for VitaScheduler before.</p>
              </div>

              <div>
                <label htmlFor="reset-password" className="label-base">New password</label>
                <PasswordInput
                  id="reset-password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a password"
                  className="input-base"
                  maxLength={72}
                  aria-describedby="reset-password-rules"
                  required
                />
                <PasswordRequirements id="reset-password-rules" password={password} />
              </div>

              <div>
                <label htmlFor="reset-confirm-password" className="label-base">Confirm new password</label>
                <PasswordInput
                  id="reset-confirm-password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Type it again"
                  className="input-base"
                  maxLength={72}
                  required
                />
              </div>

              {errorMessage && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {errorMessage}
                </p>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full justify-center">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Save new password
              </button>

              <button
                type="button"
                onClick={cancel}
                className="w-full text-center text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"
              >
                Cancel and sign out
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
