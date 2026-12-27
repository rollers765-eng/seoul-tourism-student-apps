'use strict';
const fs=require('node:fs'), vm=require('node:vm'), test=require('node:test'), assert=require('node:assert/strict');
const path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../beat/index.html'),'utf8');
const patch=fs.readFileSync(path.resolve(__dirname,'../beat/chart-polish.js'),'utf8');
const from=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
function extract(polished){
  const ctx=vm.createContext({});
  if(polished) vm.runInContext(patch,ctx);
  const code=from('const LEAD_BEATS','/* ---------- 데모 반주 멜로디 생성')+
    from('function shapeMobileChart(','// 난이도 카드에는')+
    `\nJSON.stringify(SONGS.map(song=>({id:song.id,spb:song.spb,dur:song.audioDur,zones:song.spinZones.map(([start,end])=>({start,end:shortSpinEnd(start,end,song.spb,song.charts.normal.notes)})),charts:Object.fromEntries(DIFF_KEYS.map(k=>[k,shapeMobileChart(song,song.charts[k],song.spinZones.map(([start,end])=>({start,end:shortSpinEnd(start,end,song.spb,song.charts.normal.notes)})),k)]))})))`;
  // No global patch object gives the unmodified, current base chart.
  return JSON.parse(vm.runInContext(code,ctx));
}
const expected={"smile":{"easy":[[102,84.9571]],"normal":[[166,84.9571],[205,104.5071]],"hard":[[292,84.9571],[359,104.5071]]},"dream":{"easy":[[7,12.8532]],"normal":[[20,12.8532],[69,36.5182]],"hard":[[6,4.6882],[33,12.8532],[43,15.3382],[123,36.5182],[294,78.0132],[400,101.9632]]},"growing":{"easy":[[3,7.4657],[83,79.0757],[104,102.2757]],"normal":[[6,7.0057],[7,7.4657],[176,102.2757]],"hard":[[4,5.1557],[5,5.1557],[8,7.0057],[9,7.0057],[10,7.4657],[139,42.9307],[277,78.8257],[278,78.8257],[290,82.3907],[385,102.2757]]},"way":{"easy":[[44,53.7468],[99,101.8018],[103,111.1718]],"normal":[[176,101.8018],[190,111.1718]],"hard":[[149,53.7468],[150,53.7468],[302,101.8018],[321,111.1718]]},"accounting":{"easy":[],"normal":[[211,118.9546]],"hard":[[350,118.9546]]},"stand-g":{"easy":[],"normal":[],"hard":[]},"bell-g":{"easy":[],"normal":[],"hard":[]},"one-kind-word":{"easy":[[108,100.8281],[139,126.6981]],"normal":[[182,100.8281]],"hard":[[15,9.3331],[290,82.0031],[371,100.8281],[474,126.6981]]},"smokefree-a":{"easy":[[39,38.5673],[120,107.5623]],"normal":[[59,38.5673]],"hard":[[146,35.0823],[163,38.5673],[181,43.5073],[421,93.2623],[479,107.5623]]}};
const before=extract(false),after=extract(true);
test('polish loaded before inline game logic',()=>{
  assert.ok(html.indexOf('src="chart-polish.js')>=0);
  assert.ok(html.indexOf('src="chart-polish.js')<html.indexOf("'use strict';"));
});
test('all 27 playable charts retain their counts, lanes, duration and maximum units; 56 verified attack corrections',()=>{
 let total=0,moved=0;
 assert.equal(before.length,9);
 for(let si=0;si<before.length;si++){
   const s=before[si],a=after[si];assert.equal(s.id,a.id);assert.deepEqual(s.zones,a.zones);
   for(const [d,c] of Object.entries(s.charts)){
     const n=a.charts[d];total+=c.notes.length;
     assert.equal(n.count,c.count);assert.equal(n.maxUnits,c.maxUnits);
     const map=new Map(expected[s.id][d]);
     for(let i=0;i<c.notes.length;i++){
       const old=c.notes[i],nn=n.notes[i];
       assert.equal(nn.t,map.has(i)?map.get(i):old.t);
       assert.equal(nn.lane,old.lane);assert.equal(nn.hold,old.hold);
       if(nn.t!==old.t){moved++;assert.ok(Math.abs(nn.t-old.t)<=.2+1e-6)}
       if(i)assert.ok(nn.t>=n.notes[i-1].t-1e-8);
       assert.ok(nn.t>=4*s.spb && nn.t+nn.hold<=4*s.spb+s.dur+.05);
       // authored chords/flams (up to 32ms) are never split by correction.
       for(let j=i+1;j<c.notes.length&&c.notes[j].t-old.t<=.032+1e-8;j++)
         assert.ok(Math.abs((n.notes[j].t-nn.t)-(c.notes[j].t-old.t))<.00011);
     }
   }
 }
 assert.equal(total,6892);assert.equal(moved,56);
});
function validate(notes,zones,diff){
  const pad=diff==='hard'?.150:.220,cap=diff==='hard'?2:1;
  const ranges=notes.map(n=>({lane:n.lane,t:n.t,end:n.t+Math.max(.072,n.hold)}))
    .concat(zones.map(z=>({lane:5,t:z.start-pad,end:z.end+pad})));
  for(let i=0;i<ranges.length;i++){
    const n=ranges[i];
    assert.ok(ranges.filter(m=>m.t<=n.t+1e-8&&m.end>n.t+1e-8).length<=cap);
    for(let j=i+1;j<ranges.length;j++){
      const m=ranges[j];
      if(n.lane===m.lane)assert.ok(n.end<=m.t+1e-8 || m.end<=n.t+1e-8);
    }
  }
}
test('all polished charts keep original contact caps including spin and holds',()=>{
  for(const s of after)for(const [d,c] of Object.entries(s.charts))validate(c.notes,s.zones,d);
});
test('unknown or changed source fails closed',()=>{
  const ctx=vm.createContext({});vm.runInContext(patch,ctx);
  const c=before[0].charts.easy, clone=JSON.parse(JSON.stringify(c));
  clone.notes[0].t+=.0002;
  assert.strictEqual(ctx.BeatChartPolish.apply('smile','easy',clone),clone);
  assert.strictEqual(ctx.BeatChartPolish.apply('unknown','easy',c),c);
  assert.strictEqual(ctx.BeatChartPolish.apply('bell-g','easy',c),c);
});

