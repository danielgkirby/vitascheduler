import { useMemo } from 'react';
import { BellRing, CalendarCheck, CalendarDays, Pill, Printer, Sparkles } from 'lucide-react';
import DoseRow from '@/components/DoseRow';
import RefillAlerts from '@/components/RefillAlerts';
import ReminderBanner from '@/components/ReminderBanner';
import ShareScheduleButton from '@/components/ShareScheduleButton';
import type { DueAlert, NotificationPermissionState } from '@/hooks/useDoseReminders';
import { formatTimeOfDay, localDateString } from '@/lib/dates';
import { buildDailyDoses } from '@/lib/doses';
import { buildDaySummary, DOSE_STATE_LABELS } from '@/lib/shareSchedule';
import { addDays, startOfWeek } from '@/lib/week';
import type { DailyDose, DoseStatus, Medication, MedicationGuidance } from '@/types';

interface TodayViewProps {
  now: Date;
  selectedDay: Date;
  onSelectDay: (day: Date) => void;
  doses: DailyDose[];
  hasMedications: boolean;
  busy: boolean;
  permission: NotificationPermissionState;
  onRequestPermission: () => void;
  onRecord: (dose: DailyDose, status: DoseStatus) => void;
  onUndo: (dose: DailyDose) => void;
  onGoToCabinet: () => void;
  onOpenWeek: () => void;
  alerts: DueAlert[];
  onDismissAlert: (key: string) => void;
  guidance: Map<string, MedicationGuidance>;
  medications: Medication[];
}

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function DoseGroup({
  title,
  doses,
  busy,
  guidance,
  onRecord,
  onUndo,
}: {
  title: string;
  doses: DailyDose[];
  busy: boolean;
  guidance: Map<string, MedicationGuidance>;
  onRecord: (dose: DailyDose, status: DoseStatus) => void;
  onUndo: (dose: DailyDose) => void;
}) {
  if (doses.length === 0) return null;
  return (
    <section aria-label={title}>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        {title} <span className="ml-1 text-slate-400">{doses.length}</span>
      </h3>
      <ul className="space-y-3">
        {doses.map((dose) => (
          <DoseRow
            key={dose.key}
            dose={dose}
            guidance={guidance.get(dose.medication.id)}
            busy={busy}
            onRecord={(status) => onRecord(dose, status)}
            onUndo={() => onUndo(dose)}
          />
        ))}
      </ul>
    </section>
  );
}

export default function TodayView({
  now,
  selectedDay,
  onSelectDay,
  doses,
  hasMedications,
  busy,
  permission,
  onRequestPermission,
  onRecord,
  onUndo,
  onGoToCabinet,
  onOpenWeek,
  alerts,
  onDismissAlert,
  guidance,
  medications,
}: TodayViewProps) {
  const selectedKey = localDateString(selectedDay);
  const isToday = selectedKey === localDateString(now);
  const dateLabel = selectedDay.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  const weekStart = startOfWeek(now);
  const weekDays = WEEK_ORDER.map((offset) => addDays(weekStart, offset));

  const missed = doses.filter((d) => d.state === 'missed');
  const due = doses.filter((d) => d.state === 'due');
  const upcoming = doses.filter((d) => d.state === 'upcoming');
  const logged = doses.filter((d) => d.state === 'logged');
  const takenCount = logged.filter((d) => d.status === 'taken').length;
  const progress = doses.length === 0 ? 0 : Math.round((logged.length / doses.length) * 100);
  const nextDose = useMemo(() => {
    if (!isToday || doses.length > 0) return null;
    for (let offset = 1; offset <= 7; offset++) {
      const day = addDays(selectedDay, offset);
      const [dose] = buildDailyDoses(medications, [], day, now);
      if (dose) return { day, dose };
    }
    return null;
  }, [doses.length, isToday, medications, now, selectedDay]);

  const shareText = useMemo(
    () =>
      buildDaySummary(
        dateLabel,
        doses.map((dose) => ({
          time: dose.time,
          name: dose.medication.name,
          statusLabel: DOSE_STATE_LABELS[dose.status ?? dose.state] ?? dose.state,
        })),
      ),
    [dateLabel, doses],
  );

  return (
    <div id="printable-schedule" className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xl font-semibold tracking-wide text-brand-700">Daily Schedule</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {dateLabel}
          </h1>
        </div>
        <div className="print:hidden flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button type="button" onClick={onOpenWeek} className="btn-secondary">
            <CalendarDays className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Weekly view
          </button>
          {permission === 'default' && (
            <button type="button" onClick={onRequestPermission} className="btn-secondary">
              <BellRing className="h-4 w-4 text-brand-600" aria-hidden="true" />
              Turn on reminders
            </button>
          )}
          {permission === 'granted' && (
            <span className="inline-flex items-center gap-2 self-start rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 sm:self-auto">
              <BellRing className="h-4 w-4" aria-hidden="true" />
              Reminders on
            </span>
          )}
        </div>
      </header>

      <div className="print:hidden flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Choose a day" className="flex flex-wrap items-center gap-1.5">
          {weekDays.map((day) => {
            const active = localDateString(day) === selectedKey;
            return (
              <button
                key={localDateString(day)}
                type="button"
                onClick={() => onSelectDay(day)}
                aria-pressed={active}
                className={`${active ? 'btn-primary' : 'btn-secondary'} !px-3 !py-2 text-sm`}
              >
                {day.toLocaleDateString([], { weekday: 'long' })}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <ShareScheduleButton title={`Schedule for ${dateLabel}`} text={shareText} />
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      {doses.length > 0 && (
        <section
          aria-label="Day progress"
          className="grid gap-4 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 p-5 text-white shadow-lg shadow-brand-900/10 sm:grid-cols-3 sm:p-6"
        >
          <div className="sm:col-span-1">
            <p className="text-sm font-medium text-brand-100">{isToday ? 'Completed today' : 'Completed'}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight">{progress}%</p>
          </div>
          <div className="flex flex-col justify-center gap-2 sm:col-span-2">
            <div className="h-2.5 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-sm text-brand-50">
              {logged.length} of {doses.length} doses logged · {takenCount} taken
            </p>
          </div>
        </section>
      )}

      <ReminderBanner alerts={alerts} onDismiss={onDismissAlert} />

      <RefillAlerts medications={medications} />

      {doses.length === 0 ? (
        <div className="animate-fade-up flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            {hasMedications ? <CalendarCheck className="h-7 w-7" aria-hidden="true" /> : <Pill className="h-7 w-7" aria-hidden="true" />}
          </span>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {!hasMedications ? 'Your cabinet is empty' : isToday ? 'Nothing scheduled today' : 'Nothing scheduled this day'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {hasMedications
              ? 'Your schedules have no doses for this day.'
              : 'Add your vitamins, minerals, and prescriptions with a daily schedule to start getting reminders.'}
          </p>
          {nextDose && (
            <button type="button" className="btn-secondary mt-5" onClick={() => onSelectDay(nextDose.day)}>
              Next dose: {nextDose.dose.medication.name} · {nextDose.day.toLocaleDateString([], { weekday: 'long' })} at {formatTimeOfDay(nextDose.dose.time)}
            </button>
          )}
          {!hasMedications && (
            <button type="button" onClick={onGoToCabinet} className="btn-primary mt-6">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Add your first medication
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          <DoseGroup title="Missed" doses={missed} busy={busy} guidance={guidance} onRecord={onRecord} onUndo={onUndo} />
          <DoseGroup title="Due now" doses={due} busy={busy} guidance={guidance} onRecord={onRecord} onUndo={onUndo} />
          <DoseGroup title="Upcoming" doses={upcoming} busy={busy} guidance={guidance} onRecord={onRecord} onUndo={onUndo} />
          <DoseGroup title="Logged" doses={logged} busy={busy} guidance={guidance} onRecord={onRecord} onUndo={onUndo} />
        </div>
      )}
    </div>
  );
}
