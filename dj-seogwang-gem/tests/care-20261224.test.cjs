/* 13번 2026-12-24 정밀 검토에서 고친 것: 기록 보호, FEVER 뒷정리, 콤보 축하, 계속하기 3-2-1, 음원 받기 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {load}=require('./upgrade-20261222.test.cjs');
const root=path.join(__dirname,'..'), css=fs.readFileSync(path.join(root,'style.css'),'utf8'), hit=fs.readFileSync(path.join(root,'hitfeel.css'),'utf8');
const KEY='dj_seogwang_gem_v1', K='gem-signal|4B|NORMAL|pair1';
const rec=(rate,o={})=>({score:Math.round(rate*10000),rate,rank:rate>=97?'S':rate>=90?'A':rate>=80?'B':'C',maxCombo:100,breaks:1,fc:false,pp:false,maxFever:2,playCount:3,...o});
/* 시간을 손으로 넘기는 타이머 */
function timers(h){const q=[];h.ctx.setTimeout=(f,ms)=>{q.push({f,ms,on:true});return q.length};h.ctx.clearTimeout=id=>{if(q[id-1])q[id-1].on=false};
  return {q,run(ms){for(const t of [...q])if(t.on&&t.ms===ms){t.on=false;t.f();}}};}
async function start(h){h.app.showScreen('lobby');h.$('#btn-play').listeners.click[0]();await h.flush();}

test('다른 탭에서 세운 더 높은 기록을 옛 탭이 되돌리지 않는다', ()=>{
  const h=load({storage:{[KEY]:JSON.stringify({best:{[K]:rec(80)}})}});
  h.storage.set(KEY,JSON.stringify({best:{[K]:rec(99,{fc:true,playCount:7,maxCombo:900})}}));
  h.$('#btn-mute').listeners.click[0]();
  const now=JSON.parse(h.storage.get(KEY)).best[K];
  a.equal(now.rate,99);a.equal(now.score,990000);a.equal(now.rank,'S');a.equal(now.playCount,7);a.equal(now.maxCombo,900);a.equal(now.fc,true);
});
test('내 탭의 기록이 더 높으면 내 기록이 남고, 저장된 모르는 값도 그대로다', ()=>{
  const h=load({storage:{[KEY]:JSON.stringify({best:{[K]:rec(95)}})}});
  h.storage.set(KEY,JSON.stringify({best:{[K]:{...rec(70),memo:'x'},other:{rate:50}}}));
  h.$('#btn-mute').listeners.click[0]();
  const b=JSON.parse(h.storage.get(KEY)).best;
  a.equal(b[K].rate,95);a.equal(b[K].rank,'A');a.equal(b[K].memo,'x');a.deepEqual(b.other,{rate:50});
});
test('곡이 끝날 때도 다른 탭의 최고 기록과 비교해 신기록을 잘못 알리지 않는다', async()=>{
  const h=load({storage:{[KEY]:JSON.stringify({best:{}})}});await start(h);
  h.storage.set(KEY,JSON.stringify({best:{[K]:rec(99)}}));
  h.end();
  a.equal(h.$('#result-newbest').hidden,true);
  a.equal(JSON.parse(h.storage.get(KEY)).best[K].rate,99);a.equal(JSON.parse(h.storage.get(KEY)).best[K].playCount,4);
});
test('결과·곡 선택 화면으로 가면 FEVER 빛이 꺼진다', async()=>{
  const h=load({debug:true});await start(h);
  h.play.feverLevel=5;h.app._internal.applyFeverVisual?.();h.$('#fever-glow').className='fever-glow lv-5';
  h.end();a.equal(h.$('#fever-glow').className,'fever-glow');
});
test('FEVER로 콤보가 여러 개씩 늘어도 50·100 축하를 건너뛰지 않는다', async()=>{
  const h=load({debug:true});await start(h);const p=h.play,seen=[];
  const el=h.$('#combo-ms');Object.defineProperty(el,'textContent',{get(){return ''},set(v){seen.push(v)}});
  const lane=p.lanes.findIndex(q=>q.length>1);p.feverLevel=5;p.combo=48;p.comboShown=48;
  h.setClock(p.lanes[lane][0].t);h.touch(lane);
  a.deepEqual(seen,['50 COMBO!']);
});
test('「계속하기」는 3-2-1을 센 뒤에 이어지고, 세는 동안 화면을 떠나면 멈춘 채로 있다', async()=>{
  const h=load({debug:true});const t=timers(h);await start(h);
  h.$('#btn-pause').listeners.click[0]();await h.flush();
  h.$('#btn-resume').listeners.click[0]();
  a.equal(h.$('#resume-count').textContent,'3');a.ok(h.$('#pause-overlay').classList.contains('counting'));
  t.run(600);t.run(600);a.equal(h.$('#resume-count').textContent,'1');a.equal(h.$('#pause-overlay').hidden,false);
  t.run(600);await h.flush();
  a.equal(h.$('#pause-overlay').hidden,true);a.ok(!h.$('#pause-overlay').classList.contains('counting'));
});
/* 음원 요청을 손으로 흘려보내는 가짜 서버 */
function net(h){const songs=h.win.GEM_CHARTS.SONGS, reqs=[];const tick=async()=>{for(let i=0;i<30;i++)await Promise.resolve()};
  h.ctx.AbortController=AbortController;h.ctx.Blob=class{constructor(p){this.parts=p}};
  for(const s of ['a1','a2','a3'])songs.push({...songs[0],id:s,title:s,audio:s+'.mp3',music:null});
  h.ctx.fetch=(url,o)=>{let push,end;const wait=[],steps=[];const give=()=>{while(wait.length&&steps.length)wait.shift()(steps.shift())};
    const r={url,aborted:false,send(n){steps.push({done:false,value:new Uint8Array(n)});give()},done(){steps.push({done:true});give()}};reqs.push(r);
    return Promise.resolve({ok:true,headers:{get:()=>'100'},body:{getReader:()=>({read:()=>new Promise((res,rej)=>{o.signal.addEventListener('abort',()=>{r.aborted=true;rej(Error('abort'))});wait.push(res);give()})})}});};
  h.win.GEM_AUDIO.decodeFile=async()=>({duration:songs[0].durationSec});
  return {reqs,tick,pick:async id=>{h.app.showScreen('lobby');const c=[...h.$('#song-list').children].reverse().find(x=>x.attrs['data-song-id']===id);c.listeners.click[0]();h.$('#btn-play').listeners.click[0]();await tick();},song:id=>songs.find(s=>s.id===id)};}
test('음원이 느려도 계속 오면 끊지 않고 비율을 보여 주며, 멈추면 끊고 다시 시작할 수 있다', async()=>{
  const h=load({debug:true}),t=timers(h),n=net(h);await n.pick('a1');
  for(let i=0;i<4;i++){n.reqs[0].send(20);await n.tick();}
  a.equal(h.$('#toast').textContent,'음원 불러오는 중… 80%');
  a.equal(t.q.filter(x=>x.ms===12000&&x.on).length,1,'데이터가 올 때마다 멈춤 시계를 새로 잰다');
  n.reqs[0].send(20);n.reqs[0].done();await n.tick();a.equal(h.play.song.id,'a1');a.equal(h.play.playing,true);
  await n.pick('a2');n.reqs[1].send(20);await n.tick();t.run(12000);await n.tick();
  a.equal(n.reqs[1].aborted,true);a.match(h.$('#toast').textContent,/불러오지 못했습니다/);a.equal(h.$('#btn-play').disabled,false);
});
test('풀어 놓은 소리는 지금 곡과 바로 전 곡만 남긴다', async()=>{
  const h=load({debug:true}),n=net(h);
  for(const [i,id] of ['a1','a2','a3'].entries()){await n.pick(id);n.reqs[i].send(100);n.reqs[i].done();await n.tick();a.equal(h.play.song.id,id);}
  a.equal(n.song('a1').audioBuffer,null);a.ok(n.song('a2').audioBuffer);a.ok(n.song('a3').audioBuffer);
});
test('시작을 기다리는 사이 화면을 떠나면 혼자 흘러가지 않고 멈춘다', async()=>{
  const h=load({debug:true});h.app.showScreen('lobby');h.$('#btn-play').listeners.click[0]();h.ctx.document.hidden=true;await h.flush();
  a.equal(h.$('#pause-overlay').hidden,false);
});
test('3-2-1을 세는 동안 다시 누른 롱노트는 이어진다', async()=>{
  const h=load({debug:true}),t=timers(h);await start(h);const p=h.play;
  const lane=p.lanes.findIndex(q=>q.some(n=>n.type==='hold'));const n=p.lanes[lane].find(x=>x.type==='hold');
  for(const q of p.lanes)for(const x of q)if(x.t<n.t)x.state='done';
  h.setClock(n.t);h.touch(lane);a.equal(n.state,'holding');
  h.setClock(n.t+.1);h.$('#btn-pause').listeners.click[0]();await h.flush();
  h.$('#btn-resume').listeners.click[0]();h.touch(lane);t.run(600);t.run(600);t.run(600);await h.flush();
  a.equal(n.recoverUntil,null);h.setClock(n.end);h.untouch();a.equal(n.state,'done');a.equal(p.breaks,0);
});
test('움직임 줄이기에서는 반복 애니메이션이 한 번으로 끝나고 FEVER ×5 테두리도 멈춘다', ()=>{
  a.equal((css.match(/animation-iteration-count:1 !important/g)||[]).length,2);
  a.match(hit,/body\.reduce-motion #bga-canvas ~ \.play-stage #gear-stage\.fever-5\{animation:none/);
});
test('SIDE를 놓친 판은 배지와 기록은 그대로지만 FULL COMBO라고 축하하지 않는다', async()=>{
  const run=async(ones,all100)=>{const h=load({debug:true,storage:{[KEY]:JSON.stringify({best:{}})}});await start(h);const p=h.play,n=p.totalJudge;
    p.judged=n;p.breaks=0;p.counts['1']=ones;p.counts[all100?'100':'90']=n-ones;p.sum=(n-ones)*(all100?100:98)+ones;h.end();
    return {msg:h.$('#result-next').textContent,badge:!h.$('#badge-m').hidden,saved:JSON.parse(h.storage.get(KEY)).best[K].fc};};
  const miss=await run(2,false);a.match(miss.msg,/놓친 SIDE나 롱노트/);a.equal(miss.badge,true);a.equal(miss.saved,true);
  const full=await run(0,false);a.match(full.msg,/^FULL COMBO!/);a.equal(full.badge,true);
  a.match((await run(0,true)).msg,/PERFECT PLAY/);
});
