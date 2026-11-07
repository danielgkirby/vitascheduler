ALTER TABLE public.profiles ADD COLUMN meal_times_skipped boolean NOT NULL DEFAULT false;

-- WhoStep still writes its answer directly. Meal and completion state can only be changed
-- through the verified functions, including when a caller tries to insert a profile.
REVOKE INSERT, UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT INSERT (user_id, helping_for, updated_at), UPDATE (user_id, helping_for, updated_at)
  ON public.profiles TO authenticated;

CREATE TABLE vitascheduler_private.onboarding_saves (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id uuid NOT NULL,
  PRIMARY KEY (user_id, request_id)
);

CREATE FUNCTION public.save_onboarding_meals(
  p_breakfast text DEFAULT NULL, p_lunch text DEFAULT NULL, p_dinner text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  account_id uuid := auth.uid();
  profile public.profiles;
  skipping boolean := p_breakfast IS NULL AND p_lunch IS NULL AND p_dinner IS NULL;
BEGIN
  SELECT * INTO STRICT profile FROM public.profiles WHERE user_id = account_id FOR UPDATE;

  IF skipping THEN
    IF public.get_pilot_cohort() IS NULL THEN RAISE EXCEPTION 'SKIP_REQUIRES_INVITATION'; END IF;
    IF profile.breakfast_time IS NOT NULL AND profile.lunch_time IS NOT NULL
      AND profile.dinner_time IS NOT NULL THEN RETURN; END IF;
    UPDATE public.profiles SET meal_times_skipped = true, updated_at = now()
      WHERE user_id = account_id;
  ELSE
    IF p_breakfast IS NULL OR p_lunch IS NULL OR p_dinner IS NULL THEN
      RAISE EXCEPTION 'MEAL_TIMES_REQUIRED';
    END IF;
    UPDATE public.profiles SET breakfast_time = p_breakfast, lunch_time = p_lunch,
      dinner_time = p_dinner, meal_times_skipped = false, updated_at = now()
      WHERE user_id = account_id;
  END IF;

  INSERT INTO vitascheduler_private.pilot_events (user_id, event, step)
    VALUES (account_id, CASE WHEN skipping THEN 'meal_step_skipped' ELSE 'meal_step_saved' END, 'meals')
    ON CONFLICT DO NOTHING;
END;
$$;

CREATE FUNCTION vitascheduler_private.lock_usable_schedule(p_user_id uuid) RETURNS boolean
LANGUAGE sql SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.medications m
      JOIN public.medication_schedules s ON s.medication_id = m.id
      WHERE m.user_id = p_user_id AND btrim(m.name) <> '' AND s.is_active
        AND s.time_of_day < time '24:00'
        AND cardinality(s.days_of_week) > 0 AND array_ndims(s.days_of_week) = 1
        AND s.days_of_week <@ ARRAY[0,1,2,3,4,5,6]::smallint[]
      LIMIT 1 FOR SHARE OF m, s
  );
$$;

CREATE FUNCTION public.save_onboarding_item(
  p_request_id uuid, p_medication jsonb, p_time time, p_days smallint[], p_with_food boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  account_id uuid := auth.uid();
  profile public.profiles;
  item public.medications;
  item_id uuid;
BEGIN
  -- Serializes saves and completion for one account, even across browser sessions.
  SELECT * INTO STRICT profile FROM public.profiles WHERE user_id = account_id FOR UPDATE;

  IF EXISTS (
    SELECT 1 FROM vitascheduler_private.onboarding_saves
    WHERE user_id = account_id AND request_id = p_request_id
  ) THEN RETURN; END IF;

  IF profile.onboarding_completed THEN RAISE EXCEPTION 'ONBOARDING_ALREADY_COMPLETE'; END IF;
  IF NOT profile.meal_times_skipped AND (
    profile.breakfast_time IS NULL OR profile.lunch_time IS NULL OR profile.dinner_time IS NULL
  ) THEN RAISE EXCEPTION 'MEAL_STEP_REQUIRED'; END IF;

  IF public.get_pilot_cohort() IS NOT NULL AND vitascheduler_private.lock_usable_schedule(account_id) THEN
    RETURN;
  END IF;

  SELECT * INTO item FROM jsonb_populate_record(NULL::public.medications, p_medication);
  IF p_request_id IS NULL OR nullif(btrim(item.name), '') IS NULL OR p_time IS NULL
    OR p_time >= time '24:00' OR p_days IS NULL OR cardinality(p_days) = 0
    OR array_ndims(p_days) <> 1 OR NOT p_days <@ ARRAY[0,1,2,3,4,5,6]::smallint[] THEN
    RAISE EXCEPTION 'INVALID_ROUTINE';
  END IF;

  INSERT INTO public.medications (
    user_id, name, category, dosage, form, color, imprint, notes, pill_count, refill_threshold
  ) VALUES (
    account_id, btrim(item.name), item.category, item.dosage, item.form, item.color, item.imprint,
    item.notes, item.pill_count, item.refill_threshold
  ) RETURNING id INTO item_id;

  INSERT INTO public.medication_schedules (medication_id, time_of_day, days_of_week, with_food)
    VALUES (item_id, p_time, p_days, p_with_food);

  INSERT INTO vitascheduler_private.onboarding_saves (user_id, request_id)
    VALUES (account_id, p_request_id);

  IF item.category IN ('vitamin', 'mineral', 'supplement') THEN
    INSERT INTO vitascheduler_private.pilot_events (user_id, event, step, dedupe_key)
      VALUES (account_id, 'supplement_added', 'routine', p_request_id::text);
  END IF;
END;
$$;

CREATE FUNCTION public.complete_onboarding() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  account_id uuid := auth.uid();
  profile public.profiles;
BEGIN
  SELECT * INTO STRICT profile FROM public.profiles WHERE user_id = account_id FOR UPDATE;
  IF profile.onboarding_completed THEN RETURN; END IF;

  IF NOT vitascheduler_private.lock_usable_schedule(account_id) THEN
    RAISE EXCEPTION 'USABLE_SCHEDULE_REQUIRED';
  END IF;
  IF NOT profile.meal_times_skipped AND (
    profile.breakfast_time IS NULL OR profile.lunch_time IS NULL OR profile.dinner_time IS NULL
  ) THEN RAISE EXCEPTION 'MEAL_STEP_REQUIRED'; END IF;

  UPDATE public.profiles SET onboarding_completed = true, updated_at = now() WHERE user_id = account_id;
  INSERT INTO vitascheduler_private.pilot_events (user_id, event, step)
    VALUES (account_id, 'routine_created', 'today') ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION vitascheduler_private.lock_usable_schedule(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_onboarding_meals(text, text, text),
  public.save_onboarding_item(uuid, jsonb, time, smallint[], boolean), public.complete_onboarding()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_onboarding_meals(text, text, text),
  public.save_onboarding_item(uuid, jsonb, time, smallint[], boolean), public.complete_onboarding()
  TO authenticated;
