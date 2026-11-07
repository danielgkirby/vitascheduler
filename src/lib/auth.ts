import { supabase } from '@/lib/supabase';
import { recordVisitEvent, type PilotVisit } from '@/lib/pilot';

export interface Credentials {
  email: string;
  password: string;
}

function describeAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('already registered')) return 'An account with this email already exists. Try logging in instead.';
  if (lower.includes('invalid login credentials')) return 'That email and password do not match an account.';
  if (lower.includes('email not confirmed')) return 'Please confirm your email address before logging in.';
  if (lower.includes('password should be at least')) return 'Your password must be at least 8 characters.';
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network error. Check your connection and try again.';
  }
  return 'Something went wrong. Please try again.';
}

export async function signUp({ email, password }: Credentials, visit: PilotVisit): Promise<{ signedIn: boolean }> {
  const started = await recordVisitEvent(visit, { event: 'onboarding_started' });
  const viewed = await recordVisitEvent(visit, { event: 'step_view', step: 'signup' });
  if (visit.ref && (!started || !viewed)) {
    throw new Error('Could not register your invitation. Check your connection and try again.');
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { pilot_visit_id: visit.id } },
  });
  if (error) throw new Error(describeAuthError(error.message));
  return { signedIn: data.session !== null };
}

export async function signIn({ email, password }: Credentials): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(describeAuthError(error.message));
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(describeAuthError(error.message));
}
