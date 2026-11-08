-- One admin-controlled switch for feature gates, medication limits, and paid content.
-- Start with paywalls disabled for the demo/testing period. Purchases stay intact.
CREATE TABLE public.app_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  paywalls_enabled boolean NOT NULL DEFAULT true
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
CREATE POLICY "signed_in_read_app_settings" ON public.app_settings
  FOR SELECT TO authenticated USING (true);

INSERT INTO public.app_settings (id, paywalls_enabled) VALUES (true, false);

-- Keep caller permissions and purchase ownership policies. Missing configuration
-- defaults to normal paid access; anonymous callers never receive demo access.
CREATE OR REPLACE FUNCTION public.is_premium()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    NOT COALESCE((SELECT paywalls_enabled FROM public.app_settings WHERE id = true), true)
    OR EXISTS (
      SELECT 1 FROM public.purchases p
      WHERE p.user_id = auth.uid() AND p.status = 'active'
    )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_premium() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_premium() TO authenticated;
