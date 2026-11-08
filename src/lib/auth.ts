import { supabase } from '@/lib/supabase';
import type { PilotVisit } from '@/lib/pilot';

export interface Credentials {
  email: string;
  password: string;
}

export const SIGNUP_NEUTRAL_NOTICE = 'Your account is ready. Log in with your email and password.';
export const ACCOUNT_EXISTS_MESSAGE =
  'An account with this email already exists. Log in with the correct password or reset your password.';

function describeAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return 'That email and password do not match an account.';
  if (lower.includes('email not confirmed')) return 'Please confirm your email address before logging in.';
  if (lower.includes('password should be at least')) return 'Your password must be at least 8 characters.';
  if (lower.includes('known to be weak') || lower.includes('weak password')) {
    return 'That password is too common or easy to guess. Choose a more unique password with at least 8 characters.';
  }
  if (lower.includes('email rate limit')) {
    return 'Confirmation emails are temporarily unavailable. Please try again later.';
  }
  if (lower.includes('should contain')) {
    return 'Your password needs at least 8 characters, one capital letter, and one symbol.';
  }
  if (lower.includes('should be different')) return 'Choose a new password that is different from your current one.';
  if (lower.includes('for security purposes')) return 'Please wait a minute before requesting another email.';
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network error. Check your connection and try again.';
  }
  return 'Something went wrong. Please try again.';
}

export async function signUp({ email, password }: Credentials, visit?: PilotVisit): Promise<{ signedIn: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    ...(visit ? { options: { data: { pilot_visit_id: visit.id } } } : {}),
  });
  if (error) {
    if (error.message.toLowerCase().includes('already registered')) throw new Error(ACCOUNT_EXISTS_MESSAGE);
    throw new Error(describeAuthError(error.message));
  }
  return { signedIn: data.session !== null };
}

export async function signIn({ email, password }: Credentials): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(describeAuthError(error.message));
}

// Same wording whether or not the email has an account, so the form can't be used
// to find out who is signed up.
export const RESET_NEUTRAL_NOTICE =
  'If an account exists for that email, we sent a link to reset your password. Check your inbox and spam folder.';

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // The email link brings the user back to this app, where AuthGate shows the
    // "Set a new password" screen. This URL must be allowed in Supabase
    // (Authentication → URL Configuration → Redirect URLs).
    redirectTo: `${window.location.origin}/`,
  });
  if (error) throw new Error(describeAuthError(error.message));
}

/** Saves a new password for the user signed in through a reset link. */
export async function setNewPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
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
