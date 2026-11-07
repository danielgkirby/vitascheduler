/*
# Enforce the free plan medication limit

Plain-English summary: free accounts can keep up to 5 medications in their cabinet. Premium accounts (an active one-time or subscription purchase) have no limit. The check runs in the database, so it cannot be bypassed from the app.

1. New Functions
- `is_premium()`: returns true when the signed-in user has at least one purchase with status 'active'. Uses the caller's own permissions, so it only ever sees the caller's purchases.
- `enforce_free_medication_limit()`: trigger function that runs before a medication is added. If the user is not premium and already has 5 or more medications, the insert is rejected with the message 'FREE_LIMIT_REACHED'.

2. Triggers
- `medications_free_limit` on `medications`: BEFORE INSERT, one row at a time.

3. Existing Data
- Nothing is changed or removed. Users who already have more than 5 medications keep them. They just cannot add more until they upgrade or remove some.

4. Security
- `is_premium()` is callable only by signed-in users. It is not exposed to anonymous visitors.
- The trigger function is not callable through the Data API.

5. Notes
- The limit value (5) is stated in the trigger body and mirrored in the app's copy. Change both together.
*/

CREATE OR REPLACE FUNCTION public.is_premium()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.purchases p
    WHERE p.user_id = auth.uid()
      AND p.status = 'active'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_premium() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_premium() TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_free_medication_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_premium() AND (
    SELECT count(*) FROM public.medications m WHERE m.user_id = NEW.user_id
  ) >= 5 THEN
    RAISE EXCEPTION 'FREE_LIMIT_REACHED' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_free_medication_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS medications_free_limit ON public.medications;
CREATE TRIGGER medications_free_limit
  BEFORE INSERT ON public.medications
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_medication_limit();
