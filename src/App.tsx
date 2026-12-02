import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import AppShell, { type TabId } from '@/components/AppShell';
import CabinetView from '@/components/CabinetView';
import IdentifyView from '@/components/IdentifyView';
import MedicationFormModal from '@/components/MedicationFormModal';
import PlansView from '@/components/PlansView';
import PremiumGate from '@/components/PremiumGate';
import ProfileView from '@/components/ProfileView';
import RecommendationsView from '@/components/RecommendationsView';
import TodayView from '@/components/TodayView';
import ReminderPermissionCard from '@/components/ReminderPermissionCard';
import WeeklyView from '@/components/WeeklyView';
import { adjustPillCount, clearDoseLog, deleteMedication, recordDose, saveMedication } from '@/lib/api';
import { buildDailyDoses } from '@/lib/doses';
import { buildGuidanceIndex, findInteractions } from '@/lib/guidance';
import { trackAccountEvent } from '@/lib/pilot';
import { listenForReminderOpens } from '@/lib/notifications';
import { localDateString } from '@/lib/dates';
import { useDoseReminders } from '@/hooks/useDoseReminders';
import { LocalNotifications } from '@capacitor/local-notifications';
import { onIos, syncDoseNotifications } from '@/lib/doseNotifications';
import { usePremiumAccess } from '@/hooks/usePremiumAccess';
import { useIntelligence } from '@/hooks/useIntelligence';
import { existingPlanningItems } from '@/lib/planner';
import { planSchedule } from '@/lib/placement';
import { useVitaData } from '@/hooks/useVitaData';
import type { DailyDose, DoseStatus, Medication, MedicationInput, ReferenceItem, ScheduleInput } from '@/types';

interface EditorState {
  medication: Medication | null;
  prefill: ReferenceItem | null;
}

const NOW_REFRESH_MS = 30_000;

export default function App({ userId }: { userId: string }) {
  const [tab, setTab] = useState<TabId>(() =>
    new URLSearchParams(window.location.search).get('tab') === 'plans' ? 'plans' : 'today',
  );
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [weekOpen, setWeekOpen] = useState(false);
  const [pickedDay, setPickedDay] = useState<Date | null>(null);
  const access = usePremiumAccess();

  const todayKey = localDateString(now);
  const todayStart = useMemo(() => new Date(`${todayKey}T00:00`), [todayKey]);
  const selectedDay = pickedDay ?? todayStart;
  const selectedKey = localDateString(selectedDay);

  const { medications, logs, references, timing, interactionPairs, loadState, errorMessage, refresh } =
    useVitaData(selectedKey);
  const intelligence = useIntelligence(medications);

  const refreshNotifications = useCallback(() => {
    void syncDoseNotifications().catch((error) => console.warn('Could not update dose notifications', error));
  }, []);

  useEffect(() => {
    if (!onIos() || loadState !== 'ready') return;
    refreshNotifications();
  }, [loadState, todayKey, refreshNotifications]);

  useEffect(() => {
    if (!onIos()) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshNotifications();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);
    let disposed = false;
    let removeListener: (() => Promise<void>) | null = null;
    void LocalNotifications.addListener('localNotificationActionPerformed', () => {
      setTab('today');
      setWeekOpen(false);
      setPickedDay(null);
      void refresh();
      refreshNotifications();
    }).then((handle) => {
      if (disposed) return handle.remove();
      removeListener = () => handle.remove();
    }).catch((error) => console.warn('Could not listen for dose notifications', error));
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
      void removeListener?.();
    };
  }, [refresh, refreshNotifications]);

  useEffect(() => {
    function trackSession() {
      if (document.visibilityState === 'visible') trackAccountEvent(userId, { event: 'session_started' });
    }
    trackSession();
    document.addEventListener('visibilitychange', trackSession);
    window.addEventListener('pageshow', trackSession);
    return () => {
      document.removeEventListener('visibilitychange', trackSession);
      window.removeEventListener('pageshow', trackSession);
    };
  }, [userId]);

  useEffect(
    () => listenForReminderOpens(() => trackAccountEvent(userId, { event: 'reminder_opened' })),
    [userId],
  );

  useEffect(() => {
    if (loadState === 'error') trackAccountEvent(userId, { event: 'operation_failed', operation: 'load_today' });
    if (loadState === 'ready' && tab === 'today') trackAccountEvent(userId, { event: 'step_view', step: 'today' });
  }, [loadState, tab, userId]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), NOW_REFRESH_MS);
    return () => window.clearInterval(id);
  }, []);

  const doses = useMemo(
    () => buildDailyDoses(medications, logs, selectedDay, now),
    [medications, logs, selectedDay, now],
  );

  const dueDoses = useMemo(
    () => (selectedKey === todayKey ? doses.filter((dose) => dose.state === 'due') : []),
    [doses, selectedKey, todayKey],
  );
  const { pending: reminders, dismiss: dismissReminder } = useDoseReminders(dueDoses, todayKey);

  const guidance = useMemo(
    () => buildGuidanceIndex(medications, timing, interactionPairs, intelligence.bundles),
    [medications, timing, interactionPairs, intelligence.bundles],
  );
  const findings = useMemo(
    () => findInteractions(medications, interactionPairs),
    [medications, interactionPairs],
  );
  const sourceReview = useMemo(
    () => medications.some((item) => item.intake)
      ? planSchedule(existingPlanningItems(medications, intelligence.bundles), intelligence.preferences)
      : undefined,
    [medications, intelligence.bundles, intelligence.preferences],
  );

  const runDoseAction = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      setActionError(null);
      try {
        await action();
        await refresh();
        refreshNotifications();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      } finally {
        setBusy(false);
      }
    },
    [refresh, refreshNotifications],
  );

  function handleRecord(dose: DailyDose, status: DoseStatus) {
    const consumesPill = status === 'taken' && dose.status !== 'taken';
    runDoseAction(async () => {
      try {
        await recordDose(dose.schedule.id, selectedKey, status);
      } catch (err) {
        trackAccountEvent(userId, { event: 'operation_failed', operation: 'log_dose' });
        throw err;
      }
      if (consumesPill) await adjustPillCount(dose.medication.id, -1);
    });
  }

  function handleUndo(dose: DailyDose) {
    if (!dose.logId) return;
    const logId = dose.logId;
    const restoresPill = dose.status === 'taken';
    runDoseAction(async () => {
      await clearDoseLog(logId);
      if (restoresPill) await adjustPillCount(dose.medication.id, 1);
    });
  }

  async function handleSaveMedication(
    input: MedicationInput,
    schedules: ScheduleInput[],
    existing: Medication | null,
  ) {
    try {
      await saveMedication(input, schedules, existing);
    } finally {
      await refresh();
      refreshNotifications();
    }
  }

  async function handleDeleteMedication(medication: Medication) {
    await deleteMedication(medication.id);
    await refresh();
    refreshNotifications();
  }

  function openEditor(state: EditorState) {
    setEditor(state);
  }

  function goToPlans() {
    setWeekOpen(false);
    setTab('plans');
  }

  function upgradeFromEditor() {
    setEditor(null);
    goToPlans();
  }

  return (
    <AppShell
      activeTab={tab}
      onTabChange={(next) => {
        setTab(next);
        setWeekOpen(false);
        setPickedDay(null);
      }}
    >
      {loadState === 'loading' && (
        <div className="flex items-center justify-center gap-3 py-24 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
          Loading your schedule
        </div>
      )}

      {loadState === 'error' && (
        <div className="animate-fade-up mx-auto max-w-md rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">We could not load your data</h1>
          <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>
          <button type="button" onClick={refresh} className="btn-primary mt-6">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {loadState === 'ready' && (
        <div className="space-y-6">
          {actionError && (
            <div role="alert" className="animate-fade-up flex items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <p>{actionError}</p>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="shrink-0 font-medium text-rose-700 hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {tab === 'today' && weekOpen && (
            <PremiumGate access={access} feature="Weekly view" onUpgrade={goToPlans}>
              <WeeklyView
                now={now}
                medications={medications}
                guidance={guidance}
                onBackToToday={() => setWeekOpen(false)}
              />
            </PremiumGate>
          )}

          {tab === 'today' && !weekOpen && (
            <TodayView
              reminderSettings={<ReminderPermissionCard />}
              now={now}
              selectedDay={selectedDay}
              onSelectDay={setPickedDay}
              doses={doses}
              hasMedications={medications.length > 0}
              busy={busy}
              onRecord={handleRecord}
              onUndo={handleUndo}
              onGoToCabinet={() => setTab('cabinet')}
              onOpenWeek={() => setWeekOpen(true)}
              guidance={guidance}
              medications={medications}
              reminders={reminders}
              onDismissReminder={dismissReminder}
            />
          )}

          {tab === 'cabinet' && (
            <CabinetView
              medications={medications}
              references={references}
              guidance={guidance}
              findings={findings}
              sourceReview={sourceReview}
              onAdd={() => openEditor({ medication: null, prefill: null })}
              onEdit={(medication) => openEditor({ medication, prefill: null })}
            />
          )}

          {tab === 'identify' && (
            <IdentifyView
              references={references}
              medications={medications}
              onAddToCabinet={(item) => openEditor({ medication: null, prefill: item })}
            />
          )}

          {tab === 'recommendations' && (
            <PremiumGate access={access} feature="Recommendations" onUpgrade={goToPlans}>
              <RecommendationsView />
            </PremiumGate>
          )}

          {tab === 'plans' && <PlansView />}

          {tab === 'profile' && <ProfileView access={access} onUpgrade={goToPlans} />}
        </div>
      )}

      {editor && (
        <MedicationFormModal
          key={editor.medication?.id ?? editor.prefill?.id ?? 'new'}
          medication={editor.medication}
          prefill={editor.prefill}
          onClose={() => setEditor(null)}
          onSave={handleSaveMedication}
          onDelete={handleDeleteMedication}
          medications={medications}
          intelligence={intelligence}
          onUpgrade={upgradeFromEditor}
        />
      )}
    </AppShell>
  );
}
