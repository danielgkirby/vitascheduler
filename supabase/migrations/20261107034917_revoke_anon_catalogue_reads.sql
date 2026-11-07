/*
  # Remove remaining anonymous read privileges

  1. Changes
     - Revoke SELECT from anon on the catalogue and recommendation tables.
       Their policies already target authenticated only, so this removes a
       privilege no caller can use.

  2. Security
     - Signed-out callers now have no privilege at all on public tables.
*/

REVOKE SELECT ON public.reference_items, public.timing_guidance,
  public.interaction_pairs, public.recommendation_goals,
  public.goal_recommendations
  FROM anon;
