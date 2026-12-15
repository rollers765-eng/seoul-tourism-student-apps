const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const dir=path.resolve(__dirname,'..'), c=vm.createContext({});const files=['engine','song4','growing-editions','duo-editions','new-tracks','songs','pedal','pedal-accents','bass-pedal-modes','extra-levels','mobile-chart','shared-rank'];
for(const f of files)if(fs.existsSync(path.join(dir,f+'.js')))vm.runInContext(fs.readFileSync(path.join(dir,f+'.js'),'utf8'),c);
const out=vm.runInContext(`songs.slice(3,5).map(s=>({s, ranked:Ez2SharedRank.published.has(s.id), arrangements:[s,bassPedalSongs.get(s.id)].filter(Boolean).map(x=>{const p=extraLevels.get(x)||x, spin=G12MobileChart.zone(p);return {spin, id:p.id, playable:Object.fromEntries(Object.keys(p.charts||{}).map(d=>[d,G12MobileChart.arrange(p,p.charts[d],spin,d)]))}})}))`,c);
for(let i=0;i<2;i++)test('new song '+(4+i)+' is selectable, ranked, layered and two-finger safe',()=>{
 const {s,ranked,arrangements}=out[i];assert.equal(s.id,['first-smile','no-dam-no-smoke'][i]);assert.equal(Boolean(s.pending),false);assert.ok(ranked);
 for(const asset of [s.file,s.cover])assert.ok(fs.statSync(path.join(dir,asset)).size);
 assert.equal(arrangements.length,2);
 for(const {spin,playable} of arrangements){
   assert.ok(spin&&spin.end-spin.start<=2);
   let prior=[];for(const d of ['easy','normal','hard','expert']){
     const notes=playable[d];assert.ok(notes.length>prior.length);const sig=n=>[n.time,n.lane,n.duration??0].join(',');const signatures=new Set(notes.map(sig));for(const n of prior)assert.ok(signatures.has(sig(n)));
     assert.ok(notes.every(n=>n.time>=.5 && n.time+(n.duration||0)<s.seconds));
     const events=notes.flatMap(n=>[[n.time,1],[n.time+(n.duration?n.duration+.02:.140),-1]]);
     events.push([spin.start,1],[spin.end,-1]);let active=0; for(const [t,sign] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]))assert.ok((active+=sign)<=2,`${d} ${t} fingers=${active}`);
     if(d==='expert')assert.ok(notes.some(n=>n.lane===0));
     prior=notes;
   }
 }
});
