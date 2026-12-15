const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=n=>readFileSync(require("node:path").join(__dirname,"..",n),"utf8");
const {charts,base,pedal,levels}=new Function(
  ["engine.js","song4.js","growing-editions.js","duo-editions.js","new-tracks.js","songs.js","pedal.js",
   "pedal-accents.js","bass-pedal-modes.js","extra-levels.js","mobile-chart.js"].map(read).join("\n")+
   '\nreturn {charts:G12MobileChart,base:songs.find(s=>s.id==="growing-idol"),pedal:bassPedalSongs.get("growing-idol"),levels:extraLevels};'
)();
for(const [source,counts] of [[base,[131,275,332]],[pedal,[135,279,339]]]){
  test("Idol difficulty layers, "+(source.pedal?"pedal":"five-key"),()=>{
    const s=levels.get(source),spin=charts.zone(s);
    assert.ok(spin);
    let previous=[];
    for(const [i,mode] of ["easy","normal","hard"].entries()){
      const notes=charts.arrange(s,s.charts[mode],spin,mode);
      assert.equal(notes.length,counts[i]);
      assert.ok(notes.length>previous.length);
      const keys=new Set(notes.map(n=>JSON.stringify(n)));
      assert.equal(keys.size,notes.length);
      for(const n of previous) assert.ok(keys.has(JSON.stringify(n)),mode+" must preserve "+JSON.stringify(n));
      const events=notes.flatMap(n=>[[n.time,1],[n.time+(n.duration?n.duration+.02:.085),-1]]);
      const pad=mode==="hard"?.14:.22;
      events.push([spin.start-pad,1],[spin.end+pad,-1]);
      let active=0;
      for(const [,delta] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])) assert.ok((active+=delta)<=(mode==="hard"?2:1));
      previous=notes;
    }
  });
}
