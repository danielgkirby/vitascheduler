import { describe, expect, it } from 'vitest';
import { ageOn, birthDateError, birthDateLimits, describeBirthday, MAX_AGE, parseBirthDate } from '../src/lib/birthday';

// Saturday 7 Nov 2026, local time
const TODAY = new Date(2026, 10, 7, 17, 0);

describe('reading a birthday', () => {
  it('accepts real dates and rejects impossible ones', () => {
    expect(parseBirthDate('2004-03-15')).toEqual({ year: 2004, month: 3, day: 15 });
    expect(parseBirthDate('2023-02-30')).toBeNull(); // no 30 Feb
    expect(parseBirthDate('2023-02-29')).toBeNull(); // 2023 isn't a leap year
    expect(parseBirthDate('2024-02-29')).not.toBeNull();
    expect(parseBirthDate('03/15/2004')).toBeNull();
    expect(parseBirthDate('')).toBeNull();
  });
});

describe('age', () => {
  it('counts whole years, turning older on the birthday itself', () => {
    expect(ageOn('2004-11-07', TODAY)).toBe(22); // birthday today
    expect(ageOn('2004-11-08', TODAY)).toBe(21); // birthday tomorrow
    expect(ageOn('2004-11-06', TODAY)).toBe(22);
    expect(ageOn('2026-11-07', TODAY)).toBe(0); // born today
  });

  it('handles 29 February birthdays', () => {
    expect(ageOn('2004-02-29', new Date(2026, 1, 28))).toBe(21);
    expect(ageOn('2004-02-29', new Date(2026, 2, 1))).toBe(22);
  });
});

describe(`only ages up to ${MAX_AGE}`, () => {
  it('allows exactly 100, but not 101', () => {
    expect(birthDateError('1926-11-07', TODAY)).toBeNull(); // turned 100 today
    expect(birthDateError('1925-11-08', TODAY)).toBeNull(); // 100, turns 101 tomorrow
    expect(birthDateError('1925-11-07', TODAY)).toMatch(/up to 100/); // turned 101 today
    expect(birthDateError('1900-01-01', TODAY)).toMatch(/up to 100/);
  });

  it('rejects the future, blanks and non-dates', () => {
    expect(birthDateError('2026-11-08', TODAY)).toMatch(/future/);
    expect(birthDateError('', TODAY)).toMatch(/Enter your birthday/);
    expect(birthDateError('2023-02-30', TODAY)).toMatch(/real date/);
    expect(birthDateError('2004-03-15', TODAY)).toBeNull();
  });

  it('gives the date picker matching limits', () => {
    const { min, max } = birthDateLimits(TODAY);
    expect(max).toBe('2026-11-07');
    expect(min).toBe('1925-11-08');
    expect(birthDateError(min, TODAY)).toBeNull();
    expect(birthDateError(max, TODAY)).toBeNull();
  });
});

describe('profile display', () => {
  it('shows the date and age', () => {
    expect(describeBirthday('2004-03-15', TODAY)).toBe('22 years old · Mar 15, 2004');
    expect(describeBirthday('2025-11-07', TODAY)).toMatch(/^1 year old · /);
  });
});
