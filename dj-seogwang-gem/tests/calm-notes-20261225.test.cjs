/* 13번 2026-12-25 촘촘한 곳의 차분한 노트 */
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8'), {fnSrc}=require('./upgrade-20261222.test.cjs');
const g=read('js/game.js'), c=vm.createContext({Math,Infinity});
vm.runInContext(g.match(/var CALM_NOTES[^\n]*/)[0]+g.match(/var LANE_DEEP[^\n]*/)[0]+fnSrc('markDense'),c);
const mark=(...lanes)=>{const q=lanes.map(l=>l.map(t=>({t})));c.markDense(q);return q.map(l=>l.map(n=>n.dense?1:0).join(''));};
const lum=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];};
test('같은 칸에 1초 안에 세 번 이상 오는 곳과 앞뒤 2초만 차분하게 그린다',()=>{
  const far=Array.from({length:12},(_,i)=>20+i*1.2);
  a.deepEqual(mark([1,1.6,2.2,2.8].map(x=>x*1),[1.3,2.5]),['0000','00'],'1초에 두 번은 그대로');
  a.deepEqual(mark([10,10.3,10.6],[8.5,12.5,13.5,...far]),['111','110'+'0'.repeat(12)]);
  a.deepEqual(mark([10,10.3,10.6],[30]),['111','1'],'절반 넘게 촘촘하면 처음부터 끝까지 같은 모양');
  a.deepEqual(mark([],[]),['','']);
});
test('차분한 노트는 속이 어둡고 테두리는 칸 색 그대로이며, 자리와 크기는 보통 노트와 같다',()=>{
  const deep=c.LANE_DEEP;a.equal(deep.length,6);for(const h of deep)a.ok(lum(h)<=.13,h+' '+lum(h).toFixed(3));
  a.match(g,/if \(it\.dense\) \{ drawCalmHead\(lane, nx, tr\.y, nw, nh, overlay\); continue; \}/);
  a.match(fnSrcOf('drawCalmHead'),/strokeStyle = LANE_COLORS\[lane\]/);
});
function fnSrcOf(n){return fnSrc(n);}
test('채보 NORMAL의 밀집 표시: 원본 채보는 건드리지 않고, 촘촘한 dream-checkpoint 5B만 차분 표시한다',()=>{
  const w=vm.createContext({window:{}});for(const f of fs.readdirSync(path.join(root,'songs')).filter(f=>f.endsWith('.js')))vm.runInContext(read('songs/'+f),w);vm.runInContext(read('js/charts.js'),w);
  const denseCharts=[];
  for(const s of w.window.GEM_CHARTS.SONGS)for(const ch of s.charts)if(ch.difficulty==='NORMAL'){
    const before=JSON.stringify(ch.notes);
    const q=[];for(const n of ch.notes)if(!n.side)(q[n.lane]=q[n.lane]||[]).push({t:n.t});
    const made=Array.from(q,x=>x||[]);
    c.markDense(made);
    a.equal(JSON.stringify(ch.notes),before,s.id+' '+ch.mode+' 원본 채보 불변');
    const all=made.flat();
    if(all.some(n=>n.dense)){
      denseCharts.push(s.id+' '+ch.mode);
      a.ok(all.every(n=>n.dense),s.id+' '+ch.mode+' 과반 규칙으로 처음부터 끝까지 차분');
    }
  }
  a.deepEqual(denseCharts,['dream-checkpoint 5B'],'촘촘한 NORMAL은 dream-checkpoint 5B 하나뿐');
  const dream=w.window.GEM_CHARTS.SONGS.find(s=>s.id==='dream-checkpoint');
  const ch5=dream.charts.find(ch=>ch.difficulty==='NORMAL'&&ch.mode==='5B');
  const lane2=ch5.notes.filter(n=>!n.side&&n.lane===2).map(n=>n.t);
  for(const t of [7.865,8.51,8.83])a.ok(lane2.some(x=>Math.abs(x-t)<1e-3),'0번 레인 2의 세 머리 '+t);
  a.ok(8.83-7.865<1,'같은 레인 세 머리가 1초 안에 온다');
});
