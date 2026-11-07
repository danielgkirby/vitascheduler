/*
# Add weight to profiles

Plain-English summary: lets each user store their body weight on their profile so it can be edited from the new User Profile page.

1. Modified Tables
- `profiles`
  - `weight_lbs` (numeric, nullable): body weight in pounds, one decimal place. Empty until the user sets it.

2. Security
- No policy or grant changes. The existing owner-scoped policies and table-level privileges on `profiles` cover the new column.

3. Notes
- Weight must be greater than 0 and less than 1000 pounds when set.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS weight_lbs numeric(5,1);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_weight_lbs_range') THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_weight_lbs_range CHECK (
      weight_lbs IS NULL OR (weight_lbs > 0 AND weight_lbs < 1000)
    );
  END IF;
END $$;
