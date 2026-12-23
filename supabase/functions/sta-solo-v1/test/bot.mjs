// 관제 봇: kind 모범(rwy 그대로·1초) / 분산(빈 활주로로·delay초)
export function play(m,week,stage,rev,{spread=true,delay=1.5,optional='answer'}={}){
 m.configureRules(rev);m.configureStage(stage);
 const s=new m.Sim(week),seen=new Map();let frozen=0,maxFrozen=0,froze=null,lastPose=new Map();
 const FPS=m.FPS,ground=new Set(['apronTaxi','taxi','taxiin','exit','hold','join','thresholdTaxi']);
 const ready=(p,k)=>{const key=p.id+k+p.state;if(!seen.has(key))seen.set(key,s.tick);return s.tick-seen.get(key)>=delay*FPS;};
 const load=r=>s.air.filter(o=>o.rwy===r&&!['gone','parked','climb'].includes(o.state)).length+s.air.filter(o=>o.state==='apronTaxi'&&o.apronLink?.rwy===r&&o.rwy!==r).length;
 const eta=p=>s.eta(p)+(p.state==='returning'?p.returnSeconds:0);
 while(!s.done){
  s.advance();if(s.done)break;
  if(s.airGap&&s.airGap[2]<=3.5){const p=s.airGap.slice(0,2).find(p=>p.state==='returning'||(p.state==='approach'&&s.eta(p)>4));if(p)s.command(p.id,'around');}
  // 같은 활주로 점유 중 접근
  for(const p of s.air.filter(p=>p.state==='approach'&&s.eta(p)>4&&s.eta(p)<6))if(s.air.some(o=>o!==p&&o.rwy===p.rwy&&['take','lineup','lined','land','thresholdTaxi'].includes(o.state)))s.command(p.id,'around');
  for(const p of s.air.filter(p=>p.state==='departRequest')){
   if(p.closeoutOptional&&optional==='skip'&&!(s.waitingGates.length))continue;
   if(!ready(p,'d'))continue;
   const o=Object.keys(s.departOptions(p));if(!o.length)continue;
   const pick=spread?o.slice().sort((a,b)=>load(a)-load(b)||a.localeCompare(b))[0]:(o.includes(p.rwy)?p.rwy:o[0]);
   s.command(p.id,'dep'+pick);
  }
  for(const p of s.air.filter(p=>p.kind==='in'&&(p.state==='requesting'||p.state==='around'&&s.tick-p.at>12*FPS))){
   if(!ready(p,'l'))continue;
   const o=m.RUNWAYS.map(r=>r.id).filter(id=>!(id==='C'&&stage===4&&m.AIR[p.type].grade==='점보'));
   const pick=spread?o.slice().sort((a,b)=>load(a)-load(b)||a.localeCompare(b))[0]:p.rwy;
   if(!s.command(p.id,'land'+pick)&&pick!==p.rwy)s.command(p.id,'land'+p.rwy);
  }
  if(s.wind!=='pending')for(const x of s.air.filter(p=>(p.state==='lined'||p.state==='hold')&&p.takeOrder==null&&ready(p,'t'))){
   if(s.air.some(o=>o!==x&&(['take','lineup','thresholdTaxi','thresholdReturn','backtrack','turning'].includes(o.state)||['hold','lined'].includes(o.state)&&o.takeOrder!=null)))continue;
   if(s.air.some(o=>['approach','returning'].includes(o.state)&&eta(o)<(o.rwy===x.rwy?14:9)))continue;
   if(s.command(x.id,'take'))break;
  }
  // 땅 위가 모두 멈췄는지
  const g=s.air.filter(p=>ground.has(p.state)&&p.alt===0);let moving=false;
  for(const p of g){const o=lastPose.get(p.id);if(!o||Math.hypot(o[0]-p.x,o[1]-p.y)>.02)moving=true;}
  lastPose=new Map(g.map(p=>[p.id,[p.x,p.y]]));
  const movers=g.filter(p=>['apronTaxi','taxi','taxiin','exit'].includes(p.state)).length;
  if(movers>=2&&!moving&&!s.air.some(p=>p.takeOrder!=null)&&s.wind!=='pending'){frozen++;if(frozen>maxFrozen){maxFrozen=frozen;froze=s.tick;}}else frozen=0;
 }
 return {s,done:s.done,score:s.score,tick:s.tick,unfinished:s.unfinished().length,optLate:s.unfinished().filter(p=>p.fromTurnaround&&p.kind==='out').length,frozen:Math.round(maxFrozen/FPS),froze,arr:s.arrivals,dep:s.departures};
}
