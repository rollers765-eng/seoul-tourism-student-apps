/* Small standalone arcade model. STR geometry and trajectories are read only. */
(function(root,factory){const model=factory(typeof module==='object'?require('./flight-stunt.js'):root.SkyStunt);if(typeof module==='object')module.exports=model;else root.SkyFree=model;})(typeof globalThis==='object'?globalThis:this,function(Stunt){
'use strict';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const ease=(rate,dt)=>1-Math.exp(-rate*dt);
const lerp=(a,b,t)=>a+(b-a)*t;
const START=Object.freeze({x:15,y:31,z:55,heading:0});
const BASE=22,FAST=34,MIN_CLEARANCE=8,LIMIT=335,WHEEL_HEIGHT=1.3*.72;
function create(){return {...START,speed:BASE,bank:0,pitch:0,boost:1,boosting:false,turn:0,climb:0,lifted:false,t:0,phase:"air",plan:null,stunt:null,stuntReadyAt:0,fxRoll:0,fxPitch:0,stuntEvent:""};}
function step(s,input,dt,floor,solid=()=>-Infinity){
 dt=clamp(dt,0,.05);if(!dt)return s;
 const ox=s.x,oz=s.z,phase=s.phase;
 s.t+=dt;if(s.phase!=="air"){guided(s,dt,floor,solid);return keepClear(s,ox,oz,dt,solid,phase);}
 s.turn=lerp(s.turn,clamp(input.x||0,-1,1),ease(9,dt));s.climb=lerp(s.climb,clamp(input.y||0,-1,1),ease(9,dt));
 s.bank=lerp(s.bank,s.turn*.78,ease(4.6,dt));s.pitch=lerp(s.pitch,s.climb*.42,ease(3.8,dt));
 s.boosting=!!input.boost&&s.boost>0;s.pushed=false;
 s.boost=clamp(s.boost+(s.boosting?-.45:input.boost?0:.18)*dt,0,1);
 s.speed=lerp(s.speed,s.boosting?FAST:BASE,ease(2.6,dt));
 if(s.stunt){s.turn=s.climb=s.pitch=s.bank=0;return Stunt.step(s,dt,floor,solid);}
 s.heading+=s.bank*1.15*dt;
 const edge=Math.hypot(s.x,s.z);
 if(edge>LIMIT-26){
  const want=Math.atan2(-s.x,s.z),delta=Math.atan2(Math.sin(want-s.heading),Math.cos(want-s.heading)),strength=clamp((edge-LIMIT+26)/26,0,1);
  s.heading+=clamp(delta,-1.1,1.1)*ease(strength*2.4,dt);
 }
 s.x+=Math.sin(s.heading)*Math.cos(s.pitch)*s.speed*dt;
 s.z-=Math.cos(s.heading)*Math.cos(s.pitch)*s.speed*dt;
 s.y+=Math.sin(s.pitch)*s.speed*dt;
 const min=floor(s.x,s.z)+MIN_CLEARANCE;s.lifted=s.y<min;
 s.y=clamp(s.y,min,146);if(s.lifted&&s.pitch<0)s.pitch*=.6;
 return keepClear(s,ox,oz,dt,solid,phase);
}
function keepClear(s,x,z,dt,solid,phase){
 const roof=Math.max(solid(s.x,s.z),solid((s.x+x)*.5,(s.z+z)*.5));
 if(s.y>=roof)return s;
 if(phase==='rollout'||phase==='parked'){s.x=x;s.z=z;s.speed=0;return s;}
 s.x=x;s.z=z;s.y=Math.min(roof+.08,s.y+9*dt);s.lifted=s.pushed=true;
 return s;
}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const point=(q,t)=>{const u=1-t;return {x:u*u*u*q[0].x+3*u*u*t*q[1].x+3*u*t*t*q[2].x+t*t*t*q[3].x,z:u*u*u*q[0].z+3*u*u*t*q[1].z+3*u*t*t*q[2].z+t*t*t*q[3].z};};
function flightAction(s,p){
 if(s.stunt)return false;
 if(s.phase==='approach'||s.phase==='final'){s.phase='air';s.plan=null;return true;}
 if(s.phase==='parked'){s.phase='takeoff';s.plan.run=0;return true;}
 if(s.phase!=='air'||Math.hypot(s.x-p.x,s.z-p.z)>p.radius)return false;
 const aim=[-1,1].map(dir=>({dir,x:p.x,z:p.z-dir*60}));
 const cost=q=>Math.hypot(s.x-q.x,s.z-q.z)+Math.abs(wrap(Math.atan2(q.x-s.x,s.z-q.z)-s.heading))*14+Math.abs(wrap((q.dir<0?0:Math.PI)-s.heading))*4;
 const a=aim.sort((u,v)=>cost(u)-cost(v))[0], d=Math.hypot(s.x-a.x,s.z-a.z),lead=clamp(d*.42,18,41);
 const q=[{x:s.x,z:s.z},{x:s.x+Math.sin(s.heading)*lead,z:s.z-Math.cos(s.heading)*lead},{x:a.x,z:a.z-a.dir*clamp(d*.38,17,33)},a];
 const route=[{...q[0],distance:0}];let length=0;
 for(let i=1;i<=120;i++){const next=point(q,i/120),old=route[i-1];length+=Math.hypot(next.x-old.x,next.z-old.z);route.push({...next,distance:length});}
 s.plan={p,dir:a.dir,start:a.z,touch:p.z-a.dir*21,route,length,dist:0,index:1,alt:s.y};
 s.phase='approach';s.boosting=false;return true;
}
function guided(s,dt,floor,solid){
 const plan=s.plan,{p,dir}=plan,oldY=s.y,oldHeading=s.heading;
 const prevDist=plan.dist,prevIndex=plan.index,oldX=s.x,oldZ=s.z;
 const ground=p.y+WHEEL_HEIGHT,facing=dir<0?0:Math.PI;
 s.boosting=false;s.boost=Math.min(1,s.boost+.19*dt);s.lifted=false;s.turn=s.climb=0;
 if(s.phase==='approach'){
  s.speed=lerp(s.speed,18.2,ease(1.7,dt));plan.dist=Math.min(plan.length,plan.dist+s.speed*dt);
  const r=plan.route;while(plan.index<r.length-1&&r[plan.index].distance<plan.dist)plan.index++;
  const a=r[plan.index-1],b=r[plan.index],k=clamp((plan.dist-a.distance)/Math.max(.001,b.distance-a.distance),0,1);
  s.x=lerp(a.x,b.x,k);s.z=lerp(a.z,b.z,k);
  const ahead=r[Math.min(r.length-1,plan.index+3)];
  if(Math.hypot(ahead.x-s.x,ahead.z-s.z)>.035)s.heading+=wrap(Math.atan2(ahead.x-s.x,s.z-ahead.z)-s.heading)*ease(10,dt);
  const q=clamp(plan.dist/plan.length,0,1);
  let safe=floor(s.x,s.z)+9;
  for(let j=plan.index;j<r.length&&r[j].distance-plan.dist<32;j+=3){
   const v=r[j],ahead=Math.max(0,v.distance-plan.dist);safe=Math.max(safe,floor(v.x,v.z)+9-ahead*.28);
  }
  const climb=lerp(s.y,Math.max(lerp(plan.alt,p.y+17,q*q*(3-2*q)),safe),ease(3.4,dt))-s.y;
  s.y+=clamp(climb,-7.5*dt,9*dt);
  if(s.y<Math.max(solid(s.x,s.z),solid((oldX+s.x)*.5,(oldZ+s.z)*.5))){plan.dist=prevDist;plan.index=prevIndex;}
  else if(plan.dist>=plan.length){plan.finalY=s.y;s.phase='final';}
 }else if(s.phase==='final'){
  s.heading+=wrap(facing-s.heading)*ease(9,dt);
  s.speed=lerp(s.speed,13.4,ease(1.45,dt));
  s.z+=dir*Math.min(Math.abs(plan.touch-s.z),s.speed*dt);
  const k=clamp((s.z-plan.start)/(plan.touch-plan.start),0,1);
  const wanted=ground+(plan.finalY-ground)*(1-k)**1.32;
  const ahead=Math.abs(s.z-p.z)>p.length/2-4;
  s.y=Math.max(wanted,ahead?floor(s.x,s.z)+1.3:ground);
  if(k>=1){s.phase='rollout';s.y=ground;}
 }else if(s.phase==='rollout'){
  s.speed=Math.max(0,s.speed-5.1*dt);s.z+=dir*s.speed*dt;s.y=ground;
  if(!s.speed)s.phase='parked';
 }else if(s.phase==='takeoff'){
  s.speed=Math.min(21,s.speed+8.4*dt);s.z+=dir*s.speed*dt;plan.run+=s.speed*dt;
  if(s.speed>10.8)s.y+=Math.min(7.0,(s.speed-10.8)*1.6)*dt;
  if(s.y>=p.y+10&&s.y>=floor(s.x,s.z)+MIN_CLEARANCE){s.phase='air';s.plan=null;}
 }
 const yaw=wrap(s.heading-oldHeading)/dt,pitch=Math.atan2(s.y-oldY,Math.max(.001,s.speed*dt));
 s.bank=lerp(s.bank,clamp(yaw*.61,-.58,.58),ease(5.4,dt));
 s.pitch=lerp(s.pitch,clamp(pitch,-.21,.29),ease(5.1,dt));
 // Level the main gear during the last metre of flare.
 if(s.phase!=='air'&&s.y-ground<1){
  const flare=clamp(s.y-ground,0,1);
  s.pitch*=flare;s.bank*=flare;
 }
 return s;
}
return {create,step,flightAction,START,BASE,FAST,MIN_CLEARANCE,LIMIT,WHEEL_HEIGHT};
});
