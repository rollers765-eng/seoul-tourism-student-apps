const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const src = readFileSync(require('node:path').join(__dirname,'../claw3d/rank.js'),'utf8');
const harness = async (src,mode="normal")=>{
 let now=100000,tid=0,last=-Infinity, timers=new Map(), saved=new Map(), accepted=[], calls=[];
 const storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 const window={}, document={readyState:"loading",getElementById:()=>null,addEventListener:()=>{}};
 const url={hostname:"rollers765-eng.github.io",search:""};
 let key=0;
 const fakeCrypto={randomUUID:()=>String(++key),getRandomValues:x=>x.fill(1)};
 const fetch=async (u,o)=>{
 const fn=u.split("/").pop(), p=JSON.parse(o.body); let res={ok:true};
 if(fn==="claw3d_leaderboard")res=[];
 if(fn==="claw3d_submit_round"){
  calls.push([now,p.p_round_id,p.p_nickname]);
  if(now-last<12000)res={ok:false,reason:"too_fast"};
  else{last=now;accepted.push(p.p_round_id);}
 }
 return {ok:true,json:async()=>res};};
 const tick=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
 const advance=async(ms)=>{const end=now+ms;while(true){const a=[...timers].filter(x=>x[1].at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!a)break;now=a[1].at;timers.delete(a[0]);a[1].f();await tick();}now=end;await tick();};
 new Function("window","document","location","localStorage","crypto","fetch","setTimeout","clearTimeout","Date","AbortController",src)(window,document,url,storage,fakeCrypto,fetch,(f,ms)=>{timers.set(++tid,{at:now+ms,f});return tid;},id=>timers.delete(id),class extends Date{static now(){return now;}},undefined);
 const r=window.ClawRank;
 await r.saveNickname("테스트");
 for(let i=0;i<3;i++)r.recordRound({caught:1,attempts:5,kinds:1});
 await tick();
 const first=calls.length;
 if(mode==="refresh"){r.refresh();r.refresh();await tick();}
 await advance(27000);
 return {accepted,calls,first,pending:JSON.parse(saved.get("sgclaw3d.v1.pending")||"[]").length,waiting:timers.size};
};

for (const mode of ['normal','refresh']) {
 test('rate-limited rounds drain once, without an early retry: ' + mode, async () => {
  const result = await harness(src, mode);
  assert.deepEqual(result.accepted, ['1','2','3']);
  assert.equal(result.calls.filter(([at]) => at === 100000).length, 2);
  assert.deepEqual(result.calls.map(([at]) => at), [100000,100000,112500,112500,125000]);
  assert.equal(result.pending,0);
  assert.equal(result.waiting,0);
 });
}
