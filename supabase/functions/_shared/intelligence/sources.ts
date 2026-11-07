import { XMLParser } from 'fast-xml-parser';
import { SUPPLEMENTS } from './catalog.ts';
import type { Identity, OfficialSource } from './schema.ts';

export type Fetcher = typeof fetch;
const RX = 'https://rxnav.nlm.nih.gov/REST';
const DM = 'https://dailymed.nlm.nih.gov/dailymed/services/v2';
const ALLOWED_HOSTS = new Set(['clinicaltables.nlm.nih.gov', 'rxnav.nlm.nih.gov', 'dailymed.nlm.nih.gov', 'ods.od.nih.gov', 'api.ods.od.nih.gov', 'api.fda.gov']);
export async function publicText(url: string, fetcher: Fetcher = fetch): Promise<string> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsed.hostname) || parsed.username || parsed.password) throw new Error('Source URL is not allowed.');
  const response = await fetcher(url, { signal: AbortSignal.timeout(15_000), redirect: 'error', headers: { Accept: 'application/json, application/xml, text/xml, text/html', 'User-Agent': 'VitaScheduler/1.0 official-source-retrieval' } });
  if (!response.ok) throw new Error(`Official source request failed (${response.status}).`);
  if (Number(response.headers.get('content-length') ?? 0) > 3_000_000) throw new Error('Source is too large.');
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Source body missing.');
  const chunks: Uint8Array[] = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.byteLength; if (size > 3_000_000) { await reader.cancel(); throw new Error('Source is too large.'); }
    chunks.push(value);
  }
  const buffer = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder().decode(buffer);
}
async function json(url: string, fetcher: Fetcher) { return JSON.parse(await publicText(url, fetcher)); }
export function normalizeRxResults(data: { drugGroup?: { conceptGroup?: { tty?: string; conceptProperties?: { rxcui: string; name: string }[] }[] } }): Identity[] {
  const seen = new Set<string>();
  return [...(data.drugGroup?.conceptGroup ?? [])].sort((a, b) => Number(a.tty !== 'SCD') - Number(b.tty !== 'SCD')).flatMap((group) => ['SCD', 'SBD', 'GPCK', 'BPCK'].includes(group.tty ?? '') ? [...(group.conceptProperties ?? [])].sort((a, b) => Number(a.name.includes(' / ')) - Number(b.name.includes(' / '))) : [])
    .filter((p) => /^\d+$/.test(p.rxcui) && !seen.has(p.rxcui) && Boolean(seen.add(p.rxcui)))
    .slice(0, 20).map((p) => ({ key: `rx:${p.rxcui}`, name: p.name, kind: 'medication', rxcui: p.rxcui, ingredients: [], classes: [] }));
}
export async function searchRx(query: string, fetcher: Fetcher = fetch): Promise<Identity[]> {
  if (query.trim().length < 3) return [];
  const matches = normalizeRxResults(await json(`${RX}/drugs.json?name=${encodeURIComponent(query.trim())}`, fetcher));
  if (matches.length) return matches;
  const prefix = await json(`https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?terms=${encodeURIComponent(query.trim())}&maxList=8&ef=RXCUIS,STRENGTHS_AND_FORMS`, fetcher);
  const ids = prefix[2]?.RXCUIS;
  const forms = prefix[2]?.STRENGTHS_AND_FORMS;
  const seen = new Set<string>();
  const partial: Identity[] = Array.isArray(prefix[1]) ? prefix[1].flatMap((name: unknown, index: number) => {
    if (typeof name !== 'string' || !Array.isArray(ids?.[index]) || !Array.isArray(forms?.[index])) return [];
    return ids[index].flatMap((id: unknown, strengthIndex: number) => {
      const strength = forms[index][strengthIndex];
      if (typeof id !== 'string' || !/^\d+$/.test(id) || typeof strength !== 'string' || seen.has(id)) return [];
      seen.add(id);
      return [{ key: `rx:${id}`, rxcui: id, name: `${name} ${strength.trim()}`, kind: 'medication' as const, ingredients: [], classes: [] }];
    });
  }).slice(0, 20) : [];
  if (partial.length) return partial;
  const suggestions = await json(`${RX}/spellingsuggestions.json?name=${encodeURIComponent(query.trim())}`, fetcher);
  const suggested = suggestions.suggestionGroup?.suggestionList?.suggestion?.[0];
  return suggested ? normalizeRxResults(await json(`${RX}/drugs.json?name=${encodeURIComponent(suggested)}`, fetcher)) : [];
}
export interface LabelChoice { setId: string; title: string; version: string; }
export async function labelsFor(rxcui: string, fetcher: Fetcher = fetch): Promise<LabelChoice[]> {
  const data = await json(`${DM}/spls.json?rxcui=${rxcui}&pagesize=100`, fetcher);
  return (data.data ?? []).map((row: { setid: string; title: string; spl_version: string }) => ({ setId: row.setid, title: row.title, version: String(row.spl_version) }));
}
type XmlNode = Record<string, unknown>;
function textOf(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textOf).join('');
  if (!value || typeof value !== 'object') return '';
  return Object.entries(value).filter(([key]) => key !== ':@' && !['script', 'style'].includes(key)).map(([key, child]) => {
    const text = textOf(child); return ['paragraph', 'p', 'item', 'tr', 'h2', 'h3'].includes(key) ? `${text}\n\n` : `${text} `;
  }).join('');
}
function clean(value: unknown) {
  return textOf(value).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<\/?(?:p|h[1-6]|li|tr)\b[^>]*>/gi, '\n\n').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
export function parseSections(raw: string, type: 'dailymed' | 'ods'): OfficialSource['sections'] {
  if (/<!ENTITY/i.test(raw) || (type === 'dailymed' && /<!DOCTYPE/i.test(raw))) throw new Error('XML declarations/entities are unsupported.');
  if (type === 'ods') {
    // The nominal XML endpoint can return the full HTML page. Its script CDATA
    // must never be mistaken for the factsheet body.
    const html = (/<!doctype html|<html\b/i.test(raw) ? raw : [...raw.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)].map((m) => m[1]).join('\n') || textOf(new XMLParser({ preserveOrder: true, ignoreAttributes: false, parseTagValue: false }).parse(raw)))
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    const sections = html.split(/(?=<h2\b)/i).flatMap((part, index) => {
      const heading = /<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(part)?.[1];
      if (!heading) return [];
      const title = clean(heading);
      return /introduction|interaction|health risk|safety|what is|what are/i.test(title) ? [{ id: `ods-${index}`, title, text: clean(part) }] : [];
    }).filter((s) => s.text.length > 20);
    if (!sections.length) throw new Error('No supported ODS factsheet sections found.');
    return sections;
  }
  const tree = new XMLParser({ preserveOrder: true, ignoreAttributes: false, removeNSPrefix: true, parseTagValue: false }).parse(raw);
  const sections: OfficialSource['sections'] = [];
  function walk(nodes: unknown) {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes as XmlNode[]) {
      if (Array.isArray(node.section)) {
        const children = node.section as XmlNode[];
        const title = clean(children.find((c) => c.title)?.title);
        const content = clean(children.find((c) => c.text)?.text);
        if (content && /dosage|administration|interaction|warning|precaution|indication|patient|medication guide/i.test(title)) sections.push({ id: `section-${sections.length}`, title, text: content });
      }
      for (const [key, child] of Object.entries(node)) if (key !== ':@') walk(child);
    }
  }
  walk(tree);
  if (!sections.length) throw new Error('No supported label sections found.');
  return sections;
}
export async function contentHash(text: string): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function retrieve(identity: Identity, fetcher: Fetcher = fetch): Promise<{ identity: Identity; source: OfficialSource; raw: string }> {
  let raw: string; let source: Omit<OfficialSource, 'hash' | 'retrievedAt'>; let canonical: Identity;
  if (identity.kind === 'medication' && identity.rxcui && identity.setId) {
    const labels = await labelsFor(identity.rxcui, fetcher);
    const label = labels.find((l) => l.setId.toLowerCase() === identity.setId!.toLowerCase());
    if (!label) throw new Error('The selected label does not match this exact RxCUI.');
    const props = await json(`${RX}/rxcui/${identity.rxcui}/properties.json`, fetcher);
    if (!props.properties?.name || !['SCD', 'SBD', 'GPCK', 'BPCK'].includes(props.properties.tty)) throw new Error('Select an exact RxNorm product, including strength and form.');
    const related = await json(`${RX}/rxcui/${identity.rxcui}/related.json?tty=IN+DF`, fetcher);
    const groups = related.relatedGroup?.conceptGroup ?? [];
    const ndcs = await json(`${RX}/rxcui/${identity.rxcui}/ndcs.json`, fetcher);
    canonical = { key: `rx:${identity.rxcui}:set:${label.setId.toLowerCase()}`, name: props.properties.name, kind: 'medication', rxcui: identity.rxcui, setId: label.setId,
      ingredients: groups.filter((g: { tty: string }) => g.tty === 'IN').flatMap((g: { conceptProperties?: { name: string }[] }) => (g.conceptProperties ?? []).map((p) => p.name.toLowerCase())),
      form: groups.find((g: { tty: string }) => g.tty === 'DF')?.conceptProperties?.[0]?.name ?? '', classes: [] };
    canonical.strength = canonical.name.match(/\b\d+(?:\.\d+)?\s*(?:MG|MCG|G|UNT|MEQ)(?:\/\w+)?\b/gi)?.join(' / ');
    canonical.route = /\b(Oral|Intravenous|Intramuscular|Transdermal|Sublingual)\b/i.exec(canonical.form ?? '')?.[0];
    raw = await publicText(`${DM}/spls/${label.setId}.xml`, fetcher);
    const xmlVersion = /<versionNumber\b[^>]*\bvalue="(\d+)"/i.exec(raw)?.[1];
    if (xmlVersion && xmlVersion !== label.version) throw new Error('The label changed during retrieval. Select it again.');
    // Do not associate an arbitrary manufacturer's RxNorm package with this SPL.
    const labelCodes = [...raw.matchAll(/<(?:\w+:)?code\b[^>]*>/g)].filter((m) => /codeSystem="2\.16\.840\.1\.113883\.6\.69"/.test(m[0])).map((m) => /\bcode="([\d-]+)"/.exec(m[0])?.[1]).filter((n): n is string => Boolean(n));
    const rxNdcs: string[] = ndcs.ndcGroup?.ndcList?.ndc ?? [];
    canonical.ndc = labelCodes.find((n) => rxNdcs.some((r) => r.replace(/-/g, '') === n.replace(/-/g, '')));
    source = { type: 'dailymed', id: label.setId, url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${label.setId}`, scope: 'product', version: label.version, sections: parseSections(raw, 'dailymed') };
  } else if (identity.dsldId) {
    raw = await publicText(`https://api.ods.od.nih.gov/dsld/v9/label/${identity.dsldId}`, fetcher);
    const label = JSON.parse(raw);
    if (String(label.id) !== identity.dsldId || typeof label.fullName !== 'string' || !label.fullName.trim()) throw new Error('DSLD product identity could not be verified.');
    const ingredients = Array.isArray(label.ingredientRows) ? [...new Set<string>(label.ingredientRows.flatMap((entry: { name?: unknown; ingredientGroup?: unknown }) => [entry.name, entry.ingredientGroup].filter((name): name is string => typeof name === 'string' && Boolean(name.trim())).map((name) => name.toLowerCase())))] : [];
    canonical = { key: `dsld:${identity.dsldId}`, name: label.fullName, kind: 'supplement', dsldId: identity.dsldId, ingredients, classes: [],
      ...(typeof label.physicalState?.langualCodeDescription === 'string' ? { form: label.physicalState.langualCodeDescription } : {}) };
    // Only manufacturer directions/statements, never search-result summaries or OCR.
    const sections = Array.isArray(label.statements) ? label.statements.flatMap((statement: { type?: unknown; notes?: unknown }, index: number) =>
      typeof statement.type === 'string' && /directions|usage|precaution|warning|interaction/i.test(statement.type) && typeof statement.notes === 'string' && statement.notes.trim()
        ? [{ id: `statement-${index}`, title: statement.type, text: statement.notes.trim() }] : []) : [];
    if (!sections.some((s: { title: string }) => /directions|usage/i.test(s.title))) throw new Error('This DSLD record does not expose product directions in the supported schema.');
    source = { type: 'dsld', id: identity.dsldId, url: `https://dsld.od.nih.gov/label/${identity.dsldId}`, scope: 'product', version: String(label.entryDate ?? 'content-hash'), sections };
  } else {
    const nutrient = SUPPLEMENTS.find((item) => item.key === identity.key);
    if (!nutrient?.ods) throw new Error('No recognized official source for this selection.');
    canonical = nutrient;
    const sourceUrl = `https://ods.od.nih.gov/factsheets/${nutrient.ods === 'MVMS' ? 'MultivitaminMineralSupplements' : nutrient.ods}-HealthProfessional/`;
    let sections: OfficialSource['sections'];
    try { raw = await publicText(`https://ods.od.nih.gov/api/index.aspx?outputformat=XML&readinglevel=Health+Professional&resourcename=${encodeURIComponent(nutrient.ods)}`, fetcher); sections = parseSections(raw, 'ods'); }
    catch { raw = await publicText(sourceUrl, fetcher); sections = parseSections(raw, 'ods'); }
    source = { type: 'ods', id: nutrient.ods, url: sourceUrl, scope: 'general', version: 'content-hash', sections };
  }
  return { identity: canonical, source: { ...source, ...(source.scope === 'product' ? { product: canonical } : {}), hash: await contentHash(raw), retrievedAt: new Date().toISOString() }, raw };
}
// Barcode/package lookup is identity-only. openFDA label instructions are never consumed.
export async function packageIdentity(ndc: string, fetcher: Fetcher = fetch): Promise<Identity[]> {
  if (!/^[\d-]{10,14}$/.test(ndc)) return [];
  const data = await json(`https://api.fda.gov/drug/label.json?search=openfda.package_ndc:%22${encodeURIComponent(ndc)}%22&limit=5`, fetcher);
  const codes = [...new Set<string>((data.results ?? []).flatMap((r: { openfda?: { rxcui?: string[] } }) => r.openfda?.rxcui ?? []))];
  const results: Identity[] = [];
  for (const rxcui of codes.slice(0, 5)) {
    const p = await json(`${RX}/rxcui/${rxcui}/properties.json`, fetcher);
    if (p.properties?.name) results.push({ key: `rx:${rxcui}`, kind: 'medication', name: p.properties.name, rxcui, ndc, ingredients: [], classes: [] });
  }
  return results;
}
