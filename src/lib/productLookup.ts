import { IdentitySchema } from '@intelligence/schema';
import { supabase } from '@/lib/supabase';
import type { ProductMatch } from '@intelligence/productLookup';
export { normalizeBarcode, type ProductMatch } from '@intelligence/productLookup';

const cache = new Map<string, { product: ProductMatch | null; expires: number }>();
export async function lookupProduct(code: string): Promise<ProductMatch | null> {
  const cached = cache.get(code);
  if (cached && cached.expires > Date.now()) return cached.product;
  const { data, error } = await supabase.functions.invoke('medication-intelligence', { body: { action: 'barcode', code } });
  if (error || !data || !Object.prototype.hasOwnProperty.call(data, 'product')) throw new Error('Barcode lookup is unavailable. Check that medication-intelligence is deployed with barcode support, or search by name.');
  const product = data.product as ProductMatch | null;
  if (product && (typeof product.name !== 'string' || typeof product.source !== 'string')) throw new Error('Invalid barcode result. Search by name instead.');
  if (product?.identity && !IdentitySchema.safeParse(product.identity).success) throw new Error('Invalid product label identity. Search by name instead.');
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  cache.set(code, { product, expires: Date.now() + (product ? 3600000 : 300000) });
  return product;
}
