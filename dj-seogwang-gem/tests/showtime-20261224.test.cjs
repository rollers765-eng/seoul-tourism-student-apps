/* 13번 2026-12-24 손맛·무대 쇼·가사·샘플곡 정리 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8');
const K=require('../js/keysound.js'), S=require('../js/showtime.js'), G=require('../js/lyrics.js');
const {load,fnSrc}=require('./upgrade-20261222.test.cjs');
const ALBUM=['first-greeting-b','first-train-a','one-kind-word-b','smokefree-a','today-cup-smile','first-travel'];
const KEY='dj_seogwang_gem_v1';

function catalog(){
  const c=vm.createContext({window:{}});
  for(const id of ALBUM)vm.runInContext(read('songs/'+id+'.js'),c);
  vm.runInContext(read('js/charts.js'),c);return c.window.GEM_CHARTS;
}
/* 한 주파수의 세기 */
function tone(w,sr,hz){let re=0,im=0;for(let i=0;i<w.length;i++){const p=2*Math.PI*hz*i/sr;re+=w[i]*Math.cos(p);im+=w[i]*Math.sin(p)}return Math.hypot(re,im)/w.length;}
const best=(w,sr,lo,hi,step)=>{let m=0;for(let f=lo;f<=hi;f+=step)m=Math.max(m,tone(w,sr,f));return m;};

test('타격음은 모두 짧은 중저음 북소리이고, 저음이 안 나는 휴대폰에서도 들릴 울림이 있다',()=>{
  const sr=24000;
  for(const name of K.NAMES){
    const w=K.render(name,sr);a.ok(w&&w.length,name);
    let peak=0;for(const x of w){a.ok(Number.isFinite(x),name);peak=Math.max(peak,Math.abs(x));}
    a.ok(peak>.05&&peak<=1,name+' 최고 '+peak.toFixed(2));
    if(/^max\d/.test(name)){
      a.ok(w.length/sr<=.4,name+' 길이');
      const low=best(w,sr,70,240,5),phone=best(w,sr,250,900,10),high=best(w,sr,1200,4000,40);
      a.ok(low>high*3,name+' 중저음이 높은 삑 소리보다 훨씬 크다');a.ok(phone>high,name+' 휴대폰 대역 울림');
      /* 누르자마자 난다: 앞 12ms 안에 최고의 절반을 넘는다 */
      let early=0;for(let i=0;i<sr*.012;i++)early=Math.max(early,Math.abs(w[i]));a.ok(early>peak*.5,name+' 바로 소리가 남');
    }
  }
});
test('레인·판정마다 북소리가 정해져 있고 모르는 값에도 멈추지 않는다',()=>{
  const names=new Set(K.NAMES);
  for(const lanes of [4,5,6])for(let lane=0;lane<lanes;lane++)for(const tier of ['max100','max90','max50','max10','break',undefined])
    a.ok(names.has(K.nameFor({kind:'tap',lane,lanes,laneCount:lanes,tier})),lane+'/'+lanes+' '+tier);
});
test('소리 만들기는 나눠서 하고, 덜 만들었을 때 눌러도 그 자리에서 난다',()=>{
  const made=[];let started=0;
  const node=()=>({connect(){},gain:{value:1,setTargetAtTime(){}}});
  const ctx={sampleRate:8000,currentTime:0,createBuffer:(c,n)=>{made.push(n);return{length:n,getChannelData:()=>new Float32Array(n)}},createBufferSource:()=>({connect(){},start(){started++},stop(){}}),createGain:node};
  const p=K.createPlayer(ctx,{});p.warm();a.equal(made.length,1,'처음에는 하나만');
  a.ok(p.play({kind:'tap',lane:1,lanes:4,laneCount:4,tier:'max100'}));a.equal(started,1);
});
test('타격음은 판정을 바꾸지 않는 소리일 뿐이고 옛 삑 소리는 쓰지 않는다',()=>{
  const js=read('js/game.js');
  a.doesNotMatch(js,/playSfx\('(tick|hit100|hitGood)'/);
  for(const f of ['pressLane','pressSide'])a.match(fnSrc(f),/keySound\(/,f);
});

test('빛은 어떤 빠르기의 곡에서도 1초에 두 번 반보다 빨리 맥동하지 않는다',()=>{
  for(let bpm=60;bpm<=240;bpm+=1)a.ok(bpm/60/S.pulseStride(bpm)<=2.5+1e-9,'bpm '+bpm);
  a.ok(S.MAX_PULSE_HZ<=2.5);
});
test('여섯 곡 모두 하이라이트 구간이 있고 곡 길이 안에서 겹치지 않는다',()=>{
  const C=catalog();
  a.deepEqual(Object.keys(S.HIGHLIGHTS).sort(),[...ALBUM].sort());
  for(const id of ALBUM){
    let end=0;for(const [s,e] of S.HIGHLIGHTS[id]){a.ok(s>end&&e-s>10&&e<C.getSong(id).durationSec,id);end=e;
      a.ok(S.highlightAt(id,(s+e)/2)>.99);}
    a.equal(S.highlightAt(id,5),0);
  }
  a.equal(S.highlightAt('custom',50),0);
});
test('조명·레이저·불꽃 조합은 36가지가 차례로 나온다',()=>{
  const u=new Set();for(let i=0;i<36;i++){const p=S.program(7,i);u.add([p.light,p.laser,p.spark].join())}
  a.equal(u.size,36);a.equal(S.OPENERS.length,5);
});
function stage(){
  const calls={n:0};
  const grad={addColorStop(){}},ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:/Gradient$/.test(k)?()=>grad:(()=>{calls.n++}),set:(t,k,v)=>{t[k]=v;return true}});
  const canvas={hidden:true,width:0,height:0,style:{},getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:390,height:844}),clientWidth:390,clientHeight:844,parentNode:null};
  return {canvas,calls};
}
test('무대 쇼: FEVER와 하이라이트에서 켜지고, 끄기·멈춤·움직임 줄이기를 지킨다',()=>{
  const save=globalThis.document;
  globalThis.document={createElement:()=>stage().canvas};
  try{
    const {canvas}=stage();let t=5;const e=S.create(canvas,()=>({x:60,y:80,w:270,h:560}));
    const run=(sec,w0)=>{for(let i=0;i<sec*30;i++){t+=1/30;e.tick(w0+i/30)}};
    e.configure({on:true,reduced:false});e.start({id:'smokefree-a',bpm:173},()=>t);
    run(2,0);a.equal(e.state().active,false,'평소에는 꺼져 있다');
    e.fever(3);run(2,10);a.equal(e.state().active,true);a.ok(e.state().parts>0);
    e.fever(1);run(8,20);a.equal(e.state().active,false,'FEVER가 끝나면 사라진다');
    t=45;run(2,40);a.equal(e.state().active,true,'후렴에서는 FEVER가 아니어도 켜진다');
    const n=e.state().level;e.pause();e.tick(60);a.equal(e.state().level,n);e.resume();
    e.configure({on:true,reduced:true});run(1,70);a.equal(e.state().parts,0,'움직임 줄이기에서는 날리는 것이 없다');
    e.configure({on:false});run(1,80);a.equal(e.state().active,false);
    e.stop();a.equal(e.state().active,false);
  }finally{globalThis.document=save;}
});
test('느린 기기에서는 스스로 가벼운 쇼로 바꾼다',()=>{
  const save=globalThis.document;globalThis.document={createElement:()=>stage().canvas};
  try{const {canvas}=stage();let t=45;const e=S.create(canvas,()=>null);e.configure({on:true});e.start({id:'smokefree-a',bpm:173},()=>t);
    for(let i=0;i<40;i++){t+=.08;e.tick(i*.08)}a.equal(e.state().low,true);}finally{globalThis.document=save;}
});

/* MP3 안에 든 가사 글(USLT)을 읽는다 */
function tagLyrics(id){
  const b=fs.readFileSync(path.join(root,'songs/'+id+'.mp3')),i=b.subarray(0,20000).indexOf('USLT');if(i<0)return null;
  const n=b.readUInt32BE(i+4);let t=b.subarray(i+10+4,i+10+n);const enc=b[i+10];
  if(enc!==1)return t.toString('utf8');
  t=t.toString('utf16le').replace(/\uFEFF/g,'');return t.slice(t.indexOf('\0')+1);
}
const norm=s=>s.normalize('NFC').replace(/[\s\0]+/g,' ').trim();
test('화면의 가사는 음원에 든 가사 글과 한 글자도 다르지 않고, 때는 곡 안에서 차례대로다',()=>{
  const c=vm.createContext({window:{}});
  vm.runInContext(read('js/bga-scenes.js')+'\n'+read('js/lyrics-data.js'),c);
  const L=c.window.GEM_LYRICS,scenes=c.window.GEM_BGA_SCENES,C=catalog();
  a.deepEqual(Object.keys(L).sort(),['first-greeting-b','first-travel','one-kind-word-b','smokefree-a']);
  for(const id of Object.keys(L)){
    const want=tagLyrics(id).split('\n').map(norm).filter((l,i)=>l&&!/^\[.*\]$/.test(l)&&i>0);
    const lines=scenes[id].lyrics;
    a.deepEqual(Array.from(lines,l=>norm(l.text)),want,id);
    let end=0;for(const l of lines){a.ok(l.start>=end&&l.end-l.start>.5&&l.end<C.getSong(id).durationSec+1,id+' '+l.text);end=l.end;
      a.equal(l.words.length,l.text.split(' ').length,l.text);for(let i=1;i<l.words.length;i++)a.ok(l.words[i]>=l.words[i-1],l.text);}
  }
  for(const id of ['first-train-a','today-cup-smile']){a.equal(scenes[id].lyrics.length,0);a.equal(scenes[id].lyricsVerified,false);}
});
test('가사는 구간마다 다르게 움직이고, 움직임 줄이기에서는 가만히 바뀐다',()=>{
  const kinds=new Set(['intro','verse','pre','chorus','rap'].map(section=>G.styleOf({section})));a.equal(kinds.size,5);
  const mk=()=>{const n={children:[],className:'',style:{},textContent:'',hidden:false,classList:{add(){},remove(){},toggle(){}},appendChild(c){n.children.push(c);c.parentNode=n},removeChild(c){n.children=n.children.filter(x=>x!==c);c.parentNode=null}};return n;};
  const doc={createElement:mk,createTextNode:t=>({text:t})},host=mk(),st=G.create(host,doc);
  const line={start:10,end:13,text:'먼저 웃고',section:'chorus',words:[10.1,10.9]};
  st.show(line,10,false);a.match(host.children[0].className,/lyric-pop/);a.equal(host.hidden,false);
  st.show(null,13,true);a.equal(host.hidden,true);
  st.show(line,10,true);a.match(host.children[0].className,/lyric-still/);
  st.clear();a.equal(host.children.length,0);
});

test('수록곡은 앨범곡 6곡뿐이고 샘플곡은 화면·그림 어디에도 없다',()=>{
  a.deepEqual(Array.from(catalog().SONGS,s=>s.id).sort(),[...ALBUM].sort());
  for(const f of ['index.html','js/charts.js','js/bga-scenes.js','js/bga.js','js/album-select.js','js/game.js'])a.doesNotMatch(read(f),/gem-signal|prism-rush|neon-cathedral|PRISM RUSH|NEON CATHEDRAL/i,f);
  for(const f of ['gem-signal','prism-rush','neon-cathedral'])a.equal(fs.existsSync(path.join(root,'art',f+'.svg')),false);
});
test('뺀 샘플곡의 옛 기록은 지우지 않고 저장소에 그대로 둔다',()=>{
  const old={'gem-signal|4B|NORMAL':{score:990000,rate:99,rank:'S',playCount:12},'neon-cathedral|6B|HARD|pair1':{score:800000,rate:80,rank:'B',playCount:2}};
  const h=load({storage:{[KEY]:JSON.stringify({best:old})}});
  h.$('#btn-mute').listeners.click[0]();
  const best=JSON.parse(h.storage.get(KEY)).best;
  for(const k in old)for(const f in old[k])a.equal(best[k][f],old[k][f],k+' '+f);
});
