// 11번 서광비트: 계속하기 3초, 받다 끊긴 음원, 0점·칭찬, 노트 수, 순위 전송 안내
const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {join}=require('node:path');const vm=require('node:vm');
const html=readFileSync(join(process.env.APP_DIR||join(__dirname,'..'),'beat/index.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i,a);return html.slice(i,j);};

test('「계속하기」는 3·2·1을 센 뒤 한 번만 이어지고, 세는 중에 다시 멈출 수 있다',()=>{
 let tick,resumed=0;const box={hidden:true};
 const ctx={game:{active:true,paused:true,finished:false},document:{hidden:false},$:id=>id==='beat-resume-count'?box:{classList:{add(){},remove(){}}},setInterval:f=>(tick=f,1),clearInterval:()=>{tick=null;},AudioEngine:{ensure(){},resume(){resumed++;}},performance:{now:()=>0}};
 vm.createContext(ctx);vm.runInContext(cut('let resumeCount=null;','function initPlayButtons()'),ctx);
 ctx.resumePlay();ctx.resumePlay();assert.equal(box.hidden,false);assert.equal(ctx.game.paused,true);
 tick();tick();assert.equal(resumed,0);tick();assert.equal(resumed,1);assert.equal(ctx.game.paused,false);assert.equal(box.hidden,true);
 ctx.game.paused=true;ctx.resumePlay();vm.runInContext('clearResumeCount()',ctx);assert.equal(tick,null);assert.equal(ctx.game.paused,true);
});
test('음원은 15초 동안 아무것도 안 올 때만 끊고, 느리게라도 오면 기다린다',async()=>{
 let timer=null,aborted=false;const parts=[new Uint8Array([1,2]),new Uint8Array([3])];let arms=0;
 const ctx={AbortController,Uint8Array,Object,Error,setTimeout:(f,ms)=>{assert.equal(ms,15000);arms++;timer=f;return arms;},clearTimeout:()=>{timer=null;},
  fetch:async(u,o)=>{o.signal.addEventListener('abort',()=>aborted=true);return {ok:true,body:{getReader:()=>({read:async()=>parts.length?{value:parts.shift(),done:false}:{done:true}})}};}};
 vm.createContext(ctx);vm.runInContext('var A={'+cut('async fetchAudio(url){','  loadBuffer(song){')+'};',ctx);
 assert.deepEqual([...new Uint8Array(await vm.runInContext('A.fetchAudio("x")',ctx))],[1,2,3]);assert.equal(arms,3);assert.equal(timer,null);assert.equal(aborted,false);
 ctx.fetch=(u,o)=>new Promise((_,j)=>o.signal.addEventListener('abort',()=>j(Error('stop'))));const p=vm.runInContext('A.fetchAudio("x")',ctx);timer();await assert.rejects(p);
});
test('서버가 거절한 기록은 다시 보내겠다고 하지 않고, 연결이 끊긴 기록만 남겨 둔다',async()=>{
 const saved={},queue=[];const ctx={err:null,supabaseRpc:async()=>{throw ctx.err;},store:{get:(k,d)=>saved[k]??d,set:(k,v)=>saved[k]=v},Object,JSON};
 vm.createContext(ctx);vm.runInContext('let rankRows=null;'+cut('function submitQueue()','let submitQueueFlight')+cut('async function submitScore(','function localRankRows()'),ctx);
 const e={p_song_id:'dream',p_difficulty:'easy',p_nickname:'시험',p_score:10};
 ctx.err=Object.assign(Error('x'),{status:400});assert.equal(await ctx.submitScore(e),false);assert.equal(saved['beat-submit-queue-v1'],undefined);
 ctx.err=Error('offline');assert.equal(await ctx.submitScore(e),'queued');assert.equal(saved['beat-submit-queue-v1'].length,1);
});
test('0점은 순위에 보내지 않고, 칭찬은 A등급부터, 구름은 타원마다 새로 시작한다',()=>{
 assert.match(html,/if\(score===0\)shareStatus\.textContent='0점 판은/);assert.match(html,/c\.perfect>=c\.good\+c\.ok&&acc>=0\.88\?/);
 assert.match(html,/ctx2d\.moveTo\(x\+q\[0\]\*cw\+q\[2\]\*cw,y\+q\[1\]\*cw\);ctx2d\.ellipse\(/);
 assert.match(html,/if\(song\.real&&!AudioEngine\.buffers\[song\.id\]\)\{\s*if\(ui\.screen!=='select'\)stopToSelect\(\);/);
});
test('스핀 구간에서 휴대폰 휠을 꾹 눌러도 키보드와 같은 빠르기로 찬다',()=>{
 const run=(key,touch)=>{const zone={start:0,end:7,progress:0,done:false,announced:true},el={classList:{add(){},remove(){},toggle(){}},style:{},textContent:''},nop=()=>{};let jp=0;
  const ctx={game:{spinZones:[zone],spinIdx:0,keyHeld:[0,0,0,0,0,key],padPointers:[0,1,2,3,4].map(()=>new Set()).concat(new Set(touch)),song:{},earned:0,gauge:0,combo:0,maxCombo:0,vinylVel:0},$:()=>el,matchMedia:()=>({matches:true}),judgePos:()=>jp,
   clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),AudioEngine:{sfx:nop},setJudge:nop,setTimeout:nop,spawnBurst:nop,spawnParticles:nop,spawnConfetti:nop,spawnCo2Jet:nop,updateHud:nop,approachTime:()=>2};
  vm.createContext(ctx);vm.runInContext(cut('const SPIN_TARGET_ROT','// Mirror only'),ctx);
  for(let i=0;i<90;i++){jp=i/60;ctx.updateSpin(jp,1/60);}return [+zone.progress.toFixed(6),ctx.game.earned];};
 assert.deepEqual(run(false,[]),[0,0]);assert.ok(run(true,[])[0]>.7);assert.deepEqual(run(false,[1]),run(true,[]));assert.deepEqual(run(true,[1]),run(true,[]));
});
