/*
# Create recommendation goals and add missing weight-management medicines

Plain-English summary: adds the data behind a new Recommendations page. It stores a list of health goals (Anti-Aging, Weight Management, Diabetes, Cholesterol, Blood Pressure, Brain Health, Anti-Gray Hair, Anti-Cancer), each with a short summary and a note on how strong the evidence is. It also adds five weight-management medicines that were missing from the reference library.

1. New Tables
- `recommendation_goals`: one row per health goal. Columns: slug (stable short name), title, summary, evidence_note, sort_order.
- Modified Tables
- `reference_items`: five new prescription rows added (Phentermine, Orlistat, Naltrexone and Bupropion, Semaglutide weight-management injection, Tirzepatide weight-management injection). Existing rows are not changed.

2. Security
- Row Level Security is enabled on `recommendation_goals`.
- Only SELECT is granted to `anon` and `authenticated`, matching the reference library. Visitors can read the goals but cannot change them.

3. Notes
- Rows use fixed ids so the migration produces the same content on every rebuild.
- Goal content is general information only, not medical advice.
*/

CREATE TABLE IF NOT EXISTS recommendation_goals (
  id uuid PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  summary text NOT NULL,
  evidence_note text NOT NULL,
  sort_order integer NOT NULL
);

ALTER TABLE recommendation_goals ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON recommendation_goals TO anon, authenticated;

DROP POLICY IF EXISTS "public_select_recommendation_goals" ON recommendation_goals;
CREATE POLICY "public_select_recommendation_goals" ON recommendation_goals FOR SELECT TO anon, authenticated USING (true);

INSERT INTO recommendation_goals (id, slug, title, summary, evidence_note, sort_order) VALUES
  ('b0000000-0000-4000-8000-000000000001', 'anti-aging', 'Anti-Aging', 'Supports healthy aging through bone, heart, skin, and cell-protection basics.', 'Several basics, such as vitamin D and omega-3s, have solid research for healthy aging. Most anti-aging products have far weaker evidence.', 1),
  ('b0000000-0000-4000-8000-000000000002', 'weight-management', 'Weight Management', 'Options that support appetite, fullness, or metabolism alongside diet and activity.', 'Lifestyle changes remain the foundation. Medicines for weight management are prescribed for specific criteria and need regular monitoring.', 2),
  ('b0000000-0000-4000-8000-000000000003', 'diabetes', 'Diabetes', 'Common options used to manage blood sugar in type 2 diabetes.', 'Medicines below are standard options for type 2 diabetes. Dosing and choice depend on kidney function, heart health, and other conditions.', 3),
  ('b0000000-0000-4000-8000-000000000004', 'cholesterol', 'Cholesterol', 'Options for lowering LDL cholesterol and triglycerides.', 'Statins have the strongest evidence for lowering heart risk. Supplements have much smaller effects on cholesterol.', 4),
  ('b0000000-0000-4000-8000-000000000005', 'blood-pressure', 'Blood Pressure', 'Standard medicines for high blood pressure, plus a few supportive supplements.', 'Prescription medicines are the reliable way to lower blood pressure. Supplements have small or uncertain effects.', 5),
  ('b0000000-0000-4000-8000-000000000006', 'brain-health', 'Brain Health', 'Supports memory, focus, and healthy brain aging.', 'Omega-3s, vitamin B12, and vitamin D have supporting research. Memory medicines are only for people a clinician has diagnosed with memory conditions.', 6),
  ('b0000000-0000-4000-8000-000000000007', 'anti-gray-hair', 'Anti-Gray Hair', 'Nutrients that matter when a deficiency is present, which can affect hair color.', 'Gray hair is mostly driven by genetics and age, and no supplement is proven to reverse it. Correcting a confirmed deficiency is the only well-supported benefit.', 7),
  ('b0000000-0000-4000-8000-000000000008', 'anti-cancer', 'Anti-Cancer', 'Options that support cancer prevention and overall health. These are not treatments.', 'No vitamin or supplement is proven to prevent or treat cancer. Screenings and healthy habits such as not smoking have the strongest evidence. Some high-dose antioxidants have increased risk, so talk with a clinician first.', 8)
ON CONFLICT DO NOTHING;

INSERT INTO reference_items (id, name, category, common_use, typical_form, notes) VALUES
  ('a0000000-0000-4000-8000-000000000459', 'Phentermine', 'prescription', 'Short-term appetite suppressant for weight management', 'Tablet or capsule', 'Controlled substance. Can raise heart rate and blood pressure. Not for people with heart disease.'),
  ('a0000000-0000-4000-8000-000000000460', 'Orlistat', 'prescription', 'Reduces absorption of fat from meals for weight management', 'Capsule', 'Take with meals that contain fat. Can cause oily stools. Take a multivitamin at bedtime if advised.'),
  ('a0000000-0000-4000-8000-000000000461', 'Naltrexone and Bupropion', 'prescription', 'Supports weight management in adults with obesity or overweight', 'Extended-release tablet', 'Can raise blood pressure. Can lower the seizure threshold. Requires regular monitoring.'),
  ('a0000000-0000-4000-8000-000000000462', 'Semaglutide Weight Management Injection', 'prescription', 'Supports weight loss in adults with obesity or overweight', 'Weekly injection', 'Dose is increased slowly. Can cause nausea and digestive changes. Not for people with a history of thyroid cancer.'),
  ('a0000000-0000-4000-8000-000000000463', 'Tirzepatide Weight Management Injection', 'prescription', 'Supports weight loss in adults with obesity or overweight', 'Weekly injection', 'Dose is increased slowly. Can cause nausea and digestive changes. Not for people with a history of thyroid cancer.')
ON CONFLICT DO NOTHING;
