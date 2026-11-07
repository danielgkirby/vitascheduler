/*
# Create timing guidance and interaction tables

Plain-English summary: adds two reference lists. One suggests the best time of day for each vitamin, mineral, supplement, or prescription. The other lists known pairs that interact, how serious the interaction is, and how many hours apart the two should be taken.

1. New Tables
- `timing_guidance`: one row per search term (for example "iron" or "levothyroxine"). Holds the suggested time slot (morning, midday, evening, or bedtime), whether to take it with food, and a short reason.
- `interaction_pairs`: one row per pair of search terms that interact. Holds severity (major, moderate, or minor), the number of hours the two should be separated (0 means no spacing needed), and a plain-language summary.

2. Security
- Row Level Security is enabled on both tables.
- Both tables are read-only for the app: only SELECT is granted to the anon and authenticated roles. The app has no sign-in, and this is shared reference content.

3. Important notes
- Terms are matched against medication names in the cabinet, so they are lowercase and short.
- Seed rows use ON CONFLICT DO NOTHING so the migration can be safely re-run.
- This is general guidance, not medical advice. Users are told to confirm with a pharmacist or clinician.
*/

CREATE TABLE IF NOT EXISTS timing_guidance (
  term text PRIMARY KEY,
  time_slot text NOT NULL CHECK (time_slot IN ('morning', 'midday', 'evening', 'bedtime')),
  with_food boolean NOT NULL DEFAULT false,
  rationale text NOT NULL
);

CREATE TABLE IF NOT EXISTS interaction_pairs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term_a text NOT NULL,
  term_b text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('major', 'moderate', 'minor')),
  separate_hours smallint NOT NULL DEFAULT 0 CHECK (separate_hours >= 0),
  summary text NOT NULL,
  CONSTRAINT interaction_pairs_terms_key UNIQUE (term_a, term_b)
);

ALTER TABLE timing_guidance ENABLE ROW LEVEL SECURITY;
ALTER TABLE interaction_pairs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON timing_guidance TO anon, authenticated;
GRANT SELECT ON interaction_pairs TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_timing_guidance" ON timing_guidance;
CREATE POLICY "anon_select_timing_guidance" ON timing_guidance FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_interaction_pairs" ON interaction_pairs;
CREATE POLICY "anon_select_interaction_pairs" ON interaction_pairs FOR SELECT TO anon, authenticated USING (true);

INSERT INTO timing_guidance (term, time_slot, with_food, rationale) VALUES
  ('levothyroxine', 'morning', false, 'Take on an empty stomach 30 to 60 minutes before breakfast, and keep 4 hours away from calcium and iron.'),
  ('iron', 'morning', false, 'Absorbed best on an empty stomach. Keep 2 to 4 hours away from calcium, dairy, and tea.'),
  ('calcium', 'midday', true, 'Absorbed better in smaller doses with meals. Keep 2 hours away from iron and zinc.'),
  ('magnesium', 'evening', true, 'Often taken in the evening with food to reduce stomach upset. Keep 2 hours away from some antibiotics.'),
  ('zinc', 'midday', true, 'Taking it with food limits nausea. Keep 2 hours away from iron.'),
  ('multivitamin', 'morning', true, 'Taking it with breakfast improves tolerance.'),
  ('vitamin d', 'morning', true, 'Fat-soluble, so absorption improves with a meal that contains some fat.'),
  ('vitamin k', 'morning', true, 'Fat-soluble, so take with a meal. Keep intake steady if you take a blood thinner.'),
  ('vitamin a', 'morning', true, 'Fat-soluble, so take with a meal.'),
  ('vitamin e', 'morning', true, 'Fat-soluble, so take with a meal.'),
  ('omega-3', 'morning', true, 'Taking it with a meal reduces fishy aftertaste.'),
  ('vitamin b', 'morning', true, 'Water-soluble B vitamins are commonly taken in the morning with food.'),
  ('b12', 'morning', false, 'Can be taken at any time. Morning is convenient for most people.'),
  ('vitamin c', 'morning', true, 'Taking it with food is gentler on the stomach.'),
  ('folic acid', 'morning', true, 'Commonly taken with breakfast.'),
  ('folate', 'morning', true, 'Commonly taken with breakfast.'),
  ('coenzyme q10', 'morning', true, 'Fat-soluble, so take with a meal.'),
  ('ubiquinol', 'morning', true, 'Fat-soluble, so take with a meal.'),
  ('curcumin', 'midday', true, 'Absorbed better with a meal that contains some fat.'),
  ('creatine', 'midday', false, 'Consistent daily timing matters more than the time of day.'),
  ('probiotic', 'morning', false, 'Often taken on an empty stomach or 30 minutes before a meal.'),
  ('melatonin', 'bedtime', false, 'Take 30 to 60 minutes before bed.'),
  ('valerian', 'evening', false, 'Taken in the evening before rest.'),
  ('ashwagandha', 'evening', true, 'Commonly taken with food in the evening.'),
  ('metformin', 'morning', true, 'Usually taken with meals to reduce stomach upset. Follow your prescriber schedule.'),
  ('warfarin', 'evening', false, 'Usually taken at the same time each day. Your prescriber sets the dose.'),
  ('psyllium', 'midday', false, 'Take with a full glass of water and keep 2 hours away from other medicines.'),
  ('potassium', 'midday', true, 'Take with food and a full glass of water to limit stomach irritation.')
ON CONFLICT (term) DO NOTHING;

INSERT INTO interaction_pairs (term_a, term_b, severity, separate_hours, summary) VALUES
  ('warfarin', 'vitamin k', 'major', 0, 'Vitamin K works against warfarin. Keep vitamin K intake steady and tell your prescriber before changing it.'),
  ('warfarin', 'omega-3', 'moderate', 0, 'Fish oil may add to bleeding risk when taken with a blood thinner.'),
  ('warfarin', 'ginkgo', 'major', 0, 'Ginkgo may increase bleeding risk with anticoagulants.'),
  ('warfarin', 'garlic', 'moderate', 0, 'Garlic supplements may increase bleeding risk with blood thinners.'),
  ('warfarin', 'dong quai', 'major', 0, 'Dong quai may increase bleeding risk and change how warfarin works.'),
  ('warfarin', 'curcumin', 'moderate', 0, 'Turmeric extracts may increase bleeding risk with blood thinners.'),
  ('warfarin', 'vitamin e', 'moderate', 0, 'High-dose vitamin E may increase bleeding risk with blood thinners.'),
  ('warfarin', 'glucosamine', 'moderate', 0, 'Glucosamine may raise INR in some people taking warfarin.'),
  ('warfarin', 'wort', 'major', 0, 'St John Wort can lower warfarin levels and make it less effective.'),
  ('wort', 'sertraline', 'major', 0, 'Combining St John Wort with antidepressants can cause serotonin syndrome.'),
  ('wort', 'fluoxetine', 'major', 0, 'Combining St John Wort with antidepressants can cause serotonin syndrome.'),
  ('wort', 'escitalopram', 'major', 0, 'Combining St John Wort with antidepressants can cause serotonin syndrome.'),
  ('wort', 'contracept', 'major', 0, 'St John Wort can make hormonal birth control less effective.'),
  ('iron', 'calcium', 'moderate', 2, 'Calcium reduces iron absorption. Take them at least 2 hours apart.'),
  ('iron', 'zinc', 'moderate', 2, 'High doses of zinc reduce iron absorption. Take them at least 2 hours apart.'),
  ('iron', 'levothyroxine', 'major', 4, 'Iron can block thyroid medicine from being absorbed. Keep them 4 hours apart.'),
  ('calcium', 'levothyroxine', 'major', 4, 'Calcium can block thyroid medicine from being absorbed. Keep them 4 hours apart.'),
  ('magnesium', 'levothyroxine', 'moderate', 4, 'Magnesium can reduce thyroid medicine absorption. Keep them 4 hours apart.'),
  ('calcium', 'cycline', 'moderate', 2, 'Calcium reduces absorption of tetracycline-type antibiotics. Separate them by at least 2 hours.'),
  ('magnesium', 'cycline', 'moderate', 2, 'Magnesium reduces absorption of tetracycline-type antibiotics. Separate them by at least 2 hours.'),
  ('calcium', 'cipro', 'major', 6, 'Calcium greatly reduces ciprofloxacin absorption. Take the antibiotic 2 hours before or 6 hours after.'),
  ('magnesium', 'cipro', 'major', 6, 'Magnesium greatly reduces ciprofloxacin absorption. Take the antibiotic 2 hours before or 6 hours after.'),
  ('red yeast', 'statin', 'major', 0, 'Red yeast rice contains a statin-like compound. Combining them raises the risk of muscle injury.'),
  ('niacin', 'statin', 'moderate', 0, 'Niacin with a statin can raise the risk of muscle problems. Ask your prescriber about monitoring.'),
  ('potassium', 'lisinopril', 'major', 0, 'Potassium with this blood pressure medicine can cause dangerously high potassium levels.'),
  ('potassium', 'losartan', 'major', 0, 'Potassium with this blood pressure medicine can cause dangerously high potassium levels.'),
  ('potassium', 'spironolactone', 'major', 0, 'Potassium with spironolactone can cause dangerously high potassium levels.'),
  ('berberine', 'metformin', 'moderate', 0, 'Both lower blood sugar, so combining them can cause low blood sugar. Monitor closely.'),
  ('ashwagandha', 'levothyroxine', 'moderate', 0, 'Ashwagandha may increase thyroid hormone levels and change how thyroid medicine works.'),
  ('valerian', 'diazepam', 'moderate', 0, 'Valerian adds to the sleepiness caused by sedatives.'),
  ('metformin', 'b12', 'minor', 0, 'Long-term metformin can lower vitamin B12. Ask about periodic blood tests.'),
  ('vitamin a', 'isotretinoin', 'major', 0, 'Vitamin A adds to the risk of toxicity with isotretinoin. Avoid extra vitamin A unless a clinician approves.'),
  ('orlistat', 'vitamin d', 'moderate', 0, 'Orlistat lowers absorption of fat-soluble vitamins like D. Discuss timing and monitoring with your prescriber.')
ON CONFLICT (term_a, term_b) DO NOTHING;
