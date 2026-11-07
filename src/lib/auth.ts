import { supabase } from '@/lib/supabase';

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

export async function signUp({ email, password }: Credentials): Promise<{ signedIn: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email, password });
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
