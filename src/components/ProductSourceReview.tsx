import { useEffect, useRef, useState } from 'react';
import { useProductMatches } from '@/hooks/useProductMatches';
import { fetchGuidance, trustedBundle, type GuidanceBundle, type Identity } from '@/lib/intelligence';
import { nutrientCandidates } from '@/lib/productDetails';
export default function ProductSourceReview({ name, exactIdentity, enabled, onSelect, onBusyChange }: {
  name: string; exactIdentity?: Identity; enabled: boolean;
  onSelect: (identity: Identity, bundle: GuidanceBundle | null) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { items, loading, error } = useProductMatches(enabled ? name : '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const epoch = useRef(0);
  useEffect(() => () => { epoch.current++; }, []);
  useEffect(() => { epoch.current++; setMessage(''); setBusy(false); onBusyChange(false); }, [name, onBusyChange]);
  async function load(identity: Identity) {
    const request = ++epoch.current;
    setBusy(true); onBusyChange(true); setMessage('Retrieving the source and validating its AI extraction...');
    try {
      const bundle = trustedBundle(await fetchGuidance(identity));
      if (!bundle) throw new Error('Invalid source response');
      if (epoch.current !== request) return;
      onSelect(bundle.identity, bundle);
      setMessage(bundle.status === 'rejected' ? 'Source retrieved, but AI extraction failed. Enter your directions manually or try again later.' : bundle.source.scope === 'general' ? 'General nutrient information loaded. This does not establish directions for your bottle.' : 'Label retrieved. Review its directions and confirm how you take this product below.');
    } catch {
      if (epoch.current !== request) return;
      onSelect(identity, null);
      setMessage('The label or AI extraction is unavailable. Enter and confirm your own directions below.');
    } finally { if (epoch.current === request) { setBusy(false); onBusyChange(false); } }
  }
  const labels = items.flatMap((item) => item.identity ? [{ identity: item.identity, source: item.source }] : []);
  if (exactIdentity && !labels.some((item) => item.identity.key === exactIdentity.key)) labels.unshift({ identity: exactIdentity, source: 'Matched NIH DSLD label' });
  const nutrients = nutrientCandidates(name);
  return <section className="space-y-3 rounded-xl border border-slate-200 p-4">
    <h3 className="font-semibold">Match your bottle to a source</h3>
    <p className="text-xs text-slate-600">Choose the exact product and manufacturer. Similar names can have different ingredients and directions.</p>
    {!enabled && <p className="text-sm text-slate-500">Source storage is unavailable. You can review and enter product details manually.</p>}
    {enabled && <>
      {loading && <p className="text-xs">Searching supplement labels...</p>}
      {error && <p className="text-xs">Label search is unavailable. Manual directions remain available.</p>}
      <ul className="max-h-56 space-y-2 overflow-auto">{labels.map(({ identity, source }) => <li key={identity.key}><button type="button" disabled={busy} className="w-full rounded-lg border p-2 text-left text-sm" onClick={() => void load(identity)}>{identity.name}<span className="block text-xs text-slate-500">{source} - Label {identity.dsldId}</span></button></li>)}</ul>
      {nutrients.map((identity) => <button key={identity.key} type="button" disabled={busy} className="btn-secondary mr-2" onClick={() => void load(identity)}>General {identity.name} information</button>)}
      {message && <p role="status" className="text-sm text-slate-600">{message}</p>}

    </>}
  </section>;
}
