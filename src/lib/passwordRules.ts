// One place for the password rules used by sign-up, password reset, and the
// profile "change password" dialog, so the three can never disagree.
//
// These checks run in the browser to give instant feedback. For the rules to be
// truly enforced, the same requirements should also be set in Supabase
// (Authentication → Providers → Email → password requirements).

export interface PasswordRule {
  id: 'length' | 'uppercase' | 'symbol';
  /** Shown in the live checklist under the password field. */
  label: string;
  /** Used in the error sentence, e.g. "Your password needs one capital letter." */
  missing: string;
  test: (password: string) => boolean;
}

export const MIN_PASSWORD_LENGTH = 8;

export const PASSWORD_RULES: PasswordRule[] = [
  {
    id: 'length',
    label: `At least ${MIN_PASSWORD_LENGTH} characters`,
    missing: `at least ${MIN_PASSWORD_LENGTH} characters`,
    test: (password) => password.length >= MIN_PASSWORD_LENGTH,
  },
  {
    id: 'uppercase',
    label: 'One capital letter (A–Z)',
    missing: 'one capital letter',
    test: (password) => /[A-Z]/.test(password),
  },
  {
    id: 'symbol',
    label: 'One symbol, like ! @ # $ %',
    missing: 'one symbol',
    // Anything that isn't a letter, number, or space counts as a symbol.
    test: (password) => /[^A-Za-z0-9\s]/.test(password),
  },
];

export function failedPasswordRules(password: string): PasswordRule[] {
  return PASSWORD_RULES.filter((rule) => !rule.test(password));
}

/** A single readable sentence listing what's missing, or null if the password passes. */
export function passwordRuleError(password: string): string | null {
  const missing = failedPasswordRules(password).map((rule) => rule.missing);
  if (missing.length === 0) return null;
  const list = missing.length === 1
    ? missing[0]
    : `${missing.slice(0, -1).join(', ')}${missing.length > 2 ? ',' : ''} and ${missing[missing.length - 1]}`;
  return `Your password needs ${list}.`;
}
