import { SUPPLEMENTS } from '@intelligence/catalog';
import type { GuidanceBundle } from '@intelligence/schema';
export interface ProductDetails { name: string; strength: string; form: string; pillCount: number | null; }
// Identity-only parsing. Never interpret strength or package count as an administration dose.
export function parseProductTitle(title: string): ProductDetails {
  const strengthMatches = [...title.matchAll(/\b\d+(?:\.\d+)?\s*(?:mcg|mg|iu|g|ml)\b/gi)];
  const strength = strengthMatches.length === 1 ? strengthMatches[0][0] : '';
  const count = /\b(\d{1,4})\s*(?:count|ct)\b/i.exec(title) ?? /\b(\d{1,4})\s*(?:caplets?|capsules?|tablets?|softgels?|gummies)\s*$/i.exec(title);
  const formMatch = /\b(caplets?|capsules?|tablets?|softgels?|gummies|liquid)\b/i.exec(title);
  const forms: Record<string, string> = { caplets: 'Caplet', caplet: 'Caplet', capsules: 'Capsule', capsule: 'Capsule', tablets: 'Tablet', tablet: 'Tablet', softgels: 'Softgel', softgel: 'Softgel', gummies: 'Gummy', liquid: 'Liquid' };
  let name = title;
  if (count) name = name.replace(count[0], ' ');
  if (strength) name = name.replace(strength, ' ');
  if (formMatch) name = name.replace(formMatch[0], ' ');
  name = name.replace(/\s*[-\u2013,]+\s*$/, '').replace(/\s+/g, ' ').trim();
  return { name: name || title, strength, form: formMatch ? forms[formMatch[0].toLowerCase()] : '', pillCount: count ? Number(count[1]) : null };
}
export function nutrientCandidates(name: string) {
  const normalized = ` ${name.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  return SUPPLEMENTS.filter((identity) => identity.ingredients.some((ingredient) => normalized.includes(` ${ingredient} `))
    || (identity.ods === 'VitaminD' && /\bvitamin d[23]\b/.test(normalized))
    || (identity.ods === 'MVMS' && /\bmultivitamins?\b/.test(normalized)));
}
export function productDirections(bundle: GuidanceBundle | null): string[] {
  if (!bundle || bundle.source.scope !== 'product') return [];
  return bundle.source.sections.filter((section) => /directions|usage|dosage|administration/i.test(section.title)).map((section) => section.text);
}
