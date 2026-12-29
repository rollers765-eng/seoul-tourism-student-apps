/* 13번 2026-12-29 노트 판을 투명하게: 배경 애니메이션과 가사가 휴대폰에서 잘 보이게 */
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),{load,fnSrc}=require('./upgrade-20261222.test.cjs');
const KEY='dj_seogwang_gem_v1';
const after=settings=>{const h=load({storage:settings===undefined?{}:{[KEY]:JSON.stringify({settings,best:{},v:1})}});h.app.showScreen('lobby');return{h,shown:h.$('#quick-opacity-val').textContent,saved:()=>JSON.parse(h.storage.get(KEY)).settings}};
const veil=level=>{const c=vm.createContext({settings:{gearOpacity:level}}),p={};vm.runInContext(fnSrc('updateGlass'),c);c.updateGlass({style:{setProperty:(k,v)=>{p[k]=+v||v}}});return p};

test('처음 여는 기기와 예전 기본값(60)이 저장된 기기는 새 기본값 25으로 시작한다',()=>{
  a.equal(after(undefined).shown,'25%');a.equal(after({gearOpacity:60,speed:5}).shown,'25%');
});
test('직접 고른 진하기는 그대로 두고, 옮긴 뒤에 다시 60을 고르면 지켜 준다',()=>{
  a.equal(after({gearOpacity:20}).shown,'20%');a.equal(after({gearOpacity:85}).shown,'85%');a.equal(after({gearOpacity:60,gearClear:true}).shown,'60%');
});
test('진하기 설정이 배경 그림 위의 판에 그대로 먹는다: 0이면 판이 없고, 높일수록 진하다',()=>{
  const K=['--veil-top','--veil-mid','--veil-low','--veil-end'],at=l=>K.map(k=>+veil(l)[k]);
  a.deepEqual(at(0),[0,0,0,0]);let was=at(0);for(const l of [10,25,60,100]){const now=at(l);now.forEach((v,i)=>a.ok(v>was[i]));was=now}
  a.ok(at(25).every(v=>v<=.23),'기본에서 판이 막는 빛은 23% 아래');for(const k of K)a.ok(read('showtime.css').includes('var('+k),k);
  a.doesNotMatch(read('showtime.css').match(/\.gear-stage\{background[^}]*\}/)[0],/--gear-glass/,'막을 겹쳐 깔지 않는다');
});
test('노트 블록은 색 빛 바깥에 어두운 그늘을 먼저 깔아 밝은 배경에서도 떠 보인다',()=>{
  const s=fnSrc('paintNoteBlock');a.ok(s.indexOf("'rgba(8,5,22,0.95)'")>0&&s.indexOf("'rgba(8,5,22,0.95)'")<s.indexOf('c.shadowColor = col'));
});
test('그림 밝기는 조각에 칠할 때만 올린다: 장면을 되풀이해 그려도 새로 칠하는 것이 없다',()=>{
  const A=require('../js/bga-art.js');require('../js/bga-art-cast.js');require('../js/bga-art-songs.js');const S=require('../js/bga-scenes.js')['chef-rap'];const seen=[];
  const ctx=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:/Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{},set:(o,k,v)=>{if(k==='fillStyle'&&typeof v==='string')seen.push(v);o[k]=v;return true}});
  global.Path2D=globalThis.Path2D||class{};const e=A.create({makeCanvas:()=>({getContext:ctx})}),c=ctx(),cut=S.cuts[2],t=cut.start+2;e.frame(c,507,1097,S,cut,null,t,false,0);const n=seen.length;a.ok(n>20);
  e.frame(c,507,1097,S,cut,null,t,false,0);a.ok(seen.length-n<12);for(const v of seen)for(const x of (v.match(/^rgba?\(([^)]+)/)||['','0'])[1].split(','))a.ok(+x>=0&&+x<=255,v);
});
