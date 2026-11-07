/*
  # Remove unused write privileges from client roles

  1. Changes
     - Revoke INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES and TRIGGER from
       anon and authenticated on the read-only catalogue and billing tables.
     - Revoke all privileges from anon on tables the signed-out client never
       touches (billing_plans, purchases, profiles).
     - Revoke DELETE on profiles; the app never deletes a profile.

  2. Security
     - Reads keep working: SELECT is preserved everywhere the app reads, and
       profiles keeps INSERT and UPDATE for its own onboarding writes.
     - Purchases stay writable only by the service-role edge functions.
*/

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON public.billing_plans, public.purchases, public.recommendation_goals,
     public.goal_recommendations, public.reference_items,
     public.timing_guidance, public.interaction_pairs
  FROM anon, authenticated;

REVOKE SELECT ON public.billing_plans, public.purchases FROM anon;

REVOKE ALL ON public.profiles FROM anon;

REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.profiles FROM authenticated;

REVOKE TRUNCATE, REFERENCES, TRIGGER
  ON public.medications, public.medication_schedules, public.dose_logs
  FROM anon, authenticated;

GRANT SELECT ON public.billing_plans, public.purchases TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.recommendation_goals, public.goal_recommendations,
  public.reference_items, public.timing_guidance, public.interaction_pairs
  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.medications, public.medication_schedules, public.dose_logs
  TO authenticated;
