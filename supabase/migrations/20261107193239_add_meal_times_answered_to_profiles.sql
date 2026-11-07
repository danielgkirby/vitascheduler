/*
# Track whether meal times were answered

1. Modified Tables
- `profiles`
  - `meal_times_answered` (boolean, not null, default false): true once the user has
    submitted the meal times step, including when every meal is "None".

2. Data
- Existing profiles that already have any meal time saved are marked as answered so
  they are not sent back to the meal times step.

3. Security
- Grants the owner's client role the same SELECT, INSERT, UPDATE privileges that the
  other profile columns have.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS meal_times_answered boolean NOT NULL DEFAULT false;

UPDATE profiles
SET meal_times_answered = true
WHERE breakfast_time IS NOT NULL OR lunch_time IS NOT NULL OR dinner_time IS NOT NULL;

-- Column-level only. (Written as "GRANT SELECT, INSERT, UPDATE (meal_times_answered)" the column list
-- applies to UPDATE alone, and SELECT and INSERT become table-wide, which would undo
-- 20261107090500_restore_profile_write_guard.) Not applied to production yet, so fixed here.
GRANT SELECT (meal_times_answered), INSERT (meal_times_answered), UPDATE (meal_times_answered)
  ON profiles TO authenticated;
