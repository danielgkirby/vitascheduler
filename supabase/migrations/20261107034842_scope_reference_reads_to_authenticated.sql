/*
  # Require sign-in to read the reference library

  1. Changes
     - Re-scope the SELECT policies on reference_items, timing_guidance and
       interaction_pairs from anon+authenticated to authenticated only.

  2. Security
     - The curated catalogue is no longer readable with the public key by
       callers who have not signed in. Every in-app reader runs behind the
       sign-in screen, so app behaviour is unchanged.
*/

DROP POLICY IF EXISTS "public_select_reference_items" ON public.reference_items;
CREATE POLICY "authenticated_select_reference_items"
  ON public.reference_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_timing_guidance" ON public.timing_guidance;
CREATE POLICY "authenticated_select_timing_guidance"
  ON public.timing_guidance FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_interaction_pairs" ON public.interaction_pairs;
CREATE POLICY "authenticated_select_interaction_pairs"
  ON public.interaction_pairs FOR SELECT TO authenticated USING (true);
