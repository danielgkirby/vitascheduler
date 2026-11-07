/*
# Create billing plans and purchase records

Plain-English summary: the app now has a catalog of plans people can buy, either once or as a recurring subscription, and a record of each purchase made by each signed-in user. Payments are handled by Stripe Checkout, and the records are kept up to date by Stripe's notifications.

1. New Tables
- `billing_plans`: the plans shown on the Plans tab.
  - `id` (text, primary key): a stable slug such as 'premium-monthly'.
  - `name`, `description` (text): shown to the user.
  - `amount_cents` (integer, must be positive): price in the smallest currency unit.
  - `currency` (text, default 'usd').
  - `interval` (text, null for one-time, otherwise 'month' or 'year').
  - `sort_order` (integer), `active` (boolean).
- `purchases`: one row per checkout a user starts.
  - `id` (uuid, primary key), `user_id` (owner, references auth.users).
  - `plan_id` (references billing_plans), `mode` ('payment' or 'subscription').
  - `status` ('pending', 'active', 'past_due', 'canceled', 'incomplete').
  - Stripe identifiers: checkout session, customer, subscription.
  - `current_period_end` (renewal or access end for subscriptions).
  - `created_at`, `updated_at`.

2. Seeded plans (placeholder prices, edit in the table to change them)
- premium-monthly: monthly subscription.
- premium-yearly: yearly subscription.
- premium-lifetime: one-time payment.

3. Security
- Row Level Security enabled on both tables.
- billing_plans: signed-in users can read active plans only. No client writes.
- purchases: signed-in users can read only their own rows. No client inserts, updates, or deletes. Only the server functions (which use the service role) change purchase records.
- Grants are the minimum needed for each role.

4. Notes
- Seed rows use fixed ids, so this migration can be replayed on an empty database.
*/

CREATE TABLE IF NOT EXISTS billing_plans (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency text NOT NULL DEFAULT 'usd',
  interval text CHECK (interval IN ('month', 'year')),
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);

ALTER TABLE billing_plans ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON billing_plans TO authenticated;

DROP POLICY IF EXISTS "read_active_plans" ON billing_plans;
CREATE POLICY "read_active_plans" ON billing_plans FOR SELECT
  TO authenticated USING (active);

INSERT INTO billing_plans (id, name, description, amount_cents, currency, interval, sort_order, active) VALUES
  ('premium-monthly', 'Premium Monthly', 'Full access, billed every month. Cancel anytime.', 699, 'usd', 'month', 1, true),
  ('premium-yearly', 'Premium Yearly', 'Full access, billed once a year at a discount.', 5900, 'usd', 'year', 2, true),
  ('premium-lifetime', 'Premium Lifetime', 'Pay once and keep full access.', 7900, 'usd', NULL, 3, true)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id text NOT NULL REFERENCES billing_plans(id),
  mode text NOT NULL CHECK (mode IN ('payment', 'subscription')),
  status text NOT NULL CHECK (status IN ('pending', 'active', 'past_due', 'canceled', 'incomplete')),
  stripe_checkout_session_id text UNIQUE,
  stripe_customer_id text,
  stripe_subscription_id text UNIQUE,
  current_period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS purchases_user_id_idx ON purchases (user_id);

ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON purchases TO authenticated;
GRANT SELECT, INSERT, UPDATE ON purchases TO service_role;

DROP POLICY IF EXISTS "select_own_purchases" ON purchases;
CREATE POLICY "select_own_purchases" ON purchases FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
