import { describe, expect, it } from 'vitest';
import { failedPasswordRules, passwordRuleError } from '../src/lib/passwordRules';

const failedIds = (password: string) => failedPasswordRules(password).map((rule) => rule.id);

describe('password rules', () => {
  it('accepts a password with 8+ characters, a capital letter, and a symbol', () => {
    expect(failedIds('Sunlight#42')).toEqual([]);
    expect(passwordRuleError('Sunlight#42')).toBeNull();
  });

  it('requires at least 8 characters', () => {
    expect(failedIds('Ab#1234')).toEqual(['length']);
    expect(failedIds('Ab#12345')).toEqual([]);
  });

  it('requires a capital letter', () => {
    expect(failedIds('sunlight#42')).toEqual(['uppercase']);
  });

  it('requires a symbol, and does not count spaces as one', () => {
    expect(failedIds('Sunlight42')).toEqual(['symbol']);
    expect(failedIds('Sunlight 42')).toEqual(['symbol']);
    expect(failedIds('Sunlight_42')).toEqual([]);
  });

  it('lists every missing rule in one sentence', () => {
    expect(passwordRuleError('abc')).toBe('Your password needs at least 8 characters, one capital letter, and one symbol.');
    expect(passwordRuleError('abcdefgh')).toBe('Your password needs one capital letter and one symbol.');
    expect(passwordRuleError('Abcdefgh')).toBe('Your password needs one symbol.');
  });
});
