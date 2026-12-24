const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../dj-seogwang-gem'),ctx=vm.createContext({window:{}});
for(const f of ['first-greeting-b','first-train-a','one-kind-word-b','smokefree-a','today-cup-smile','first-travel'])vm.runInContext(fs.readFileSync(path.join(root,'songs',f+'.js'),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(root,'js/charts.js'),'utf8'),ctx);
const C=ctx.window.GEM_CHARTS;
function checkTwo(notes,label){
  // Inclusive event sweep: tap is occupied 35 ms before/after; holds remain occupied through release +35 ms.
  const events=notes.flatMap(n=>[{t:n.t-.035,order:0,delta:n.side?2:1,n},{t:n.t+(n.hold||0)+.035,order:1,delta:n.side?-2:-1,n}]);
  events.sort((a,b)=>a.t-b.t||a.order-b.order);
  let active=0;
  for(const e of events){active+=e.delta;assert.ok(active<=2,`${label}: ${active} fingers at ${e.t.toFixed(4)}s`);assert.ok(active>=0);}
  assert.equal(active,0);
}
test('catalog contains six album songs and 54 available charts',()=>{assert.equal(C.SONGS.length,6);assert.equal(C.SONGS.reduce((sum,s)=>sum+s.charts.length,0),54);});
for(const song of C.SONGS)for(const chart of song.charts)test(`${song.title} ${chart.mode} ${chart.difficulty} two-finger transition safety`,()=>checkTwo(chart.notes,`${song.id} ${chart.mode} ${chart.difficulty}`));
