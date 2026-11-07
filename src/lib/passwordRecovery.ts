// Detects when the app was opened from a Supabase "reset your password" email link.
//
// The link lands on the app with a URL fragment like `#access_token=…&type=recovery`.
// supabase-js reads that fragment, signs the user in, and then erases it from the URL,
// so this module must be evaluated BEFORE the Supabase client is created
// (src/lib/supabase.ts imports it first for that reason). This module must not import
// the Supabase client itself, or that ordering would break.

const STORAGE_KEY = 'vita-password-recovery';

export interface RecoveryLink {
  isRecovery: boolean;
  /** A user-facing message when the email link was expired, already used, or invalid. */
  error: string | null;
}

export function parseRecoveryHash(hash: string): RecoveryLink {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (params.has('error') || params.has('error_code')) {
    return {
      isRecovery: false,
      error: params.get('error_code') === 'otp_expired'
        ? 'That email link has expired or was already used. Please request a new one.'
        : 'That email link is not valid. Please request a new one.',
    };
  }
  return { isRecovery: params.get('type') === 'recovery', error: null };
}

// sessionStorage keeps the "you still need to set a new password" state if the user
// refreshes mid-reset, but forgets it when the tab closes. The in-memory value covers
// browsers where storage is blocked (e.g. some private modes).
let pendingInMemory = false;

export function isRecoveryPending(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === '1' || pendingInMemory;
  } catch {
    return pendingInMemory;
  }
}

export function markRecoveryPending(): void {
  pendingInMemory = true;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // In-memory flag still applies for this page load.
  }
}

export function clearRecoveryPending(): void {
  pendingInMemory = false;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
}

let linkError: string | null = null;

if (typeof window !== 'undefined') {
  const initial = parseRecoveryHash(window.location.hash);
  if (initial.isRecovery) markRecoveryPending();
  linkError = initial.error;
}

export function peekLinkError(): string | null {
  return linkError;
}

export function clearLinkError(): void {
  linkError = null;
}
