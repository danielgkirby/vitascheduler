const DSLD_SEARCH_URL = 'https://api.ods.od.nih.gov/dsld/v9/search-filter';
const FDA_NDC_URL = 'https://api.fda.gov/drug/ndc.json';
const RXNORM_URL = 'https://rxnav.nlm.nih.gov/REST';
const OPEN_FOOD_FACTS_URL = 'https://world.openfoodfacts.org/api/v2/product';
const SUPPLEMENT_TAG_PATTERN = /supplement|vitamin|mineral/;

export interface ProductMatch {
  name: string;
  source: 'NIH DSLD' | 'FDA NDC' | 'Open Food Facts';
  standardName: string | null;
}

export function normalizeBarcode(input: string): string | null {
  const trimmed = input.trim();
  if (!/^[\d\s-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 14 ? digits : null;
}

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url);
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

async function searchDsld(code: string): Promise<string | null> {
  const data = readRecord(await getJson(`${DSLD_SEARCH_URL}?q=${encodeURIComponent(code)}&size=1`));
  const hit = readList(data.hits)[0];
  const source = readRecord(readRecord(hit)._source);
  return firstString([source.brandName]);
}

function fdaPackageLayouts(code: string): string[] {
  if (code.length === 12) {
    const ten = code.slice(1, 11);
    return [...fdaPackageLayouts(ten), ...fdaPackageLayouts(`${ten.slice(0, 9)}0${ten.slice(9)}`)];
  }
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

async function searchFdaNdc(code: string): Promise<string | null> {
  const layouts = fdaPackageLayouts(code);
  if (layouts.length === 0) return null;
  const query = layouts.map((layout) => `packaging.package_ndc:"${layout}"`).join(' OR ');
  const url = `${FDA_NDC_URL}?search=${encodeURIComponent(query)}&limit=1`;
  const data = readRecord(await getJson(url));
  const record = readRecord(readList(data.results)[0]);
  return firstString([record.brand_name, record.generic_name]);
}

async function searchOpenFoodFacts(code: string): Promise<string | null> {
  const data = readRecord(await getJson(`${OPEN_FOOD_FACTS_URL}/${code}.json?fields=product_name,brands,categories_tags`));
  if (data.status !== 1) return null;
  const product = readRecord(data.product);
  const tags = readList(product.categories_tags).filter((tag): tag is string => typeof tag === 'string');
  if (!tags.some((tag) => SUPPLEMENT_TAG_PATTERN.test(tag))) return null;
  const name = firstString([product.product_name]);
  const brand = firstString([product.brands]);
  if (!name) return null;
  return brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name;
}

async function standardize(name: string): Promise<string | null> {
  const found = readRecord(await getJson(`${RXNORM_URL}/rxcui.json?name=${encodeURIComponent(name)}`));
  const rxcui = firstString(readList(readRecord(found.idGroup).rxnormId));
  if (!rxcui) return null;
  const property = readRecord(
    await getJson(`${RXNORM_URL}/rxcui/${rxcui}/property.json?propName=RxNorm%20Name`),
  );
  const concept = readRecord(readList(readRecord(property.propConceptGroup).propConcept)[0]);
  return firstString([concept.propValue]);
}

export async function lookupProduct(code: string): Promise<ProductMatch | null> {
  const attempts = await Promise.allSettled([
    searchDsld(code).then((name) => (name ? { name, source: 'NIH DSLD' as const } : null)),
    searchFdaNdc(code).then((name) => (name ? { name, source: 'FDA NDC' as const } : null)),
    searchOpenFoodFacts(code).then((name) => (name ? { name, source: 'Open Food Facts' as const } : null)),
  ]);
  const found = attempts.flatMap((attempt) => (attempt.status === 'fulfilled' && attempt.value ? [attempt.value] : []));
  if (found.length === 0) {
    if (attempts.every((attempt) => attempt.status === 'rejected')) {
      throw new Error('The product databases could not be reached. Check your connection and try again.');
    }
    return null;
  }

  const best = found[0];
  const standardName = await standardize(best.name).catch(() => null);
  return { name: best.name, source: best.source, standardName };
}
