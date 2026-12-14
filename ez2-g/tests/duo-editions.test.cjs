const fs=require("node:fs"),test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm");
const labels={bell:"G 버전","bell-muse":"Muse 버전","stand-muse":"Muse 버전","stand-g":"G 버전"};
const assets={bell:"bell-g","bell-muse":"bell-muse","stand-muse":"stand-muse","stand-g":"stand-g"};
function boot(){
 const order=Array.from(fs.readFileSync(__dirname+"/../index.html","utf8").matchAll(/<script src="([^?"]+)(?:\?[^"]*)?"><\/script>/g),m=>m[1]);
 const c=vm.createContext({});
 for (const js of order.filter(x=>["engine","song4","growing-editions","songs","duo-editions","pedal","pedal-accents","bass-pedal-modes","extra-levels","mobile-chart"].some(y=>x===y+".js"))) vm.runInContext(fs.readFileSync(__dirname+"/../"+js,"utf8"),c);
 return c;
}
test("four explicitly identified vocal editions replace only the locked bell and appear on the G carousel",()=>{
 const c=boot(), collection=vm.runInContext("songs",c);
 assert.deepEqual(Array.from(collection.slice(0,6),s=>s.id),["growing-idol","this-is-the-way","bell","first-smile","no-dam-no-smoke","growing-band"]);
 for(const [id,label] of Object.entries(labels)){
  const s=collection.find(x=>x.id===id);
  assert.ok(s?.title.endsWith("("+label+")")&&!s.pending&&s.sunoVocal,"missing playable edition "+id);
  assert.equal(s.file,"../rhythm-album/"+assets[id]+".mp3");
  assert.equal(s.cover,"../rhythm-album/"+assets[id]+".webp");
  assert.ok(s.lyricDraft.length>=8);
 }
});
test("all editions use four playable difficulties, optional pedal, and max two fingers including spin",()=>{
 const c=boot(); c.ids=Object.keys(labels);
 const result=vm.runInContext(`ids.flatMap(id=>{
   const base=songs.find(s=>s.id===id), pedal=bassPedalSongs.get(id);
   if(!base || !pedal)return [{missing:id}];
   return [base,pedal].map(b=>{
    const s=extraLevels.get(b)||b, z=G12MobileChart.zone(s);
    return {id:s.id,pedal:s.pedal, errors:Beat.validate(s,s.seconds),spin:z?.end-z?.start,
      levels:Object.entries(s.charts).map(([level,raw])=>[level,G12MobileChart.arrange(s,raw,z),z])
    };
   })
 })`,c);
 for(const s of result){
  assert.ok(!s.missing,"missing pedal edition "+s.missing);
  assert.ok(s.spin>1 && s.spin<=3,s.id+" invalid wheel length");
  assert.equal(s.levels.length,4);
  let last=0;
  for(const [mode,notes,z] of s.levels){
   assert.ok(notes.length>last,s.id+" "+mode+" should contain more notes than preceding difficulty");
   last=notes.length;
   assert.ok(notes.some(n=>n.duration>0));
   assert.equal(notes.some(n=>n.lane===6),!!s.pedal);
   const events=[[z.start,1],[z.end,-1]];
   for(const n of notes) events.push([n.time,1],[n.time+(n.duration?n.duration+.02:.085),-1]);
   let concurrent=0; for(const [t,d] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
     concurrent+=d; assert.ok(concurrent<=2,s.id+" "+mode+" at "+t);
   }
  }
 }
});
