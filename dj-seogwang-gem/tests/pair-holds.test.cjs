const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const src=n=>fs.readFileSync(path.join(__dirname,'../js',n+'.js'),'utf8');
const s=src('game');
function fn(name) {const i=s.indexOf('  function '+name+'(');a.ok(i>=0,name);const end=s.indexOf('\n  }',i);return s.slice(i,end+4);}
test('Side reservations retain raw chart, avoid third-finger overlaps and overlapping pairs',()=>{
 const trim=vm.runInNewContext('('+fn('reserveChordChart')+')');
 const notes=[{t:.5,lane:0,hold:1},{t:1.1,side:'L',hold:.7},{t:1.5,lane:3},{t:1.6,side:'R',hold:.5},{t:2.3,lane:1}];
 a.equal(JSON.stringify(trim(notes)),JSON.stringify([notes[1],notes[4]]));a.equal(notes.length,5);
 const ctx={window:{}};vm.runInNewContext(src('charts'),ctx);vm.runInNewContext(fs.readFileSync(path.join(__dirname,'fixtures/demo-songs.js'),'utf8'),ctx);
 let count=0;for(const song of ctx.window.GEM_CHARTS.SONGS) for(const chart of song.charts){
  const after=trim(chart.notes), side=after.filter(n=>n.side);
  a.ok(side.length>0);
  for(const n of side)a.ok(after.every(k=>k.side||k.t>n.t+n.hold+.38||k.t+(k.hold||0)+.38<n.t));
  count+=side.length;
 }
 a.equal(count,18);
});
test('hold shrinks against judge line, freezes on pause and keeps early hit at original head',()=>{
 const f=vm.runInNewContext('('+fn('holdBodyBottom')+')');
 a.equal(f({state:'pending'},230,250,2,200),230);
 a.equal(f({state:'holding'},350,250,2,200),250);
 a.equal(f({state:'holding',recoverUntil:2.3,recoverAt:1.875},350,250,2,200),275);
 a.equal(f({state:'holding'},180,250,.65,200),180);
});
test('distinct left and right edge pairs activate in all three layouts',()=>{
 for(const n of [4,5,6]){
  const calls=[],down=new Set();
  const c={play:{laneCount:n},laneDownTimes:{},heldKey:k=>down.has(k),keyIdSide:s=>'S'+s,reclaimHold:()=>false,pressSide:(s,t)=>{calls.push([s,t]);return true;}};
  vm.createContext(c);vm.runInContext(fn('pairLanes')+'\n'+fn('pairOnLaneDown'),c);
  down.add('L0');a.equal(c.pairOnLaneDown(0,1),false);a.equal(c.pairOnLaneDown(0,1.03),false);
  down.add('L1');a.equal(c.pairOnLaneDown(1,1.06),true);
  down.clear();down.add('L'+(n-1));a.equal(c.pairOnLaneDown(n-1,2),false);
  down.add('L'+(n-2));a.equal(c.pairOnLaneDown(n-2,2.07),true);
  a.deepEqual(calls,[['L',1.06],['R',2.07]]);
 }
});
test('old best remains visible until a new pair chart record and is never overwritten',()=>{
 const notes=[{side:'L'}],key='gem|4B|NORMAL',best={[key]:{score:900000,rate:90}};
 const c={best,findSong:()=>({}),CHARTS:{getChart:()=>({notes})}};
 vm.createContext(c);
 const first=s.indexOf('  function legacyBestKey('), last=s.indexOf('\n  }',s.indexOf('  function getBest('))+4;
 vm.runInContext(s.slice(first,last),c);
 a.equal(c.bestKey('gem','4B','NORMAL'),key+'|pair1');
 a.equal(c.getBest('gem','4B','NORMAL').previousRules,true);
 best[c.bestKey('gem','4B','NORMAL')]={score:950000,rate:95};
 a.equal(c.getBest('gem','4B','NORMAL').score,950000);a.equal(best[key].score,900000);
 notes.length=0;
 a.equal(c.bestKey('gem','4B','NORMAL'),key);a.equal(c.getBest('gem','4B','NORMAL').score,900000);
});
