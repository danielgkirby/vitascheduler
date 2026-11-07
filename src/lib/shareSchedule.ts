import { formatTimeOfDay } from '@/lib/dates';
import type { WeekDay } from '@/lib/week';

export interface ShareableDose {
  time: string;
  name: string;
  statusLabel: string;
}

export const DOSE_STATE_LABELS: Record<string, string> = {
  taken: 'Taken',
  skipped: 'Skipped',
  postponed: 'Postponed',
  missed: 'Missed',
  due: 'Due now',
  upcoming: 'Upcoming',
};

function doseLine(dose: ShareableDose): string {
  return `- ${formatTimeOfDay(dose.time)}: ${dose.name} (${dose.statusLabel})`;
}

export function buildDaySummary(dayLabel: string, doses: ShareableDose[]): string {
  if (doses.length === 0) return `${dayLabel}\nNothing scheduled.`;
  return [dayLabel, ...doses.map(doseLine)].join('\n');
}

export function buildWeekSummary(rangeLabel: string, days: WeekDay[]): string {
  const sections = days.map((day) => {
    const label = day.date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
    const doses = day.doses.map((dose) => ({
      time: dose.time,
      name: dose.medication.name,
      statusLabel: DOSE_STATE_LABELS[dose.state] ?? dose.state,
    }));
    return buildDaySummary(label, doses);
  });
  return [`Weekly schedule: ${rangeLabel}`, ...sections].join('\n\n');
}

export type ShareOutcome = 'shared' | 'copied' | 'dismissed';

export async function shareSchedule(title: string, text: string): Promise<ShareOutcome> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'dismissed';
    }
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
