const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const files=["engine","song4","growing-editions","duo-editions","new-tracks","songs","pedal","pedal-accents","bass-pedal-modes","extra-levels","mobile-chart"];
const {arranger,variants}=new Function(files.map(f=>readFileSync(join(__dirname,"..",f+".js"),"utf8")).join("\n")+
 "\nreturn {arranger:G12MobileChart,variants:[songs.find(x=>x.id==='this-is-the-way'),bassPedalSongs.get('this-is-the-way')].map(x=>extraLevels.get(x))}")();
for(const [song,counts] of [[variants[0],[272,300]],[variants[1],[287,315]]]){
 test("Way advanced fills land on measured accents with two contacts: "+song.id,()=>{
  const wheel=arranger.zone(song);
  const normal=arranger.arrange(song,song.charts.normal,wheel,"normal");
  assert.ok(!normal.some(n=>n.time===13.04||n.time===22.465));
  for(const [i,level] of ["hard","expert"].entries()){
   const raw=JSON.stringify(song.charts[level]);
   const chart=arranger.arrange(song,song.charts[level],wheel,level);
   assert.equal(chart.length,counts[i]);
   assert.equal(JSON.stringify(song.charts[level]),raw);
   assert.ok(chart.some(n=>n.time===13.04&&n.type==="tap"&&n.lane>0&&n.lane<6),"first added fill moves to the recorded transient");
   assert.ok(!chart.some(n=>n.time===12.9136),"the silent midpoint is gone");
   if(level==="expert"){
    assert.ok(chart.some(n=>n.time===22.465&&n.type==="tap"));
    assert.ok(!chart.some(n=>n.time===22.6123));
   }
   const events=[], slots=new Map();
   for(const {time,lane,duration} of [...chart,{time:wheel.start-.14,lane:0,duration:wheel.end-wheel.start+.26}].sort((a,b)=>a.time-b.time)){
    const end=time+(duration?duration+.02:.085);
    assert.ok((slots.get(lane)??-Infinity)<=time+.000001,"same-lane overlap");
    slots.set(lane,end);
    events.push([time,1],[end,-1]);
   }
   let touches=0;
   for(const [,d] of events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]))assert.ok((touches+=d)<=2,"three contacts");
  }
 });
}
