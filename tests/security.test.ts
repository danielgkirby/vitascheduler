import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { intelligenceHandler } from '../supabase/functions/_shared/intelligence/handler';
import { groqProvider } from '../supabase/functions/_shared/intelligence/provider';
import { MemoryStore, source } from './fixtures';
const deps = () => ({ authenticate: async () => 'test-user', limit: async () => true, origins: ['https://app.example'], store: new MemoryStore(), provider: groqProvider('', '') });
describe('server boundaries', () => {
  it('requires an authenticated identity before cache access', async () => {
    const d = deps(); const get = vi.spyOn(d.store, 'get');
    const res = await intelligenceHandler({ ...d, authenticate: async () => null })(new Request('https://api.example', { method: 'POST', body: '{}' }));
    expect(res.status).toBe(401); expect(get).not.toHaveBeenCalled();
  });
  it('rate limits before retrieval or extraction', async () => {
    const res = await intelligenceHandler({ ...deps(), limit: async () => false })(new Request('https://api.example', { method: 'POST', body: '{}' }));
    expect(res.status).toBe(429);
  });
  it('rejects an oversized streamed body without relying on Content-Length', async () => {
    const response = await intelligenceHandler(deps())(new Request('https://api.example', { method:'POST', body: ' '.repeat(5000) }));
    expect(response.status).toBe(413);
  });
  it('rejects untrusted origins and arbitrary URL request fields', async () => {
    const handler = intelligenceHandler(deps());
    expect((await handler(new Request('https://api.example', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' }))).status).toBe(403);
    expect((await handler(new Request('https://api.example', { method: 'POST', body: JSON.stringify({ action: 'labels', rxcui: '123', url: 'http://localhost' }) }))).status).toBe(400);
  });
  it('does not echo provider credentials or log source payloads on failure', async () => {
    const secret = 'synthetic-private-provider-token'; const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const provider = groqProvider(secret, 'fixture', async () => new Response(secret, { status: 401 }));
    await expect(provider.extract(source('Synthetic public source paragraph.'))).rejects.not.toThrow(secret);
    expect(log).not.toHaveBeenCalled();
  });
  it('sends only public source context, not private dose/profile inputs', async () => {
    const requests: string[] = [];
    const provider = groqProvider('synthetic-key', 'fixture', async (_url, init) => { requests.push(String(init?.body)); return new Response(JSON.stringify({ choices: [{ message: { content: '{"schemaVersion":"1","confidence":"insufficient_evidence","facts":[],"directions":null}' } }] })); });
    await provider.extract(source('Synthetic public paragraph for testing.'));
    expect(requests[0]).not.toContain('dose_logs'); expect(requests[0]).not.toContain('user_id'); expect(requests[0]).not.toContain('synthetic-key');
  });
  it('defines authenticated SELECT-only catalog policies and preserves old policies', () => {
    const sql = readFileSync('supabase/migrations/20261107030000_add_official_intelligence_cache.sql', 'utf8');
    expect(sql).toContain('REVOKE ALL ON public.intelligence_sources');
    expect(sql).not.toMatch(/CREATE POLICY[^;]+FOR (?:INSERT|UPDATE|ALL)/i);
    expect(sql).not.toMatch(/DROP POLICY|DISABLE ROW LEVEL SECURITY|>= 50/i);
    expect(sql).toContain('FROM PUBLIC, anon, authenticated');
  });
});
