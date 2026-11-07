import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CalendarPlus } from 'lucide-react';
import { buildDoseCalendar, CALENDAR_FILE_NAME } from '@/lib/calendarExport';
import type { Medication } from '@/types';

const FEEDBACK_MS = 6000;

/**
 * Downloads the dose schedule as calendar events with alarms, so the phone's calendar
 * reminds the user even when VitaScheduler is closed. Hidden in the native iPhone app,
 * which schedules its own notifications.
 */
export default function AddToCalendarButton({ medications }: { medications: Medication[] }) {
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!downloaded) return;
    const id = window.setTimeout(() => setDownloaded(false), FEEDBACK_MS);
    return () => window.clearTimeout(id);
  }, [downloaded]);

  if (Capacitor.isNativePlatform()) return null;
  const hasSchedule = medications.some((m) => m.medication_schedules.some((s) => s.is_active && s.days_of_week.length > 0));
  if (!hasSchedule) return null;

  function handleDownload() {
    const ics = buildDoseCalendar(medications, new Date(), window.location.origin);
    if (!ics) return;
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = CALENDAR_FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Give the browser a moment to start the download before freeing the file.
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setDownloaded(true);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleDownload}
        className="btn-secondary whitespace-nowrap"
        aria-label="Add to calendar"
        title="Add your dose times to your phone's calendar so it reminds you even when this app is closed"
      >
        <CalendarPlus className="h-4 w-4 text-brand-600" aria-hidden="true" />
        {/* Short label on phones so Calendar, Share and Print fit on one row */}
        <span className="sm:hidden">Calendar</span>
        <span className="hidden sm:inline">Add to calendar</span>
      </button>
      <p role="status" aria-live="polite" className="absolute right-0 top-full z-10 mt-1 w-64 text-right text-xs text-slate-500">
        {downloaded ? 'Downloaded. Open the file to add reminders to your calendar.' : ''}
      </p>
    </div>
  );
}
