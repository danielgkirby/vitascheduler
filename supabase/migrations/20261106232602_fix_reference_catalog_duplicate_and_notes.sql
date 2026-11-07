/*
# Fix duplicate and wording in reference catalog

Plain-English summary: removes one duplicate entry (Trospium Chloride, which repeats Trospium) and corrects two notes that had a grammar mistake.

1. Modified Tables
- `reference_items`: one duplicate row removed; two notes reworded. No other rows change.

2. Security
- No change to access.

3. Notes
- No other tables reference the catalog, so removing the duplicate does not affect user data.
*/

DELETE FROM reference_items WHERE id = 'a0000000-0000-4000-8000-000000000458';

UPDATE reference_items SET notes = 'Can cause dry mouth and drowsiness. Monitor heart rhythm.'
  WHERE id = 'a0000000-0000-4000-8000-000000000360';

UPDATE reference_items SET notes = 'Can cause weight gain and drowsiness. Monitor blood sugar and cholesterol.'
  WHERE id = 'a0000000-0000-4000-8000-000000000369';
