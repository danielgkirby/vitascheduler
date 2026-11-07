-- The older client privilege cleanup can be applied after pilot onboarding on an
-- existing database. Revoke its table-wide writes while retaining owner-scoped
-- profile edits. Meal and completion state still use the onboarding RPCs.
REVOKE INSERT, UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;

GRANT INSERT (user_id, helping_for, updated_at),
      UPDATE (user_id, helping_for, updated_at, weight_lbs, wake_time, bedtime, schedule_preferences)
  ON public.profiles TO authenticated;
