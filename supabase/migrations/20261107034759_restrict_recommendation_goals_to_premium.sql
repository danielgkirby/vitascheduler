/*
  # Restrict the paid health goal list to premium members

  1. Changes
     - Replace the always-true public SELECT policy on recommendation_goals
       with one scoped to authenticated users who hold an active purchase.

  2. Security
     - The Premium goal catalogue is no longer readable with the public key.
*/

DROP POLICY IF EXISTS "public_select_recommendation_goals" ON public.recommendation_goals;

CREATE POLICY "premium_select_recommendation_goals"
  ON public.recommendation_goals
  FOR SELECT
  TO authenticated
  USING (public.is_premium());
