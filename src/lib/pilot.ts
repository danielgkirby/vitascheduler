import { supabase } from '@/lib/supabase';

const VISIT_KEY = 'vitascheduler.pilot.visit';
const REF_PATTERN = /^[A-Z0-9][A-Z0-9-]{0,31}$/;
const CAMPAIGN_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;

export interface PilotVisit {
  id: string;
  ref: string | null;
  campaign: string | null;
}

type VisitEvent =
  | { event: 'landing_view' | 'onboarding_started' }
  | { event: 'step_view'; step: 'signup' | 'signin' }
  | { event: 'operation_failed'; operation: 'signup' | 'signin' };

export type PilotOperation =
  | 'load_profile' | 'save_who' | 'save_meals' | 'skip_meals'
  | 'load_routine' | 'save_supplement' | 'complete_onboarding' | 'load_today' | 'log_dose';

type AccountEvent =
  | { event: 'step_view'; step: 'who' | 'meals' | 'routine' | 'today' }
  | { event: 'session_started' }
  | { event: ReminderEvent }
  | { event: 'operation_failed'; operation: PilotOperation };

/** Phone reminder events. They never include which medication or dose the reminder was for. */
export type ReminderEvent = 'reminders_enabled' | 'reminder_shown' | 'reminder_opened';

export function getPilotVisit(): PilotVisit {
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  const campaign = params.get('campaign');
  const hasInvite = ref !== null && campaign !== null && REF_PATTERN.test(ref) && CAMPAIGN_PATTERN.test(campaign);
  const visit = { id: crypto.randomUUID(), ref: hasInvite ? ref : null, campaign: hasInvite ? campaign : null };
  try {
    const stored = JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? 'null') as PilotVisit | null;
    if (stored && (!hasInvite || (stored.ref === ref && stored.campaign === campaign))) return stored;
    sessionStorage.setItem(VISIT_KEY, JSON.stringify(visit));
  } catch {
    // The current tab can still attribute signup when storage is unavailable.
  }
  return visit;
}

export function clearPilotVisit() {
  try {
    sessionStorage.removeItem(VISIT_KEY);
  } catch {
    // The URL can still be cleared when storage is unavailable.
  }
  const url = new URL(window.location.href);
  if (!url.searchParams.has('ref') && !url.searchParams.has('campaign')) return;
  url.searchParams.delete('ref');
  url.searchParams.delete('campaign');
  window.history.replaceState(null, '', url);
}

export async function recordVisitEvent(visit: PilotVisit, event: VisitEvent): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('pilot_visit_event', {
      p_visit_id: visit.id,
      p_ref: visit.ref,
      p_campaign: visit.campaign,
      p_event: event.event,
      p_step: 'step' in event ? event.step : null,
      p_operation: 'operation' in event ? event.operation : null,
    });
    return !error;
  } catch {
    return false;
  }
}

// Keep the current account’s fixed event names queued across offline retries and refreshes.
let pending = new Map<string, AccountEvent>();
let sending = false;
let accountId: string | null = null;

function eventStorageKey(userId: string) {
  return `vitascheduler.pilot.events.${userId}`;
}

function persistPending(userId: string) {
  try {
    if (pending.size > 0) sessionStorage.setItem(eventStorageKey(userId), JSON.stringify([...pending]));
    else sessionStorage.removeItem(eventStorageKey(userId));
  } catch {
    // The in-memory queue can still retry while the tab is open.
  }
}

export function trackAccountEvent(userId: string, event: AccountEvent) {
  if (accountId !== userId) return;
  const key = 'step' in event ? event.step : 'operation' in event ? event.operation : event.event;
  pending.set(key, event);
  persistPending(userId);
  void flushAccountEvents(userId);
}

/** For code that doesn't know the user id (reminder card, reminder hook): uses the signed-in account. */
export function trackReminderEvent(event: ReminderEvent) {
  if (accountId) trackAccountEvent(accountId, { event });
}

export function setPilotAnalyticsAccount(userId: string | null) {
  if (accountId === userId) return;
  accountId = userId;
  pending = new Map();
  if (!userId) return;
  try {
    pending = new Map(JSON.parse(sessionStorage.getItem(eventStorageKey(userId)) ?? '[]'));
  } catch {
    // Start with an empty queue if the browser blocks storage.
  }
  void flushAccountEvents(userId);
}

export async function flushAccountEvents(userId: string) {
  if (sending || accountId !== userId) return;
  sending = true;
  try {
    for (const [key, event] of pending) {
      if (accountId !== userId) break;
      const { error } = await supabase.rpc('pilot_account_event', {
        p_user_id: userId,
        p_event: event.event,
        p_step: 'step' in event ? event.step : null,
        p_operation: 'operation' in event ? event.operation : null,
      });
      if (error || accountId !== userId) break;
      pending.delete(key);
      persistPending(userId);
    }
  } catch {
    // Retry on the next event or when the browser comes back online.
  } finally {
    sending = false;
    if (accountId && accountId !== userId) void flushAccountEvents(accountId);
  }
}
