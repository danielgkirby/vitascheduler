/*
# Create VitaScheduler core tables

Plain-English summary: this sets up the storage for the medication and supplement cabinet, the daily schedules for each item, and a log of which doses were taken or skipped each day.

1. New Tables
- `medications`: each vitamin, mineral, supplement, or prescription a person tracks. Holds name, category, dosage, form, color, imprint (the marking printed on the pill), and notes.
- `medication_schedules`: the times of day and weekdays a medication should be taken. Each schedule belongs to one medication. Schedules are soft-disabled with `is_active` rather than deleted so past history stays intact.
- `dose_logs`: one row per schedule per calendar day, recording whether the dose was taken or skipped.

2. Security
- Row Level Security is enabled on all three tables.
- This app has no sign-in, so access is granted to the `anon` and `authenticated` roles with open policies. The data is intentionally shared across visitors of this deployment.

3. Important notes
- Deleting a medication removes its schedules and dose history through cascading deletes.
- A unique constraint ensures a schedule can only have one log per day, so logging is an upsert.
*/

CREATE TABLE IF NOT EXISTS medications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'supplement' CHECK (category IN ('prescription', 'vitamin', 'mineral', 'supplement', 'other')),
  dosage text,
  form text,
  color text,
  imprint text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS medication_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id uuid NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
  time_of_day time NOT NULL,
  days_of_week smallint[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}',
  with_food boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS medication_schedules_medication_idx ON medication_schedules (medication_id);

CREATE TABLE IF NOT EXISTS dose_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id uuid NOT NULL REFERENCES medication_schedules(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('taken', 'skipped')),
  logged_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dose_logs_schedule_day_key UNIQUE (schedule_id, log_date)
);

CREATE INDEX IF NOT EXISTS dose_logs_log_date_idx ON dose_logs (log_date);

ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE medication_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE dose_logs ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON medications TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON medication_schedules TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON dose_logs TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_medications" ON medications;
CREATE POLICY "anon_select_medications" ON medications FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_medications" ON medications;
CREATE POLICY "anon_insert_medications" ON medications FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_medications" ON medications;
CREATE POLICY "anon_update_medications" ON medications FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_medications" ON medications;
CREATE POLICY "anon_delete_medications" ON medications FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_medication_schedules" ON medication_schedules;
CREATE POLICY "anon_select_medication_schedules" ON medication_schedules FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_medication_schedules" ON medication_schedules;
CREATE POLICY "anon_insert_medication_schedules" ON medication_schedules FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_medication_schedules" ON medication_schedules;
CREATE POLICY "anon_update_medication_schedules" ON medication_schedules FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_medication_schedules" ON medication_schedules;
CREATE POLICY "anon_delete_medication_schedules" ON medication_schedules FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_dose_logs" ON dose_logs;
CREATE POLICY "anon_select_dose_logs" ON dose_logs FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_dose_logs" ON dose_logs;
CREATE POLICY "anon_insert_dose_logs" ON dose_logs FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_dose_logs" ON dose_logs;
CREATE POLICY "anon_update_dose_logs" ON dose_logs FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_dose_logs" ON dose_logs;
CREATE POLICY "anon_delete_dose_logs" ON dose_logs FOR DELETE TO anon, authenticated USING (true);
