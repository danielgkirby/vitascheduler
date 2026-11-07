-- Let people pick "None" for meals they skip.
--
-- The onboarding meal step offers "None" for each meal, but these functions required all three
-- meal times, so anyone who skips breakfast (or any meal) got MEAL_TIMES_REQUIRED and could not
-- finish onboarding. Picking "None" for every meal also failed unless the person had a pilot
-- invitation (SKIP_REQUIRES_INVITATION).
--
-- New rule (matches mealStepDone() in src/lib/mealTimes.ts):
--   * Any meal may be NULL. The meal step counts as done when at least one meal has a time,
--     or the person has no regular meals (meal_times_skipped).
--   * "None" for all three = no regular meals, for everyone (not only invited pilot users).
--
-- CREATE OR REPLACE keeps each function's owner and EXECUTE grants.

CREATE OR REPLACE FUNCTION public.save_onboarding_meals(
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
    -- "None" for every meal (or the pilot Skip button): the person has no regular meals.
    -- This used to require a pilot invitation, which blocked everyone else.
    IF profile.breakfast_time IS NOT NULL AND profile.lunch_time IS NOT NULL
      AND profile.dinner_time IS NOT NULL THEN RETURN; END IF;
    UPDATE public.profiles SET meal_times_skipped = true, updated_at = now()
      WHERE user_id = account_id;
  ELSE
    -- Any meal may be NULL ("None" = a meal the person skips).
    UPDATE public.profiles SET breakfast_time = p_breakfast, lunch_time = p_lunch,
      dinner_time = p_dinner, meal_times_skipped = false, updated_at = now()
      WHERE user_id = account_id;
  END IF;

  INSERT INTO vitascheduler_private.pilot_events (user_id, event, step)
    VALUES (account_id, CASE WHEN skipping THEN 'meal_step_skipped' ELSE 'meal_step_saved' END, 'meals')
    ON CONFLICT DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_onboarding_item(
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
  -- The meal step is done once at least one meal has a time or the person has no regular meals.
  IF NOT profile.meal_times_skipped
    AND profile.breakfast_time IS NULL AND profile.lunch_time IS NULL AND profile.dinner_time IS NULL
  THEN RAISE EXCEPTION 'MEAL_STEP_REQUIRED'; END IF;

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

CREATE OR REPLACE FUNCTION public.complete_onboarding() RETURNS void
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
  -- The meal step is done once at least one meal has a time or the person has no regular meals.
  IF NOT profile.meal_times_skipped
    AND profile.breakfast_time IS NULL AND profile.lunch_time IS NULL AND profile.dinner_time IS NULL
  THEN RAISE EXCEPTION 'MEAL_STEP_REQUIRED'; END IF;

  UPDATE public.profiles SET onboarding_completed = true, updated_at = now() WHERE user_id = account_id;
  INSERT INTO vitascheduler_private.pilot_events (user_id, event, step)
    VALUES (account_id, 'routine_created', 'today') ON CONFLICT DO NOTHING;
END;
$$;
