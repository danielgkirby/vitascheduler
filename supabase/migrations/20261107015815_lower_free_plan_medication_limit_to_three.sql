/*
# Lower the free plan medication limit to 3

Plain-English summary: free accounts can now keep up to 3 medications in their cabinet (previously 5). Premium accounts remain unlimited.

1. Modified Functions
- `enforce_free_medication_limit()`: the threshold for free accounts changes from 5 to 3. Adding a fourth medication on the free plan is rejected with 'FREE_LIMIT_REACHED'.

2. Existing Data
- Nothing is changed or removed. Free users who already have 4 or 5 medications keep them, but cannot add more until they upgrade or remove some.

3. Security
- No change to access rules. The function is still not callable through the Data API.
*/

CREATE OR REPLACE FUNCTION public.enforce_free_medication_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_premium() AND (
    SELECT count(*) FROM public.medications m WHERE m.user_id = NEW.user_id
  ) >= 3 THEN
    RAISE EXCEPTION 'FREE_LIMIT_REACHED' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_free_medication_limit() FROM PUBLIC, anon, authenticated;
