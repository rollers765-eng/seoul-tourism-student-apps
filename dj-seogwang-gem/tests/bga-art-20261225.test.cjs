/* 13번 2026-12-25 곡마다의 배경 장면과 속도 조절 */
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const scenes=require('../js/bga-scenes.js'),A=require('../js/bga-art.js');require('../js/bga-art-cast.js');const S=require('../js/bga-art-songs.js'),P=require('../js/pace.js');
const NEW=['chef-rap','dream-checkpoint','one-kind-word-b','smokefree-a','today-cup-smile','first-travel'];
function ctx(log){return new Proxy({},{get:(o,k)=>k in o?o[k]:/Gradient$/.test(k)?(()=>({addColorStop(x,c){a.ok(x>=0&&x<=1,'색 자리 '+x);a.match(String(c),/^(#[0-9a-f]{3,8}|rgba?\([-\d.,e ]+\)|transparent)$/i)}})):(...v)=>{if(log)log(k,v);for(const n of v)if(typeof n==='number')a.ok(Number.isFinite(n),k+' '+v)},set:(o,k,v)=>{o[k]=v;return true}})}
function engine(){let draws=0;const e=A.create({makeCanvas:()=>({width:0,height:0,getContext:()=>ctx()})});const c=ctx(k=>{if(k==='drawImage')draws++});return {e,c,draws(){const n=draws;draws=0;return n}}}
global.Path2D=globalThis.Path2D||class{};

test('여섯 곡에 그림 장면이 있고 나머지 두 곡은 전부터 있던 그림을 쓴다',()=>{
  const e=A.create({makeCanvas:()=>({getContext:()=>ctx()})});
  for(const id of NEW)a.ok(e.has(scenes[id]),id);a.equal(Object.keys(scenes).length,8);
  for(const id of ['first-greeting-b','first-train-a'])a.ok(!e.has(scenes[id]));
  for(const id of NEW)a.ok(scenes[id].cuts.length>=6,id+' 장면이 여섯 가지 이상');
});
test('모든 장면이 세로와 가로 화면, 네 단계에서 탈 없이 그려지고 붙이는 조각 수가 지나치지 않다',()=>{
  for(const id of NEW)for(const [w,h] of [[507,1097],[1066,1535],[1534,1066]]){const {e,c,draws}=engine(),s=scenes[id];
    for(const lv of [0,1,2,3])s.cuts.forEach((cut,i)=>{for(const f of [.1,.35,.8]){e.frame(c,w,h,s,cut,null,cut.start+(cut.end-cut.start)*f,lv===3,lv);const n=draws();a.ok(n>=3&&n<=(lv?95:130),id+cut.id+' '+lv+'단계 조각 '+n)}});}
});
test('장면은 움직임과 박자로만 살아 있다: 같은 때는 늘 같은 그림, 멈춤에서는 때가 흘러도 그대로',()=>{
  const seen=(e,c,log,s,cut,t,still)=>{log.length=0;e.frame(c,507,1097,s,cut,null,t,still,0);return log.join('|')};
  for(const id of NEW){const log=[],e=A.create({makeCanvas:()=>({getContext:()=>ctx()})}),c=ctx((k,v)=>{if(k==='setTransform')log.push(v.map(x=>+x.toFixed(3)).join())}),s=scenes[id];
    for(const cut of s.cuts){const t=cut.start+1.7,x=seen(e,c,log,s,cut,t,false);a.equal(seen(e,c,log,s,cut,t,false),x);a.notEqual(seen(e,c,log,s,cut,t+.2,false),x,id+cut.id+' 움직인다');
      const still=seen(e,c,log,s,cut,t,true);a.equal(seen(e,c,log,s,cut,t+1.1,true),still,id+cut.id+' 움직임 줄이기');}}
});
test('다음 장면의 조각은 하나씩 미리 만들어지고, 장면이 바뀐 뒤에는 새로 만드는 것이 거의 없다',()=>{
  for(const id of NEW){const {e,c}=engine(),s=scenes[id];
    for(let i=0;i+1<s.cuts.length;i++){let made=e.state().made,turns=0;while(!e.warm(507,1097,s,s.cuts[i+1],1,0)){const now=e.state().made;a.ok(now-made<=1);made=now;a.ok(++turns<120)}
      a.ok(turns/30<s.cuts[i].end-s.cuts[i].start,id+' 앞 장면이 끝나기 전에 다 된다');made=e.state().made;const n=s.cuts[i+1];for(const f of [.02,.3,.6,.95])e.frame(c,507,1097,s,n,s.cuts[i],n.start+(n.end-n.start)*f,false,0);a.ok(e.state().made-made<=8,id+n.id+' 새로 만든 조각 '+(e.state().made-made));e.forget(s.cuts[i].id);}}
});
test('그림 코드는 밖에서 그림을 가져오지 않고 배경 캔버스에 CSS mask나 filter를 걸지 않는다',()=>{
  for(const f of ['js/bga-art.js','js/bga-art-cast.js','js/bga-art-songs.js'])a.doesNotMatch(read(f),/https?:|new Image|fetch\(|data:image|shadowBlur|\.filter\s*=/,f);
  a.doesNotMatch(read('bga.css'),/mask-image/);const html=read('index.html');
  const at=['js/pace.js','js/bga-art.js','js/bga-art-cast.js','js/bga-art-songs.js','js/bga.js','js/game.js'].map(f=>html.indexOf('src="'+f));a.deepEqual([...at].sort((x,y)=>x-y),at);a.ok(at[0]>0);
});

function run(p,gap,sec,t){const n={bga:0,show:0,lyrics:0,both:0,idle:0};for(const end=t.v+sec*1000;t.v<end;){t.v+=typeof gap==='function'?gap():gap;const r=p.frame(t.v);for(const k in r)if(r[k])n[k]++;if(r.bga&&r.show)n.both++;if(!r.bga&&!r.show&&!r.lyrics)n.idle++}return n}
test('빠른 기기에서는 배경과 조명을 1초에 30번씩, 한 프레임에 겹치지 않게 번갈아 그린다',()=>{
  for(const hz of [60,90,120]){const p=P.create(),t={v:0};p.song(0);const n=run(p,1000/hz,10,t);a.equal(n.both,0);a.ok(n.bga>=270&&n.bga<=305,hz+' '+n.bga);a.ok(n.show>=270&&n.show<=305,hz+' '+n.show);a.ok(n.lyrics>=270);a.equal(p.level(),0);}
});
test('계속 늦으면 한 단계씩만 내려가고, 한 곡 안에서는 좋아져도 다시 올라가지 않는다',()=>{
  const p=P.create(),t={v:0};p.song(0);let last=0;for(let i=0;i<40;i++){run(p,40,.5,t);a.ok(p.level()-last<=1&&p.level()>=last);last=p.level()}a.equal(last,3);
  const s=p.state().steps;for(let i=1;i<s.length;i++)a.ok(s[i][0]-s[i-1][0]>=2400,'단계 사이 간격');
  run(p,1000/60,30,t);a.equal(p.level(),3,'들썩이지 않는다');p.song(t.v);a.equal(p.level(),2,'다음 곡은 한 단계 위에서');
});
test('어쩌다 한 번 늦는 것으로는 내려가지 않고, 늦은 바로 뒤에는 노트만 그려 따라잡는다',()=>{
  const p=P.create(),t={v:0};p.song(0);let i=0;run(p,()=>++i%20===0?50:1000/60,20,t);a.equal(p.level(),0);
  t.v+=60;const r=p.frame(t.v);a.deepEqual(r,{bga:false,show:false,lyrics:false});
});
test('화면이 원래 1초에 30번만 바뀌는 기기는 느린 것으로 보지 않는다',()=>{
  const p=P.create(),t={v:0};p.song(0);const n=run(p,1000/30,12,t);a.ok(p.level()<=1,'단계 '+p.level());a.equal(p.state().capped,true);a.ok(n.bga>100);
});
test('노트 그리기와 판정은 속도 조절을 거치지 않는다',()=>{
  const js=read('js/game.js'),loop=js.slice(js.indexOf('function mainLoop('),js.indexOf('function pauseGame('));a.match(loop,/updatePlay\(dt\);\s*renderGear\(\);/);a.doesNotMatch(loop,/pace/);
  for(const f of ['updatePlay','renderGear','pressLane']){const i=js.indexOf('function '+f+'(');a.doesNotMatch(js.slice(i,js.indexOf('\n  }\n',i)),/pace/,f)}
});
