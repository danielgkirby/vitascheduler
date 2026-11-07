import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { signIn, signUp } from '@/lib/auth';
import { recordVisitEvent, type PilotVisit } from '@/lib/pilot';

export type AuthMode = 'signup' | 'login';

interface AuthFormProps {
  mode: AuthMode;
  visit: PilotVisit;
  onModeChange: (mode: AuthMode) => void;
}

const MIN_PASSWORD_LENGTH = 8;

export default function AuthForm({ mode, visit, onModeChange }: AuthFormProps) {
  const isSignup = mode === 'signup';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function switchMode(next: AuthMode) {
    setErrorMessage(null);
    setNotice(null);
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
    if (isSignup && password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Your password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (isSignup && password !== confirmPassword) {
      setErrorMessage('The two passwords do not match.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setNotice(null);
    try {
      if (isSignup) {
        const { signedIn } = await signUp({ email: trimmedEmail, password }, visit);
        if (!signedIn) {
          setSubmitting(false);
          setPassword('');
          setConfirmPassword('');
          setNotice('Check your email for a confirmation link, then log in.');
          onModeChange('login');
        }
      } else {
        await signIn({ email: trimmedEmail, password });
      }
    } catch (err) {
      void recordVisitEvent(visit, { event: 'operation_failed', operation: isSignup ? 'signup' : 'signin' });
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  }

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

      <div>
        <label htmlFor="auth-password" className="label-base">Password</label>
        <input
          id="auth-password"
          type="password"
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
          className="input-base"
          maxLength={72}
          required
        />
      </div>

      {isSignup && (
        <div>
          <label htmlFor="auth-confirm-password" className="label-base">Confirm password</label>
          <input
            id="auth-confirm-password"
            type="password"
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
        {isSignup ? 'Create account' : 'Log in'}
      </button>

      <p className="text-center text-sm text-slate-500">
        {isSignup ? 'Already have an account?' : 'New to VitaScheduler?'}{' '}
        <button
          type="button"
          onClick={() => switchMode(isSignup ? 'login' : 'signup')}
          className="font-semibold text-brand-700 transition-colors hover:text-brand-800"
        >
          {isSignup ? 'Log in' : 'Create an account'}
        </button>
      </p>
    </form>
  );
}
