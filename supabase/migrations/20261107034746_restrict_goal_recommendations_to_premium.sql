/*
  # Restrict paid recommendation content to premium members

  1. Changes
     - Replace the always-true public SELECT policy on goal_recommendations
       with one scoped to authenticated users who hold an active purchase.

  2. Security
     - Recommendations are a Premium feature; entitlement is now enforced
       in the database instead of only in the browser.
*/

DROP POLICY IF EXISTS "public_select_goal_recommendations" ON public.goal_recommendations;

CREATE POLICY "premium_select_goal_recommendations"
  ON public.goal_recommendations
  FOR SELECT
  TO authenticated
  USING (public.is_premium());
