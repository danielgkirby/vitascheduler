/*
# Meal step creates the profile, without undoing the "None for every meal" fix

Plain-English summary: the "Who are you helping?" screen used to create each new user's profile
row. That screen is gone, so the meal step now creates the profile itself. Without this, new users
got an error on the meal step and could not finish signing up.

Why this file exists: 20261108095713 added the profile insert, but it was based on an older copy of
the function that still required a pilot invitation to pick "None" for every meal (removed in
20261107233500 because it blocked everyone else). This version keeps that fix and adds only the
profile insert. It replaces 20261108095054 and 20261108095713.

Needs 20261108085146 (drops `profiles.helping_for`, which was NOT NULL and blocked the insert).
*/

CREATE OR REPLACE FUNCTION public.save_onboarding_meals(
  p_breakfast text DEFAULT NULL, p_lunch text DEFAULT NULL, p_dinner text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  account_id uuid := auth.uid();
  profile public.profiles;
  skipping boolean := p_breakfast IS NULL AND p_lunch IS NULL AND p_dinner IS NULL;
BEGIN
  IF account_id IS NULL THEN RAISE EXCEPTION 'NOT_SIGNED_IN'; END IF;

  -- First onboarding step, so the profile may not exist yet.
  INSERT INTO public.profiles (user_id) VALUES (account_id) ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO STRICT profile FROM public.profiles WHERE user_id = account_id FOR UPDATE;

  IF skipping THEN
    -- "None" for every meal (or the pilot Skip button): the person has no regular meals.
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
