/*
# Caregiver access: patient links and read-only sharing

1. New Table
- `caregiver_links`: one row per caregiver/patient pair.
  - `patient_id` (uuid): the person whose cabinet is shared.
  - `caregiver_id` (uuid): the person requesting access.
  - `status` (text): 'pending' (waiting for the patient), 'active' (patient accepted),
    'declined' (patient said no), 'revoked' (either side ended the link).
  - `created_at`, `responded_at` timestamps.

2. Functions (all SECURITY DEFINER, callable by signed-in users only)
- `is_active_caregiver_of(patient_id)`: true when the caller has an active link to that patient.
- `request_patient_access(patient_email)`: caregiver asks a patient. Always returns the same
  result for unknown emails so account existence is not revealed.
- `respond_to_caregiver_request(link_id, accept)`: only the patient can accept or decline a pending request.
- `end_caregiver_link(link_id)`: either the patient or the caregiver can end a pending or active link.
- `list_caregiver_links()`: returns the caller's own pending and active links with both emails.

3. Security
- RLS enabled on `caregiver_links`. Signed-in users can read only links where they are the patient or caregiver.
- No direct INSERT/UPDATE/DELETE grants on `caregiver_links`; all changes go through the functions above.
- New additive SELECT policies on `medications` and `medication_schedules` let an active caregiver read
  the patient's cabinet and dose times. Existing owner policies are unchanged, so owners keep full control
  and caregivers cannot write.

4. Notes
- Dose logs are not shared in this change.
- Re-requesting after a decline or revoke reactivates the same row.
*/

CREATE TABLE IF NOT EXISTS public.caregiver_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  caregiver_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'declined', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CONSTRAINT caregiver_links_distinct_people CHECK (patient_id <> caregiver_id),
  CONSTRAINT caregiver_links_pair_unique UNIQUE (patient_id, caregiver_id)
);

CREATE INDEX IF NOT EXISTS caregiver_links_caregiver_idx ON public.caregiver_links (caregiver_id);

ALTER TABLE public.caregiver_links ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.caregiver_links TO authenticated;

DROP POLICY IF EXISTS "select_own_caregiver_links" ON public.caregiver_links;
CREATE POLICY "select_own_caregiver_links" ON public.caregiver_links FOR SELECT
  TO authenticated USING (auth.uid() = patient_id OR auth.uid() = caregiver_id);

CREATE OR REPLACE FUNCTION public.is_active_caregiver_of(p_patient_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.caregiver_links l
    WHERE l.patient_id = p_patient_id
      AND l.caregiver_id = auth.uid()
      AND l.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.request_patient_access(p_patient_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_me uuid := auth.uid();
  v_patient uuid;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'NOT_SIGNED_IN';
  END IF;
  IF p_patient_email IS NULL OR length(btrim(p_patient_email)) = 0 OR length(p_patient_email) > 320 THEN
    RAISE EXCEPTION 'INVALID_EMAIL';
  END IF;

  SELECT u.id INTO v_patient
  FROM auth.users u
  WHERE lower(u.email) = lower(btrim(p_patient_email))
  LIMIT 1;

  IF v_patient = v_me THEN
    RAISE EXCEPTION 'CANNOT_ADD_SELF';
  END IF;
  IF v_patient IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.caregiver_links (patient_id, caregiver_id, status)
  VALUES (v_patient, v_me, 'pending')
  ON CONFLICT (patient_id, caregiver_id) DO UPDATE
    SET status = 'pending', created_at = now(), responded_at = NULL
    WHERE public.caregiver_links.status IN ('declined', 'revoked');
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_caregiver_request(p_link_id uuid, p_accept boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.caregiver_links
  SET status = CASE WHEN p_accept THEN 'active' ELSE 'declined' END,
      responded_at = now()
  WHERE id = p_link_id
    AND patient_id = auth.uid()
    AND status = 'pending';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'REQUEST_NOT_FOUND';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.end_caregiver_link(p_link_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.caregiver_links
  SET status = 'revoked', responded_at = now()
  WHERE id = p_link_id
    AND (patient_id = auth.uid() OR caregiver_id = auth.uid())
    AND status IN ('pending', 'active');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'LINK_NOT_FOUND';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_caregiver_links()
RETURNS TABLE (
  id uuid,
  patient_id uuid,
  caregiver_id uuid,
  patient_email text,
  caregiver_email text,
  status text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT l.id, l.patient_id, l.caregiver_id,
         pu.email::text, cu.email::text, l.status, l.created_at
  FROM public.caregiver_links l
  JOIN auth.users pu ON pu.id = l.patient_id
  JOIN auth.users cu ON cu.id = l.caregiver_id
  WHERE (l.patient_id = auth.uid() OR l.caregiver_id = auth.uid())
    AND l.status IN ('pending', 'active')
  ORDER BY l.created_at DESC;
$$;

REVOKE EXECUTE ON FUNCTION public.is_active_caregiver_of(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.request_patient_access(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.respond_to_caregiver_request(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.end_caregiver_link(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.list_caregiver_links() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_active_caregiver_of(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_patient_access(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_caregiver_request(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.end_caregiver_link(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_caregiver_links() TO authenticated;

DROP POLICY IF EXISTS "caregiver_select_patient_medications" ON public.medications;
CREATE POLICY "caregiver_select_patient_medications" ON public.medications FOR SELECT
  TO authenticated USING (public.is_active_caregiver_of(user_id));

DROP POLICY IF EXISTS "caregiver_select_patient_schedules" ON public.medication_schedules;
CREATE POLICY "caregiver_select_patient_schedules" ON public.medication_schedules FOR SELECT
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.medications m
      WHERE m.id = medication_schedules.medication_id
        AND public.is_active_caregiver_of(m.user_id)
    )
  );
