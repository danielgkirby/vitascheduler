import { existsSync } from 'node:fs';
import { SUPPLEMENTS } from '../supabase/functions/_shared/intelligence/catalog.ts';
import { retrieve } from '../supabase/functions/_shared/intelligence/sources.ts';
import { groqProvider } from '../supabase/functions/_shared/intelligence/provider.ts';
import { validateExtraction } from '../supabase/functions/_shared/intelligence/validation.ts';

// Explicit diagnostic only: public source + one AI request, no database/user access or writes.
if (existsSync('.env.server.local')) process.loadEnvFile('.env.server.local');
const key = process.env.GROQ_API_KEY;
const model = process.env.AI_MODEL ?? 'openai/gpt-oss-20b';
const selected = process.argv[2] ?? 'ods:VitaminC';
const identity = SUPPLEMENTS.find((item) => item.key === selected);
if (!key || !identity) {
  console.error(!key ? 'Add GROQ_API_KEY and AI_MODEL to .env.server.local. Never put keys in chat.' : 'Choose a supported nutrient key, for example ods:VitaminC.');
  process.exitCode = 1;
} else {
  const redact = (value: unknown) => String(value ?? '').replaceAll(key, '[REDACTED]').slice(0, 2500);
  const diagnosticFetch: typeof fetch = async (input, init) => {
    const response = await fetch(input, init);
    console.log(JSON.stringify({ providerHttpStatus: response.status, retryAfter: response.headers.get('retry-after'), remainingTokens: response.headers.get('x-ratelimit-remaining-tokens'), tokenReset: response.headers.get('x-ratelimit-reset-tokens') }));
    if (!response.ok) {
      const data = await response.clone().json().catch(() => null);
      console.error(JSON.stringify({ providerCode: redact(data?.error?.code), providerMessage: redact(data?.error?.message) }));
      const failed = data?.error?.failed_generation;
      if (typeof failed === 'string') {
        try {
          const decoded = JSON.parse(failed);
          console.error(JSON.stringify({ failedFactShapes: Array.isArray(decoded.facts) ? decoded.facts.slice(0, 8).map((fact: Record<string, unknown>) => ({ type: typeof fact, kind: redact(fact?.kind), relation: redact(fact?.relation), targetKind: redact(fact?.targetKind), targetType: typeof fact?.target, minMinutesType: typeof fact?.minMinutes })) : typeof decoded.facts }));
        } catch { console.error('Failed generation was not a complete JSON document.'); }
      }
      // Never print generated reasoning, full failed_generation, headers, or request credentials.
    }
    return response;
  };
  try {
    const { source } = await retrieve(identity);
    console.log(JSON.stringify({ source: identity.key, model, sourceSections: source.sections.length }));
    const extraction = await groqProvider(key, model, diagnosticFetch).extract(source);
    const checked = validateExtraction(extraction, source);
    console.log(JSON.stringify({ validated: Boolean(checked.extraction), confidence: checked.extraction?.confidence, factCount: checked.extraction?.facts.length, errors: checked.errors }));
    if (!checked.extraction || checked.extraction.confidence !== 'supported') process.exitCode = 1;
  } catch (error) {
    console.error(JSON.stringify({ extractionError: redact(error instanceof Error ? error.message : 'Unknown diagnostic failure') }));
    process.exitCode = 1;
  }
}
