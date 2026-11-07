import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { trustedBundle } from '@/lib/intelligence';
import { DEFAULT_PREFERENCES, PreferencesSchema, type GuidanceBundle, type SchedulePreferences } from '@intelligence/schema';
import type { Medication } from '@/types';

export function useIntelligence(medications: Medication[]) {
  const [ready, setReady] = useState(false);
  const [bundles, setBundles] = useState<Map<string, GuidanceBundle>>(new Map());
  const [preferences, setPreferences] = useState<SchedulePreferences>(DEFAULT_PREFERENCES);
  const refresh = useCallback(async () => {
    const supported = await supabase.from('medications').select('catalog_key,intake').limit(0);
    if (supported.error) { setReady(false); setBundles(new Map()); return; }
    const { data: user } = await supabase.auth.getUser();
    if (user.user) {
      const profile = await supabase.from('profiles').select('schedule_preferences').eq('user_id', user.user.id).maybeSingle();
      const parsed = PreferencesSchema.safeParse(profile.data?.schedule_preferences);
      if (parsed.success) setPreferences(parsed.data);
    }
    const keys = [...new Set(medications.map((m) => m.catalog_key).filter((k): k is string => Boolean(k)))];
    const map = new Map<string, GuidanceBundle>();
    for (const key of keys) {
      const c = await supabase.from('intelligence_catalog').select('identity,extraction_id').eq('key', key).maybeSingle();
      if (!c.data) continue;
      const e = await supabase.from('intelligence_extractions').select('*').eq('id', c.data.extraction_id).single();
      if (!e.data) continue;
      const s = await supabase.from('intelligence_sources').select('source_type,source_identifier,source_url,scope,source_version,content_hash,retrieved_at,sections').eq('id', e.data.source_id).single();
      if (!s.data) continue;
      const bundle = trustedBundle({ identity: c.data.identity, extractionId: e.data.id, status: e.data.validation_status, extraction: e.data.payload, errors: e.data.validation_errors, cacheHit: true,
        source: { type: s.data.source_type, id: s.data.source_identifier, url: s.data.source_url, scope: s.data.scope, version: s.data.source_version, hash: s.data.content_hash, retrievedAt: new Date(s.data.retrieved_at).toISOString(), sections: s.data.sections, ...(s.data.scope === 'product' ? { product: c.data.identity } : {}) } });
      if (bundle) map.set(key, bundle);
    }
    setBundles(map);
    setReady(true);
  }, [medications]);
  useEffect(() => { void refresh(); }, [refresh]);
  async function savePreferences(input: SchedulePreferences) {
    const value = PreferencesSchema.parse(input);
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw new Error('Sign in to save your routine.');
    const { error } = await supabase.from('profiles').update({ schedule_preferences: value }).eq('user_id', data.user.id).select('user_id').single();
    if (error) throw new Error('Could not save your private routine.');
    setPreferences(value);
  }
  return { ready, bundles, preferences, savePreferences };
}
export type IntelligenceContext = ReturnType<typeof useIntelligence>;
