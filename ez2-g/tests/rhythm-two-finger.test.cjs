const vm=require('vm'),fs=require('fs'),assert=require('assert/strict'),cp=require('child_process');
const files=require('node:path');
const rd=p=>fs.readFileSync(files.join(__dirname,'../..',p),'utf8');
function collect(){
 const ms=rd('beat/index.html');
 const src=ms.slice(ms.indexOf('const LEAD_BEATS='),ms.indexOf('function chordAt('))+ms.slice(ms.indexOf('function shapeMobileChart'),ms.indexOf('let startPending='));
 const m=vm.runInNewContext(src+`SONGS.flatMap(s=>Object.keys(s.charts).map(d=>{
 let zones=s.spinZones.map(([start,end])=>({start,end:shortSpinEnd(start,end,s.spb,s.charts.normal.notes)})),raw=s.charts[d],chart=shapeMobileChart(s,raw,zones);
 return {id:s.id,d,new:s.edition==='shared-release',g:false,raw:raw.count,zones,lead:4*s.spb,file:s.audio,notes:chart.notes.map(n=>[n.t,(n.lane+1)%6,n.hold])}
 }))`,{});
 const ctx=vm.createContext({});
 for(const f of ['engine','song4','growing-editions','duo-editions','songs','pedal','pedal-accents','bass-pedal-modes','extra-levels','mobile-chart'])vm.runInContext(rd('ez2-g/'+f+'.js'),ctx);
 const g=vm.runInContext(`Array.from(extraLevels.values()).flatMap(s=>{
  Beat.validate(s,s.seconds);
  return Object.keys(s.charts).map(d=>{const z=G12MobileChart.zone(s), c=G12MobileChart.arrange(s,s.charts[d],z);
   return {id:s.id,d,new:!!s.releaseAudio,g:true,raw:s.charts[d].length,zones:z?[z]:[],lead:0,file:s.file,notes:c.map(n=>[n.time,n.lane,n.duration||0])}
 })})`,ctx);
 return [...m,...g]
}
require('node:test')('every new chart budgets two thumbs and wheel under two seconds',()=>{
 const records=collect().filter(s=>s.new);
 assert.equal(records.length,44);
 for(const s of records){
  const label=s.id+'/'+s.d;
  assert.equal(s.raw,s.notes.length,label+' runtime edits');
  assert(s.zones.length&&s.zones.every(z=>z.end-z.start<=2.000001),label+' wheel duration');
  const hands=[-2,-2];
  for(const [t,l,d] of [...s.notes,...s.zones.map(({start,end})=>[start,0,end-start])].sort(([a],[b])=>a-b)){
   const h=+(l>=4);
   assert(hands[h]<=t+1e-6,label+' overlapping thumb at '+t);
   hands[h]=t+(d?d+.15:.175);
  }
 }
});
