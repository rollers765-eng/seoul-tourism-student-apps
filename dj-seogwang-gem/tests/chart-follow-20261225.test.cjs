/* 13번 2026-12-25 노래를 따라 새로 만든 채보, 드럼 타건음, 스피커 지연 보정, 전체화면 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8'), {load,fnSrc}=require('./upgrade-20261222.test.cjs');
const K=require('../js/keysound.js'), F=require('../js/fullscreen.js');
const w=vm.createContext({window:{}});for(const f of fs.readdirSync(path.join(root,'songs')).filter(f=>f.endsWith('.js')))vm.runInContext(read('songs/'+f),w);vm.runInContext(read('js/charts.js'),w);
const C=w.window.GEM_CHARTS, KEY='dj_seogwang_gem_v1';

/* 박자표: 채보와 따로, 노래의 드럼에서 뽑아 적어 둔 정박 시각(tests/fixtures/beats-20261225.json) */
const BEATS=JSON.parse(read('tests/fixtures/beats-20261225.json'));
const phase=(t,b)=>{let i=0;while(i<b.length-2&&b[i+1]<=t)i++;return (t-b[i])/(b[i+1]-b[i]);};
test('쉰네 채보 모두 노트가 노래의 박자표 위에 있고, 쉬움은 엇박보다 정박이 훨씬 많다',()=>{
  a.equal(C.SONGS.length,8);
  for(const s of C.SONGS.filter(s=>!['dream-checkpoint','chef-rap'].includes(s.id))){const b=BEATS[s.id];a.ok(b.length>200,s.id);
    for(const ch of s.charts){let on=0,off=0,n=0;
      for(const x of ch.notes){if(x.t<b[0]||x.t>b[b.length-1])continue;const p=phase(x.t,b)*4,q=Math.round(p);a.ok(Math.abs(p-q)<.02,s.id+' '+ch.mode+ch.difficulty+' '+x.t);n++;if(q%4===0)on++;if(q%4===2)off++;}
      if(ch.difficulty==='NORMAL'){a.ok(on/n>=.65,s.id+' '+ch.mode+' 정박 '+(on/n).toFixed(2));a.ok(on>2*off);}
      else a.ok(on>=.38*n&&on>=off*.98,s.id+' '+ch.mode+ch.difficulty);
    }}
});
test('노트마다 울릴 드럼이 적혀 있고, 난이도가 달라도 같은 노트는 같은 소리다',()=>{
  for(const s of C.SONGS)for(const ch of s.charts){const c=[0,0,0,0];for(const x of ch.notes){if(x.side){a.equal(x.d,undefined);continue}a.ok(x.d>=0&&x.d<=3);c[x.d]++;}
    a.ok(c[0]>.12*ch.notes.length&&c[1]>.12*ch.notes.length,s.id+' '+ch.mode+ch.difficulty+' '+c);}
});
test('어려운 난이도도 1초에 여섯 번을 넘게 몰아치지 않는다(한 손가락 기준 평균)',()=>{
  for(const s of C.SONGS)for(const ch of s.charts){const t=[...new Set(ch.notes.map(x=>x.t))];a.ok(t.length/(t[t.length-1]-t[0])<4.9);}
});

test('드럼: 노트에 적힌 종류가 울리고, 뗄 때는 조용하고, 헛손질은 아주 작다',()=>{
  const p=(h)=>K.pick({lane:1,laneCount:4,value:100,...h},'drum');
  a.deepEqual([0,1,2,3].map(d=>p({d}).name),['drum.kick','drum.snare','drum.hat','drum.open']);
  a.equal(p({kind:'up'}).name,'');a.equal(p({kind:'sideUp'}).name,'');a.ok(p({value:0}).gain<=.4);
  a.ok(p({d:1}).gain>p({d:1,value:60}).gain);a.ok(p({lane:0}).name==='drum.kick'&&p({lane:3}).name==='drum.hat','종류가 없는 채보');
  for(const n of K.namesOf('drum')){const x=K.render(n,48000);let m=0,at=0;x.forEach((v,i)=>{a.ok(Number.isFinite(v));if(Math.abs(v)>m){m=Math.abs(v);at=i}});a.ok(m<=.96,n);const h=x.findIndex(v=>Math.abs(v)>m*.2);a.ok(h/48<3,n+' 0.003초 안에 울리기 시작 '+h/48);a.ok(Math.abs(x[x.length-1])<.01);}
});

/* 소리 지연 */
function transport(o){
  const timers=[];const param=()=>({value:1,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
  const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),Q:param(),playbackRate:param(),start(){},stop(){}});
  const ctx={state:'running',currentTime:0,sampleRate:8000,baseLatency:o.base,outputLatency:o.out,destination:{},resume:()=>Promise.resolve(),suspend:()=>Promise.resolve(),createGain:node,createBufferSource:node,createOscillator:node,createBiquadFilter:node,createWaveShaper:node,createBuffer:(c,n)=>({getChannelData:()=>new Float32Array(n)})};
  const win={AudioContext:function(){return ctx}};
  const c=vm.createContext({window:win,setInterval:f=>{timers.push(f);return 1},clearInterval(){},setTimeout(){},Promise,Math,Number,Float32Array});
  vm.runInContext(read('js/audio.js'),c);
  const t=win.GEM_AUDIO.createTransport({id:'x',bpm:120,durationSec:60,audioBuffer:{}},{autoLatency:o.auto,offsetMs:o.offset||0,onended(){}});
  return {ctx,t,run(sec){const n=Math.round(sec/.025);for(let i=0;i<n;i++){ctx.currentTime+=.025;timers.forEach(f=>f());}}};
}
test('스피커 지연을 알려 주는 기기에서는 노트 시계가 귀에 들리는 때에 맞고, 직접 맞춘 기기에서는 그대로다',async()=>{
  const x=transport({auto:true,out:.08});await x.t.play(0);x.run(.6);
  a.ok(Math.abs(x.t.time()-(x.ctx.currentTime-.1-.08))<1e-6);a.equal(x.t.latencyMs(),80);
  const y=transport({auto:false,out:.08,offset:40});await y.t.play(0);y.run(.6);a.ok(Math.abs(y.t.time()-(y.ctx.currentTime-.1-.04))<1e-6);a.equal(y.t.latencyMs(),0);
  const z=transport({auto:true,base:.02});await z.t.play(0);z.run(.6);a.equal(z.t.latencyMs(),20,'outputLatency가 없으면 baseLatency');
  const v=transport({auto:true,out:5});await v.t.play(0);v.run(.6);a.ok(v.t.latencyMs()<=300,'이상한 값은 막는다');
});
test('치는 중에 지연 값이 바뀌어도 노트 시계는 뒤로 가거나 튀지 않는다',async()=>{
  const x=transport({auto:true,out:.04});await x.t.play(0);x.run(2);let p=x.t.time();x.ctx.outputLatency=.16;
  for(let i=0;i<400;i++){x.run(.025);const n=x.t.time();a.ok(n-p>.0245&&n-p<.0255,String(n-p));p=n;}
});
test('오프셋 0은 자동으로 보이고, 직접 맞춘 값이 있으면 그 값만 쓴다',()=>{
  const h=load({storage:{[KEY]:JSON.stringify({settings:{offsetMs:0},best:{}})}});h.app.showScreen('lobby');a.equal(h.$('#quick-offset-val').textContent,'자동');
  const g=load({storage:{[KEY]:JSON.stringify({settings:{offsetMs:35},best:{}})}});g.app.showScreen('lobby');a.equal(g.$('#quick-offset-val').textContent,'+35ms');
  a.match(read('js/game.js'),/autoLatency: effectiveOffset\(\) === 0/);
});

/* 기록 */
test('새 채보의 기록은 새 칸에 쌓이고, 옛 채보 기록은 지우거나 고치지 않고 「이전 채보」로 보여 준다',()=>{
  const old={'first-train-a|4B|NORMAL|pair1':{score:985000,rate:98.5,rank:'S',playCount:7},'first-train-a|4B|NORMAL':{score:700000,rate:70,rank:'C',playCount:2},'first-train-a|4B|NORMAL|pair1|c2':{score:990000,rate:98.9,rank:'S',playCount:1},'first-train-a|4B|NORMAL|pair1|c3':{score:991000,rate:99.1,rank:'S',playCount:2}};
  const c={best:JSON.parse(JSON.stringify(old)),findSong:()=>C.getSong('first-train-a'),CHARTS:C};vm.createContext(c);
  const g=read('js/game.js'),f=g.indexOf('  function legacyBestKey('),l=g.indexOf('\n  }',g.indexOf('  function getBest('))+4;vm.runInContext(g.slice(f,l),c);
  const k=c.bestKey('first-train-a','4B','NORMAL');a.equal(k,'first-train-a|4B|NORMAL|pair1|c4');
  const b=c.getBest('first-train-a','4B','NORMAL');a.equal(b.rate,99.1);a.equal(b.previousRules,true);a.equal(b.playCount,12);
  c.best[k]={score:992000,rate:99.2,rank:'S',playCount:1};const n=c.getBest('first-train-a','4B','NORMAL');a.equal(n.rate,99.2);a.ok(!n.previousRules);a.equal(n.playCount,13);
  for(const q of Object.keys(old))a.deepEqual(c.best[q],old[q]);
});

/* 전체화면 */
function fakeDoc(o={}){
  const on={};const d={fullscreenElement:null,fullscreenEnabled:o.enabled,documentElement:{},addEventListener:(n,f)=>{(on[n]=on[n]||[]).push(f)},fire:n=>(on[n]||[]).forEach(f=>f())};
  if(!o.none)d.documentElement.requestFullscreen=function(){if(o.reject)return Promise.reject(Error('no'));d.fullscreenElement=this;d.fire('fullscreenchange');return Promise.resolve()};
  d.exitFullscreen=()=>{d.fullscreenElement=null;d.fire('fullscreenchange');return Promise.resolve()};return d;
}
function fakeBtn(){const l={textContent:''},at={};return {l,at,setAttribute:(k,v)=>{at[k]=v},querySelector:()=>l,addEventListener(n,f){this.click=f}}}
test('전체화면 버튼은 켜고 끄며, 세 자리의 글자가 함께 바뀐다',async()=>{
  const d=fakeDoc(),b=[fakeBtn(),fakeBtn(),fakeBtn()],say=[];F.create(d,b,m=>say.push(m));
  a.equal(b[0].l.textContent,'전체화면');await b[1].click();a.ok(d.fullscreenElement===d.documentElement);for(const x of b){a.equal(x.l.textContent,'전체화면 종료');a.equal(x.at['aria-pressed'],'true')}
  await b[2].click();a.equal(d.fullscreenElement,null);a.equal(b[0].l.textContent,'전체화면');a.deepEqual(say,[]);
  d.fullscreenElement={};d.fire('fullscreenchange');a.equal(b[0].l.textContent,'전체화면 종료','Esc나 뒤로 가기로 바뀌어도 맞는다');
});
test('전체화면이 안 되는 기기(아이폰 등)에서는 멈추지 않고 까닭을 한 줄로 알려 준다',async()=>{
  for(const o of [{none:true},{enabled:false},{reject:true}]){const d=fakeDoc(o),b=[fakeBtn()],say=[];F.create(d,b,m=>say.push(m));await b[0].click();a.equal(say.length,1);a.equal(b[0].l.textContent,'전체화면');}
});
test('전체화면 버튼은 시작 화면·곡 선택·일시정지에 있고, 노트 판 크기가 바뀌면 판정선을 다시 잰다',()=>{
  const h=read('index.html');for(const k of ['full-title','full-lobby','full-pause'])a.match(h,new RegExp('data-testid="'+k+'"'));
  a.ok(h.indexOf('js/fullscreen.js')<h.indexOf('js/game.js')&&h.indexOf('js/fullscreen.js')>0);
  a.match(read('js/game.js'),/new ResizeObserver\(function \(\) \{\s*if \(screenName !== 'play'\) return;[\s\S]{0,260}resizeGear\(\);/);
  a.doesNotMatch(read('js/fullscreen.js'),/transport|currentTime|pause/);
});
