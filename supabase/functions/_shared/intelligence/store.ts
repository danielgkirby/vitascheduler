import type { SupabaseClient } from '@supabase/supabase-js';
import type { CacheEntry, IntelligenceStore } from './pipeline.ts';
import type { OfficialSource } from './schema.ts';

export function databaseStore(db: SupabaseClient): IntelligenceStore {
  function checked<T>(data: T, error: unknown): T { if (error) throw new Error('Intelligence cache is unavailable; its migration may not be applied.'); return data; }
  return {
    async get(key) {
      const { data: catalog, error } = await db.from('intelligence_catalog').select('identity, extraction_id').eq('key', key).maybeSingle();
      checked(catalog, error); if (!catalog) return null;
      const e = await db.from('intelligence_extractions').select('*').eq('id', catalog.extraction_id).single();
      checked(e.data, e.error);
      const s = await db.from('intelligence_sources').select('*').eq('id', e.data.source_id).single();
      checked(s.data, s.error);
      return { schemaVersion: e.data.schema_version, promptVersion: e.data.prompt_version, provider: e.data.provider, model: e.data.model,
        bundle: { identity: catalog.identity, extractionId: e.data.id, status: e.data.validation_status, extraction: e.data.payload, errors: e.data.validation_errors, cacheHit: true,
          source: { type: s.data.source_type, id: s.data.source_identifier, url: s.data.source_url, scope: s.data.scope, version: s.data.source_version, hash: s.data.content_hash, retrievedAt: new Date(s.data.retrieved_at).toISOString(), sections: s.data.sections, ...(s.data.scope === 'product' ? { product: catalog.identity } : {}) } } } as CacheEntry;
    },
    async save(key, entry, raw) {
      const { source, extraction, status, errors, identity } = entry.bundle;
      const sourceId = `${source.type}:${source.id}:${source.hash}`;
      const s = await db.from('intelligence_sources').upsert({ id: sourceId, source_type: source.type, source_identifier: source.id, source_url: source.url,
        content_hash: source.hash, source_version: source.version, retrieved_at: source.retrievedAt, sections: source.sections, raw_response: raw, scope: source.scope });
      checked(null, s.error);
      const e = await db.from('intelligence_extractions').upsert({ canonical_key: key, source_id: sourceId, content_hash: source.hash,
        schema_version: entry.schemaVersion, prompt_version: entry.promptVersion, provider: entry.provider, model: entry.model,
        validation_status: status, confidence: extraction?.confidence ?? 'insufficient_evidence', payload: extraction, validation_errors: errors,
        last_successful_update: status === 'validated' ? new Date().toISOString() : null },
        { onConflict: 'canonical_key,source_id,content_hash,schema_version,prompt_version,provider,model' }).select('id').single();
      checked(e.data, e.error);
      if (!e.data) throw new Error('Cache extraction record was not returned.');
      const c = await db.from('intelligence_catalog').upsert({ key, identity, extraction_id: e.data.id, updated_at: new Date().toISOString() });
      checked(null, c.error); return e.data.id;
    },
    async attempt(source: OfficialSource, attempt, errors) {
      const result = await db.from('intelligence_attempts').insert({ source_id: `${source.type}:${source.id}`, content_hash: source.hash, attempt, errors });
      checked(null, result.error);
    },
  };
}
