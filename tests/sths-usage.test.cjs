const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{webcrypto}=require('node:crypto');
const {periods,buckets,countEstimate,main}=require('../assets/sths-usage.js');
const routes=require('../docs/student-usage-routes.json');
test('KST day, week and month boundaries',()=>{
 assert.deepEqual(periods(Date.parse('2026-12-31T15:00Z')),['2027-01-01','2026-12-28','2027-01-01']);
 assert.deepEqual(periods(Date.parse('2026-12-27T15:00Z')),['2026-12-28','2026-12-28','2026-12-01']);
});
test('stable same browser within period, daily changes',async()=>{
 const s='00001111222233334444555566667777',t=Date.parse('2026-12-23T01:00Z');
 const a=await buckets(s,t,webcrypto), b=await buckets(s,t+3600000,webcrypto),c=await buckets(s,t+86400000,webcrypto);
 assert.deepEqual(a,b);assert.equal(a[1],c[1]);assert.equal(a[2],c[2]);assert.notEqual(a[0],c[0]);assert.ok(a.every(x=>x>=0&&x<4096));
});
test('linear counting and saturation',()=>{assert.equal(countEstimate(0),0);assert.equal(countEstimate(1),1);assert.ok(countEstimate(500)>500);assert.equal(countEstimate(4096),null)});
test('every public HTML route has exactly one matching nonblocking script; protected pages excluded',()=>{
 for(const [p,id] of Object.entries(routes)){
 const s=fs.readFileSync(p,'utf8');assert.equal((s.match(/data-usage-app=/g)||[]).length,1,p);assert.ok(s.includes('data-usage-app="'+id+'" defer'),p);
 assert.ok(p==='successful-career/startup-preview.html'||!/preview|admin|research\.html|startup-report|class-2-1|invest\.html|topic-mentor/.test(p),p);
 }
 assert.ok(Object.values(routes).includes('arcade-13'));
});
test('SQL allowlist matches map; no raw input persists or public selects',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261223143000_sths_usage_aggregate.sql','utf8');
 const latest=fs.readFileSync('supabase/migrations/20261226091000_arcade_game15.sql','utf8');
 for(const id of new Set(Object.values(routes)))assert.ok(latest.includes("'"+id+"'"),id);
 assert.match(sql,/before insert/i);assert.match(sql,/return null/);assert.match(sql,/revoke all on public\.sths_usage_ping_v1/);assert.doesNotMatch(sql,/grant\s+select/i);
});
test('opt-out, GPC, cross-frame and nonproduction prevent network',async()=>{
 for (const v of ['optout','gpc','frame','dev']) {
 let fetched=0;const win={document:{currentScript:{dataset:{usageApp:'portal'}}},location:{origin:v==='dev'?'https://localhost':'https://rollers765-eng.github.io',pathname:'/seoul-tourism-student-apps/'},navigator:{globalPrivacyControl:v==='gpc'},localStorage:{getItem:()=>v==='optout'?'1':null},fetch:()=>{fetched++}};win.top=v==='frame'?{}:win;win.self=win;
 await main(win);assert.equal(fetched,0);
 }
});
