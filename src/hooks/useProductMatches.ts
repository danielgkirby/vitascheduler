import type { Identity } from '@intelligence/schema';
import { useEffect, useState } from 'react';
export interface NameMatch { name: string; source: string; identity?: Identity; }
export async function searchProductNames(query: string, signal: AbortSignal, fetcher: typeof fetch = fetch): Promise<NameMatch[]> {
  const urls = [
    `https://api.ods.od.nih.gov/dsld/v9/search-filter?q=${encodeURIComponent(query.trim())}&size=8`,
    `https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?terms=${encodeURIComponent(query.trim())}&maxList=8`,
  ];
  const attempts = await Promise.allSettled(urls.map(async (url, index) => {
    const response = await fetcher(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
    if (!response.ok) throw new Error('Name search unavailable');
    const data = await response.json();
    if (index === 0) return (data.hits ?? []).flatMap((hit: { _id?: string; _source?: { fullName?: string; brandName?: string } }) => {
      const label = hit._source;
      return typeof label?.fullName === 'string' ? [{ ...(/^\d+$/.test(String(hit._id ?? '')) ? { identity: { key: `dsld:${hit._id}`, dsldId: String(hit._id), kind: 'supplement' as const, name: label.fullName, ingredients: [], classes: [] } } : {}), name: label.fullName, source: `NIH DSLD${label.brandName ? ` ? ${label.brandName}` : ''}` }] : [];
    }) as NameMatch[];
    return (Array.isArray(data[3]) ? data[3] : []).flatMap((row: unknown[]) => typeof row[0] === 'string' ? [{ name: row[0], source: 'NLM RxTerms' }] : []) as NameMatch[];
  }));
  if (attempts.every((result) => result.status === 'rejected')) throw new Error('Name search unavailable');
  const seen = new Set<string>();
  return attempts.flatMap((result) => result.status === 'fulfilled' ? result.value : []).filter((item) => {
    const key = item.identity?.key ?? item.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}
export function useProductMatches(query: string) {
  const [state, setState] = useState<{ query: string; items: NameMatch[]; loading: boolean; error: boolean }>({ query: '', items: [], loading: false, error: false });
  useEffect(() => {
    if (query.trim().length < 3 || /^[\d\s-]+$/.test(query)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState({ query, items: [], loading: true, error: false });
      void searchProductNames(query, controller.signal).then((items) => {
        if (!controller.signal.aborted) setState({ query, items, loading: false, error: false });
      }).catch(() => {
        if (!controller.signal.aborted) setState({ query, items: [], loading: false, error: true });
      });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);
  return state.query === query ? state : { items: [], loading: false, error: false };
}
