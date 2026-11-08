CREATE OR REPLACE FUNCTION public.save_onboarding_meals(p_breakfast text DEFAULT NULL::text, p_lunch text DEFAULT NULL::text, p_dinner text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
account_id uuid := auth.uid();
profile public.profiles;
skipping boolean := p_breakfast IS NULL AND p_lunch IS NULL AND p_dinner IS NULL;
BEGIN
INSERT INTO public.profiles (user_id) VALUES (account_id) ON CONFLICT DO NOTHING;

SELECT * INTO STRICT profile FROM public.profiles WHERE user_id = account_id FOR UPDATE;

IF skipping THEN
IF public.get_pilot_cohort() IS NULL THEN RAISE EXCEPTION 'SKIP_REQUIRES_INVITATION'; END IF;
IF profile.breakfast_time IS NOT NULL AND profile.lunch_time IS NOT NULL
AND profile.dinner_time IS NOT NULL THEN RETURN; END IF;
UPDATE public.profiles SET meal_times_skipped = true, updated_at = now()
WHERE user_id = account_id;
ELSE
UPDATE public.profiles SET breakfast_time = p_breakfast, lunch_time = p_lunch,
dinner_time = p_dinner, meal_times_skipped = false, updated_at = now()
WHERE user_id = account_id;
END IF;

INSERT INTO vitascheduler_private.pilot_events (user_id, event, step, dedupe_key)
VALUES (account_id, CASE WHEN skipping THEN 'meal_step_skipped' ELSE 'meal_step_saved' END, 'meals', 'meals')
ON CONFLICT DO NOTHING;
END;
$function$;
