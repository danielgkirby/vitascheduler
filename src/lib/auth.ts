import { supabase } from '@/lib/supabase';
import { recordVisitEvent, type PilotVisit } from '@/lib/pilot';

export interface Credentials {
  email: string;
  password: string;
}

export const SIGNUP_NEUTRAL_NOTICE = 'If you receive a confirmation email, follow its link before logging in.';

function describeAuthError(message: string): string {
  const lower = message.toLowerCase();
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
  if (error) {
    // Do not reveal whether this email already has an account.
    if (error.message.toLowerCase().includes('already registered')) return { signedIn: false };
    throw new Error(describeAuthError(error.message));
  }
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

export interface EmailChangeResult {
  confirmationPending: boolean;
}

export async function changeEmail(newEmail: string): Promise<EmailChangeResult> {
  const { data, error } = await supabase.auth.updateUser({ email: newEmail });
  if (error) {
    if (error.message.toLowerCase().includes('already')) {
      throw new Error('That email address is already used by another account.');
    }
    throw new Error(describeAuthError(error.message));
  }
  return { confirmationPending: Boolean(data.user?.new_email) };
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user?.email) throw new Error('Please log in again to change your password.');

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: userData.user.email,
    password: currentPassword,
  });
  if (verifyError) throw new Error('Your current password is not correct.');

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(describeAuthError(error.message));
}

export async function deleteAccount(): Promise<void> {
  const { data, error } = await supabase.functions.invoke<{ deleted?: boolean; error?: string }>('delete-account');
  if (error || !data?.deleted) {
    throw new Error(data?.error ?? 'Could not delete your account. Please try again.');
  }
  await supabase.auth.signOut({ scope: 'local' });
}
