import type { GuidanceBundle } from '@intelligence/schema';
import { explainFact } from '@intelligence/explanations';

export default function OfficialGuidance({ bundle }: { bundle: GuidanceBundle | null | undefined }) {
  if (!bundle) return <p className="text-xs text-amber-800">Official product guidance is incomplete. Confirm your directions with a pharmacist or prescriber.</p>;
  const stale = Date.now() - Date.parse(bundle.source.retrievedAt) > 86_400_000;
  return <div className="space-y-2 text-xs" data-testid="official-guidance">
    <p className="font-medium">{bundle.source.scope === 'general' ? 'General nutrient information; not directions for this product' : bundle.source.type === 'dsld' ? 'Manufacturer label recorded by NIH DSLD' : 'Official product label'}</p>
    <a className="text-brand-700 underline" href={bundle.source.url} target="_blank" rel="noreferrer">{bundle.source.type === 'ods' ? 'NIH ODS' : bundle.source.type === 'dsld' ? 'NIH DSLD' : 'DailyMed'} source</a>
    <p className="text-slate-500">Version {bundle.source.version} · {new Date(bundle.source.retrievedAt).toLocaleDateString()} · {bundle.cacheHit ? 'Loaded from shared cache' : 'Retrieved from source'}</p>
    {bundle.status !== 'validated' || stale ? <p className="text-amber-800">{stale ? 'Select the product again to refresh its official source.' : 'Official timing guidance could not be confidently extracted.'} Unverified rules are not used for automatic scheduling.</p> :
      <div className="space-y-2">{bundle.extraction?.facts.map((f, i) => <div key={i}><p><span className="font-medium">{f.kind.replace(/_/g, ' ')}: </span>{explainFact(f)}</p><details><summary className="cursor-pointer text-slate-500">Evidence · {f.evidence.sectionId}</summary><p>{f.evidence.quote}</p></details></div>)}</div>}
  </div>;
}
