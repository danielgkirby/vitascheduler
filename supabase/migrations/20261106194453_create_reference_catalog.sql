/*
# Create reference catalog and seed common vitamins, minerals, and prescriptions

Plain-English summary: this adds a read-only lookup table of common vitamins, minerals, supplements, and prescription medicines, and fills it with general information used by the Identify page.

1. New Tables
- `reference_items`: name, category, common use, typical form, and general notes. Entries are general references, not pill-by-pill identification.

2. Security
- Row Level Security is enabled.
- Only SELECT is granted to `anon` and `authenticated`. Visitors can read the catalog but cannot change it.

3. Seed data
- Rows use fixed ids so the migration produces the same content on every rebuild.
*/

CREATE TABLE IF NOT EXISTS reference_items (
  id uuid PRIMARY KEY,
  name text NOT NULL UNIQUE,
  category text NOT NULL CHECK (category IN ('prescription', 'vitamin', 'mineral', 'supplement', 'other')),
  common_use text NOT NULL,
  typical_form text NOT NULL,
  notes text
);

ALTER TABLE reference_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON reference_items TO anon, authenticated;

DROP POLICY IF EXISTS "public_select_reference_items" ON reference_items;
CREATE POLICY "public_select_reference_items" ON reference_items FOR SELECT TO anon, authenticated USING (true);

INSERT INTO reference_items (id, name, category, common_use, typical_form, notes) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Vitamin D3 (Cholecalciferol)', 'vitamin', 'Supports bone health and calcium absorption', 'Softgel or tablet', 'Often taken with a meal that contains fat for better absorption.'),
  ('a0000000-0000-4000-8000-000000000002', 'Vitamin C (Ascorbic Acid)', 'vitamin', 'Antioxidant support and immune function', 'Tablet, chewable, or powder', 'Large doses can cause stomach upset.'),
  ('a0000000-0000-4000-8000-000000000003', 'Vitamin B12 (Cyanocobalamin)', 'vitamin', 'Supports nerve function and red blood cell formation', 'Tablet, sublingual, or injection', 'Commonly prescribed when absorption is low.'),
  ('a0000000-0000-4000-8000-000000000004', 'Vitamin B-Complex', 'vitamin', 'General B-vitamin support for energy and metabolism', 'Capsule or tablet', 'May turn urine bright yellow; this is harmless.'),
  ('a0000000-0000-4000-8000-000000000005', 'Vitamin K2 (Menaquinone)', 'vitamin', 'Helps direct calcium toward bones and away from arteries', 'Softgel', 'Can interact with blood thinners such as warfarin.'),
  ('a0000000-0000-4000-8000-000000000006', 'Folic Acid (Vitamin B9)', 'vitamin', 'Supports cell growth and is recommended before and during pregnancy', 'Tablet', 'Ask a clinician about the right dose for your situation.'),
  ('a0000000-0000-4000-8000-000000000007', 'Multivitamin', 'supplement', 'Broad daily nutritional coverage', 'Tablet or capsule', 'Check labels for overlap with separate vitamin products.'),
  ('a0000000-0000-4000-8000-000000000008', 'Iron (Ferrous Sulfate)', 'mineral', 'Treats or prevents iron deficiency and anemia', 'Tablet', 'Can cause constipation and dark stools. Keep away from calcium and antacids.'),
  ('a0000000-0000-4000-8000-000000000009', 'Calcium Carbonate', 'mineral', 'Supports bone density and muscle function', 'Tablet or chewable', 'Take with food for better absorption. Separate from iron by two hours.'),
  ('a0000000-0000-4000-8000-000000000010', 'Magnesium Glycinate', 'mineral', 'Supports muscle relaxation, sleep, and nerve function', 'Capsule or powder', 'Gentler on the stomach than magnesium oxide.'),
  ('a0000000-0000-4000-8000-000000000011', 'Zinc Gluconate', 'mineral', 'Supports immune function and wound healing', 'Tablet or lozenge', 'Long-term high doses can lower copper levels.'),
  ('a0000000-0000-4000-8000-000000000012', 'Potassium Chloride', 'mineral', 'Replaces potassium lost through diuretics or low intake', 'Extended-release tablet', 'Swallow whole with water. Do not crush unless directed.'),
  ('a0000000-0000-4000-8000-000000000013', 'Omega-3 Fish Oil (EPA/DHA)', 'supplement', 'Supports heart and brain health', 'Softgel', 'May increase bleeding risk with blood thinners.'),
  ('a0000000-0000-4000-8000-000000000014', 'Probiotic (Lactobacillus blend)', 'supplement', 'Supports digestive and gut flora balance', 'Capsule or powder', 'Store as the label directs; some require refrigeration.'),
  ('a0000000-0000-4000-8000-000000000015', 'Coenzyme Q10', 'supplement', 'Antioxidant often used for energy and heart support', 'Softgel', 'May lower blood pressure slightly.'),
  ('a0000000-0000-4000-8000-000000000016', 'Metformin', 'prescription', 'Lowers blood sugar in adults with type 2 diabetes', 'Tablet or extended-release tablet', 'Usually taken with meals. Report persistent stomach upset to a clinician.'),
  ('a0000000-0000-4000-8000-000000000017', 'Lisinopril', 'prescription', 'Treats high blood pressure and supports heart failure care', 'Tablet', 'Avoid potassium supplements unless a clinician approves.'),
  ('a0000000-0000-4000-8000-000000000018', 'Atorvastatin', 'prescription', 'Lowers cholesterol and reduces cardiovascular risk', 'Tablet', 'Avoid large amounts of grapefruit juice.'),
  ('a0000000-0000-4000-8000-000000000019', 'Levothyroxine', 'prescription', 'Replaces thyroid hormone for underactive thyroid', 'Tablet', 'Take on an empty stomach, 30 to 60 minutes before breakfast.'),
  ('a0000000-0000-4000-8000-000000000020', 'Amlodipine', 'prescription', 'Treats high blood pressure and chest pain (angina)', 'Tablet', 'Ankle swelling can occur. Report it to a clinician.'),
  ('a0000000-0000-4000-8000-000000000021', 'Metoprolol Succinate', 'prescription', 'Treats high blood pressure, angina, and heart rhythm issues', 'Extended-release tablet', 'Do not stop suddenly without medical guidance.'),
  ('a0000000-0000-4000-8000-000000000022', 'Sertraline', 'prescription', 'Treats depression, anxiety, and related conditions', 'Tablet', 'Full benefit may take several weeks. Do not stop abruptly.'),
  ('a0000000-0000-4000-8000-000000000023', 'Omeprazole', 'prescription', 'Reduces stomach acid for reflux and ulcers', 'Delayed-release capsule', 'Take before a meal. Also sold over the counter at lower strengths.'),
  ('a0000000-0000-4000-8000-000000000024', 'Levetiracetam', 'prescription', 'Controls certain types of seizures', 'Tablet or extended-release tablet', 'Missing doses can trigger seizures. Keep a consistent schedule.'),
  ('a0000000-0000-4000-8000-000000000025', 'Prednisone', 'prescription', 'Reduces inflammation and calms overactive immune responses', 'Tablet', 'Take in the morning with food. Do not stop abruptly after long use.')
ON CONFLICT (id) DO NOTHING;
