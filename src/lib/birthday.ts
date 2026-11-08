import { localDateString } from '@/lib/dates';

/** Oldest age the app accepts. */
export const MAX_AGE = 100;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Reads "YYYY-MM-DD" as a local calendar date (no time zone shifting); null if it isn't a real date. */
export function parseBirthDate(value: string): { year: number; month: number; day: number } | null {
  const match = DATE_PATTERN.exec(value.trim());
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  // Rejects dates like 2023-02-30 that JavaScript would quietly roll over to March.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day };
}

/** Whole years old on `today`. Someone born on 29 Feb turns a year older on 1 Mar in other years. */
export function ageOn(birthDate: string, today: Date): number | null {
  const born = parseBirthDate(birthDate);
  if (!born) return null;
  let age = today.getFullYear() - born.year;
  const month = today.getMonth() + 1;
  if (month < born.month || (month === born.month && today.getDate() < born.day)) age -= 1;
  return age;
}

/** Earliest and latest birthdays allowed today, as "YYYY-MM-DD" (for the date picker's min/max). */
export function birthDateLimits(today: Date): { min: string; max: string } {
  // 100 or younger means born after this day 101 years ago.
  const earliest = new Date(today.getFullYear() - (MAX_AGE + 1), today.getMonth(), today.getDate() + 1);
  return { min: localDateString(earliest), max: localDateString(today) };
}

/** An error message to show, or null if the birthday is fine. */
export function birthDateError(value: string, today: Date): string | null {
  if (!value.trim()) return 'Enter your birthday.';
  if (!parseBirthDate(value)) return 'Enter a real date, like 2004-03-15.';
  const age = ageOn(value, today)!;
  if (age < 0) return "Your birthday can't be in the future.";
  if (age > MAX_AGE) return `Ages up to ${MAX_AGE} only. Please check the year.`;
  return null;
}

/** e.g. "21 years old · Mar 15, 2004". Age first, so it still shows when a phone cuts the line short. */
export function describeBirthday(birthDate: string, today: Date): string {
  const born = parseBirthDate(birthDate);
  if (!born) return 'Not set';
  const label = new Date(born.year, born.month - 1, born.day).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  const age = ageOn(birthDate, today);
  return age === null ? label : `${age} ${age === 1 ? 'year' : 'years'} old · ${label}`;
}
