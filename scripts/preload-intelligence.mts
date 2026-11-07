import { existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { MVP_PRELOAD } from '../supabase/functions/_shared/intelligence/catalog.ts';
import { runPipeline } from '../supabase/functions/_shared/intelligence/pipeline.ts';
import { configuredProvider } from '../supabase/functions/_shared/intelligence/provider.ts';
import { databaseStore } from '../supabase/functions/_shared/intelligence/store.ts';

// Explicit operator action only. The script performs cache writes and AI calls.
if (existsSync('.env.server.local')) process.loadEnvFile('.env.server.local');
const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'GROQ_API_KEY', 'AI_MODEL'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) { console.error(`Missing server configuration: ${missing.join(', ')}`); process.exitCode = 1; }
else {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const provider = configuredProvider(process.env.AI_PROVIDER ?? 'groq', process.env.GROQ_API_KEY!, process.env.AI_MODEL!);
  for (const identity of MVP_PRELOAD) {
    try {
      const result = await runPipeline(identity, databaseStore(db), provider);
      console.log(`${identity.key}: ${result.status}${result.cacheHit ? ' (cache)' : ''}`);
      if (result.status !== 'validated') process.exitCode = 1;
    } catch { console.error(`${identity.key}: source/cache unavailable; no rule accepted`); process.exitCode = 1; }
  }
}
