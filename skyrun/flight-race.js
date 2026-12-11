/* 3D campus course. The public v1's scoring and forward ring-plane crossing are retained. */
(function(root,factory){const m=factory();if(typeof module==='object')module.exports=m;else root.SkyRace=m;})(globalThis,function(){
'use strict';
const STAGES=['운동장','이루어짐 체육관','후문 붉은 벽돌길','본관 상공'];
const RADIUS=7,CENTER=2.2,TIME=60;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),yaw=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const nodes=[[-12,33,111],[6,29,62],[20,24,17],[39,28,-23],[59,34,-59],[57,39,-99],[28,45,-131],[-12,47,-146],[-53,44,-128],[-81,43,-96],[-103,35,-48],[-90,29,-5],[-58,29,39],[-14,33,66]].map(([x,y,z])=>({x,y,z}));
const START={...nodes[0],heading:yaw(nodes[0],nodes[1])};
const RINGS=nodes.slice(1).map((p,i)=>{
 const first=yaw(nodes[i],p),follow=nodes[i+2]?yaw(p,nodes[i+2]):first;
 return {...p,heading:first+wrap(follow-first)*.5,stage:i<3?0:i<6?1:i<10?2:3};
});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const path=[{...START,d:0,segment:0}];let total=0;
const ends=[];
function curve(a,b,c,d,t){return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);}
for(let i=0;i<nodes.length-1;i++){
 const anchors=[nodes[i-1]||nodes[i],nodes[i],nodes[i+1],nodes[i+2]||nodes[i+1]];
 for(let n=1;n<=35;n++){
  const q=Object.fromEntries(['x','y','z'].map(k=>[k,curve(...anchors.map(a=>a[k]),n/35)]));
  total+=dist(q,path.at(-1));path.push({...q,d:total,segment:i});
 }
 ends.push(total);
}
function pose(d,lane){
 const search=Math.max(0,Math.min(d,total));let lo=0,hi=path.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(path[mid].d<search)lo=mid;else hi=mid;}
 const a=path[lo],b=path[hi],f=(search-a.d)/(b.d-a.d),heading=yaw(path[Math.max(0,lo-2)],path[Math.min(path.length-1,hi+3)]);
 const dx=Math.sin(heading),dz=-Math.cos(heading),ahead=Math.min(path.length-1,hi+10);
 const turn=wrap(yaw(b,path[ahead])-heading);
 const pitch=Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z));
 const extra=d<0?d:Math.max(0,d-total);
 return {x:a.x+(b.x-a.x)*f+Math.cos(heading)*lane+dx*extra,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f+Math.sin(heading)*lane+dz*extra,heading,pitch,bank:Math.max(-.57,Math.min(.57,turn*1.8))};
}
function create(count){
 const n=count===5?5:count===1?1:0;
 const rivals=Array.from({length:n},(_,idx)=>{
  const lane=[-3.6,3.6,-1.8,1.8,0][idx],d=-2.5-idx*2.7;
  return {id:idx+1,lane,d,pace:[20.6,21.9,19.5,18.4,17.8][idx],finish:null,passed:0,...pose(d,lane)};
 });
 return {clock:TIME,next:0,score:0,combo:0,best:0,passed:0,centers:0,misses:0,done:null,finish:null,rivals,distToNext:Infinity,events:[]};
}
function cross(r,a,b){
 const nx=Math.sin(r.heading),nz=-Math.cos(r.heading);
 const pa=(a.x-r.x)*nx+(a.z-r.z)*nz,pb=(b.x-r.x)*nx+(b.z-r.z)*nz;
 if(pa>=0||pb<0)return null;
 const t=pa/(pa-pb);
 return Math.hypot(a.x+(b.x-a.x)*t-r.x,a.y+(b.y-a.y)*t-r.y,a.z+(b.z-a.z)*t-r.z);
}
function tick(s,a,b,dt,blocked=false){
 if(s.done||dt<=0)return [];
 s.clock=Math.max(0,s.clock-dt);const elapsed=TIME-s.clock,ev=[];
 for(const q of s.rivals){
  q.d+=dt*(q.pace+Math.sin(elapsed*.88+q.id*1.64)*1.8);
  while(q.passed<ends.length&&q.d>=ends[q.passed])q.passed++;
  if(q.passed===RINGS.length&&q.finish===null)q.finish=elapsed;
  Object.assign(q,pose(q.d,q.lane));
 }
 const r=RINGS[s.next];if(r)s.distToNext=dist(r,b);
 if(r&&!blocked){
  const off=cross(r,a,b);
  if(off!==null&&off<=RADIUS){
   const cent=off<=CENTER;s.passed++;s.next++;s.combo=cent?s.combo+1:0;s.best=Math.max(s.best,s.combo);
   s.score+=100+(cent?150+20*Math.max(0,s.combo-1):0);if(cent)s.centers++;
   ev.push({type:'gate',index:s.next-1,center:cent,combo:s.combo});
  }else if(off!==null&&off<=29){
   const same=s.lastMiss===s.next;
   s.lastMiss=s.next;s.combo=0;if(!same)s.misses++;
   if(!s.rivals.length&&s.next<RINGS.length-1)s.next++;
   ev.push({type:'miss'});
  }
 }
 if(s.next>=RINGS.length){s.done='finish';s.finish=elapsed;s.score+=Math.ceil(s.clock)*20;}
 else if(s.clock<=0){s.done='time';}
 if(s.done)ev.push({type:'end'});
 return ev;
}
function ranking(s){
 const human={id:0,passed:s.passed,finish:s.finish,close:s.distToNext};
 return [human,...s.rivals.map(r=>({id:r.id,passed:r.passed,finish:r.finish,close:Math.max(0,(ends[r.passed]??total)-r.d)}))].sort((a,b)=>b.passed-a.passed||((a.finish??Infinity)-(b.finish??Infinity))||a.close-b.close||a.id-b.id);
}
return {START,RINGS,STAGES,RADIUS,CENTER,TIME,create,tick,ranking,total};
});
