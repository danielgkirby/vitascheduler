import { test, expect, type Locator } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const env = { ...(existsSync('.env') ? parseEnv(readFileSync('.env','utf8')) : {}), ...(existsSync('.env.rls-test.local') ? parseEnv(readFileSync('.env.rls-test.local','utf8')) : {}), ...process.env };
test.skip(env.E2E_INTELLIGENCE_READY !== 'true' || !env.E2E_BASE_URL, 'Requires explicit opt-in after the Bolt migration/function deployment and AI/cache setup. No mocked live-path claim.');

test('live: two official matches, generated explanations, dose logging, and other-account isolation', async ({ page }) => {
  const client = () => createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!, { auth: { persistSession:false,autoRefreshToken:false }, global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(15000)})} });
  const a=client(), b=client(); const marker=`Synthetic E2E ${randomUUID()}`; let originalCompletion: boolean | undefined; let cleanupFailed=false;
  async function secretFill(locator: Locator, value: string) { try { await locator.fill(value); } catch { throw new Error('Test credential entry failed; values hidden.'); } }
  async function add(query:string, product:RegExp, label?:string) {
    await page.getByRole('button',{name:'Add medication',exact:true}).click();
    const dialog=page.getByRole('dialog'); await dialog.getByLabel('Find medication, vitamin, or supplement').fill(query);
    await dialog.getByRole('button',{name:product}).click();
    if(label) await dialog.getByRole('button').filter({hasText:label}).click();
    await expect(dialog.getByText('Official evidence validated.',{exact:true})).toBeVisible({timeout:100000});
    await expect(dialog.getByTestId('official-guidance').getByRole('link')).toHaveAttribute('href',/\.nih\.gov\//);
    await dialog.getByLabel('Dose per administration (from your prescription or product directions)').fill('1 synthetic test unit');
    await dialog.getByLabel('Doses on each selected day').selectOption('1');
    await dialog.getByRole('checkbox',{name:/I confirmed the dose/}).check();
    await dialog.getByLabel('Notes',{exact:true}).fill(marker);
    await dialog.getByRole('button',{name:/Generate \/ regenerate/}).click();
    await expect(dialog.getByTestId('schedule-explanation')).toBeVisible();
    await dialog.getByRole('button',{name:'Add to cabinet',exact:true}).click();
    await expect(dialog).not.toBeVisible();
  }
  try {
    for(const [db,label] of [[a,'A'],[b,'B']] as const) {
      const auth=await db.auth.signInWithPassword({email:env[`SUPABASE_TEST_USER_${label}_EMAIL`]!,password:env[`SUPABASE_TEST_USER_${label}_PASSWORD`]!});
      if(auth.error) throw new Error('Dedicated test account authentication failed; values hidden.');
    }
    const initial=await a.from('medications').select('id',{count:'exact',head:true});
    if(initial.error||initial.count!==0)throw new Error('Account A must be an otherwise empty dedicated test account.');
    const profile=await a.from('profiles').select('onboarding_completed').single();
    if(profile.error)throw new Error('Dedicated onboarding profile is required.');
    originalCompletion=profile.data.onboarding_completed;
    if((await a.from('profiles').update({onboarding_completed:true}).eq('user_id',(await a.auth.getUser()).data.user!.id)).error)throw new Error('Could not prepare test onboarding state.');
    await page.goto(env.E2E_BASE_URL!);
    await page.getByRole('button',{name:'I already have an account',exact:true}).click();
    await secretFill(page.getByLabel('Email',{exact:true}),env.SUPABASE_TEST_USER_A_EMAIL!);
    await secretFill(page.getByLabel('Password',{exact:true}),env.SUPABASE_TEST_USER_A_PASSWORD!);
    await page.getByRole('button',{name:'Log in',exact:true}).click();
    await page.getByRole('button',{name:'My Cabinet',exact:true}).click();
    await add('levothyroxine sodium 0.05 MG Oral Tablet',/RxCUI 966221\b/,'c22af2e0-fb36-4645-a911-3d293af5bd88');
    await add('Vitamin D',/Vitamin D.*NIH ODS/);
    const meds=await a.from('medications').select('id').eq('notes',marker); if(meds.error||meds.data.length!==2)throw new Error('Expected two owned synthetic items.');
    const ids=meds.data.map(m=>m.id); const schedules=await a.from('medication_schedules').select('id').in('medication_id',ids);
    if(schedules.error||schedules.data.length!==2)throw new Error('Expected generated schedules for both items.');
    await page.getByRole('button',{name:'Today',exact:true}).click();
    await page.getByRole('checkbox',{name:/Mark levothyroxine/}).first().check();
    await expect.poll(async()=> (await a.from('dose_logs').select('id').in('schedule_id',schedules.data.map(s=>s.id)).eq('status','taken')).data?.length??0).toBe(1);
    expect((await b.from('medications').select('id').in('id',ids)).data).toEqual([]);
    expect((await b.from('medication_schedules').select('id').in('id',schedules.data.map(s=>s.id))).data).toEqual([]);
    expect((await b.from('dose_logs').select('id').in('schedule_id',schedules.data.map(s=>s.id))).data).toEqual([]);
  } finally {
    const own=await a.from('medications').select('id').eq('notes',marker);
    if(own.data?.length) {
      const ids=own.data.map(m=>m.id); const schedules=await a.from('medication_schedules').select('id').in('medication_id',ids);
      if(schedules.data?.length) await a.from('dose_logs').delete().in('schedule_id',schedules.data.map(s=>s.id));
      await a.from('medication_schedules').delete().in('medication_id',ids);
      if((await a.from('medications').delete().in('id',ids)).error)cleanupFailed=true;
    }
    const user=(await a.auth.getUser()).data.user;
    if(user && originalCompletion !== undefined)await a.from('profiles').update({onboarding_completed:originalCompletion}).eq('user_id',user.id);
    await a.auth.signOut({scope:'local'}); await b.auth.signOut({scope:'local'});
  }
  if(cleanupFailed)throw new Error('Synthetic browser fixture cleanup failed.');
});
