/*
# Scope medication data to the signed-in owner

Plain-English summary: medications, dose times, and dose history now belong to the account that created them. Each person who signs up sees only their own cabinet and logs. Shared reference catalogs (vitamins, prescriptions, interactions, timing advice) remain readable by everyone.

1. Modified Tables
- `medications`: new `user_id` column that records the owner. It defaults to the signed-in user, so the app does not need to send it.
- `medication_schedules` and `dose_logs`: no new columns. Ownership is checked through the parent medication.

2. Security Changes
- Removed the public (anonymous) access policies on `medications`, `medication_schedules`, and `dose_logs`.
- Revoked all anonymous privileges on those three tables.
- Granted select, insert, update, and delete to signed-in users only.
- Added four policies per table (select, insert, update, delete). Each one checks that the row belongs to the signed-in user.

3. Important Notes
- Rows created before accounts existed have no owner. They are hidden from every account, but they are not deleted and can be claimed later.
- Re-running this migration is safe: policies are dropped before they are created, and the column and index are created only if missing.
*/

ALTER TABLE medications ADD COLUMN IF NOT EXISTS user_id uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS medications_user_id_idx ON medications (user_id);

REVOKE ALL ON medications, medication_schedules, dose_logs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON medications, medication_schedules, dose_logs TO authenticated;

DROP POLICY IF EXISTS "anon_select_medications" ON medications;
DROP POLICY IF EXISTS "anon_insert_medications" ON medications;
DROP POLICY IF EXISTS "anon_update_medications" ON medications;
DROP POLICY IF EXISTS "anon_delete_medications" ON medications;

CREATE POLICY "select_own_medications" ON medications FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "insert_own_medications" ON medications FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update_own_medications" ON medications FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_own_medications" ON medications FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "anon_select_medication_schedules" ON medication_schedules;
DROP POLICY IF EXISTS "anon_insert_medication_schedules" ON medication_schedules;
DROP POLICY IF EXISTS "anon_update_medication_schedules" ON medication_schedules;
DROP POLICY IF EXISTS "anon_delete_medication_schedules" ON medication_schedules;

CREATE POLICY "select_own_medication_schedules" ON medication_schedules FOR SELECT
  TO authenticated USING (EXISTS (
    SELECT 1 FROM medications m WHERE m.id = medication_schedules.medication_id AND m.user_id = auth.uid()
  ));
CREATE POLICY "insert_own_medication_schedules" ON medication_schedules FOR INSERT
  TO authenticated WITH CHECK (EXISTS (
    SELECT 1 FROM medications m WHERE m.id = medication_schedules.medication_id AND m.user_id = auth.uid()
  ));
CREATE POLICY "update_own_medication_schedules" ON medication_schedules FOR UPDATE
  TO authenticated USING (EXISTS (
    SELECT 1 FROM medications m WHERE m.id = medication_schedules.medication_id AND m.user_id = auth.uid()
  )) WITH CHECK (EXISTS (
    SELECT 1 FROM medications m WHERE m.id = medication_schedules.medication_id AND m.user_id = auth.uid()
  ));
CREATE POLICY "delete_own_medication_schedules" ON medication_schedules FOR DELETE
  TO authenticated USING (EXISTS (
    SELECT 1 FROM medications m WHERE m.id = medication_schedules.medication_id AND m.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "anon_select_dose_logs" ON dose_logs;
DROP POLICY IF EXISTS "anon_insert_dose_logs" ON dose_logs;
DROP POLICY IF EXISTS "anon_update_dose_logs" ON dose_logs;
DROP POLICY IF EXISTS "anon_delete_dose_logs" ON dose_logs;

CREATE POLICY "select_own_dose_logs" ON dose_logs FOR SELECT
  TO authenticated USING (EXISTS (
    SELECT 1 FROM medication_schedules s JOIN medications m ON m.id = s.medication_id
    WHERE s.id = dose_logs.schedule_id AND m.user_id = auth.uid()
  ));
CREATE POLICY "insert_own_dose_logs" ON dose_logs FOR INSERT
  TO authenticated WITH CHECK (EXISTS (
    SELECT 1 FROM medication_schedules s JOIN medications m ON m.id = s.medication_id
    WHERE s.id = dose_logs.schedule_id AND m.user_id = auth.uid()
  ));
CREATE POLICY "update_own_dose_logs" ON dose_logs FOR UPDATE
  TO authenticated USING (EXISTS (
    SELECT 1 FROM medication_schedules s JOIN medications m ON m.id = s.medication_id
    WHERE s.id = dose_logs.schedule_id AND m.user_id = auth.uid()
  )) WITH CHECK (EXISTS (
    SELECT 1 FROM medication_schedules s JOIN medications m ON m.id = s.medication_id
    WHERE s.id = dose_logs.schedule_id AND m.user_id = auth.uid()
  ));
CREATE POLICY "delete_own_dose_logs" ON dose_logs FOR DELETE
  TO authenticated USING (EXISTS (
    SELECT 1 FROM medication_schedules s JOIN medications m ON m.id = s.medication_id
    WHERE s.id = dose_logs.schedule_id AND m.user_id = auth.uid()
  ));
