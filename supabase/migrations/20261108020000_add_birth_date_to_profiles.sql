/*
# Add birthday to profiles

Plain-English summary: lets each user store their birthday on the User Profile page. The app shows
their age from it (a birthday stays correct; a typed age goes stale every year).

1. Modified Tables
- `profiles`
  - `birth_date` (date, nullable): the user's birthday. Empty until they set it.

2. Rules
- Must not be in the future, and the person must be 100 or younger.
  The app checks this exactly in the user's own time zone; the database re-checks it with one day
  of slack either way, because the server's "today" (UTC) can differ from the user's by a day.

3. Security
- Column-level SELECT and UPDATE for the owner's client role, matching `height_in` and `weight_lbs`,
  so the table-wide write guard from 20261107090500 stays in place. Row access is still limited by
  the existing owner-scoped policies.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS birth_date date;

CREATE OR REPLACE FUNCTION public.check_profile_birth_date() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.birth_date IS NOT NULL AND (
    NEW.birth_date > current_date + 1                               -- not in the future
    OR NEW.birth_date <= (current_date - interval '101 years')::date - 1  -- 100 or younger
  ) THEN
    RAISE EXCEPTION 'BIRTH_DATE_OUT_OF_RANGE'
      USING HINT = 'Birthday must not be in the future, and age must be 100 or younger.';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.check_profile_birth_date() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_check_birth_date ON profiles;
CREATE TRIGGER profiles_check_birth_date
  BEFORE INSERT OR UPDATE OF birth_date ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.check_profile_birth_date();

-- Column-level only, so the table-wide write guard from 20261107090500 stays in place.
GRANT SELECT (birth_date), UPDATE (birth_date) ON profiles TO authenticated;
