import { useState } from 'react';
import type { MedicationCategory } from '@/types';
import { useProductMatches, type NameMatch } from '@/hooks/useProductMatches';
export default function ProductNameSuggestions({ query, onChoose, supplementsOnly = false }: { query: string; onChoose: (name: string, category: MedicationCategory, match?: NameMatch) => void; supplementsOnly?: boolean }) {
  const [dismissed, setDismissed] = useState<string | null>(null);
  const { items, loading, error } = useProductMatches(query);
  if (dismissed === query) return null;
  return <div aria-live="polite">
    {loading && <p className="mt-2 text-sm text-slate-500">Searching product names?</p>}
    {error && <p className="mt-2 text-sm text-slate-500">Online name search is unavailable. You can enter a name manually.</p>}
    <ul className="mt-2 max-h-64 space-y-2 overflow-auto">{items.filter((item) => !supplementsOnly || item.source.startsWith('NIH DSLD')).map((item) => <li key={item.identity?.key ?? item.name}>
      <button type="button" className="w-full rounded-lg border bg-white p-3 text-left text-sm hover:bg-brand-50" onClick={() => { setDismissed(item.name); onChoose(item.name, item.source === 'NLM RxTerms' ? 'prescription' : 'supplement', item); }}>
        <span className="block font-medium">{item.name}</span><span className="text-xs text-slate-500">{item.source} ? Review product</span>
      </button>
    </li>)}</ul>
  </div>;
}
