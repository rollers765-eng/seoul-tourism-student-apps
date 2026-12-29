const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{pathToFileURL}=require('node:url');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),load=(...fs)=>{for(const f of fs)vm.runInThisContext(read('seogwang-rally/js/'+f),{filename:f});};
load('course.js','physics.js','rank.js');const Rank=globalThis.RallyRank,sql=read('supabase/migrations/20261229150000_seogwang_rally_rank.sql');
function world({startFails=false,blocked=false}={}){
 const w={time:1e6,calls:[],online:true,answer:null,m:{},saved:new Set()};
 w.rpc=async(name,body)=>{w.calls.push([name,body]);if(!w.online)throw new Error('offline');
  if(name==='seogwang_rally_start'){if(startFails)throw new Error('offline');return {ok:true,ticket:'t'+w.calls.length};}
  if(name==='seogwang_rally_submit'){if(w.answer)return w.answer;w.saved.add(body.p_ticket);return {ok:true,nickname:body.p_nickname,best:body.p_ms,place:1};}return [];};
 w.rank=()=>Rank.create({rpc:w.rpc,load:k=>w.m[k]===undefined?null:JSON.parse(w.m[k]),save:(k,v)=>{if(blocked)return false;w.m[k]=JSON.stringify(v);return true;},now:()=>w.time,wait:async ms=>{w.time+=ms;if(w.waited)w.waited();}});
 w.sent=()=>w.calls.filter(c=>c[0]==='seogwang_rally_submit');w.held=()=>JSON.parse(w.m.pending||'[]');return w;}
const start=async(w,rank=w.rank())=>{const run=rank.begin('school-v1','bam');await run.ticket;w.time+=70000;return [rank,run];};
test('출발할 때 확인을 받고 기록을 한 번만 보낸다',async()=>{const w=world(),[rank,run]=await start(w);assert.equal(w.calls[0][1].p_course,'school-v1');assert.match(w.calls[0][1].p_owner,/^[a-f0-9]{64}$/);
 await Promise.all([rank.submit(run,'구름토끼',61.2396),rank.submit(run,'구름토끼',61.2396)]);await rank.submit(run,'구름토끼',61.2396);
 assert.equal(w.sent().length,1);assert.equal(w.sent()[0][1].p_ms,61239);assert.equal(w.sent()[0][1].p_car,'bam');assert.equal(w.held().length,0);assert.match(Rank.say(run.result),/구름토끼.*1위.*1:01\.23/);});
test('순위의 기록과 화면의 기록이 같게 보인다',()=>{const app=read('seogwang-rally/js/app.js').match(/fmt=(t=>\{.+?\};)/)[1],mine=eval('('+app.slice(0,-1)+')');for(let i=0;i<20000;i++){const t=40+i*.0123456;assert.equal(Rank.fmt(Math.floor(t*1000+1e-6)),mine(t),String(t));}});
test('확인을 못 받은 기록은 보내지 않는다',async()=>{const w=world({startFails:true}),[rank,run]=await start(w),r=await rank.submit(run,'구름토끼',61);assert.equal(r.reason,'no_ticket');assert.equal(w.sent().length,0);});
test('출발 확인은 잠깐 끊겨도 몇 번 더 시도한다',async()=>{const w=world();w.online=false;let n=0;w.waited=()=>{if(++n===2)w.online=true;};assert.ok(await w.rank().begin('alley-v1','baram').ticket);});
test('끊기면 보관하고 다시 연결되면 한 번만 보낸다',async()=>{const w=world(),[rank,run]=await start(w);w.online=false;assert.equal((await rank.submit(run,'구름토끼',61)).reason,'kept');assert.equal(w.held().length,1);
 w.online=true;w.calls.length=0;const again=w.rank();await Promise.all([again.flush(),again.flush()]);await again.flush();assert.equal(w.sent().length,1);assert.equal(w.sent()[0][1].p_car,'bam');});
test('30분이 지난 보관 기록은 보내지 않고 지운다',async()=>{const w=world(),[rank,run]=await start(w);w.online=false;await rank.submit(run,'구름토끼',61);w.online=true;w.calls.length=0;w.time+=30*60e3;await rank.flush();assert.equal(w.sent().length,0);assert.equal(w.held().length,0);});
test('겹친 별명은 기록을 지키고 새 별명으로 올린다',async()=>{const w=world(),[rank,run]=await start(w);w.answer={ok:false,reason:'nickname_in_use'};assert.match(Rank.say(await rank.submit(run,'구름토끼',61)),/이미 쓰는 별명/);assert.equal(rank.needName(),1);
 w.answer=null;const r=await w.rank().flush('새구름');assert.equal(r.done[0].ticket,run.id);assert.equal(w.sent().at(-1)[1].p_nickname,'새구름');assert.equal(w.held().length,0);});
test('쓸 수 없는 별명은 보내기 전에 막는다',async()=>{const w=world(),[rank,run]=await start(w);for(const n of ['가','20240101','하늘3012','123','나쁜시발','별 명','<b>별</b>',''])assert.equal((await rank.submit(run,n,61)).reason,'nickname_invalid',n);assert.equal(w.sent().length,0);});
test('저장이 막혀도 화면을 닫기 전까지 기록을 지킨다',async()=>{const w=world({blocked:true}),[rank,run]=await start(w);w.online=false;await rank.submit(run,'구름토끼',61);assert.equal(rank.pending(),1);w.online=true;await rank.flush();assert.equal(rank.pending(),0);assert.equal(w.saved.size,1);});
test('공개 주소에서만 서버에 연결한다',()=>{const at=(hostname,pathname)=>Rank.live({hostname,pathname});assert.ok(at('rollers765-eng.github.io','/seoul-tourism-student-apps/seogwang-rally/'));assert.ok(!at('localhost','/seoul-tourism-student-apps/seogwang-rally/'));assert.ok(!at('rollers765-eng.github.io','/other/'));});
test('화면은 타임어택만 순위로 보낸다',()=>{const app=read('seogwang-rally/js/app.js');assert.match(app,/run=save\.mode==='time'&&Rank\.COURSES\[save\.course\]\?rank\.begin\(/);assert.equal(app.match(/rank\.begin\(/g).length,1);assert.doesNotMatch(app,/innerHTML[^;]*nickname/);});
test('서버의 코스·차·금지어·유효 시간이 게임과 같다',()=>{
 assert.deepEqual([...sql.matchAll(/\('(\w+-v\d+)', \d+\)/g)].map(m=>m[1]),Rank.COURSES);const ranked=globalThis.RallyCourse.DEFS.filter(d=>!d.bonus);assert.equal(Rank.COURSES.length,ranked.length);assert.deepEqual(globalThis.RallyCourse.DEFS.slice(0,ranked.length),ranked,'순위 없는 보너스 트랙은 맨 뒤');ranked.forEach((d,i)=>assert.ok(Rank.COURSES[i].startsWith(d.id+'-'),d.id));
 const cars=globalThis.RallyPhysics.CARS.map(c=>c.id),lists=[...sql.matchAll(/car (?:not )?in \(([^)]*)\)/g)];assert.equal(lists.length,2);for(const m of lists)assert.deepEqual([...m[1].matchAll(/'(\w+)'/g)].map(x=>x[1]),cars);
 assert.deepEqual([...sql.match(/array\[([\s\S]*?)\]\) as w/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1]),Rank.BANNED);assert.equal(Rank.EXPIRE,30*60e3);assert.match(sql,/interval '30 minutes'/);});
test('서버 파일은 새 공개 함수 넷만 만들고 다른 게임을 건드리지 않는다',()=>{assert.deepEqual([...sql.matchAll(/create function public\.(\w+)/g)].map(m=>m[1]).sort(),['seogwang_rally_board','seogwang_rally_champs','seogwang_rally_start','seogwang_rally_submit']);
 for(const h of sql.match(/create function [\s\S]*?as \$\$/g)){assert.match(h,/set search_path = ''/);if(h.includes('public.'))assert.match(h,/security definer/);}
 assert.doesNotMatch(sql,/str_|turbulence|block_trio|arcade_popularity|sths_usage|drop |create or replace|alter table (?!seogwang_rally_private\.)/i);});
// PGLITE=<@electric-sql/pglite가 있는 폴더> 로 실행하면 임시 데이터베이스에서 서버 규칙까지 시험한다.
test('임시 데이터베이스에서 순위 시험',{skip:process.env.PGLITE?false:'PGLITE가 없어 건너뜀'},async()=>{const lib=f=>import(pathToFileURL(path.join(process.env.PGLITE,f))),{PGlite}=await lib('dist/index.js'),{pgcrypto}=await lib('dist/contrib/pgcrypto.js'),db=await PGlite.create({extensions:{pgcrypto}});let ok=0;
 await db.exec('create schema extensions; create extension pgcrypto with schema extensions; create role anon; create role authenticated;');await db.exec(sql);await db.exec(read('tests/seogwang-rally-rank.sql'),{onNotice:n=>{if(/^ok /.test(n.message))ok++;}});await db.close();assert.ok(ok>=73,String(ok));});
