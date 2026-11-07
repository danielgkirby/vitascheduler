/*
# Add meal times to profiles

1. Modified Tables
- `profiles`
  - `breakfast_time` (text, nullable): chosen breakfast time as 24-hour "HH:MM".
  - `lunch_time` (text, nullable): chosen lunch time as 24-hour "HH:MM".
  - `dinner_time` (text, nullable): chosen dinner time as 24-hour "HH:MM".

2. Security
- No policy or grant changes. The existing owner-scoped policies and the
  SELECT, INSERT, UPDATE grants on `profiles` cover the new columns.

3. Notes
- Existing profiles get NULL meal times. Onboarding asks for them before the
  medications step.
- Each value must match HH:MM (00:00 to 23:59) when present.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS breakfast_time text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS lunch_time text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS dinner_time text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_meal_times_format') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_meal_times_format CHECK (
      (breakfast_time IS NULL OR breakfast_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') AND
      (lunch_time IS NULL OR lunch_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') AND
      (dinner_time IS NULL OR dinner_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
    );
  END IF;
END $$;
