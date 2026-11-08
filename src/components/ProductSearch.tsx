import { useEffect, useMemo, useState } from 'react';
import { debouncedSearch, fetchGuidance, fetchLabels, intelligenceRequest, SUPPLEMENTS, trustedBundle, type GuidanceBundle, type Identity } from '@/lib/intelligence';
import type { LabelChoice } from '@intelligence/sources';
import ScanCamera from '@/components/onboarding/ScanCamera';
import { readBottle } from '@/lib/medicationScan';

export default function ProductSearch({ onSelect, onBusyChange }: { onSelect: (identity: Identity | null, bundle: GuidanceBundle | null, prefill?: { strength?: string; form?: string }) => void; onBusyChange?: (busy: boolean) => void }) {
  const [query, setQuery] = useState(''); const [items, setItems] = useState<Identity[]>([]);
  const [message, setMessage] = useState(''); const [selected, setSelected] = useState<Identity | null>(null);
  const [labels, setLabels] = useState<LabelChoice[]>([]); const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState(false); const [scanText, setScanText] = useState('');
  const [scanFields, setScanFields] = useState<{ strength?: string; form?: string }>({});
  const [dsldId, setDsldId] = useState('');
  const [scanNdc, setScanNdc] = useState('');
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
  const search = useMemo(() => debouncedSearch((found) => { setItems(found); setMessage(found.length ? 'Choose an exact strength and form.' : 'No medication matches. Try a nutrient or use manual entry.'); }, () => setMessage('Medication search is unavailable. Try again or enter manually.')), []);
  useEffect(() => { search.search(query); setMessage(query.trim().length >= 3 ? 'Searching official medication names…' : 'Enter at least 3 characters.'); return search.cancel; }, [query, search]);
  const nutrients = SUPPLEMENTS.filter((i) => query.trim().length >= 2 && i.name.toLowerCase().includes(query.trim().toLowerCase()));
  async function load(identity: Identity) {
    search.cancel();
    setBusy(true); setMessage('Retrieving official source, checking cached extraction, and validating evidence…');
    try {
      const bundle = trustedBundle(await fetchGuidance(identity));
      if (!bundle) throw new Error('Invalid guidance response.');
      onSelect(bundle.identity, bundle, scanFields); setMessage(bundle.status === 'validated' ? 'Official evidence validated.' : bundle.status === 'rejected' ? 'Source retrieved, but AI extraction failed. Enter your directions manually or try again later.' : 'Source retrieved; the available evidence could not support a confident extraction.');
    } catch { onSelect(identity, null, scanFields); setMessage('Official guidance is unavailable. You can enter your prescribed schedule manually.'); }
    finally { setBusy(false); }
  }
  async function choose(identity: Identity) {
    search.cancel();
    setSelected(identity); setLabels([]); onSelect(null, null);
    if (identity.kind !== 'medication') { await load(identity); return; }
    setBusy(true); setMessage('Finding labels for this exact RxNorm product…');
    try {
      const result = await fetchLabels(identity.rxcui!); setLabels(result.labels);
      setMessage(result.labels.length ? 'Confirm the label/manufacturer that matches your bottle.' : 'No exact official label found. Use manual entry.');
    } catch { setMessage('Official label lookup is unavailable. Manual entry remains available.'); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-xl border border-slate-200 p-4">
    <label className="label-base" htmlFor="product-search">Find medication, vitamin, or supplement</label>
    <input id="product-search" type="search" className="input-base" value={query} onChange={(e) => { setQuery(e.target.value); setSelected(null); setLabels([]); }} placeholder="Canonical medication name or nutrient" disabled={busy} maxLength={100} />
    <p role="status" className="text-xs text-slate-600">{message}</p>
    <ul className="max-h-64 space-y-2 overflow-auto">{[...nutrients, ...items].map((item) => <li key={item.key}><button type="button" className="w-full rounded-lg border p-2 text-left text-sm hover:bg-brand-50" onClick={() => void choose(item)} disabled={busy}><span className="font-medium">{item.name}</span><span className="block text-xs text-slate-500">{item.kind === 'medication' ? `Medication · RxCUI ${item.rxcui}` : 'Vitamin/supplement · NIH ODS general information'}</span></button></li>)}</ul>
    {labels.length > 0 && selected && <div className="space-y-2"><p className="text-sm font-medium">Confirm your official label</p>{labels.map((l) => <button type="button" key={l.setId} className="block w-full rounded-lg border p-2 text-left text-xs" disabled={busy} onClick={() => void load({ ...selected, setId: l.setId })}>{l.title}<span className="block text-slate-500">SET ID {l.setId} · version {l.version}</span></button>)}</div>}
    <details><summary className="cursor-pointer text-xs font-medium">Specific supplement product label</summary><label className="label-base mt-2" htmlFor="dsld-id">NIH DSLD label ID</label><input id="dsld-id" className="input-base" value={dsldId} onChange={(e) => setDsldId(e.target.value)} inputMode="numeric" /><button type="button" className="btn-secondary mt-2" disabled={busy || !/^\d{1,12}$/.test(dsldId)} onClick={() => void load({ key: `dsld:${dsldId}`, dsldId, name: 'Supplement label pending confirmation', kind: 'supplement', ingredients: [], classes: [] })}>Retrieve product directions</button></details>
    <button type="button" className="btn-secondary" disabled={busy} onClick={() => { setSelected(null); setLabels([]); onSelect(null, null); setMessage('Manual entry: no official match. Enter the directions you were given.'); }}>Use manual entry</button>
    {import.meta.env.VITE_ENABLE_BOTTLE_SCAN === 'true' && <button type="button" className="btn-secondary ml-2" onClick={() => setScan(true)}>Scan bottle</button>}
    {scan && <ScanCamera onClose={() => setScan(false)} onCapture={async (image) => { setScan(false); setBusy(true); try { const reading = await readBottle(image); setScanText(reading.name); setScanNdc(reading.ndc ?? ''); setScanFields({ strength: reading.strength ?? undefined, form: reading.form ?? undefined }); setMessage(reading.barcode ? 'Barcode read. Confirm the product name before searching; a UPC is not automatically treated as an NDC.' : 'Confirm the OCR product name before searching. OCR is not medical guidance.'); } catch { setMessage('Bottle reading failed. Search or enter the item manually.'); } finally { setBusy(false); } }} />}
    {scanNdc && <button type="button" className="btn-secondary" disabled={busy} onClick={async () => { setBusy(true); try { const result = await intelligenceRequest<{items: Identity[]}>({action:'package',ndc:scanNdc}); setItems(result.items); setMessage('Confirm the package identity before selecting an official label.'); } catch { setMessage('Package identity lookup is unavailable. Confirm the name and search instead.'); } finally { setBusy(false); } }}>Look up scanned NDC {scanNdc}</button>}
    {scanText && <div className="rounded-lg bg-amber-50 p-3"><label htmlFor="ocr-name" className="label-base">Confirm the product name read from the bottle</label><input id="ocr-name" className="input-base" value={scanText} onChange={(e) => setScanText(e.target.value)} /><button type="button" className="btn-secondary mt-2" onClick={() => { setQuery(scanText); setScanText(''); }}>Search official sources</button></div>}
  </section>;
}
