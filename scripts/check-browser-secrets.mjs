import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
function files(path) { return readdirSync(path,{withFileTypes:true}).flatMap((e)=>e.isDirectory()?files(join(path,e.name)):[join(path,e.name)]); }
if(!existsSync('dist')) throw new Error('Run the production build first.');
const env={...process.env};
for(const file of ['.env','.env.server.local','.env.rls-test.local']) if(existsSync(file)) Object.assign(env,parseEnv(readFileSync(file,'utf8')));
const keys=['GROQ_API_KEY','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_ACCESS_TOKEN','SUPABASE_DB_PASSWORD','SUPABASE_TEST_USER_A_EMAIL','SUPABASE_TEST_USER_A_PASSWORD','SUPABASE_TEST_USER_B_EMAIL','SUPABASE_TEST_USER_B_PASSWORD']; let failed=false;
for(const file of files('dist')) if(/\.(js|html|css)$/.test(file)) {
  const text=readFileSync(file,'utf8');
  for(const key of keys) if(text.includes(key) || (env[key]?.length>8 && text.includes(env[key]))) { console.error(`FAIL: browser artifact contains a private variable name/value (${key}); value hidden.`); failed=true; }
}
console.log(failed?'Browser secret scan failed.':'PASS: no private provider/service-role variable names or configured values in browser artifacts.');
process.exitCode=failed?1:0;
