import { lookupBarcode } from './productLookup.ts';
import { z } from 'zod';
import { IdentitySchema } from './schema.ts';
import { labelsFor, packageIdentity, type Fetcher } from './sources.ts';
import { runPipeline, type ExtractionProvider, type IntelligenceStore } from './pipeline.ts';

const RequestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('barcode'), code: z.string().regex(/^\d{8,14}$/) }).strict(),
  z.object({ action: z.literal('labels'), rxcui: z.string().regex(/^\d{1,12}$/) }).strict(),
  z.object({ action: z.literal('retrieve'), identity: IdentitySchema }).strict(),
  z.object({ action: z.literal('package'), ndc: z.string().regex(/^[\d-]{10,14}$/) }).strict(),
]);
export function intelligenceHandler(deps: {
  authenticate(token: string): Promise<string | null>; limit(userId: string): Promise<boolean>;
  store: IntelligenceStore; provider: ExtractionProvider; origins: string[]; fetcher?: Fetcher;
}) {
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get('Origin');
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Vary: 'Origin',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
    if (origin && deps.origins.includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
    const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
    if (origin && !deps.origins.includes(origin)) return reply({ error: 'Origin is not allowed.' }, 403);
    if (req.method === 'OPTIONS') return reply({});
    if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405);
    try {
      const userId = await deps.authenticate(req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '');
      if (!userId) return reply({ error: 'Sign in to retrieve official information.' }, 401);
      if (!await deps.limit(userId)) return reply({ error: 'Too many source requests. Try again in a minute.' }, 429);
      if (Number(req.headers.get('content-length') ?? 0) > 4000) return reply({ error: 'Request is too large.' }, 413);
      const reader = req.body?.getReader(); const decoder = new TextDecoder(); let text = ''; let bytes = 0;
      if (reader) for (;;) {
        const chunk = await reader.read(); if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > 4000) { await reader.cancel(); return reply({ error: 'Request is too large.' }, 413); }
        text += decoder.decode(chunk.value, { stream: true });
      }
      text += decoder.decode();
      const parsed = RequestSchema.safeParse(JSON.parse(text));
      if (!parsed.success) return reply({ error: 'Invalid identity request.' }, 400);
      const body = parsed.data;
      if (body.action === 'barcode') return reply({ product: await lookupBarcode(body.code, deps.fetcher) });
      if (body.action === 'labels') return reply({ labels: await labelsFor(body.rxcui, deps.fetcher) });
      if (body.action === 'package') return reply({ items: await packageIdentity(body.ndc, deps.fetcher) });
      if (body.identity.kind === 'manual') return reply({ error: 'Manual entries have no verified official match.' }, 422);
      if (body.identity.kind === 'medication' && (!body.identity.rxcui || !body.identity.setId)) return reply({ error: 'Confirm a specific DailyMed label first.' }, 422);
      return reply(await runPipeline(body.identity, deps.store, deps.provider, { fetcher: deps.fetcher }));
    } catch (error) {
      if (error instanceof SyntaxError) return reply({ error: 'Invalid JSON request.' }, 400);
      // No SDK/provider bodies, user identity, key, or full source is logged/echoed.
      return reply({ error: 'Official guidance is unavailable. Check the source directly or enter your prescribed schedule manually.' }, 503);
    }
  };
}
