import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { RESET_NEUTRAL_NOTICE, SIGNUP_NEUTRAL_NOTICE, requestPasswordReset, signIn, signUp } from '@/lib/auth';
import { passwordRuleError } from '@/lib/passwordRules';
import { recordVisitEvent, type PilotVisit } from '@/lib/pilot';
import PasswordRequirements from '@/components/auth/PasswordRequirements';
import PasswordInput from '@/components/auth/PasswordInput';

export type AuthMode = 'signup' | 'login' | 'reset';

interface AuthFormProps {
  mode: AuthMode;
  visit: PilotVisit;
  onModeChange: (mode: AuthMode) => void;
  /** Shown when the form first appears, e.g. an expired email link. */
  initialError?: string | null;
}

export default function AuthForm({ mode, visit, onModeChange, initialError = null }: AuthFormProps) {
  const isSignup = mode === 'signup';
  const isReset = mode === 'reset';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  function switchMode(next: AuthMode) {
    setErrorMessage(null);
    setNotice(null);
    setPassword('');
    setConfirmPassword('');
    onModeChange(next);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (isSignup) {
      const ruleError = passwordRuleError(password);
      if (ruleError) {
        setErrorMessage(ruleError);
        return;
      }
    }
    if (isSignup && password !== confirmPassword) {
      setErrorMessage('The two passwords do not match.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setNotice(null);
    try {
      if (isReset) {
        await requestPasswordReset(trimmedEmail);
        setNotice(RESET_NEUTRAL_NOTICE);
        setSubmitting(false);
      } else if (isSignup) {
        const { signedIn } = await signUp({ email: trimmedEmail, password }, visit);
        if (!signedIn) {
          setSubmitting(false);
          setPassword('');
          setConfirmPassword('');
          setNotice(SIGNUP_NEUTRAL_NOTICE);
          onModeChange('login');
        }
      } else {
        await signIn({ email: trimmedEmail, password });
      }
    } catch (err) {
      // Pilot analytics only defines signup/signin operations, so reset failures aren't recorded.
      if (!isReset) {
        void recordVisitEvent(visit, { event: 'operation_failed', operation: isSignup ? 'signup' : 'signin' });
      }
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  }

  const submitLabel = isReset ? 'Send reset link' : isSignup ? 'Create account' : 'Log in';

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="auth-email" className="label-base">Email</label>
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="input-base"
          maxLength={254}
          required
        />
      </div>

      {!isReset && (
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="auth-password" className="label-base">Password</label>
            {!isSignup && (
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="text-sm font-medium text-brand-700 transition-colors hover:text-brand-800"
              >
                Forgot password?
              </button>
            )}
          </div>
          <PasswordInput
            id="auth-password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isSignup ? 'Create a password' : 'Your password'}
            className="input-base"
            maxLength={72}
            aria-describedby={isSignup ? 'signup-password-rules' : undefined}
            required
          />
          {isSignup && <PasswordRequirements id="signup-password-rules" password={password} />}
        </div>
      )}

      {isSignup && (
        <div>
          <label htmlFor="auth-confirm-password" className="label-base">Confirm password</label>
          <PasswordInput
            id="auth-confirm-password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Type it again"
            className="input-base"
            maxLength={72}
            required
          />
        </div>
      )}

      {errorMessage && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <button type="submit" disabled={submitting} className="btn-primary w-full justify-center">
        {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {submitLabel}
      </button>

      <p className="text-center text-sm text-slate-500">
        {isReset ? 'Remembered it?' : isSignup ? 'Already have an account?' : 'New to VitaScheduler?'}{' '}
        <button
          type="button"
          onClick={() => switchMode(isSignup || isReset ? 'login' : 'signup')}
          className="font-semibold text-brand-700 transition-colors hover:text-brand-800"
        >
          {isSignup || isReset ? 'Log in' : 'Create an account'}
        </button>
      </p>
    </form>
  );
}
