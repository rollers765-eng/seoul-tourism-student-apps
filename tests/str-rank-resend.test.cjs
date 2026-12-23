const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.env.APP_DIR||path.join(__dirname,'..');
// 실제 public-race.js + 서버 규칙(str_rank_v3_write)을 옮긴 가짜 서버. 시간은 가짜 시계로 흐른다.
function lab({fail=()=>false,startDelay=0}={}){
 let now=0;const timers=[];const els={};
 const el=id=>els[id]??=({hidden:false,textContent:'',innerHTML:'',dataset:{},style:{setProperty(){}},elements:{namedItem:()=>({value:''})},reset(){},querySelector:()=>({textContent:''}),replaceChildren(){},append(){},addEventListener(){},setAttribute(){}});
 const server={started:null,splits:[],saved:null,log:[]};
 const reply=(status,d)=>({ok:status===200,status,json:async()=>d});
 async function fetch(url,opt){
  const b=opt.body?JSON.parse(opt.body):{};
  if(!url.includes('str-rank-v3'))return reply(200,url.includes('snapshot')?{'yard-v8c':{entries:[]}}:{best:[],entries:[]});
  server.log.push(b.action+(b.splits?b.splits.length:''));
  if(fail(b,now,server))throw vm.runInContext("new TypeError('network')",c);
  if(b.action==='start'){if(startDelay&&server.started===null)await new Promise(r=>timers.push([now+startDelay,r]));server.started??=now;return reply(200,{started:true});}
  if(server.started===null)return reply(409,{code:'expired'});
  const n=b.splits.length;
  for(let i=0;i<n;i++)if(b.splits[i]>now-server.started+1500||(server.splits[i]!==undefined&&server.splits[i]!==b.splits[i]))return reply(409,{code:'split'});
  if(b.action==='gate'){if(n>server.splits.length+1)return reply(409,{code:'split'});if(n>server.splits.length)server.splits=b.splits;return reply(200,{ok:true});}
  if(server.splits.length!==12)return reply(409,{code:'split'});
  server.saved=b.splits;return reply(200,{saved:true,laps:3,best:20000});
 }
 const c=vm.createContext({console,fetch,URL,URLSearchParams,AbortController,crypto:globalThis.crypto,performance:{now:()=>now},setTimeout:(f,ms)=>{const t=[now+ms,f];timers.push(t);return t;},clearTimeout:t=>{const i=timers.indexOf(t);if(i>=0)timers.splice(i,1);},
  localStorage:{d:{'str-rank-profile-v1':JSON.stringify({enabled:true,nickname:'시험차',team:'카페경영과'})},getItem(k){return this.d[k]??null},setItem(k,v){this.d[k]=v}},sessionStorage:{getItem:()=>null,setItem(){}},
  document:{getElementById:el,querySelectorAll:()=>[],createElement:()=>el('x'+Math.random()),hidden:false},navigator:{},AudioFX:{muted:true},PitAudio:{clearSpeech(){}},PitMenu:{board:async()=>{}},
  ui:{team:0,save:{bests:{}}},routes:[],game:{},matchMedia:()=>({matches:true})});
 vm.runInContext(fs.readFileSync(path.join(root,'str/public-race.js'),'utf8')+'\nglobalThis.PR=PublicRace;',c);
 const idle=async()=>{for(let i=0;i<40;i++)await new Promise(r=>setImmediate(r));};
 const run=async to=>{for(;;){await idle();timers.sort((a,b)=>a[0]-b[0]);if(timers.length&&timers[0][0]<=to){const [t,f]=timers.shift();now=Math.max(now,t);f();}else break;}now=Math.max(now,to);await idle();};
 const laps=[20,40,60];
 const g={id:'11111111-2222-4333-a444-555555555555',mode:'혼자달리기',track:{id:'yard',weather:'맑음',length:100},player:{team:['카페경영과'],laps:[],d:0,clock:0},elapsed:0,phase:'race',rank:()=>1};
 async function race(){
  c.PR.start(g);await run(3000);
  for(let i=1;i<=12;i++){const t=i*5;await run(3000+t*1000);g.elapsed=t;g.player.clock=t;g.player.d=i*25;g.player.laps=laps.filter(x=>x<=t);c.PR.tick(g);}
  g.phase='done';void c.PR.finish(g,1,false);await run(now+100);
 }
 return {race,run,server,els,now:()=>now};
}
const status=l=>l.els.claimStatus.textContent;
test('평소에는 구간 12개를 한 번씩 보내고 등록한다',async()=>{const l=lab();await l.race();assert.equal(l.server.saved?.length,12);assert.equal(l.server.log.filter(x=>/^gate/.test(x)).length,12);});
test('달리는 중 잠깐 끊겨도 빠진 구간부터 이어 보내 등록한다',async()=>{const l=lab({fail:(b,now)=>b.action==='gate'&&now>=28000&&now<34000});await l.race();await l.run(l.now()+20000);assert.equal(l.server.saved?.length,12,status(l));});
test('완주할 때까지 끊겨 있으면 다시 시도 버튼을 보이고, 연결되면 등록한다',async()=>{
 let down=true;const l=lab({fail:(b,now)=>down&&b.action!=='start'&&now>=28000});await l.race();await l.run(l.now()+30000);
 assert.equal(l.server.saved,null);assert.equal(l.els.strRetryPost.hidden,false);assert.equal(l.els.strRetryPost.textContent,'공개 등록 다시 시도');assert.match(status(l),/연결/);
 down=false;l.els.strRetryPost.onclick();await l.run(l.now()+20000);assert.equal(l.server.saved?.length,12,status(l));
});
test('시작 신호가 6초 늦게 닿아도 정직한 판은 등록된다',async()=>{const l=lab({startDelay:6000});await l.race();await l.run(l.now()+20000);assert.equal(l.server.saved?.length,12,status(l));});
test('메달까지 남은 시간의 부호가 맞다',()=>{const h=fs.readFileSync(path.join(root,'str/index.html'),'utf8');assert.match(h,/\(best-targets\[2\]\)\.toFixed\(2\)/);assert.doesNotMatch(h,/targets\[2\]-best/);});
