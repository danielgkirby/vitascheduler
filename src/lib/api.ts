import { supabase } from '@/lib/supabase';
import { FreeLimitError } from '@/lib/entitlements';
import type {
  DoseLog,
  DoseStatus,
  HealthGoal,
  HelpingFor,
  Medication,
  MedicationInput,
  InteractionPair,
  MealTimes,
  SleepTimes,
  Profile,
  ReferenceItem,
  ScheduleInput,
  TimingGuidance,
} from '@/types';

const MEDICATION_SELECT = '*, medication_schedules(*)';

function assertNoError(error: { message: string } | null, action: string): void {
  if (!error) return;
  console.error(`${action}:`, error);
  throw new Error(`${action}. Please try again.`);
}

export async function fetchMedications(): Promise<Medication[]> {
  const { data, error } = await supabase
    .from('medications')
    .select(MEDICATION_SELECT)
    .order('name', { ascending: true });
  assertNoError(error, 'Could not load your cabinet');
  return (data ?? []) as Medication[];
}

export async function fetchReferenceItems(): Promise<ReferenceItem[]> {
  const { data, error } = await supabase
    .from('reference_items')
    .select('*')
    .order('name', { ascending: true });
  assertNoError(error, 'Could not load the reference list');
  return (data ?? []) as ReferenceItem[];
}

interface GoalRecommendationRow {
  position: number;
  rationale: string;
  reference_items: ReferenceItem | null;
}

interface HealthGoalRow extends Omit<HealthGoal, 'recommendations'> {
  goal_recommendations: GoalRecommendationRow[];
}

export async function fetchHealthGoals(): Promise<HealthGoal[]> {
  const { data, error } = await supabase
    .from('recommendation_goals')
    .select(
      'id, slug, title, summary, evidence_note, sort_order, goal_recommendations(position, rationale, reference_items(*))',
    )
    .order('sort_order', { ascending: true });
  assertNoError(error, 'Could not load recommendations');

  return ((data ?? []) as unknown as HealthGoalRow[]).map(({ goal_recommendations, ...goal }) => ({
    ...goal,
    recommendations: goal_recommendations
      .filter((row): row is GoalRecommendationRow & { reference_items: ReferenceItem } => row.reference_items !== null)
      .map((row) => ({ position: row.position, rationale: row.rationale, reference: row.reference_items }))
      .sort((a, b) => a.position - b.position),
  }));
}

export async function fetchDoseLogsInRange(fromDate: string, toDate: string): Promise<DoseLog[]> {
  const { data, error } = await supabase
    .from('dose_logs')
    .select('*')
    .gte('log_date', fromDate)
    .lte('log_date', toDate);
  assertNoError(error, 'Could not load dose history');
  return (data ?? []) as DoseLog[];
}

export async function fetchTimingGuidance(): Promise<TimingGuidance[]> {
  const { data, error } = await supabase.from('timing_guidance').select('*');
  assertNoError(error, 'Could not load timing guidance');
  return (data ?? []) as TimingGuidance[];
}

export async function fetchInteractionPairs(): Promise<InteractionPair[]> {
  const { data, error } = await supabase.from('interaction_pairs').select('term_a, term_b, severity, separate_hours, summary');
  assertNoError(error, 'Could not load interaction checks');
  return (data ?? []) as InteractionPair[];
}

export async function saveMedication(
  input: MedicationInput,
  schedules: ScheduleInput[],
  existing: Medication | null,
): Promise<void> {
  let medicationId = existing?.id ?? null;

  if (medicationId) {
    const { error } = await supabase
      .from('medications')
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq('id', medicationId);
    assertNoError(error, 'Could not update medication');
  } else {
    const { data, error } = await supabase
      .from('medications')
      .insert(input)
      .select('id')
      .single();
    if (error?.message?.includes('FREE_LIMIT_REACHED')) throw new FreeLimitError();
    assertNoError(error, 'Could not save medication');
    if (!data) throw new Error('Could not save medication. Please try again.');
    medicationId = data.id as string;
  }

  const keptIds = schedules.map((s) => s.id).filter((id): id is string => id !== null);
  const removedIds = (existing?.medication_schedules ?? [])
    .filter((s) => s.is_active && !keptIds.includes(s.id))
    .map((s) => s.id);

  for (const schedule of schedules) {
    const values = {
      time_of_day: schedule.time_of_day,
      days_of_week: schedule.days_of_week,
      with_food: schedule.with_food,
      is_active: true,
    };
    if (schedule.id) {
      const { error } = await supabase
        .from('medication_schedules')
        .update(values)
        .eq('id', schedule.id);
      assertNoError(error, 'Could not update schedule');
    } else {
      const { error } = await supabase
        .from('medication_schedules')
        .insert({ ...values, medication_id: medicationId });
      assertNoError(error, 'Could not add schedule');
    }
  }

  if (removedIds.length > 0) {
    const { error } = await supabase
      .from('medication_schedules')
      .update({ is_active: false })
      .in('id', removedIds);
    assertNoError(error, 'Could not remove schedule');
  }
}

export async function adjustPillCount(medicationId: string, delta: number): Promise<void> {
  const { data, error } = await supabase
    .from('medications')
    .select('pill_count')
    .eq('id', medicationId)
    .maybeSingle();
  assertNoError(error, 'Could not update pill count');
  if (!data || data.pill_count === null) return;

  const next = Math.max(0, (data.pill_count as number) + delta);
  const { error: updateError } = await supabase
    .from('medications')
    .update({ pill_count: next })
    .eq('id', medicationId);
  assertNoError(updateError, 'Could not update pill count');
}

export async function deleteMedication(id: string): Promise<void> {
  const { error } = await supabase.from('medications').delete().eq('id', id);
  assertNoError(error, 'Could not delete medication');
}

export async function recordDose(
  scheduleId: string,
  logDate: string,
  status: DoseStatus,
): Promise<void> {
  const { error } = await supabase
    .from('dose_logs')
    .upsert(
      { schedule_id: scheduleId, log_date: logDate, status, logged_at: new Date().toISOString() },
      { onConflict: 'schedule_id,log_date' },
    );
  assertNoError(error, 'Could not record dose');
}

export async function clearDoseLog(logId: string): Promise<void> {
  const { error } = await supabase.from('dose_logs').delete().eq('id', logId);
  assertNoError(error, 'Could not undo dose');
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  assertNoError(error, 'Could not confirm your account');
  if (!data.user) throw new Error('You appear to be signed out. Please log in again.');
  return data.user.id;
}

export async function fetchProfile(): Promise<Profile | null> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, helping_for, onboarding_completed, meal_times_skipped, breakfast_time, lunch_time, dinner_time, wake_time, bedtime, weight_lbs, height_in, birth_date')
    .eq('user_id', userId)
    .maybeSingle();
  assertNoError(error, 'Could not load your profile');
  return (data as Profile | null) ?? null;
}

export async function saveHelpingFor(helpingFor: HelpingFor): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from('profiles')
    .upsert(
      { user_id: userId, helping_for: helpingFor, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    );
  assertNoError(error, 'Could not save your answer');
}

export async function saveMealTimes(times: MealTimes | null): Promise<void> {
  const { error } = await supabase.rpc('save_onboarding_meals', {
    p_breakfast: times?.breakfast_time ?? null,
    p_lunch: times?.lunch_time ?? null,
    p_dinner: times?.dinner_time ?? null,
  });
  assertNoError(error, times ? 'Could not save your meal times' : 'Could not skip meal times');
}

export async function fetchPilotCohort(): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_pilot_cohort');
  assertNoError(error, 'Could not load your invitation');
  return data as string | null;
}

export async function saveOnboardingItem(requestId: string, item: MedicationInput, schedule: ScheduleInput): Promise<void> {
  const { error } = await supabase.rpc('save_onboarding_item', {
    p_request_id: requestId,
    p_medication: item,
    p_time: schedule.time_of_day,
    p_days: schedule.days_of_week,
    p_with_food: schedule.with_food,
  });
  if (error?.message === 'FREE_LIMIT_REACHED') throw new FreeLimitError();
  assertNoError(error, 'Could not save your item and schedule');
}

export async function saveSleepTimes(times: SleepTimes): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from('profiles')
    .update({ ...times, updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  assertNoError(error, 'Could not save your wake-up time and bedtime');
}

export async function saveWeight(weightLbs: number): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from('profiles')
    .update({ weight_lbs: weightLbs, updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  assertNoError(error, 'Could not save your weight');
}

export async function saveHeight(heightIn: number): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from('profiles')
    .update({ height_in: heightIn, updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  assertNoError(error, 'Could not save your height');
}

/** Saves the birthday ("YYYY-MM-DD"), or removes it with null. */
export async function saveBirthDate(birthDate: string | null): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from('profiles')
    .update({ birth_date: birthDate, updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  if (error?.message?.includes('BIRTH_DATE_OUT_OF_RANGE')) {
    throw new Error("That birthday isn't allowed. It can't be in the future, and ages go up to 100.");
  }
  assertNoError(error, 'Could not save your birthday');
}

export async function completeOnboarding(): Promise<void> {
  const { error } = await supabase.rpc('complete_onboarding');
  if (error?.message === 'USABLE_SCHEDULE_REQUIRED') {
    throw new Error('Add an item with a time and at least one day before finishing setup.');
  }
  assertNoError(error, 'Could not finish setup');
}
