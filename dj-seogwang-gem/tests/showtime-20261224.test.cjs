/* 13번 2026-12-24 손맛·무대 쇼·가사·샘플곡 정리 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8');
const K=require('../js/keysound.js'), S=require('../js/showtime.js'), G=require('../js/lyrics.js');
const {load,fnSrc}=require('./upgrade-20261222.test.cjs');
const ALBUM=['first-greeting-b','first-train-a','one-kind-word-b','smokefree-a','today-cup-smile','first-travel','chef-rap','dream-checkpoint'];
const KEY='dj_seogwang_gem_v1';

function catalog(){
  const c=vm.createContext({window:{}});
  for(const id of ALBUM)vm.runInContext(read('songs/'+id+'.js'),c);
  vm.runInContext(read('js/charts.js'),c);return c.window.GEM_CHARTS;
}
/* 한 주파수의 세기 */
function tone(w,sr,hz){let re=0,im=0;for(let i=0;i<w.length;i++){const p=2*Math.PI*hz*i/sr;re+=w[i]*Math.cos(p);im+=w[i]*Math.sin(p)}return Math.hypot(re,im)/w.length;}
const best=(w,sr,lo,hi,step)=>{let m=0;for(let f=lo;f<=hi;f+=step)m=Math.max(m,tone(w,sr,f));return m;};

/* 높은 소리(1.5kHz 위)의 몫 */
function bright(w,sr){let p=0,q=0,y=0,x1=0;const c=Math.exp(-2*Math.PI*1500/sr);for(const x of w){y=c*(y+x-x1);x1=x;p+=y*y;q+=x*x}return p/q;}
test('타건음은 모두 짧고 누른 자리에서 바로 난다. 청축은 또렷하게 높고 디딤돌축은 둥글고 낮다',()=>{
  const sr=48000,avg={blue:[],stone:[]};
  for(const name of K.NAMES){
    const w=K.render(name,sr);a.ok(w&&w.length,name);
    let peak=0;for(const x of w){a.ok(Number.isFinite(x),name);peak=Math.max(peak,Math.abs(x));}
    a.ok(peak>.05&&peak<=1,name+' 최고 '+peak.toFixed(2));
    if(/\.press\./.test(name)){
      a.ok(w.length/sr<=.15,name+' 길이');
      let early=0;for(let i=0;i<sr*.004;i++)early=Math.max(early,Math.abs(w[i]));a.ok(early>peak*.5,name+' 0.004초 안에 소리가 남');
      const rms=(x,y)=>{let v=0;const i0=Math.round(x*sr),i1=Math.round(y*sr);for(let i=i0;i<i1;i++)v+=w[i]*w[i];return Math.sqrt(v/(i1-i0))};
      if(/^blue/.test(name))a.ok(rms(.0085,.0145)>rms(.006,.0085)*1.2,name+' 딸깍 뒤에 바닥 닿는 소리');else a.ok(rms(.009,.015)>rms(.0062,.0085)*1.1&&rms(.021,.027)>rms(.0165,.0188)*1.4,name+' 오-도-독 세 알갱이');avg[name.split('.')[0]].push(bright(w,sr));
    }
  }
  const mean=x=>x.reduce((p,q)=>p+q)/x.length;a.ok(mean(avg.blue)>.5,'청축 '+mean(avg.blue));a.ok(mean(avg.stone)<.25,'디딤돌축 '+mean(avg.stone));
});
test('칸·판정마다 소리가 정해져 있고 모르는 값에도 멈추지 않는다',()=>{
  const names=new Set(K.NAMES);
  for(const set of [...K.SETS,'없는축',undefined])for(const laneCount of [4,5,6])for(let lane=0;lane<laneCount;lane++)for(const value of [100,90,60,50,10,0,undefined])for(const kind of [undefined,'up','side','sideUp','holdEnd']){
    const p=K.pick({kind,lane,laneCount,value},set);if(!p.name){a.ok(p.gain===0&&/^(up|sideUp)$/.test(kind));continue}for(let t=0;t<Math.max(1,p.takes);t++)a.ok(names.has(p.name+'.'+t),p.name);
  }
  const g=v=>K.pick({lane:0,laneCount:4,value:v},'blue');a.ok(g(100).gain>g(90).gain);a.ok(g(50).gain>g(0).gain);
});
function fakeAudio(){
  const log=[];const node=()=>({connect(){},gain:{value:1,setTargetAtTime(){}}});
  return {log,ctx:{sampleRate:8000,currentTime:0,createBuffer:(c,n)=>({length:n,data:new Float32Array(n),getChannelData(){return this.data}}),createBufferSource:()=>({playbackRate:{value:1},connect(){},start(){log.push(this)},stop(){}}),createGain:node}};
}
test('연타해도 같은 소리가 연달아 나오지 않고 칠 때마다 높이가 조금씩 다르다',()=>{
  const {ctx,log}=fakeAudio(),p=K.createPlayer(ctx,{});let prev=null;const rates=new Set();
  for(let i=0;i<40;i++){ctx.currentTime+=.12;const n=p.play({lane:1,laneCount:4,value:100});a.notEqual(n,prev);prev=n;const r=log[log.length-1].playbackRate.value;a.ok(r>=.97&&r<=1.03);rates.add(r);}
  a.ok(rates.size>30);
  p.setKind('stone');a.match(p.play({lane:1,laneCount:4,value:100}),/^stone\./);p.setKind('모름');a.match(p.play({lane:1,laneCount:4,value:100}),/^stone\./);
});
test('소리 만들기는 나눠서 하고, 덜 만들었을 때 눌러도 그 자리에서 난다',()=>{
  const {ctx,log}=fakeAudio();let made=0;const cb=ctx.createBuffer;ctx.createBuffer=(...x)=>{made++;return cb(...x)};
  const p=K.createPlayer(ctx,{});p.warm();a.equal(made,1,'처음에는 하나만');
  a.ok(p.play({lane:1,laneCount:4,value:100}));a.equal(log.length,1);
});
test('타건음은 판정을 바꾸지 않는 소리일 뿐이고 옛 삑 소리는 쓰지 않는다',()=>{
  const js=read('js/game.js');
  a.doesNotMatch(js,/playSfx\('(tick|hit100|hitGood)'/);
  for(const f of ['pressLane','pressSide','releaseKey'])a.match(fnSrc(f),/keySound\(/,f);
});
test('타격음은 드럼이 기본이고, 없어진 노래 소리와 기본 소리를 쓰던 기기도 드럼으로 넘어간다',()=>{
  a.match(read('index.html'),/<select id="set-keyswitch"[^>]*>\s*<option value="drum">[^<]*드럼[^<]*<\/option>\s*<option value="blue">[^<]*청축[^<]*<\/option>\s*<option value="stone">[^<]*디딤돌축[^<]*<\/option>\s*<\/select>/);
  for(const [v,want] of [['stone','stone'],['blue','blue'],['song','drum'],['basic','drum'],['x','drum'],[undefined,'drum']]){
    const h=load({storage:{[KEY]:JSON.stringify({settings:{keySwitch:v},best:{}})}});
    a.equal(h.$('#set-keyswitch').value,want);
  }
});

test('노래는 원곡 그대로 흐른다: 노래에서 꺼낸 타격음의 코드와 파일이 남아 있지 않다',()=>{
  for(const f of ['js/game.js','js/audio.js','index.html'])a.doesNotMatch(read(f),/songkeys|SongKeys|keys-data|\.keys\.mp3|keyBuffer/i,f);
  a.deepEqual(fs.readdirSync(path.join(root,'songs')).filter(f=>/keys/.test(f)),[]);
});

test('빛은 어떤 빠르기의 곡에서도 1초에 두 번 반보다 빨리 맥동하지 않는다',()=>{
  for(let bpm=60;bpm<=240;bpm+=1)a.ok(bpm/60/S.pulseStride(bpm)<=2.5+1e-9,'bpm '+bpm);
  a.ok(S.MAX_PULSE_HZ<=2.5);
});
test('여덟 곡 모두 하이라이트 구간이 있고 곡 길이 안에서 겹치지 않는다',()=>{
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

function lyricCatalog(){const c=vm.createContext({window:{}});vm.runInContext(read('js/bga-scenes.js')+'\n'+read('js/lyrics-data.js'),c);return c.window;}
const COUNT={'first-greeting-b':33,'one-kind-word-b':28,'smokefree-a':35,'today-cup-smile':35,'first-travel':38,'dream-checkpoint':57,'chef-rap':43};
test('가사는 일곱 곡에 있고 때는 곡 안에서 차례대로다. 연주곡은 비어 있다',()=>{
  const {GEM_LYRICS:L,GEM_BGA_SCENES:scenes}=lyricCatalog(),C=catalog();
  a.deepEqual(Object.keys(L).sort(),Object.keys(COUNT).sort());
  for(const id of Object.keys(L)){
    const lines=scenes[id].lyrics;a.equal(lines.length,COUNT[id],id);
    let end=0;for(const l of lines){a.ok(l.start>=end&&l.end-l.start>.8&&l.end<C.getSong(id).durationSec+1,id+' '+l.text);end=l.end;
      a.equal(l.words.length,l.text.split(' ').length,l.text);for(let i=1;i<l.words.length;i++)a.ok(l.words[i]>=l.words[i-1],l.text);
      a.ok(l.words[l.words.length-1]<l.end,l.text);for(const k of l.keys)a.ok(k>=0&&k<l.words.length,l.text);
      a.doesNotMatch(l.text,/[()*#]|연주|후렴|코러스|인트로|아웃트로/);}
  }
  a.equal(scenes['first-train-a'].lyrics.length,0);a.equal(scenes['first-train-a'].lyricsVerified,false);
});
test('가사 움직임: 곡마다 여러 방식을 돌려 쓰고 바로 앞줄과 같은 나타나기·사라지기는 없다',()=>{
  const {GEM_BGA_SCENES:scenes}=lyricCatalog();
  for(const id of Object.keys(COUNT)){
    const p=G.plan(scenes[id].lyrics),e=new Set(p.map(x=>x.enter)),v=new Set(p.map(x=>x.leave));
    a.ok(e.size>=8,id+' 나타나기 '+e.size);a.ok(v.size>=6,id+' 사라지기 '+v.size);
    for(let i=1;i<p.length;i++){a.notEqual(p[i].enter,p[i-1].enter,id+' '+i);a.notEqual(p[i].leave,p[i-1].leave,id+' '+i);}
    a.deepEqual(G.plan(scenes[id].lyrics),p,'같은 곡은 늘 같은 순서');
  }
});
test('가사 글자는 다 나타난 뒤 기어 위쪽 자리 안에 머물고, 큰 낱말은 실제로 더 크다',()=>{
  const {GEM_BGA_SCENES:scenes}=lyricCatalog(),m=(c,s)=>s*(/[가-힣]/.test(c)?.92:.55);
  for(const [W,H] of [[330,480],[366,637],[420,820]])for(const id of Object.keys(COUNT)){
    const ls=scenes[id].lyrics,p=G.plan(ls);
    ls.forEach((l,i)=>{const g=G.arrange(l,p[i],W,H,m),end=Math.max(...g.map(x=>x.t))+1;
      let big=0,small=0;for(const x of g){const o=G.pose(x,p[i],end,null,W,g.length,scenes[id].bpm,true);
        a.ok(o.x>0&&o.x<W,l.text+' x '+o.x);a.ok(o.y>0&&o.y<H*.4,l.text+' y '+o.y/H);a.ok(o.a>.99&&o.k<1.1);
        if(x.key)big=Math.max(big,x.s);else small=Math.max(small,x.s);}
      if(big&&small)a.ok(big>small*1.1,l.text);
      for(const x of g)a.ok(G.pose(x,p[i],end+G.OUT,end,W,g.length,120,true).a<1e-6,'사라짐');
    });
  }
  for(let bpm=60;bpm<=240;bpm++){let n=0,up=false;for(let t=0;t<10;t+=.01){const v=G.pulseAt(t,bpm)>.5;if(v&&!up)n++;up=v}a.ok(n<=26,'박자 뜀 '+bpm);}
});
test('가사 무대: 움직임 줄이기에서는 가만히 바뀌고, 멈추거나 되감아도 안전하다',()=>{
  const mk=()=>{const x=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='measureText'?(c=>({width:90})):()=>{},set:(t,k,v)=>{t[k]=v;return true}});return{hidden:true,width:0,height:0,getContext:()=>x,getBoundingClientRect:()=>({width:366,height:268})}};
  const host=mk(),st=G.create(host,{createElement:mk});
  const lines=[{start:10,end:13,text:'먼저 웃고',section:'chorus',words:[10.1,10.9],keys:[1]},{start:13,end:15,text:'(아)',section:'chorus',words:[13.1],keys:[],ad:true}],song={lyrics:lines,bpm:150};
  st.show(lines[0],10,false,song);a.equal(host.hidden,false);a.equal(st.state().text,'먼저 웃고');
  st.show(lines[1],13,false,song);a.equal(st.state().text,'(아)');st.show(null,15,false,song);st.show(null,16,false,song);st.show(null,16.1,false,song);a.equal(host.hidden,true);
  st.show(lines[0],10.5,true,song);a.equal(st.state().text,'먼저 웃고');st.show(lines[0],10.5,true,song);
  st.show(lines[0],2,false,song);st.clear();a.equal(host.hidden,true);a.equal(st.state().text,'');
});

test('수록곡은 앨범곡 8곡뿐이고 샘플곡은 화면·그림 어디에도 없다',()=>{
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
test('빠르게 이어 칠 때만 번쩍임이 약해지고, 띄엄띄엄 치거나 쉬면 원래 세기다',()=>{
  const c=vm.createContext({Math});
  vm.runInContext(read('js/game.js').match(/var HIT_CALM_MIN[^\n]*/)[0]+fnSrc('calmHit')+fnSrc('calmNow'),c);
  const mk=()=>({rush:0,at:-1e9,calm:1}),run=(gap,st=mk())=>{const v=[];for(let i=0;i<30;i++)v.push(c.calmHit(st,i*gap));return v;};
  const st=mk(),slow=run(1.2),mid=run(.4),fast=run(.12,st);
  a.equal(fast[0],1,'첫 타격은 원래 세기');a.ok(Math.min(...slow)>.95);
  a.ok(mid.at(-1)<slow.at(-1)&&fast.at(-1)<mid.at(-1));a.ok(fast.every(x=>x>=c.HIT_CALM_MIN&&x<=1)&&c.HIT_CALM_MIN>=.25,'사라지지는 않는다');
  a.equal(c.calmNow(st,29*.12),fast.at(-1));a.equal(c.calmNow(st,29*.12+1.01),1);a.equal(c.calmNow(undefined,5),1);
  const two=mk();a.equal(c.calmHit(two,5),c.calmHit(two,5.01),'동시치기는 같은 세기');
});
