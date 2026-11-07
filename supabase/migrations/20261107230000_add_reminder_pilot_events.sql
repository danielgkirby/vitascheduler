-- Phone reminder analytics for the pilot: do people turn reminders on, do reminders fire,
-- and do people tap them to come back to the app? Like the other pilot events these only
-- record that something happened — never which medication or dose it was about.
--   reminders_enabled: the user allowed notifications from the reminder card (once per account).
--   reminder_shown:    a dose reminder notification was shown (at most once per day).
--   reminder_opened:   the user tapped a dose reminder to open the app (at most once per day).

ALTER TABLE vitascheduler_private.pilot_events DROP CONSTRAINT pilot_events_event_check;
ALTER TABLE vitascheduler_private.pilot_events ADD CONSTRAINT pilot_events_event_check CHECK (event IN (
  'landing_view', 'onboarding_started', 'step_view', 'signup_completed',
  'meal_step_saved', 'meal_step_skipped', 'supplement_added', 'routine_created',
  'session_started', 'dose_logged', 'operation_failed',
  'reminders_enabled', 'reminder_shown', 'reminder_opened',
  -- Already allowed by the sign-in tracking migration (20261107200100); kept so it isn't removed.
  'signed_in'
));

-- CREATE OR REPLACE keeps the existing owner and EXECUTE grants (authenticated only).
CREATE OR REPLACE FUNCTION public.pilot_account_event(
  p_user_id uuid, p_event text, p_step text DEFAULT NULL, p_operation text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  day_key date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
BEGIN
  IF auth.uid() IS NULL OR p_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'ACCOUNT_REQUIRED';
  END IF;
  IF NOT (
    (p_event = 'step_view' AND p_step IN ('who', 'meals', 'routine', 'today') AND p_operation IS NULL)
    OR (p_event IN ('session_started', 'reminders_enabled', 'reminder_shown', 'reminder_opened')
      AND p_step IS NULL AND p_operation IS NULL)
    OR (p_event = 'operation_failed' AND p_step IS NULL AND p_operation IN (
      'load_profile', 'save_who', 'save_meals', 'skip_meals', 'load_routine', 'save_supplement',
      'complete_onboarding', 'load_today', 'log_dose'
    ))
  ) IS TRUE THEN
    RAISE EXCEPTION 'INVALID_PILOT_EVENT';
  END IF;

  INSERT INTO vitascheduler_private.pilot_events (user_id, event, step, operation, dedupe_key, event_day)
    VALUES (p_user_id, p_event, p_step, p_operation,
      CASE
        WHEN p_event IN ('session_started', 'reminder_shown', 'reminder_opened') THEN day_key::text
        WHEN p_event = 'reminders_enabled' THEN ''
        ELSE coalesce(p_step, p_operation)
      END,
      day_key)
    ON CONFLICT DO NOTHING;
END;
$$;
