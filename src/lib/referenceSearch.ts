import type { ReferenceItem } from '@/types';

const MAX_RESULTS = 8;

export function matchReferenceItems(references: ReferenceItem[], query: string): ReferenceItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return references
    .filter((r) => r.name.toLowerCase().includes(needle))
    .sort((a, b) => Number(!a.name.toLowerCase().startsWith(needle)) - Number(!b.name.toLowerCase().startsWith(needle)))
    .slice(0, MAX_RESULTS);
}
