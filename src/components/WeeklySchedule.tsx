import { useMemo } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Printer, RefreshCw } from 'lucide-react';
import WeekDayCard from '@/components/WeekDayCard';
import ShareScheduleButton from '@/components/ShareScheduleButton';
import { localDateString } from '@/lib/dates';
import { buildWeekSummary } from '@/lib/shareSchedule';
import { addDays, buildWeek, startOfWeek, summarizeWeek } from '@/lib/week';
import type { DoseLog, Medication, MedicationGuidance } from '@/types';

export interface WeeklyViewProps {
  now: Date;
  medications: Medication[];
  guidance: Map<string, MedicationGuidance>;
  onBackToToday: () => void;
}

interface WeeklyScheduleProps extends WeeklyViewProps {
  weekStart: Date;
  onChangeWeek: (date: Date) => void;
  logs: DoseLog[];
  state?: 'loading' | 'ready' | 'error';
  errorMessage?: string | null;
  retry?: () => void;
  allowExports?: boolean;
}

export default function WeeklySchedule({
  now, medications, guidance, onBackToToday, weekStart, onChangeWeek, logs,
  state = 'ready', errorMessage, retry, allowExports = true,
}: WeeklyScheduleProps) {
  const currentWeekStart = useMemo(() => startOfWeek(now), [now]);
  const weekEnd = addDays(weekStart, 6);
  const isCurrentWeek = localDateString(weekStart) === localDateString(currentWeekStart);

  const days = useMemo(
    () => buildWeek(weekStart, medications, logs, now),
    [weekStart, medications, logs, now],
  );
  const totals = useMemo(() => summarizeWeek(days), [days]);

  const rangeLabel = `${weekStart.toLocaleDateString([], { month: 'short', day: 'numeric' })} to ${weekEnd.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`;

  const shareText = useMemo(() => buildWeekSummary(rangeLabel, days), [rangeLabel, days]);

  return (
    <div id="printable-schedule" className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToToday}
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 transition-colors duration-200 hover:text-brand-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Today
          </button>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Weekly view</h1>
          <p className="mt-1 text-sm text-slate-500">{rangeLabel}</p>
        </div>

        <div className="print:hidden flex flex-wrap items-center gap-2">
          {!isCurrentWeek && (
            <button type="button" onClick={() => onChangeWeek(currentWeekStart)} className="btn-secondary !py-2">
              This week
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeWeek(addDays(weekStart, -7))}
            aria-label="Previous week"
            className="btn-secondary !p-2.5"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onChangeWeek(addDays(weekStart, 7))}
            aria-label="Next week"
            className="btn-secondary !p-2.5"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          {allowExports && <><ShareScheduleButton title={`Weekly schedule: ${rangeLabel}`} text={shareText} />
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Print
          </button></>}
        </div>
      </header>

      {state === 'loading' && (
        <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
          Loading this week
        </div>
      )}

      {state === 'error' && (
        <div role="alert" className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">We could not load this week</h2>
          <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>
          <button type="button" onClick={retry} className="btn-primary mt-6">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {state === 'ready' && (
        <>
          <section
            aria-label="Week summary"
            className="grid gap-4 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 p-5 text-white shadow-lg shadow-brand-900/10 sm:grid-cols-3 sm:p-6"
          >
            <div>
              <p className="text-sm font-medium text-brand-100">Week completion</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight">
                {totals.percent === null ? '--' : `${totals.percent}%`}
              </p>
            </div>
            <div className="flex flex-col justify-center sm:col-span-2">
              <p className="text-sm text-brand-50">
                {totals.percent === null
                  ? 'No doses have come due this week yet.'
                  : `${totals.taken} taken · ${totals.skipped} skipped · ${totals.missed} missed`}
              </p>
            </div>
          </section>

          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {days.map((day) => (
              <WeekDayCard key={day.dateKey} day={day} guidance={guidance} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
