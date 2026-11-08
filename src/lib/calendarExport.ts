import type { Medication } from '@/types';

/**
 * Builds an .ics calendar file with a repeating event (and alarm) for each dose time.
 * The phone's own calendar then reminds the user even when VitaScheduler is closed,
 * with no server involved.
 *
 * Privacy: event text never names a medication. Calendars sync to Google/Apple and show
 * on lock screens, so titles only say how many doses are due.
 */

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const; // index = Date.getDay()
const EVENT_MINUTES = 10;

export const CALENDAR_FILE_NAME = 'vitascheduler-dose-reminders.ics';

interface DoseSlot {
  time: string; // HH:MM
  days: number[]; // sorted, 0 = Sunday
  doses: number;
}

/** Groups active schedules by time and the number of doses due on each weekday. */
export function collectDoseSlots(medications: Medication[]): DoseSlot[] {
  const countsByTime = new Map<string, number[]>();
  for (const medication of medications) {
    for (const schedule of medication.medication_schedules) {
      if (!schedule.is_active || schedule.days_of_week.length === 0) continue;
      const time = schedule.time_of_day.slice(0, 5);
      if (!/^\d{2}:\d{2}$/.test(time)) continue;
      const days = [...new Set(schedule.days_of_week)].filter((d) => d >= 0 && d <= 6).sort();
      if (days.length === 0) continue;
      const counts = countsByTime.get(time) ?? [0, 0, 0, 0, 0, 0, 0];
      for (const day of days) counts[day] += 1;
      countsByTime.set(time, counts);
    }
  }

  const slots: DoseSlot[] = [];
  for (const [time, counts] of countsByTime) {
    const daysByDoseCount = new Map<number, number[]>();
    counts.forEach((doses, day) => {
      if (doses === 0) return;
      const days = daysByDoseCount.get(doses) ?? [];
      days.push(day);
      daysByDoseCount.set(doses, days);
    });
    for (const [doses, days] of daysByDoseCount) slots.push({ time, days, doses });
  }
  return slots.sort((a, b) => a.time.localeCompare(b.time) || a.days.join().localeCompare(b.days.join()));
}

const pad = (n: number) => String(n).padStart(2, '0');

function dateStamp(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function utcStamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

/** First day on or after `from` that falls on one of `days` (the repeating rule must start on a real occurrence). */
function firstOccurrence(from: Date, days: number[]): Date {
  for (let offset = 0; offset < 7; offset++) {
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
    if (days.includes(day.getDay())) return day;
  }
  return from;
}

function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Calendar files must wrap lines longer than 75 characters (continuation lines start with a space). */
function fold(line: string): string {
  if (line.length <= 75) return line;
  const parts = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) parts.push(` ${line.slice(i, i + 74)}`);
  return parts.join('\r\n');
}

export function buildDoseCalendar(medications: Medication[], now: Date, appUrl: string): string | null {
  const slots = collectDoseSlots(medications);
  if (slots.length === 0) return null;

  const stamp = utcStamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VitaScheduler//Dose reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:VitaScheduler doses',
  ];

  for (const slot of slots) {
    const [hours, minutes] = slot.time.split(':');
    const title = slot.doses === 1 ? 'VitaScheduler: 1 dose due' : `VitaScheduler: ${slot.doses} doses due`;
    const description = `Time for ${slot.doses === 1 ? 'a scheduled dose' : `${slot.doses} scheduled doses`}. Open VitaScheduler to see which and log them: ${appUrl}`;
    lines.push(
      'BEGIN:VEVENT',
      // Stable id per time+days, so re-importing an updated schedule can replace the old event.
      `UID:dose-${hours}${minutes}-${slot.days.map((d) => WEEKDAYS[d]).join('')}@vitascheduler`,
      `DTSTAMP:${stamp}`,
      // No time zone on purpose ("floating" time): 8:00 AM stays 8:00 AM wherever the phone is.
      `DTSTART:${dateStamp(firstOccurrence(now, slot.days))}T${hours}${minutes}00`,
      `DURATION:PT${EVENT_MINUTES}M`,
      `RRULE:FREQ=WEEKLY;BYDAY=${slot.days.map((d) => WEEKDAYS[d]).join(',')}`,
      `SUMMARY:${escapeText(title)}`,
      `DESCRIPTION:${escapeText(description)}`,
      `URL:${appUrl}`,
      'TRANSP:TRANSPARENT', // don't mark the user as busy
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(title)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
