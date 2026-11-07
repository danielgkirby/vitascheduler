-- Count every successful sign-in for the pilot.
-- Supabase updates auth.users.last_sign_in_at each time someone signs in (password login,
-- or the automatic sign-in after confirming their email). A trigger on that column records a
-- 'signed_in' pilot event, so no app code is involved and nothing can be skipped or faked
-- from the browser. Like the other pilot events, it stores only that a sign-in happened.

-- The allowed list also includes the reminder events (separate migration), so whichever of
-- the two migrations is applied last, neither one removes the other's event names.
ALTER TABLE vitascheduler_private.pilot_events DROP CONSTRAINT pilot_events_event_check;
ALTER TABLE vitascheduler_private.pilot_events ADD CONSTRAINT pilot_events_event_check CHECK (event IN (
  'landing_view', 'onboarding_started', 'step_view', 'signup_completed',
  'meal_step_saved', 'meal_step_skipped', 'supplement_added', 'routine_created',
  'session_started', 'dose_logged', 'operation_failed',
  'reminders_enabled', 'reminder_shown', 'reminder_opened',
  'signed_in'
));

CREATE FUNCTION vitascheduler_private.record_sign_in() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.last_sign_in_at IS NOT NULL
    AND NEW.last_sign_in_at IS DISTINCT FROM OLD.last_sign_in_at THEN
    -- The sign-in time is the dedupe key: one row per sign-in, even if the row is touched twice.
    INSERT INTO vitascheduler_private.pilot_events (user_id, event, dedupe_key, occurred_at, event_day)
      VALUES (NEW.id, 'signed_in', NEW.last_sign_in_at::text, NEW.last_sign_in_at,
        (NEW.last_sign_in_at AT TIME ZONE 'America/Los_Angeles')::date)
      ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION vitascheduler_private.record_sign_in() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER vitascheduler_record_sign_in
  AFTER UPDATE OF last_sign_in_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION vitascheduler_private.record_sign_in();

-- Backfill: everyone who has signed in before gets one event for their most recent sign-in,
-- so existing accounts don't show 0. Earlier sign-ins weren't recorded and can't be recovered.
INSERT INTO vitascheduler_private.pilot_events (user_id, event, dedupe_key, occurred_at, event_day)
  SELECT id, 'signed_in', last_sign_in_at::text, last_sign_in_at,
    (last_sign_in_at AT TIME ZONE 'America/Los_Angeles')::date
  FROM auth.users
  WHERE last_sign_in_at IS NOT NULL
  ON CONFLICT DO NOTHING;
