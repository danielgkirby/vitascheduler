/* Additive only. Apply to the existing Bolt Database only after authorization.
   Existing medical-data ownership policies and the three-item trigger are unchanged. */
BEGIN;
CREATE TABLE public.intelligence_sources (
  id text PRIMARY KEY, source_type text NOT NULL CHECK (source_type IN ('dailymed','ods','dsld')),
  source_identifier text NOT NULL, source_url text NOT NULL, content_hash text NOT NULL,
  source_version text NOT NULL, retrieved_at timestamptz NOT NULL, sections jsonb NOT NULL,
  raw_response text NOT NULL, scope text NOT NULL CHECK (scope IN ('product','general'))
);
CREATE TABLE public.intelligence_extractions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_id text NOT NULL REFERENCES public.intelligence_sources(id),
  canonical_key text NOT NULL,
  content_hash text NOT NULL, schema_version text NOT NULL, prompt_version text NOT NULL,
  provider text NOT NULL, model text NOT NULL, validation_status text NOT NULL CHECK (validation_status IN ('validated','rejected','insufficient_evidence')),
  confidence text NOT NULL CHECK (confidence IN ('supported','insufficient_evidence')),
  payload jsonb, validation_errors jsonb NOT NULL DEFAULT '[]', last_successful_update timestamptz,
  UNIQUE (canonical_key, source_id, content_hash, schema_version, prompt_version, provider, model)
);
CREATE TABLE public.intelligence_catalog (
  key text PRIMARY KEY, identity jsonb NOT NULL,
  extraction_id uuid NOT NULL REFERENCES public.intelligence_extractions(id), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.intelligence_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, source_id text NOT NULL,
  content_hash text NOT NULL, attempt smallint NOT NULL CHECK (attempt BETWEEN 1 AND 2),
  errors jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.intelligence_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intelligence_extractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intelligence_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intelligence_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.intelligence_sources, public.intelligence_extractions, public.intelligence_catalog, public.intelligence_attempts FROM anon, authenticated;
GRANT SELECT ON public.intelligence_sources, public.intelligence_extractions, public.intelligence_catalog TO authenticated;
GRANT ALL ON public.intelligence_sources, public.intelligence_extractions, public.intelligence_catalog, public.intelligence_attempts TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.intelligence_attempts_id_seq TO service_role;
CREATE POLICY intelligence_sources_read ON public.intelligence_sources FOR SELECT TO authenticated USING (true);
CREATE POLICY intelligence_extractions_read ON public.intelligence_extractions FOR SELECT TO authenticated USING (true);
CREATE POLICY intelligence_catalog_read ON public.intelligence_catalog FOR SELECT TO authenticated USING (true);
ALTER TABLE public.medications ADD COLUMN IF NOT EXISTS catalog_key text REFERENCES public.intelligence_catalog(key) ON DELETE SET NULL;
ALTER TABLE public.medications ADD COLUMN IF NOT EXISTS intake jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS schedule_preferences jsonb;

-- A shared, server-only counter works across function instances. No patient data.
CREATE TABLE public.intelligence_rate_limits (
  subject uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket bigint NOT NULL, requests integer NOT NULL DEFAULT 1,
  PRIMARY KEY (subject, bucket)
);
ALTER TABLE public.intelligence_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.intelligence_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.intelligence_rate_limits TO service_role;
CREATE FUNCTION public.consume_intelligence_request(subject_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE hits integer; current_bucket bigint := floor(extract(epoch FROM now()) / 60);
BEGIN
  INSERT INTO public.intelligence_rate_limits(subject,bucket) VALUES (subject_id,current_bucket)
  ON CONFLICT (subject,bucket) DO UPDATE SET requests = public.intelligence_rate_limits.requests + 1
  RETURNING requests INTO hits;
  DELETE FROM public.intelligence_rate_limits WHERE bucket < current_bucket - 2;
  RETURN hits <= 12;
END; $$;
REVOKE ALL ON FUNCTION public.consume_intelligence_request(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_intelligence_request(uuid) TO service_role;

-- Validate new private JSON fields even when a client calls the Data API directly.
-- Invoker functions are pure validators; they never read another user's records.
CREATE FUNCTION public.valid_intelligence_intake(value jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE entry jsonb; frequency numeric;
BEGIN
  IF value IS NULL THEN RETURN true; END IF;
  IF jsonb_typeof(value) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(value) AS fields(name) WHERE name <> ALL(ARRAY['prescribedDose','perDay','daysOfWeek','fixedTimes','instructions','confirmed','identity','explanations','sourceHash'])) THEN RETURN false; END IF;
  IF jsonb_typeof(value->'prescribedDose') IS DISTINCT FROM 'string' OR length(btrim(value->>'prescribedDose')) NOT BETWEEN 1 AND 120 THEN RETURN false; END IF;
  IF jsonb_typeof(value->'perDay') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
  frequency := (value->>'perDay')::numeric;
  IF frequency <> trunc(frequency) OR frequency NOT BETWEEN 1 AND 8 OR value->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RETURN false; END IF;
  IF jsonb_typeof(value->'daysOfWeek') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(value->'daysOfWeek') NOT BETWEEN 1 AND 7 THEN RETURN false; END IF;
  FOR entry IN SELECT jsonb_array_elements(value->'daysOfWeek') LOOP
    IF jsonb_typeof(entry) <> 'number' OR (entry::text)::numeric NOT BETWEEN 0 AND 6 OR (entry::text)::numeric <> trunc((entry::text)::numeric) THEN RETURN false; END IF;
  END LOOP;
  IF jsonb_typeof(value->'fixedTimes') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(value->'fixedTimes') <> 0 AND jsonb_array_length(value->'fixedTimes') <> frequency THEN RETURN false; END IF;
  FOR entry IN SELECT jsonb_array_elements(value->'fixedTimes') LOOP
    IF jsonb_typeof(entry) <> 'string' OR (entry #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN RETURN false; END IF;
  END LOOP;
  IF jsonb_typeof(value->'instructions') IS DISTINCT FROM 'string' OR length(value->>'instructions') > 1000 THEN RETURN false; END IF;
  IF value ? 'sourceHash' AND value->'sourceHash' <> 'null'::jsonb AND (value->>'sourceHash') !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
  IF value ? 'identity' AND jsonb_typeof(value->'identity') NOT IN ('object','null') THEN RETURN false; END IF;
  IF value ? 'explanations' THEN
    IF jsonb_typeof(value->'explanations') <> 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(value->'explanations') > 65 THEN RETURN false; END IF;
    FOR entry IN SELECT jsonb_array_elements(value->'explanations') LOOP
      IF jsonb_typeof(entry) <> 'string' OR length(entry #>> '{}') > 2000 THEN RETURN false; END IF;
    END LOOP;
  END IF;
  RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END; $$;
CREATE FUNCTION public.valid_schedule_preferences(value jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE entry jsonb; pattern text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
BEGIN
  IF value IS NULL THEN RETURN true; END IF;
  IF jsonb_typeof(value) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(value) AS fields(name) WHERE name <> ALL(ARRAY['wake','bedtime','meals','unavailable'])) THEN RETURN false; END IF;
  IF jsonb_typeof(value->'wake') IS DISTINCT FROM 'string' OR jsonb_typeof(value->'bedtime') IS DISTINCT FROM 'string' THEN RETURN false; END IF;
  IF (value->>'wake') !~ pattern OR (value->>'bedtime') !~ pattern OR (value->>'wake') >= (value->>'bedtime') THEN RETURN false; END IF;
  IF jsonb_typeof(value->'meals') IS DISTINCT FROM 'array' OR jsonb_typeof(value->'unavailable') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(value->'meals') NOT BETWEEN 1 AND 6 OR jsonb_array_length(value->'unavailable') > 20 THEN RETURN false; END IF;
  FOR entry IN SELECT jsonb_array_elements(value->'meals') LOOP
    IF jsonb_typeof(entry) <> 'string' OR (entry #>> '{}') !~ pattern THEN RETURN false; END IF;
  END LOOP;
  FOR entry IN SELECT jsonb_array_elements(value->'unavailable') LOOP
    IF jsonb_typeof(entry) <> 'object' OR (entry->>'start') IS NULL OR (entry->>'end') IS NULL THEN RETURN false; END IF;
    IF (entry->>'start') !~ pattern OR (entry->>'end') !~ pattern OR (entry->>'start') >= (entry->>'end') THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
EXCEPTION WHEN OTHERS THEN RETURN false;
END; $$;
REVOKE ALL ON FUNCTION public.valid_intelligence_intake(jsonb), public.valid_schedule_preferences(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.valid_intelligence_intake(jsonb), public.valid_schedule_preferences(jsonb) TO authenticated, service_role;
ALTER TABLE public.medications ADD CONSTRAINT medication_intake_valid CHECK (public.valid_intelligence_intake(intake)) NOT VALID;
ALTER TABLE public.medications ADD CONSTRAINT medication_entry_text_valid CHECK (length(btrim(name)) BETWEEN 1 AND 250 AND coalesce(length(notes),0) <= 500) NOT VALID;
ALTER TABLE public.profiles ADD CONSTRAINT private_schedule_preferences_valid CHECK (public.valid_schedule_preferences(schedule_preferences)) NOT VALID;
COMMIT;
