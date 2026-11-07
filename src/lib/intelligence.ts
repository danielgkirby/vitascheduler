import { supabase } from '@/lib/supabase';
import { ExtractionSchema, IdentitySchema, SourceSchema, type GuidanceBundle, type Identity } from '@intelligence/schema';
import { validateExtraction } from '@intelligence/validation';
import { type LabelChoice } from '@intelligence/sources';
export { debouncedSearch } from '@/lib/productSearch';

export { SUPPLEMENTS } from '@intelligence/catalog';
export type { GuidanceBundle, Identity } from '@intelligence/schema';
export async function intelligenceRequest<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('medication-intelligence', { body });
  if (error || data?.error) throw new Error('Official guidance is unavailable. Manual entry remains available.');
  return data as T;
}
export function fetchLabels(rxcui: string) { return intelligenceRequest<{ labels: LabelChoice[] }>({ action: 'labels', rxcui }); }
export function fetchGuidance(identity: Identity) { return intelligenceRequest<GuidanceBundle>({ action: 'retrieve', identity }); }
export function trustedBundle(value: unknown): GuidanceBundle | null {
  if (!value || typeof value !== 'object') return null;
  const b = value as GuidanceBundle;
  if (!IdentitySchema.safeParse(b.identity).success || !SourceSchema.safeParse(b.source).success || !['validated', 'rejected', 'insufficient_evidence'].includes(b.status)) return null;
  if (b.status === 'validated' && (!ExtractionSchema.safeParse(b.extraction).success || validateExtraction(b.extraction, b.source).errors.length)) return null;
  return b;
}
