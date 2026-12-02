import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, CalendarDays, FlaskConical, House, Pill, RotateCcw } from 'lucide-react';
import TodayView from '@/components/TodayView';
import CabinetView from '@/components/CabinetView';
import WeeklySchedule from '@/components/WeeklySchedule';
import { buildDailyDoses } from '@/lib/doses';
import { isBackendConfigured } from '@/lib/backendConfig';
import { localDateString } from '@/lib/dates';
import { startOfWeek } from '@/lib/week';
import { createDemoState, demoNow, updateDemoDose } from './data';
import type { DailyDose, DoseStatus, MedicationGuidance } from '@/types';

type DemoView = 'today' | 'cabinet' | 'week';
const VIEWS = [
  { id: 'today', label: 'Today', icon: House },
  { id: 'cabinet', label: 'My Cabinet', icon: Pill },
  { id: 'week', label: 'Weekly view', icon: CalendarDays },
] as const;

export default function DemoApp() {
  const appAvailable = isBackendConfigured();
  const [now] = useState(demoNow);
  const [state, setState] = useState(() => createDemoState(now));
  const [view, setView] = useState<DemoView>('today');
  const [selectedDay, setSelectedDay] = useState(now);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(now));
  const [notice, setNotice] = useState('');
  const guidance = useMemo(() => new Map<string, MedicationGuidance>(), []);
  const dayKey = localDateString(selectedDay);
  const doses = useMemo(() => buildDailyDoses(state.medications, state.logs, selectedDay, now),
    [state, selectedDay, now]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'VitaScheduler | Interactive demo';
    return () => { document.title = previousTitle; };
  }, []);

  function changeView(next: DemoView) {
    setView(next);
    setNotice('');
  }
  function record(dose: DailyDose, status: DoseStatus | null) {
    setState((previous) => updateDemoDose(previous, dose.schedule.id, dayKey, status, now));
    setNotice(status ? `Demo updated: ${dose.medication.name} marked ${status}.` : `Demo updated: ${dose.medication.name} log removed.`);
  }
  function reset() {
    setState(createDemoState(now));
    setSelectedDay(now);
    setWeekStart(startOfWeek(now));
    setView('today');
    setNotice('Demo reset to the original sample routine.');
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a href="#demo-content" className="sr-only focus:not-sr-only focus:block focus:bg-white focus:p-4">Skip to demo content</a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <a href="/?demo=1" aria-label="VitaScheduler demo home" className="rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/40">
            <img src="/vitascheduler-logo.png" alt="VitaScheduler" className="h-9 w-auto max-w-[48vw] sm:h-14" />
          </a>
          <a href={appAvailable ? '/' : 'https://github.com/danielgkirby/vitascheduler'} className="btn-secondary">
            {appAvailable ? <ArrowLeft className="h-4 w-4" aria-hidden="true" /> : <ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
            {appAvailable ? 'Back to app' : 'View project'}
          </a>
        </div>
      </header>

      <div className="border-b border-teal-200 bg-teal-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-teal-950">Interactive demo - fictional data</p>
              <p className="mt-1 text-sm text-teal-900">Explore a sample routine. Changes stay in this tab and reset on refresh.</p>
            </div>
          </div>
          <button type="button" onClick={reset} className="btn-secondary"><RotateCcw className="h-4 w-4" aria-hidden="true" />Reset demo</button>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <nav aria-label="Demo views" className="mb-5 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => changeView(id)} aria-current={view === id ? 'page' : undefined}
              className={`${view === id ? 'btn-primary' : 'btn-secondary'} min-w-0 !px-2 sm:!px-4`}>
              <Icon className="hidden h-4 w-4 sm:block" aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
        <p className="mb-5 text-sm text-slate-600">Try logging a sample dose, filtering the cabinet, or browsing the week. The sample clock is held at 12:30 PM.</p>
        <p role="status" aria-live="polite" className="sr-only">{notice}</p>
        <main id="demo-content" tabIndex={-1} className="focus:outline-none">
          {view === 'today' && <TodayView
            now={now} selectedDay={selectedDay} onSelectDay={setSelectedDay} doses={doses}
            hasMedications busy={false} onRecord={(dose, status) => record(dose, status)} onUndo={(dose) => record(dose, null)}
            onGoToCabinet={() => changeView('cabinet')} onOpenWeek={() => changeView('week')}
            guidance={guidance} medications={state.medications} reminders={[]} onDismissReminder={() => {}} allowExports={false}
          />}
          {view === 'cabinet' && <CabinetView medications={state.medications} references={[]} guidance={guidance} findings={[]} />}
          {view === 'week' && <WeeklySchedule
            now={now} medications={state.medications} guidance={guidance} logs={state.logs}
            weekStart={weekStart} onChangeWeek={setWeekStart} onBackToToday={() => changeView('today')} allowExports={false}
          />}
        </main>
        <footer className="mt-8 border-t border-slate-200 pt-5 text-sm text-slate-500">
          Sample products and amounts illustrate the interface only. They are not medication or supplement recommendations.
        </footer>
      </div>
    </div>
  );
}
