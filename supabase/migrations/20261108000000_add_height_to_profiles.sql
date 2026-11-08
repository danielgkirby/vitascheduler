/*
# Add height to profiles

Plain-English summary: lets each user store their height on their profile so it can be edited from the User Profile page, next to weight.

1. Modified Tables
- `profiles`
  - `height_in` (numeric, nullable): height in total inches, one decimal place. Empty until the user sets it.
    The app enters and shows it as feet and inches.

2. Security
- Grants the owner's client role column-level SELECT and UPDATE on the new column, matching `weight_lbs`.
  Row access is still limited by the existing owner-scoped policies.

3. Notes
- Height must be greater than 0 and less than 120 inches (10 ft) when set.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS height_in numeric(4,1);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_height_in_range') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_height_in_range CHECK (
      height_in IS NULL OR (height_in > 0 AND height_in < 120)
    );
  END IF;
END $$;

-- Column-level only, so the table-wide write guard from 20261107090500 stays in place.
GRANT SELECT (height_in), UPDATE (height_in) ON profiles TO authenticated;
