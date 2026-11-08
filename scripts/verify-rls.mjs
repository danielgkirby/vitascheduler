import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const env = { ...parseEnv(readFileSync('.env', 'utf8')), ...parseEnv(readFileSync('.env.rls-test.local', 'utf8')), ...process.env };
const required = ['VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY','SUPABASE_TEST_USER_A_EMAIL','SUPABASE_TEST_USER_A_PASSWORD','SUPABASE_TEST_USER_B_EMAIL','SUPABASE_TEST_USER_B_PASSWORD'];
const missing = required.filter((key) => !env[key]);
if (missing.length) throw new Error(`Missing local variable names: ${missing.join(', ')}`);
function client() {
  const key = env.VITE_SUPABASE_ANON_KEY;
  if (key.startsWith('sb_secret_') || (key.split('.').length === 3 && JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role !== 'anon')) throw new Error('Only a public anon/publishable key may run RLS verification.');
  return createClient(env.VITE_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(15000) }) } });
}
function checked(result, action) { if (result.error) throw new Error(`${action} failed (code ${result.error.code ?? 'unknown'}).`); return result.data; }
function hidden(result, action) { if (result.error) assert.equal(result.error.code, '42501', action); else assert.deepEqual(result.data, [], action); }
const actors = ['A','B'].map((label) => ({ label, db: client(), user: null, ids: [], scheduleIds: [], logIds: [], fixture: null }));
const note = 'Disposable synthetic RLS verification fixture';
async function main() {
  try {
    for (const actor of actors) {
      const auth = checked(await actor.db.auth.signInWithPassword({ email: env[`SUPABASE_TEST_USER_${actor.label}_EMAIL`], password: env[`SUPABASE_TEST_USER_${actor.label}_PASSWORD`] }), 'Authenticate dedicated test account');
      actor.user = auth.user.id;
      const id = randomUUID(), schedule = randomUUID(), log = randomUUID(); actor.ids.push(id);
      actor.scheduleIds.push(schedule); actor.logIds.push(log);
      checked(await actor.db.from('medications').insert({ id, name: `Synthetic RLS ${id}`, user_id: actor.user, category: 'other', notes: note }), 'Create owned fixture');
      checked(await actor.db.from('medication_schedules').insert({ id: schedule, medication_id: id, time_of_day: '08:00', days_of_week: [0], with_food: false }), 'Create owned schedule');
      checked(await actor.db.from('dose_logs').insert({ id: log, schedule_id: schedule, log_date: '2000-01-01', status: 'taken' }), 'Create owned log');
      actor.fixture = { id, schedule, log };
    }
    assert.notEqual(actors[0].user, actors[1].user, 'Distinct accounts required');
    for (const [owner, foreign] of [[actors[0],actors[1]],[actors[1],actors[0]]]) {
      const f = owner.fixture;
      for (const [table,id,patch] of [['medications',f.id,{notes:'Synthetic unauthorized update'}],['medication_schedules',f.schedule,{with_food:true}],['dose_logs',f.log,{status:'skipped'}]]) {
        const baseline = checked(await owner.db.from(table).select('*').eq('id',id).single(), 'Owner positive control');
        hidden(await foreign.db.from(table).select('id').eq('id',id), `Foreign SELECT ${table}`);
        hidden(await foreign.db.from(table).update(patch).eq('id',id).select('id'), `Foreign UPDATE ${table}`);
        hidden(await foreign.db.from(table).delete().eq('id',id).select('id'), `Foreign DELETE ${table}`);
        hidden(await client().from(table).select('id').eq('id',id), `Anonymous SELECT ${table}`);
        assert.deepEqual(checked(await owner.db.from(table).select('*').eq('id',id).single(), 'Confirm unchanged fixture'), baseline);
      }
      const foreignId = randomUUID(); owner.ids.push(foreignId);
      const foreignSchedule=randomUUID(), foreignLog=randomUUID(); owner.scheduleIds.push(foreignSchedule); owner.logIds.push(foreignLog);
      for (const [table,values] of [
        ['medications',{id:foreignId,user_id:owner.user,name:'Synthetic foreign insert',category:'other'}],
        ['medication_schedules',{id:foreignSchedule,medication_id:f.id,time_of_day:'09:00',days_of_week:[0]}],
        ['dose_logs',{id:foreignLog,schedule_id:f.schedule,log_date:'2000-01-02',status:'taken'}],
      ]) assert.equal((await foreign.db.from(table).insert(values)).error?.code,'42501',`Foreign INSERT ${table}`);
      for (const [table,id,patch] of [
        ['medications',f.id,{user_id:foreign.user}],['medication_schedules',f.schedule,{medication_id:foreign.fixture.id}],
        ['dose_logs',f.log,{schedule_id:foreign.fixture.schedule,log_date:'2000-01-03'}],
      ]) assert.equal((await owner.db.from(table).update(patch).eq('id',id)).error?.code,'42501',`Ownership reassignment ${table}`);
      const profile = checked(await owner.db.from('profiles').select('user_id,onboarding_completed').eq('user_id',owner.user).single(), 'Own profile');
      hidden(await foreign.db.from('profiles').select('user_id').eq('user_id',owner.user), 'Foreign profile read');
      hidden(await foreign.db.from('profiles').update({onboarding_completed:profile.onboarding_completed}).eq('user_id',owner.user).select('user_id'), 'Foreign profile update');
      hidden(await client().from('profiles').select('user_id').eq('user_id',owner.user), 'Anonymous profile read');
    }
    console.log('PASS: clinical CRUD, owner transfers, profiles, and anonymous isolation in both account directions.');
    const a = actors[0];
    const {count,error} = await a.db.from('medications').select('id',{count:'exact',head:true}); checked({error},'Count demo fixtures');
    assert.equal(count,1,'Test account A must otherwise be empty.');
    for (let n=0;n<2;n++) { const id=randomUUID(); a.ids.push(id); checked(await a.db.from('medications').insert({id,user_id:a.user,name:`Synthetic cap ${id}`,category:'other'}),'Create cap fixture'); }
    const fourth=randomUUID(); a.ids.push(fourth);
    assert.ok((await a.db.from('medications').insert({id:fourth,user_id:a.user,name:'Synthetic fourth item',category:'other'})).error?.message.includes('FREE_LIMIT_REACHED'),'Expected the existing three-item rejection.');
    console.log('PASS: fourth free item still returns FREE_LIMIT_REACHED.');
    const catalog = await a.db.from('intelligence_catalog').select('key').limit(0);
    if (catalog.error) console.log('NOT INDEPENDENTLY VERIFIED: new cache writes/preferences; the additive schema is not available to this API.');
    else {
      const record={key:`synthetic-permission-${randomUUID()}`,identity:{},extraction_id:randomUUID()};
      assert.equal((await a.db.from('intelligence_catalog').insert(record)).error?.code,'42501','Authenticated catalog INSERT');
      assert.equal((await a.db.from('intelligence_catalog').update({identity:{}}).eq('key',record.key)).error?.code,'42501','Authenticated catalog UPDATE');
      assert.equal((await a.db.from('intelligence_catalog').delete().eq('key',record.key)).error?.code,'42501','Authenticated catalog DELETE');
      console.log('PASS: authenticated catalog writes are denied.');
    }
  } finally {
    const ids=[...new Set(actors.flatMap((a)=>a.ids))]; let failed=false;
    const scheduleIds=actors.flatMap((a)=>a.scheduleIds), logIds=actors.flatMap((a)=>a.logIds);
    for (const actor of actors) if (actor.user) {
      try {
        checked(await actor.db.from('dose_logs').delete().in('id',logIds),'Remove exact test dose logs');
        checked(await actor.db.from('medication_schedules').delete().in('id',scheduleIds),'Remove exact test schedules');
        checked(await actor.db.from('medications').delete().in('id',ids),'Clean exact generated fixture IDs');
        assert.deepEqual(checked(await actor.db.from('medications').select('id').in('id',ids),'Check fixture cleanup'),[]);
        console.log(`CLEANED: disposable medication fixtures for account ${actor.label}.`);
      } catch { failed=true; console.error(`Cleanup incomplete for test account ${actor.label}; inspect synthetic RLS fixtures.`); }
      await actor.db.auth.signOut({scope:'local'}).catch(()=>{});
    }
    if(failed) process.exitCode=1;
  }
}
main().catch(()=>{console.error('API isolation verification failed. Credential and record values are hidden.');process.exitCode=1;});
