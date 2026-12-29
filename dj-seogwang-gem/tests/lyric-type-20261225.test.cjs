/* 13번 2026-12-25 가사 타이포그래피: 곡마다 다른 판, 노트보다 어두운 글자 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8'), T=require('../js/lyric-type.js'), L=require('../js/lyrics.js');
const c=vm.createContext({window:{}});vm.runInContext(read('js/bga-scenes.js')+'\n'+read('js/lyrics-data.js'),c);const scenes=c.window.GEM_BGA_SCENES, IDS=Object.keys(c.window.GEM_LYRICS);
const M=(ch,f)=>/[가-힣]/.test(ch)?(f==='big'?.95:.9):/[,.!?]/.test(ch)?.32:.58, SIZES=[[330,480],[366,637],[338,428],[420,820]];
const text=(gs,n)=>{const w=Array.from({length:n},()=>[]);gs.filter(g=>!g.echo).forEach(g=>w[g.word][g.ci]=g.ch);return w.map(x=>x.join('')).join(' ');};

test('가사 글자는 한 자도 빠지거나 바뀌지 않고, 때는 낱말마다 그대로다',()=>{
  for(const id of IDS){const ls=scenes[id].lyrics,p=T.plan(ls,id);ls.forEach((l,i)=>{const r=T.arrange(l,p[i],id,366,637,M);
    a.equal(text(r.glyphs,l.text.split(' ').length),l.text,id+' '+p[i].layout);
    for(const g of r.glyphs){const at=l.words[g.word]-T.LEAD;a.ok(g.t>=at-1e-9&&g.t<at+.45,l.text);}});}
});
test('곡마다 글자체와 색이 다르고, 한 곡에 배치가 아홉 가지 넘게 나오며, 이어지는 두 줄은 배치도 나타나기도 다르다',()=>{
  const seen=new Set();for(const id of IDS){const p=T.plan(scenes[id].lyrics,id),lay=new Set(p.map(x=>x.layout));a.ok(lay.size>=9,id+' '+[...lay]);a.ok(new Set(p.map(x=>x.enter)).size>=5);
    for(let i=1;i<p.length;i++){a.ok(p[i].layout!==p[i-1].layout||p[i].layout==='aside',id+' '+i+' '+p[i].layout);a.notEqual(p[i].enter,p[i-1].enter,id+' '+i);}
    a.deepEqual(T.plan(scenes[id].lyrics,id),p,'같은 곡은 늘 같은 순서');seen.add(JSON.stringify(T.BOOK[id].hue));lay.forEach(x=>seen.add(x));
    const v=new Set(p.filter((_,i)=>scenes[id].lyrics[i].section==='verse'||scenes[id].lyrics[i].section==='rap').map(x=>x.layout)),ch=new Set(p.filter((_,i)=>scenes[id].lyrics[i].section==='chorus').map(x=>x.layout));a.ok([...ch].filter(x=>!v.has(x)).length>=3,id+' 후렴에만 나오는 배치');}
  a.ok(seen.size>=IDS.length+16);
});
test('모든 줄이 여러 휴대폰 크기에서 가사 자리 안에 있고, 세로쓰기 말고는 낱말이 줄 사이에서 끊기지 않는다',()=>{
  for(const [W,H] of SIZES)for(const id of IDS){const ls=scenes[id].lyrics,p=T.plan(ls,id);ls.forEach((l,i)=>{const r=T.arrange(l,p[i],id,W,H,M),by={};
    for(const g of r.glyphs){a.ok(Number.isFinite(g.x+g.y+g.s+g.rot)&&g.s>7,l.text+' '+p[i].layout+' '+g.s);a.ok(g.x>0&&g.x<W&&g.y>0&&g.y<H*.45,l.text+' '+p[i].layout+' '+g.x+','+g.y/H);if(!g.echo)(by[g.word]=by[g.word]||[]).push(g);}
    if(!/columns|badge|wave|smile|slant|aside/.test(p[i].layout))for(const k in by){const y=by[k].map(g=>g.y);a.ok(Math.max(...y)-Math.min(...y)<by[k][0].s*.8,l.text+' '+p[i].layout);}
    for(const m of r.marks)for(const q of m.p)a.ok(Number.isFinite(q[0]+q[1])&&q[1]>=0&&q[1]<=H*T.SHARE,l.text);});}
});
test('글자 색은 모두 정해 둔 밝기보다 어둡고, 노트 색보다 어두우며, 채도가 낮다',()=>{
  const lane=['#ff4f7b','#ffb23e','#ffe66d','#6df2a5','#47c7ff','#b36bff'].map(T.luminance), mid=lane.slice().sort((x,y)=>x-y)[2]; /* 노트 여섯 색 가운데 넷은 글자보다 밝다 */
  for(const id of IDS.concat('')){const k=T.colorsOf(id);for(const n of Object.keys(k)){const v=T.luminance(k[n]);a.ok(v<=.375&&v<mid,id+n+' '+v);}a.ok(T.luminance(k.main)>.32,'읽을 수 있을 만큼은 밝다');
    for(const n of ['main','sub','mix']){const q=[1,3,5].map(i=>parseInt(k[n].slice(i,i+2),16)),hi=Math.max(...q),lo=Math.min(...q);a.ok((hi-lo)/hi<.5,id+' '+n+' '+k[n]);}}
});
test('노트가 많을수록, 판정선에 가까울수록 글자가 옅어진다',()=>{
  a.equal(L.shyness(0),1);a.equal(L.shyness(2),1);a.ok(L.shyness(5)<L.shyness(3));a.ok(Math.abs(L.shyness(12)-.7)<1e-9);
  a.equal(L.depth(100,600),1);a.ok(L.depth(260,600)<.6);a.equal(L.depth(320,600),0);
  for(let bpm=60;bpm<=240;bpm++){let n=0,up=false;for(let t=0;t<10;t+=.01){const v=L.pulseAt(t,bpm)>.5;if(v&&!up)n++;up=v}a.ok(n<=26,'박자 뜀 '+bpm);}
});
test('곡마다 글꼴 두 개가 있고 그 곡 가사의 모든 글자가 들어 있으며, 한 곡에 60KB를 넘지 않는다. 사용 조건 글도 함께 있다',()=>{
  const cov=JSON.parse(read('tests/fixtures/lyric-fonts.json'));
  for(const id of IDS){let size=0;for(const f of ['big','small']){const has=new Set(cov[id+'-'+f]);for(const l of scenes[id].lyrics)for(const ch of l.text)if(ch!==' ')a.ok(has.has(ch),id+' '+f+' '+ch);
    const b=fs.readFileSync(path.join(root,'fonts',id+'-'+f+'.woff2'));a.equal(b.toString('latin1',0,4),'wOF2');size+=b.length;}a.ok(size<60*1024,id+' '+size);}
  a.match(read('fonts/OFL.txt'),/SIL OPEN FONT LICENSE Version 1\.1/);
});
function fakeStage(notes){let reads=0,erased=0;const mk=()=>{const x=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='measureText'?(()=>({width:90,actualBoundingBoxAscent:80,actualBoundingBoxDescent:5})):k==='createLinearGradient'?()=>({addColorStop(){}}):k==='drawImage'?()=>{if(t.globalCompositeOperation==='destination-out')erased++}:()=>{},set:(t,k,v)=>{t[k]=v;return true}});return{hidden:true,width:0,height:0,getContext:()=>x,getBoundingClientRect:()=>{reads++;return{width:366,height:300}}}};
  const host=mk(),st=L.create(host,{createElement:mk},{notes});return{host,st,reads:()=>reads,erased:()=>erased};}
test('화면 크기는 처음과 크기가 바뀔 때만 읽고, 노트가 있으면 그 자리의 글자를 비운다',()=>{
  let on=[];const f=fakeStage(()=>on),s={id:'first-travel',lyrics:scenes['first-travel'].lyrics,bpm:186},l=s.lyrics[3];
  for(let i=0;i<60;i++)f.st.show(l,l.start+i/60,false,s);a.equal(f.reads(),1);a.equal(f.st.state().quiet,1);const was=f.erased();
  on=Array.from({length:8},(_,i)=>[10,i*30,70,24]);for(let i=60;i<150;i++)f.st.show(l,l.start+i/60,false,s);a.ok(f.erased()>was+90*8*6);a.ok(f.st.state().quiet<.78);a.equal(f.reads(),1);
  f.st.resize();f.st.show(l,l.start+2.6,false,s);a.equal(f.reads(),2);f.st.clear();a.equal(f.host.hidden,true);
});
test('게임이 노트 자리를 가사에 알려 주고, 가사 캔버스는 노트 캔버스 아래에 있다',()=>{
  const g=read('js/game.js'),h=read('index.html');a.match(g,/GEM_LYRIC_STAGE\.create\(\$\('#lyric-canvas'\), document, \{ notes: notesAbove \}\)/);a.doesNotMatch(g,/bgState\.lyricsVisible/);
  a.ok(h.indexOf('js/lyric-type.js')>0&&h.indexOf('js/lyric-type.js')<h.indexOf('js/lyrics.js'));a.ok(h.indexOf('id="lyric-canvas"')>0);
});
