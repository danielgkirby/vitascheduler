import { describe, expect, it } from 'vitest';
import { parseRecoveryHash } from '../src/lib/passwordRecovery';

describe('parseRecoveryHash', () => {
  it('recognizes a Supabase password-reset link', () => {
    expect(parseRecoveryHash('#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=recovery'))
      .toEqual({ isRecovery: true, error: null });
  });

  it('ignores other sign-in links such as email confirmation', () => {
    expect(parseRecoveryHash('#access_token=abc&type=signup')).toEqual({ isRecovery: false, error: null });
  });

  it('ignores an empty hash', () => {
    expect(parseRecoveryHash('')).toEqual({ isRecovery: false, error: null });
  });

  it('explains an expired or already-used link', () => {
    const result = parseRecoveryHash('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    expect(result.isRecovery).toBe(false);
    expect(result.error).toMatch(/expired or was already used/);
  });

  it('gives a generic message for other link errors', () => {
    expect(parseRecoveryHash('#error=server_error&error_code=unexpected_failure').error).toMatch(/not valid/);
  });
});
