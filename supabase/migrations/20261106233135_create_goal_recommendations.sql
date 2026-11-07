/*
# Link health goals to recommended reference items

Plain-English summary: creates the list of recommended vitamins, minerals, supplements, and medicines for each health goal, with a short reason for each one. Each recommendation points to an existing entry in the reference library, so names and details stay consistent.

1. New Tables
- `goal_recommendations`: one row per recommended item for a goal. Columns: goal_id, reference_item_id, position (order shown), rationale (plain-English reason).

2. Security
- Row Level Security is enabled.
- Only SELECT is granted to `anon` and `authenticated`. Visitors can read recommendations but cannot change them.

3. Notes
- Seeded rows are matched by stable goal slug and reference item name, so the migration produces the same content on every rebuild.
- Rows whose goal or item cannot be found are skipped rather than failing the migration.
- Prescription items are listed as options to discuss with a clinician, not as instructions to start.
*/

CREATE TABLE IF NOT EXISTS goal_recommendations (
  goal_id uuid NOT NULL REFERENCES recommendation_goals(id) ON DELETE CASCADE,
  reference_item_id uuid NOT NULL REFERENCES reference_items(id) ON DELETE CASCADE,
  position integer NOT NULL,
  rationale text NOT NULL,
  PRIMARY KEY (goal_id, reference_item_id)
);

CREATE INDEX IF NOT EXISTS goal_recommendations_reference_item_id_idx ON goal_recommendations (reference_item_id);

ALTER TABLE goal_recommendations ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON goal_recommendations TO anon, authenticated;

DROP POLICY IF EXISTS "public_select_goal_recommendations" ON goal_recommendations;
CREATE POLICY "public_select_goal_recommendations" ON goal_recommendations FOR SELECT TO anon, authenticated USING (true);

INSERT INTO goal_recommendations (goal_id, reference_item_id, position, rationale)
SELECT g.id, r.id, v.position, v.rationale
FROM (VALUES
  ('anti-aging', 'Vitamin D3 (Cholecalciferol)', 1, 'Supports bone strength and muscle function, which matter more with age.'),
  ('anti-aging', 'Omega-3 Fish Oil (EPA/DHA)', 2, 'Supports heart and brain health across adulthood.'),
  ('anti-aging', 'Multivitamin', 3, 'Helps fill everyday nutritional gaps as diet changes over time.'),
  ('anti-aging', 'Coenzyme Q10', 4, 'Antioxidant often used for energy; evidence for aging itself is limited.'),
  ('anti-aging', 'Collagen Peptides', 5, 'May support skin and joint comfort; results vary.'),
  ('anti-aging', 'Vitamin K2 (Menaquinone)', 6, 'Helps direct calcium toward bones and away from arteries.'),

  ('weight-management', 'Psyllium Husk', 1, 'Fiber that adds fullness at meals and supports digestion.'),
  ('weight-management', 'Orlistat', 2, 'Prescription option that reduces fat absorption from meals.'),
  ('weight-management', 'Phentermine', 3, 'Short-term prescription appetite suppressant for certain adults.'),
  ('weight-management', 'Naltrexone and Bupropion', 4, 'Prescription option that acts on appetite signals in the brain.'),
  ('weight-management', 'Semaglutide Weight Management Injection', 5, 'Prescription injection that reduces appetite; requires a clinician.'),
  ('weight-management', 'Tirzepatide Weight Management Injection', 6, 'Prescription injection that reduces appetite; requires a clinician.'),

  ('diabetes', 'Metformin', 1, 'First-line medicine for type 2 diabetes that lowers blood sugar.'),
  ('diabetes', 'Oral Semaglutide', 2, 'Tablet form of a medicine that lowers blood sugar and appetite.'),
  ('diabetes', 'Empagliflozin', 3, 'Lowers blood sugar and supports heart and kidney health in type 2 diabetes.'),
  ('diabetes', 'Dapagliflozin', 4, 'Lowers blood sugar and supports heart and kidney health in type 2 diabetes.'),
  ('diabetes', 'Sitagliptin', 5, 'Lowers blood sugar with a low risk of low blood sugar on its own.'),
  ('diabetes', 'Linagliptin', 6, 'Lowers blood sugar with a low risk of low blood sugar on its own.'),
  ('diabetes', 'Glimepiride', 7, 'Lowers blood sugar by stimulating insulin release; can cause low blood sugar.'),
  ('diabetes', 'Pioglitazone', 8, 'Improves insulin sensitivity; not for people with heart failure.'),
  ('diabetes', 'Psyllium Husk', 9, 'Fiber that can help blunt blood sugar rises after meals.'),
  ('diabetes', 'Chromium Picolinate', 10, 'Trace mineral studied for blood sugar; evidence is weak.'),

  ('cholesterol', 'Atorvastatin', 1, 'Statin with strong evidence for lowering LDL cholesterol and heart risk.'),
  ('cholesterol', 'Rosuvastatin', 2, 'Statin with strong evidence for lowering LDL cholesterol and heart risk.'),
  ('cholesterol', 'Ezetimibe', 3, 'Lowers cholesterol absorption and is often added to a statin.'),
  ('cholesterol', 'Pravastatin', 4, 'Statin option that is gentle on the liver and widely used.'),
  ('cholesterol', 'Simvastatin', 5, 'Statin option that lowers LDL cholesterol.'),
  ('cholesterol', 'Fenofibrate', 6, 'Primarily lowers triglycerides.'),
  ('cholesterol', 'Icosapent Ethyl', 7, 'Prescription fish oil that lowers triglycerides and heart risk.'),
  ('cholesterol', 'Psyllium Husk', 8, 'Soluble fiber that modestly lowers LDL cholesterol.'),
  ('cholesterol', 'Red Yeast Rice', 9, 'Contains a compound similar to a statin; do not combine with statins without advice.'),

  ('blood-pressure', 'Lisinopril', 1, 'Common first-line medicine that relaxes blood vessels.'),
  ('blood-pressure', 'Losartan', 2, 'Common medicine that relaxes blood vessels and protects kidneys in diabetes.'),
  ('blood-pressure', 'Amlodipine', 3, 'Common medicine that relaxes blood vessels.'),
  ('blood-pressure', 'Hydrochlorothiazide', 4, 'Diuretic that reduces fluid and lowers blood pressure.'),
  ('blood-pressure', 'Chlorthalidone', 5, 'Diuretic with strong evidence for lowering blood pressure.'),
  ('blood-pressure', 'Valsartan', 6, 'Medicine that relaxes blood vessels; not for use during pregnancy.'),
  ('blood-pressure', 'Metoprolol Succinate', 7, 'Beta blocker that slows heart rate and lowers blood pressure.'),
  ('blood-pressure', 'Coenzyme Q10', 8, 'May lower blood pressure slightly; not a replacement for medicine.'),
  ('blood-pressure', 'Garlic Extract', 9, 'May lower blood pressure slightly; effects are small.'),

  ('brain-health', 'Omega-3 Fish Oil (EPA/DHA)', 1, 'Supports brain structure and is one of the most studied nutrients for brain health.'),
  ('brain-health', 'Vitamin B12 (Cyanocobalamin)', 2, 'Needed for nerve function; low levels are linked to memory problems.'),
  ('brain-health', 'Vitamin D3 (Cholecalciferol)', 3, 'Low vitamin D is linked to cognitive decline; supplement if levels are low.'),
  ('brain-health', 'Multivitamin', 4, 'Broad coverage of nutrients that support brain function.'),
  ('brain-health', 'Donepezil', 5, 'Prescription for diagnosed Alzheimer disease only; not for general brain health.'),
  ('brain-health', 'Memantine', 6, 'Prescription for moderate to severe Alzheimer disease only.'),

  ('anti-gray-hair', 'Vitamin B12 (Cyanocobalamin)', 1, 'Low B12 is linked to early graying; correct it if a test shows a deficiency.'),
  ('anti-gray-hair', 'Iron (Ferrous Sulfate)', 2, 'Low iron can affect hair health; only take if a test shows a deficiency.'),
  ('anti-gray-hair', 'Biotin (Vitamin B7)', 3, 'Supports hair health; helps only when biotin is actually low.'),
  ('anti-gray-hair', 'Multivitamin', 4, 'Helps fill nutritional gaps that can affect hair health.'),
  ('anti-gray-hair', 'Zinc Gluconate', 5, 'Supports hair and immune health when zinc is low.'),

  ('anti-cancer', 'Vitamin D3 (Cholecalciferol)', 1, 'Some studies link adequate vitamin D to lower cancer risk; evidence is mixed.'),
  ('anti-cancer', 'Multivitamin', 2, 'Some large trials show modest benefit; not a substitute for screening.'),
  ('anti-cancer', 'Omega-3 Fish Oil (EPA/DHA)', 3, 'Supports heart health, which matters for overall health; cancer benefit is unproven.'),
  ('anti-cancer', 'Tamoxifen', 4, 'Used to lower breast cancer risk in high-risk people under specialist care only.'),
  ('anti-cancer', 'Anastrozole', 5, 'Used to lower breast cancer risk in some postmenopausal women under specialist care only.')
) AS v(goal_slug, item_name, position, rationale)
JOIN recommendation_goals g ON g.slug = v.goal_slug
JOIN reference_items r ON r.name = v.item_name
ON CONFLICT DO NOTHING;
