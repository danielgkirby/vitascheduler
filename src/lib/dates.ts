export function localDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimeOfDay(time: string): string {
  const [hh, mm] = time.split(':').map(Number);
  const date = new Date(2000, 0, 1, hh, mm);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function minutesOfDay(time: string): number {
  const [hh, mm] = time.split(':').map(Number);
  return hh * 60 + mm;
}

export function currentMinutes(now: Date): number {
  return now.getHours() * 60 + now.getMinutes();
}

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
