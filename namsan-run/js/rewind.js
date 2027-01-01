/* 되감기: 지난 몇 초를 적어 두었다가 거꾸로 돌려 준다 */
(function(root,make){const M=make();if(typeof module==='object')module.exports=M;else root.NamsanRewind=M;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const GAP=.1,BACK=3.6,TAKE=.85,LIMIT=3,COST=2,KEEP=50;
const shot=c=>{const o={};for(const k in c){const v=c[k];if(typeof v==='number'||typeof v==='boolean')o[k]=v;}return o;};
function make(race,{cost=race.mode==='time'?COST:0}={}){
 let tape=[],wait=0,run=null,left=LIMIT,used=0;const snap=()=>({t:race.time,cars:race.cars.map(shot)});
 const put=(a,b,k)=>race.cars.forEach((c,i)=>{const p=a.cars[i],q=b.cars[i];Object.assign(c,k<.5?p:q);for(const n of ['x','y','z','d','pitch','spin','offset'])c[n]=p[n]+(q[n]-p[n])*k;c.yaw=p.yaw+Math.atan2(Math.sin(q.yaw-p.yaw),Math.cos(q.yaw-p.yaw))*k;c.landed=0;c.hit=0;});
 return {get left(){return left;},get used(){return used;},get running(){return !!run;},get able(){return left>0&&!run&&race.phase==='race'&&tape.length>8&&!race.player.finish;},
  record(dt){if(run||race.phase!=='race')return;wait-=dt;if(wait>0)return;wait+=GAP;if(wait<0)wait=0;tape.push(snap());if(tape.length>KEEP)tape.shift();},
  start(){if(!this.able)return false;tape.push(snap());const last=tape.length-1,until=race.time-BACK+.05;let back=last;while(back>0&&tape[back].t>until)back--;run={from:last,to:back,t:0};left--;used++;return true;},
  // 거꾸로 도는 동안 참. 끝나면 그 자리에서 다시 달린다
  step(dt){if(!run)return false;run.t=Math.min(1,run.t+dt/TAKE);const e=run.t*run.t*(3-2*run.t),f=run.from+(run.to-run.from)*e,i=Math.min(tape.length-2,Math.floor(f)),k=f-i;put(tape[i],tape[i+1],k);race.time=tape[i].t+(tape[i+1].t-tape[i].t)*k;
   if(run.t>=1){const s=tape[run.to];race.cars.forEach((c,j)=>Object.assign(c,s.cars[j],{hit:0,landed:0}));race.time=s.t+cost;tape.length=0;wait=GAP;const at=s.t;run=null;this.done&&this.done(at);}return true;},done:null};
}
return {make,LIMIT,COST,BACK};
});
