import type { Identity } from './schema.ts';
const DSLD_SEARCH_URL = 'https://api.ods.od.nih.gov/dsld/v9/search-filter';
const FDA_NDC_URL = 'https://api.fda.gov/drug/ndc.json';
const RXNORM_URL = 'https://rxnav.nlm.nih.gov/REST';
const OPEN_FOOD_FACTS_URL = 'https://world.openfoodfacts.org/api/v2/product';
const SUPPLEMENT_TAG_PATTERN = /supplement|vitamin|mineral/;

export interface ProductMatch {
  name: string;
  source: 'NIH DSLD' | 'FDA NDC' | 'Open Food Facts' | 'UPCitemdb';
  standardName: string | null;
  identity?: Identity;
}

export function normalizeBarcode(input: string): string | null {
  const trimmed = input.trim();
  if (!/^[\d\s-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 14 ? digits : null;
}

async function getJson(url: string, fetcher: typeof fetch): Promise<unknown> {
  const response = await fetcher(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (response.status === 404) return {};
  if (!response.ok) throw new Error(`Lookup failed with status ${response.status}`);
  return response.json();
}

function firstString(values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
  }
  return null;
}

function readRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function readList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

async function searchDsld(code: string, fetcher: typeof fetch): Promise<{ name: string; identity?: Identity } | null> {
  const data = readRecord(await getJson(`${DSLD_SEARCH_URL}?q=${encodeURIComponent(code)}&size=10`, fetcher));
  for (const hit of readList(data.hits)) {
    const record = readRecord(hit); const source = readRecord(record._source);
    const upc = typeof source.upcSku === 'string' ? normalizeBarcode(source.upcSku) : null;
    const name = firstString([source.fullName]);
    const id = String(record._id ?? source.id ?? '');
    if (upc?.padStart(14, '0') === code.padStart(14, '0') && name) return {
      name, ...(/^\d+$/.test(id) ? { identity: { key: `dsld:${id}`, dsldId: id, name, kind: 'supplement' as const, ingredients: [], classes: [] } } : {}),
    };
  }
  return null;
}

function fdaPackageLayouts(code: string): string[] {
  const layouts: string[] = [];
  if (code.length === 11) {
    layouts.push(`${code.slice(0, 5)}-${code.slice(5, 9)}-${code.slice(9)}`);
  }
  if (code.length === 11 && code.startsWith('0')) {
    const ten = `${code.slice(1, 5)}${code.slice(5)}`;
    layouts.push(`${ten.slice(0, 4)}-${ten.slice(4, 8)}-${ten.slice(8)}`);
  }
  if (code.length === 10) {
    layouts.push(
      `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`,
      `${code.slice(0, 5)}-${code.slice(5, 8)}-${code.slice(8)}`,
      `${code.slice(0, 5)}-${code.slice(5, 9)}-${code.slice(9)}`,
    );
  }
  return layouts;
}

async function searchFdaNdc(code: string, fetcher: typeof fetch): Promise<string | null> {
  const layouts = fdaPackageLayouts(code);
  if (layouts.length === 0) return null;
  const query = layouts.map((layout) => `packaging.package_ndc:"${layout}"`).join(' OR ');
  const url = `${FDA_NDC_URL}?search=${encodeURIComponent(query)}&limit=1`;
  const data = readRecord(await getJson(url, fetcher));
  const record = readRecord(readList(data.results)[0]);
  return firstString([record.brand_name, record.generic_name]);
}

async function searchOpenFoodFacts(code: string, fetcher: typeof fetch): Promise<string | null> {
  const data = readRecord(await getJson(`${OPEN_FOOD_FACTS_URL}/${code}.json?fields=product_name,brands,categories_tags`, fetcher));
  if (data.status !== 1) return null;
  const product = readRecord(data.product);
  const tags = readList(product.categories_tags).filter((tag): tag is string => typeof tag === 'string');
  if (!tags.some((tag) => SUPPLEMENT_TAG_PATTERN.test(tag))) return null;
  const name = firstString([product.product_name]);
  const brand = firstString([product.brands]);
  if (!name) return null;
  return brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name;
}

async function standardize(name: string, fetcher: typeof fetch): Promise<string | null> {
  const found = readRecord(await getJson(`${RXNORM_URL}/rxcui.json?name=${encodeURIComponent(name)}`, fetcher));
  const rxcui = firstString(readList(readRecord(found.idGroup).rxnormId));
  if (!rxcui) return null;
  const property = readRecord(
    await getJson(`${RXNORM_URL}/rxcui/${rxcui}/property.json?propName=RxNorm%20Name`, fetcher),
  );
  const concept = readRecord(readList(readRecord(property.propConceptGroup).propConcept)[0]);
  return firstString([concept.propValue]);
}

async function retrieveBarcode(code: string, fetcher: typeof fetch = fetch): Promise<ProductMatch | null> {
  const normalized = normalizeBarcode(code);
  if (!normalized) throw new Error('Invalid barcode.');
  code = normalized;
  const attempts = await Promise.allSettled([
    searchDsld(code, fetcher).then((product) => (product ? { ...product, source: 'NIH DSLD' as const } : null)),
    searchFdaNdc(code, fetcher).then((name) => (name ? { name, source: 'FDA NDC' as const } : null)),
    searchOpenFoodFacts(code, fetcher).then((name) => (name ? { name, source: 'Open Food Facts' as const } : null)),
  ]);
  const found = attempts.flatMap((attempt) => (attempt.status === 'fulfilled' && attempt.value ? [attempt.value] : []));
  if (found.length === 0) {
    // Retail identity only: never use a commercial listing as medical instructions.
    const data = readRecord(await getJson(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`, fetcher));
    const item = readList(data.items).map(readRecord).find((item) =>
      [item.upc, item.ean].some((value) => typeof value === 'string' && /^\d{8,14}$/.test(value) && value.padStart(14, '0') === code.padStart(14, '0')));
    const title = item && firstString([item.title]);
    if (title) return { name: title.slice(0, 250), source: 'UPCitemdb', standardName: null };
    if (attempts.every((attempt) => attempt.status === 'rejected')) {
      throw new Error('The product databases could not be reached. Check your connection and try again.');
    }
    return null;
  }

  const best = found[0];
  const standardName = await standardize(best.name, fetcher).catch(() => null);
  return { name: best.name, source: best.source, standardName, ...('identity' in best && best.identity ? { identity: best.identity } : {}) };
}

// Warm-instance cache reduces pressure on the free retail lookup quota. No private data.
const barcodeCache = new Map<string, { value: ProductMatch | null; expires: number }>();
const pending = new Map<string, Promise<ProductMatch | null>>();
export async function lookupBarcode(code: string, fetcher: typeof fetch = fetch): Promise<ProductMatch | null> {
  if (fetcher !== fetch) return retrieveBarcode(code, fetcher);
  const cached = barcodeCache.get(code);
  if (cached && cached.expires > Date.now()) return cached.value;
  const existing = pending.get(code);
  if (existing) return existing;
  const request = retrieveBarcode(code, fetcher).then((value) => {
    if (barcodeCache.size >= 200) barcodeCache.delete(barcodeCache.keys().next().value!);
    barcodeCache.set(code, { value, expires: Date.now() + (value ? 3600000 : 300000) });
    return value;
  }).finally(() => pending.delete(code));
  pending.set(code, request);
  return request;
}
