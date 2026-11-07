/*
# Create profiles for onboarding

1. New Tables
- `profiles`: one row per signed-in user, created during onboarding.
  - `user_id` (uuid, primary key, defaults to the signed-in user, references auth.users)
  - `helping_for` (text): 'self' or 'someone_else', the answer to "Who are you helping?"
  - `onboarding_completed` (boolean, default false): set true when the user finishes the medications step
  - `created_at`, `updated_at` (timestamps)

2. Security
- Row Level Security enabled on `profiles`.
- Grants to `authenticated` only: SELECT, INSERT, UPDATE. No DELETE from the app.
- Owner-scoped policies so each user can only read and write their own profile.

3. Notes
- Existing users without a profile will be sent through onboarding on their next sign-in.
*/

CREATE TABLE IF NOT EXISTS profiles (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  helping_for text NOT NULL CHECK (helping_for IN ('self', 'someone_else')),
  onboarding_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON profiles TO authenticated;

DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
