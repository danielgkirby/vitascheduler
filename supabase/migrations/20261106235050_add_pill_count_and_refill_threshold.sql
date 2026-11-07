/*
# Add pill count and refill alert level to medications

Plain-English summary: each cabinet item can now record how many pills are on hand and the level at which the app should warn that a refill is needed.

1. Modified Tables
- `medications`
  - `pill_count` (whole number, optional): pills on hand. Left empty means the item is not tracked, so no refill alerts are shown.
  - `refill_threshold` (whole number, default 7): when the pill count is at or below this number, the item is flagged as running low.

2. Security
- No new policies or grants are needed. The table already has its access rules, and new columns inherit them.

3. Important notes
- Existing medications get a refill threshold of 7 and no pill count, so nothing changes for them until a count is entered.
- Counts can never go below zero.
*/

ALTER TABLE medications ADD COLUMN IF NOT EXISTS pill_count integer;
ALTER TABLE medications ADD COLUMN IF NOT EXISTS refill_threshold integer NOT NULL DEFAULT 7;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medications_pill_count_check') THEN
    ALTER TABLE medications ADD CONSTRAINT medications_pill_count_check CHECK (pill_count IS NULL OR pill_count >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'medications_refill_threshold_check') THEN
    ALTER TABLE medications ADD CONSTRAINT medications_refill_threshold_check CHECK (refill_threshold >= 0);
  END IF;
END $$;
