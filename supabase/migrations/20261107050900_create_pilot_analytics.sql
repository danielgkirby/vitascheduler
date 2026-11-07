-- The invitation registry and events are accessible through fixed RPCs and admin SQL.
CREATE SCHEMA vitascheduler_private;
REVOKE ALL ON SCHEMA vitascheduler_private FROM PUBLIC, anon, authenticated;

CREATE TABLE vitascheduler_private.pilot_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref text NOT NULL CHECK (ref ~ '^[A-Z0-9][A-Z0-9-]{0,31}$'),
  campaign text NOT NULL CHECK (campaign ~ '^[a-z0-9][a-z0-9_-]{0,39}$'),
  cohort text NOT NULL CHECK (cohort IN ('gym_outreach', 'observed_tester', 'qa')),
  UNIQUE (ref, campaign)
);

CREATE TABLE vitascheduler_private.pilot_visits (
  id uuid PRIMARY KEY,
  invitation_id uuid REFERENCES vitascheduler_private.pilot_invitations(id),
  user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX pilot_visits_invitation_idx ON vitascheduler_private.pilot_visits (invitation_id);

CREATE TABLE vitascheduler_private.pilot_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visit_id uuid REFERENCES vitascheduler_private.pilot_visits(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  event text NOT NULL CHECK (event IN (
    'landing_view', 'onboarding_started', 'step_view', 'signup_completed',
    'meal_step_saved', 'meal_step_skipped', 'supplement_added', 'routine_created',
    'session_started', 'dose_logged', 'operation_failed'
  )),
  step text CHECK (step IN ('signup', 'signin', 'who', 'meals', 'routine', 'today')),
  operation text CHECK (operation IN (
    'signup', 'signin', 'load_profile', 'save_who', 'save_meals', 'skip_meals',
    'load_routine', 'save_supplement', 'complete_onboarding', 'load_today', 'log_dose'
  )),
  dedupe_key text NOT NULL DEFAULT '',
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  event_day date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Los_Angeles')::date),
  CHECK (num_nonnulls(visit_id, user_id) = 1)
);

CREATE UNIQUE INDEX pilot_visit_events_key
  ON vitascheduler_private.pilot_events (visit_id, event, dedupe_key) WHERE visit_id IS NOT NULL;
CREATE UNIQUE INDEX pilot_user_events_key
  ON vitascheduler_private.pilot_events (user_id, event, dedupe_key) WHERE user_id IS NOT NULL;

-- Register the visit before signup. Resolve the URL values against the invitation registry
-- so caller-provided labels never make it into the event store.
CREATE FUNCTION public.pilot_visit_event(
  p_visit_id uuid, p_ref text, p_campaign text, p_event text,
  p_step text DEFAULT NULL, p_operation text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT (
    (p_event IN ('landing_view', 'onboarding_started') AND p_step IS NULL AND p_operation IS NULL)
    OR (p_event = 'step_view' AND p_step IN ('signup', 'signin') AND p_operation IS NULL)
    OR (p_event = 'operation_failed' AND p_step IS NULL AND p_operation IN ('signup', 'signin'))
  ) IS TRUE THEN
    RAISE EXCEPTION 'INVALID_PILOT_EVENT';
  END IF;

  INSERT INTO vitascheduler_private.pilot_visits (id, invitation_id)
  VALUES (p_visit_id, (
    SELECT id FROM vitascheduler_private.pilot_invitations
    WHERE ref = p_ref AND campaign = p_campaign
  )) ON CONFLICT (id) DO NOTHING;

  PERFORM 1 FROM vitascheduler_private.pilot_visits
    WHERE id = p_visit_id AND (user_id IS NULL OR p_step = 'signin' OR p_operation = 'signin')
    FOR SHARE;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO vitascheduler_private.pilot_events (visit_id, event)
    VALUES (p_visit_id, 'landing_view') ON CONFLICT DO NOTHING;
  INSERT INTO vitascheduler_private.pilot_events (visit_id, event, step, operation, dedupe_key)
    VALUES (p_visit_id, p_event, p_step, p_operation, coalesce(p_step, p_operation, ''))
    ON CONFLICT DO NOTHING;
END;
$$;

CREATE FUNCTION vitascheduler_private.attribute_signup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  visit text := NEW.raw_user_meta_data ->> 'pilot_visit_id';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF visit ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      UPDATE vitascheduler_private.pilot_visits SET user_id = NEW.id
        WHERE id = visit::uuid AND user_id IS NULL;
    END IF;
  ELSIF OLD.email_confirmed_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO vitascheduler_private.pilot_events (user_id, event, step)
      VALUES (NEW.id, 'signup_completed', 'signup') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER vitascheduler_attribute_signup
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION vitascheduler_private.attribute_signup();

CREATE FUNCTION public.get_pilot_cohort() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT i.cohort FROM vitascheduler_private.pilot_visits v
    JOIN vitascheduler_private.pilot_invitations i ON i.id = v.invitation_id
    WHERE v.user_id = auth.uid();
$$;

CREATE FUNCTION public.pilot_account_event(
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
    OR (p_event = 'session_started' AND p_step IS NULL AND p_operation IS NULL)
    OR (p_event = 'operation_failed' AND p_step IS NULL AND p_operation IN (
      'load_profile', 'save_who', 'save_meals', 'skip_meals', 'load_routine', 'save_supplement',
      'complete_onboarding', 'load_today', 'log_dose'
    ))
  ) IS TRUE THEN
    RAISE EXCEPTION 'INVALID_PILOT_EVENT';
  END IF;

  INSERT INTO vitascheduler_private.pilot_events (user_id, event, step, operation, dedupe_key, event_day)
    VALUES (p_user_id, p_event, p_step, p_operation,
      CASE WHEN p_event = 'session_started' THEN day_key::text ELSE coalesce(p_step, p_operation) END,
      day_key)
    ON CONFLICT DO NOTHING;
END;
$$;

CREATE FUNCTION vitascheduler_private.record_dose_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO vitascheduler_private.pilot_events (user_id, event, dedupe_key)
    SELECT m.user_id, 'dose_logged', sha256(uuid_send(NEW.id))::text
    FROM public.medication_schedules s
    JOIN public.medications m ON m.id = s.medication_id
    WHERE s.id = NEW.schedule_id AND m.user_id IS NOT NULL
    ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER vitascheduler_record_dose_event
  AFTER INSERT OR UPDATE OF status, logged_at ON public.dose_logs
  FOR EACH ROW EXECUTE FUNCTION vitascheduler_private.record_dose_event();

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA vitascheduler_private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pilot_visit_event(uuid, text, text, text, text, text),
  public.get_pilot_cohort(), public.pilot_account_event(uuid, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_visit_event(uuid, text, text, text, text, text) TO anon;
GRANT EXECUTE ON FUNCTION public.get_pilot_cohort(), public.pilot_account_event(uuid, text, text, text)
  TO authenticated;
