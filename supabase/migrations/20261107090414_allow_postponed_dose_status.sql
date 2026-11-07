/*
  # Allow "postponed" dose status

  1. Modified Tables
  - `dose_logs`: the status check constraint now accepts 'postponed' in addition to 'taken' and 'skipped'.

  2. Security
  - No change to RLS policies or grants.

  3. Important Notes
  - Existing rows are untouched; only the allowed values widen.
  - The constraint is dropped and re-added in one step so re-running this migration is safe.
*/

ALTER TABLE dose_logs DROP CONSTRAINT IF EXISTS dose_logs_status_check;
ALTER TABLE dose_logs ADD CONSTRAINT dose_logs_status_check
  CHECK (status = ANY (ARRAY['taken'::text, 'skipped'::text, 'postponed'::text]));
