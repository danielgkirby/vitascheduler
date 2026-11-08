DROP POLICY IF EXISTS "caregiver_select_patient_medications" ON public.medications;
DROP POLICY IF EXISTS "caregiver_select_patient_schedules" ON public.medication_schedules;

DROP FUNCTION IF EXISTS public.list_caregiver_links();
DROP FUNCTION IF EXISTS public.end_caregiver_link(uuid);
DROP FUNCTION IF EXISTS public.respond_to_caregiver_request(uuid, boolean);
DROP FUNCTION IF EXISTS public.request_patient_access(text);
DROP FUNCTION IF EXISTS public.is_active_caregiver_of(uuid);
