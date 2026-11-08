import { groupGuidanceFacts, FACT_LABELS, shortSourceExcerpt, prominentWarning } from '@/lib/guidanceDisplay';
import { productDirections } from '@/lib/productDetails';
import type { Fact, GuidanceBundle, OfficialSource } from '@intelligence/schema';
import { explainFact } from '@intelligence/explanations';

function SourceFact({ fact }: { fact: Fact }) {
  return <div><p>{explainFact(fact)}</p><details><summary className="cursor-pointer text-slate-500">Evidence - {fact.evidence.sectionId}</summary><p>{fact.evidence.quote}</p></details></div>;
}
function FactGroup({ kind, items, source }: { kind: Fact['kind']; items: Fact[]; source: OfficialSource }) {
  const compact = kind === 'purpose' || kind === 'warning';
  const important = compact ? items.filter(prominentWarning) : [];
  const remaining = items.filter((fact) => !important.includes(fact));
  const titles = [...new Set(remaining.map((fact) => source.sections.find((section) => section.id === fact.evidence.sectionId)?.title).filter((title): title is string => Boolean(title)))];
  return <section aria-label={FACT_LABELS[kind]} data-testid={`guidance-group-${kind}`} className="space-y-2">
    <h4 className="font-semibold">{FACT_LABELS[kind]}</h4>
    {important.map((fact, index) => <div key={index} className="rounded-lg border border-amber-200 bg-amber-50 p-2"><SourceFact fact={fact} /></div>)}
    {compact && remaining.length > 0 ? <>
      <p className="text-slate-700">{kind === 'purpose' ? shortSourceExcerpt(explainFact(remaining[0])) : `Source warnings cover: ${titles.join('; ') || 'precautions and possible risks'}.`}</p>
      <details className="rounded-lg border border-slate-200 p-2">
        <summary className="cursor-pointer font-medium text-brand-700">Read full details and evidence ({remaining.length} {remaining.length === 1 ? 'passage' : 'passages'})</summary>
        <p className="mt-2 text-slate-500">Complete source wording, including conditions and exceptions:</p>
        <div className="mt-2 space-y-3">{remaining.map((fact, index) => <SourceFact key={index} fact={fact} />)}</div>
      </details>
    </> : !compact && items.map((fact, index) => <SourceFact key={index} fact={fact} />)}
  </section>;
}

export default function OfficialGuidance({ bundle }: { bundle: GuidanceBundle | null | undefined }) {
  if (!bundle) return <p className="text-xs text-slate-500">Manual schedule - product directions not verified.</p>;
  const stale = Date.now() - Date.parse(bundle.source.retrievedAt) > 86_400_000;
  return <div className="space-y-2 text-xs" data-testid="official-guidance">
    <p className="font-medium">{bundle.source.scope === 'general' ? 'General nutrient information; not directions for this product' : bundle.source.type === 'dsld' ? 'Manufacturer label recorded by NIH DSLD' : 'Official product label'}</p>
    {bundle.source.scope === 'general' && <p className="text-slate-600">This source provides background information, not your bottle's strength, form, count, or dose. Choose the matching product label or enter those details from your bottle.</p>}
    {productDirections(bundle).length > 0 && <div className="rounded-lg bg-slate-50 p-3"><p className="font-medium">Directions recorded on the selected label</p>{productDirections(bundle).map((text, index) => <p className="mt-2 whitespace-pre-wrap" key={index}>{text}</p>)}<p className="mt-2 text-slate-500">Review against your own instructions before confirming a dose or frequency.</p></div>}
    <a className="text-brand-700 underline" href={bundle.source.url} target="_blank" rel="noreferrer">{bundle.source.type === 'ods' ? 'NIH ODS' : bundle.source.type === 'dsld' ? 'NIH DSLD' : 'DailyMed'} source</a>
    <p className="text-slate-500">Version {bundle.source.version} · {new Date(bundle.source.retrievedAt).toLocaleDateString()} · {bundle.cacheHit ? 'Loaded from shared cache' : 'Retrieved from source'}</p>
    {bundle.status !== 'validated' || stale ? <p className="text-amber-800">{stale ? 'Select the product again to refresh its official source.' : bundle.status === 'rejected' ? 'AI extraction failed. Manual directions remain available.' : 'The available source evidence could not support a confident extraction.'} Unverified rules are not used for automatic scheduling.</p> :
      <div className="space-y-4">{groupGuidanceFacts(bundle.extraction?.facts ?? []).map(({ kind, items }) => <FactGroup key={kind} kind={kind} items={items} source={bundle.source} />)}</div>}
  </div>;
}
