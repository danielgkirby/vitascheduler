/*
# Add optional wake-up time and bedtime to profiles

1. Modified tables
- profiles: adds two optional time columns, wake_time and bedtime. Both default to empty.

2. Security
- No policy or grant changes. The existing profile rules already let each signed-in user read and update only their own row, and the table-level update grant covers new columns.

3. Important notes
- Existing rows are not changed. Both columns start empty for every existing user.
- Re-running is safe because the columns are only added when missing.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS wake_time time;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS bedtime time;
