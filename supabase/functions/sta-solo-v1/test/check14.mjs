import assert from 'node:assert/strict';import * as m from '../core.mjs';
const weeks=Array.from({length:20},(_,i)=>'2026-W'+String(i+30).padStart(2,'0'));
const noDispatch=new Set(['thresholdTaxi','thresholdReturn','lineup','backtrack','turning','take','land','exit','landTurn','landBacktrack','windVacate','windExit','climb']);
const eta=(s,p)=>s.eta(p)+(p.state==='returning'?p.returnSeconds:0);
export function round(week,stage,revision=12){
 m.configureRules(revision);m.configureStage(stage);
 const out=new m.Sim(week);let prev=new Map(),largest=0,moves=0,over=null,count=new Map();
 while(!out.done){
  out.advance();
  if(out.done==='crash')break;
  for(const p of out.air){
   if(stage===5&&!Number.isFinite(p.x+p.y+p.angle)) {console.log("BAD",out.tick,p.id,p.rwy,p.state,p.taxiInDistance,p.apronDistance,p.q,p.pavement,p.prev,p.x,p.y,p.angle,p.routeDir,p.dir);process.exit(1);}
   const old=prev.get(p.id);if(old&&['gateWait','taxi','hold','taxiin','apronTaxi'].includes(p.state)&&['gateWait','taxi','hold','taxiin','apronTaxi'].includes(old.state)){
    const delta=Math.hypot(old.x-p.x,old.y-p.y);largest=Math.max(largest,delta);if(delta>4)moves++;
   }
  }
  if(revision>=25){
    const ground=out.air.filter(p=>p.alt<=.01&&!['gone','parked','land','landBacktrack','landTurn','take','climb'].includes(p.state));
    const pairs=new Map();
    for(let i=0;i<ground.length;i++)for(let j=0;j<i;j++){
     const a=ground[i],b=ground[j],d=Math.hypot(a.x-b.x,a.y-b.y),gap=m.AIR[a.type].r+m.AIR[b.type].r;
     if(d<gap){const k=[a.id,b.id].sort().join('/'),n=(count.get(k)??0)+1;pairs.set(k,n);
      if(n>=(over?.duration??0))over={duration:n,at:out.tick,ids:k,states:[a.state,b.state],gap,actual:d,pose:[a.x,a.y,a.angle,b.x,b.y,b.angle].map(v=>Math.round(v*100)/100),rwy:[a.rwy,b.rwy],q:[a.q,b.q],terminal:[a.terminal,b.terminal]};}
    }
    count=pairs;
  }
  prev=new Map(out.air.map(p=>[p.id,{...p}]));
  if (revision>=13&&out.airGap&&out.airGap[2]<=3.5){ const p=out.airGap.slice(0,2).find(p=>p.state==="returning"||(p.state==="approach"&&out.eta(p)>4)); if(p)out.command(p.id,"around"); }
  if(revision>=14)for(const p of out.air.filter(p=>p.state==='departRequest'&&(!p.closeoutOptional||stage<=4&&(out.waitingGates.length>0||out.air.some(a=>a.kind==='in'&&!a.arrivalCredited))))){const opts=Object.keys(out.departOptions(p));if(opts.length)out.command(p.id,'dep'+(opts.includes(p.rwy)?p.rwy:opts[0]));}
  for(const p of out.air.filter(p=>p.kind==='in'&&(['requesting','around'].includes(p.state)&&(p.state!=='around'||out.tick-p.at>15*m.FPS)))){
   out.command(p.id,'land'+p.rwy);
  }
  if(out.wind!=='pending'&&!out.air.some(p=>noDispatch.has(p.state))){
   const x=out.air.find(p=>(p.state==='lined'||p.state==='hold')&&!out.air.some(o=>['approach','returning'].includes(o.state)&&eta(out,o)<(o.rwy===p.rwy?12:([2,3,4,5].includes(stage)?10:0))));
   if(x)out.command(x.id,'take');
  }
 }
 return {out,largest,moves,over};
}
