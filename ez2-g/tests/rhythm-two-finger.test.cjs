const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
const files=require('node:path');
const rd=p=>fs.readFileSync(files.join(__dirname,'../..',p),'utf8');
function collect(){
 const ms=rd('beat/index.html');
 const src=ms.slice(ms.indexOf('const LEAD_BEATS='),ms.indexOf('function chordAt('))+ms.slice(ms.indexOf('function shapeMobileChart'),ms.indexOf('let startPending='));
 const m=vm.runInNewContext(src+`SONGS.flatMap(s=>Object.keys(s.charts).map(d=>{
 let zones=s.spinZones.map(([start,end])=>({start,end:shortSpinEnd(start,end,s.spb,s.charts.normal.notes)})),raw=s.charts[d],chart=shapeMobileChart(s,raw,zones,d);
 return {id:s.id,d,new:s.edition==='shared-release',g:false,raw:raw.count,zones,lead:4*s.spb,file:s.audio,notes:chart.notes.map(n=>[n.t,(n.lane+1)%6,n.hold])}
 }))`,{});
 const ctx=vm.createContext({});
 for(const f of ['engine','song4','growing-editions','duo-editions','new-tracks','songs','pedal','pedal-accents','bass-pedal-modes','extra-levels','mobile-chart'])vm.runInContext(rd('ez2-g/'+f+'.js'),ctx);
 const g=vm.runInContext(`Array.from(extraLevels.values()).flatMap(s=>{
  Beat.validate(s,s.seconds);
  return Object.keys(s.charts).map(d=>{const z=G12MobileChart.zone(s), c=G12MobileChart.arrange(s,s.charts[d],z,d);
   return {id:s.id,d,mobileMaster:s.mobileMaster,new:!!s.releaseAudio,g:true,raw:s.charts[d].length,zones:z?[z]:[],lead:0,file:s.file,notes:c.map(n=>[n.time,n.lane,n.duration||0])}
 })})`,ctx);
 return [...m,...g]
}
require('node:test')('every new chart budgets two thumbs and wheel under two seconds',()=>{
 const records=collect().filter(s=>s.new);
 assert.equal(records.length,44);
 for(const s of records){
  const label=s.id+'/'+s.d;
  assert(s.notes.length>0&&s.notes.length<=s.raw,label+' playable chart');
  assert(s.zones.length&&s.zones.every(z=>z.end-z.start<=2.000001),label+' wheel duration');
  const cap=s.mobileMaster||['hard','expert'].includes(s.d)?2:1;
  const laneEnd=new Map(), active=[];
  for(const [t,l,d] of [...s.notes,...s.zones.map(({start,end})=>[start,0,end-start])].sort(([a],[b])=>a-b)){
   const end=t+(d?d+(s.g?.02:0):(s.g?.085:.072));
   while(active.length&&active[0]<=t+1e-6)active.shift();
   assert(active.length<cap,label+' too many contacts at '+t);
   assert((laneEnd.get(l)??-Infinity)<=t+1e-6,label+' overlapping lane at '+t);
   laneEnd.set(l,end);active.push(end);active.sort((a,b)=>a-b);
  }
 }
});
