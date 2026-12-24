/* 13번 2026-12-25 노래 소리 타격음 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8');
const Q=require('../js/songkeys.js'), {load}=require('./upgrade-20261222.test.cjs');
const ALBUM=['first-greeting-b','first-train-a','one-kind-word-b','smokefree-a','today-cup-smile','first-travel'], KEY='dj_seogwang_gem_v1';
function data(){const c=vm.createContext({window:{}});for(const id of ALBUM)vm.runInContext(read('songs/'+id+'.js'),c);vm.runInContext(read('js/charts.js'),c);vm.runInContext(read('songs/keys-data.js'),c);return c.window;}

test('여섯 곡 모두 소리 파일이 있고, 모든 난이도의 노트마다 표에 자리가 있다',()=>{
  const w=data();a.deepEqual(Object.keys(w.GEM_KEY_DATA).sort(),[...ALBUM].sort());
  for(const id of ALBUM){
    const kb=fs.statSync(path.join(root,'songs/'+id+'.keys.mp3')).size/1024;a.ok(kb>500&&kb<2400,id+' '+kb.toFixed(0)+'KB');
    const m=Q.decode(w.GEM_KEY_DATA[id]);for(const k in m)a.ok(Math.abs(m[k].d)<=.035&&m[k].g>=1&&m[k].g<=3,id+' '+k);
    for(const c of w.GEM_CHARTS.getSong(id).charts)for(const n of c.notes)a.ok(m[Math.round(n.t*1000)],id+' '+c.mode+c.difficulty+' '+n.t);
  }
});
test('노트 칸은 다음 노트 전에 끝나고 겹치지 않는다. 롱노트는 잡는 길이만큼, 동시치기는 한 칸',()=>{
  const w=data();
  for(const id of ALBUM)for(const c of w.GEM_CHARTS.getSong(id).charts){
    const p=Q.plan(c.notes,w.GEM_KEY_DATA[id]);a.equal(p.list.length,new Set(c.notes.map(n=>Math.round(n.t*1000))).size);
    p.list.forEach((s,i)=>{a.ok(s.end-s.start>=.0199,id+' '+s.ms+' '+(s.end-s.start));const n=p.list[i+1];if(n)a.ok(s.end<=Math.max(n.start,s.start+.02)+1e-9);});
  }
  const p=Q.plan([{t:1,lane:0,hold:2},{t:1,lane:2},{t:5,lane:1}],[1000,0,20,4000,-10,15]);
  a.equal(p.list.length,2);a.ok(Math.abs(p.list[0].end-3)<1e-9);a.ok(Math.abs(p.list[1].start-4.99)<1e-9&&Math.abs(p.list[1].end-5.33)<1e-9);
});

/* 가짜 소리 엔진: 노드와 예약을 그대로 적어 둔다 */
function fakeCtx(sr=8000){
  const log=[];
  const P=v=>({value:v,ev:[],setValueAtTime(x,t){a.ok(Number.isFinite(x)&&Number.isFinite(t));this.ev.push(['set',x,t])},linearRampToValueAtTime(x,t){a.ok(Number.isFinite(x)&&Number.isFinite(t));this.ev.push(['lin',x,t])},setTargetAtTime(x,t,c){this.ev.push(['tgt',x,t,c])},cancelScheduledValues(t){this.ev=this.ev.filter(e=>e[2]<t)}});
  const N=o=>Object.assign({to:null,connect(d){this.to=d;return d},disconnect(){this.off=true}},o);
  return {log,sampleRate:sr,currentTime:0,destination:N({}),createGain:()=>N({gain:P(1)}),createBiquadFilter:()=>N({frequency:P(0),Q:P(1)}),
    createBuffer(ch,n,r){const d=Array.from({length:ch},()=>new Float32Array(n));return{numberOfChannels:ch,length:n,sampleRate:r,duration:n/r,getChannelData:c=>d[c]}},
    createBufferSource(){const s=N({buffer:null,start(...x){this.at=x;log.push(this)},stop(t){this.end=t===undefined?-1:t}});return s}};
}
function pair(ctx,sec,shift,other){ /* 노래 = 떼어 낸 소리 + 다른 소리. shift: 떼어 낸 파일이 뒤로 밀린 표본 수 */
  const n=sec*ctx.sampleRate,song=ctx.createBuffer(2,n,ctx.sampleRate),keys=ctx.createBuffer(2,n+Math.max(0,shift),ctx.sampleRate);let s=5;const r=()=>{s=(s*16807)%2147483647;return s/1073741823.5-1};
  let lp=0;for(let i=0;i<n;i++){lp+=.4*(r()-lp);const v=lp*(i%2000<400?1:.05);for(let c=0;c<2;c++){song.getChannelData(c)[i]=v+other*r();if(i+shift>=0)keys.getChannelData(c)[i+shift]=v}}
  return {song,keys};
}
const NOTES=[{t:2,lane:0},{t:2,lane:3},{t:3,lane:1,hold:1},{t:4.5,lane:2},{t:4.6,lane:3},{t:8,side:'L',hold:.5}],ROW=[2000,-10,20,1000,0,20,1500,0,25,100,0,25,3400,0,-30];
function engine(o={}){const ctx=fakeCtx(),p=pair(ctx,14,o.shift||0,o.other??.1),e=Q.create(ctx,ctx.destination,{...p,row:ROW,notes:NOTES});return{ctx,e,p};}

test('브라우저가 두 파일의 앞머리를 다르게 풀어도 실제 소리로 어긋남을 재어 맞춘다',()=>{
  for(const shift of [0,1105,-576]){const {e}=engine({shift});a.ok(Math.abs(e.state().lag*8000-shift)<1,shift+' '+e.state().lag*8000);}
  const ctx=fakeCtx(),x=pair(ctx,14,0,.1),y=pair(ctx,14,0,.1);const z=y.keys.getChannelData(0);let s=77;for(let i=0;i<z.length;i++){s=(s*16807)%2147483647;z[i]=y.keys.getChannelData(1)[i]=s/2147483647-.5}
  a.equal(Q.create(ctx,ctx.destination,{song:x.song,keys:y.keys,row:ROW,notes:NOTES}),null,'다른 소리면 쓰지 않는다');
  a.equal(Q.create(ctx,ctx.destination,{song:x.song,keys:null,row:ROW,notes:NOTES}),null);
});
test('노트 자리에서만 노래 속 소리를 빼 두고, 치면 바로 울리고, 놓치면 울리지 않는다',()=>{
  const {ctx,e}=engine();e.setMode('play');ctx.currentTime=10;e.start(10.1,0);
  const bed=ctx.log[0];a.equal(bed.at[0],10.1);const duck=bed.to.gain;
  ctx.currentTime=11.2;e.tick();const v=duck.ev.filter(x=>x[0]==='lin').map(x=>[x[1],+x[2].toFixed(3)]);
  a.deepEqual(v[0],[-1,12.09],'소리가 시작하는 자리에서 완전히 뺌');a.deepEqual(v[1],[0,12.43]);
  const n0=ctx.log.length;ctx.currentTime=12.1;const it={t:2,end:2,state:'done'};a.equal(e.play({note:it,value:100}),true);
  a.equal(ctx.log.length,n0+1);const s=ctx.log[n0];a.equal(s.at[0],12.1,'기다리지 않음');a.ok(Math.abs(s.at[1]-1.99)<1e-6,'그 자리의 소리');a.ok(s.to.gain.ev[1][1]===2&&s.to.gain.ev[1][2]-12.1<.002,'0.002초 안에 제 세기');
  ctx.currentTime=12.115;e.play({note:{t:2,end:2,state:'done'},value:100});a.ok(ctx.log[n0+1].to.frequency,'동시치기 둘째는 윗소리만');
});
test('롱노트는 잡는 동안 이어지고 일찍 떼면 끊긴다. 다시 잡으면 지금 자리부터 이어진다',()=>{
  const {ctx,e}=engine();e.setMode('play');e.start(0.1,0);ctx.currentTime=3.1;
  const it={t:3,end:4,state:'holding'};e.play({note:it,value:100});const s=ctx.log.at(-1);a.ok(Math.abs(s.end-4.11)<.001);
  e.play({kind:'up'});a.ok(Math.abs(s.end-4.11)<.001,'다른 칸을 떼도 그대로');
  ctx.currentTime=3.4;it.recoverUntil=9;e.play({kind:'up'});a.ok(s.end<3.6);
  it.recoverUntil=null;ctx.currentTime=3.6;e.play({note:it,again:true});a.ok(Math.abs(ctx.log.at(-1).at[1]-3.5)<1e-6);
});
test('소리가 늦는 기기에서는 빼지 않고 제때 키운다. 끄면 노래만 그대로 남고, 멈추면 모두 멎는다',()=>{
  const {ctx,e}=engine();e.setMode('auto');e.start(0.1,0);ctx.currentTime=1.5;e.tick();
  const duck=ctx.log[0].to.gain;a.ok(duck.ev.filter(x=>x[0]!=='tgt').every(x=>x[1]>=0));a.ok(duck.ev.some(x=>x[1]>.1));
  e.setMode('off');a.deepEqual(duck.ev.filter(x=>x[2]>=1.5),[['set',0,1.5]]);a.equal(e.play({note:{t:2},value:100}),false);
  e.setMode('play');e.dispose();a.equal(ctx.log[0].end,-1);a.equal(e.play({note:{t:2},value:100}),false);
});
test('노트를 칠 때 게임은 맞힌 노트를 소리에 넘기고, 판정과 점수는 타격음 종류와 상관없이 같다',async()=>{
  const run=async kind=>{
    const h=load({debug:true,storage:{[KEY]:JSON.stringify({settings:{keySwitch:kind},best:{}})}}),got=[];h.win.GEM_AUDIO.playKey=x=>got.push(x);
    h.app.startPlay('gem-signal','4B','NORMAL');await h.flush();const p=h.play,ns=p.lanes.flat().sort((x,y)=>x.t-y.t).slice(0,8);
    ns.forEach((n,i)=>{h.setClock(n.t+[0,.03,.06,-.04][i%4]);h.app.debug.keyDown(n.lane);h.app.debug.keyUp(n.lane);});
    return{got,sum:p.sum,score:p.score,combo:p.combo,counts:JSON.stringify(p.counts)};
  };
  const s=await run('song'),b=await run('blue');a.deepEqual([s.sum,s.score,s.combo,s.counts],[b.sum,b.score,b.combo,b.counts]);
  a.ok(s.got.filter(x=>x.note&&x.note.t>0&&x.value>0).length>=6);
});
test('타격음 파일을 못 받으면 노래를 막지 않고 키보드 소리로 시작한다',()=>{
  const g=read('js/game.js');a.match(g,/keysFailedAt = Date\.now\(\); resolve\(\); \}, KEYS_WAIT\)/);a.match(g,/catch\(function \(\) \{ song\.keysFailedAt = Date\.now\(\); \}\)/);
  a.match(read('js/audio.js'),/keyPlayer\.setKind\(k === 'song' \? 'blue' : k\)/);
});
test('곡을 고르면 노래와 타격음을 함께 받아 시작하고, 타격음만 실패하면 노래만으로 시작하며 다시 시작할 때 되묻지 않는다',async()=>{
  const C=fs.readFileSync(path.join(root,'songs/first-travel.js'),'utf8');
  for(const fail of [false,true]){
    const h=load({debug:true,storage:{[KEY]:JSON.stringify({settings:{},best:{}})}}),got=[];
    const song=Object.assign({},h.win.GEM_CHARTS.getSong('gem-signal'),{id:'first-travel',audio:'songs/first-travel.mp3',music:null,audioBuffer:null,durationSec:135});h.win.GEM_CHARTS.SONGS.push(song);
    h.win.GemSongKeys=Q;h.win.GEM_KEY_DATA={'first-travel':ROW};
    Object.assign(h.ctx,{AbortController,fetch:u=>{got.push(u);return Promise.resolve({ok:!(fail&&/keys/.test(u)),status:404,blob:()=>Promise.resolve({u})})}});
    h.win.GEM_AUDIO.decodeFile=b=>Promise.resolve({duration:135,u:b.u});
    const go=async()=>{h.app.startPlay('first-travel','4B','NORMAL');for(let i=0;i<20;i++)await h.flush();return h.transports.at(-1).o.keys;};
    let k=await go();a.deepEqual([...got].sort(),['songs/first-travel.keys.mp3','songs/first-travel.mp3']);a.equal(h.transports.length,1);
    if(fail)a.equal(k,null);else{a.equal(k.keys.u,'songs/first-travel.keys.mp3');a.equal(k.song.u,'songs/first-travel.mp3');}
    k=await go();a.equal(got.length,2,'다시 받지 않음');a.equal(h.transports.length,2);a.equal(!!k,!fail);
  }
});
test('손으로 울리는 소리는 모두 15% 낮추고, 빼 두는 크기는 그대로라 놓치면 여전히 빈다',()=>{
  a.match(read('js/songkeys.js'),/var LEVEL = 0\.85;/);
  const {ctx,e}=engine();e.setMode('play');e.start(0.1,0);ctx.currentTime=2.1;e.tick();
  e.play({note:{t:2,end:2,state:'done'},value:100});const s=ctx.log.at(-1);a.ok(Math.abs(s.to.to.gain.value-.85)<1e-9);
  a.ok(ctx.log[0].to.gain.ev.some(x=>x[1]===-1));
});
