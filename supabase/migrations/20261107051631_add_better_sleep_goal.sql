/*
# Add Better Sleep health goal

Plain-English summary: adds a Better Sleep goal to the Recommendations page, with five commonly discussed sleep aids linked to existing entries in the reference library.

1. New Rows
- `recommendation_goals`: one row, slug `better-sleep`, sort order 9.
- `goal_recommendations`: five rows for that goal (Melatonin, Magnesium Glycinate, Valerian Root, L-Theanine, Ashwagandha).

2. Security
- No table, policy, or grant changes. Existing premium-only read access applies to the new goal.

3. Notes
- Fixed ids and ON CONFLICT DO NOTHING keep the migration safe to re-run.
- Content is general information only, not medical advice.
*/

INSERT INTO recommendation_goals (id, slug, title, summary, evidence_note, sort_order) VALUES
  ('b0000000-0000-4000-8000-000000000009', 'better-sleep', 'Better Sleep', 'Options commonly discussed to help you fall asleep and stay asleep.', 'Sleep hygiene, such as a regular schedule and less screen time before bed, has the strongest evidence. Melatonin helps with timing more than with sleep depth. Herbal options have mixed or small evidence.', 9)
ON CONFLICT DO NOTHING;

INSERT INTO goal_recommendations (goal_id, reference_item_id, position, rationale)
SELECT g.id, r.id, v.position, v.rationale
FROM (VALUES
  ('Melatonin', 1, 'Helps set the timing of your sleep cycle, most useful for trouble falling asleep or jet lag.'),
  ('Magnesium Glycinate', 2, 'Gentle form of magnesium that supports muscle relaxation and calmer nights.'),
  ('Valerian Root', 3, 'Herb studied for mild sleep difficulties; effects are modest and vary.'),
  ('L-Theanine', 4, 'Amino acid that promotes relaxation without drowsiness; more useful for an anxious mind at bedtime.'),
  ('Ashwagandha', 5, 'Herb used for stress that may help sleep quality; evidence is limited and it can interact with medicines.')
) AS v(item_name, position, rationale)
JOIN recommendation_goals g ON g.slug = 'better-sleep'
JOIN reference_items r ON r.name = v.item_name
ON CONFLICT DO NOTHING;
