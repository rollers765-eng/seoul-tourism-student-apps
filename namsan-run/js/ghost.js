/* 유령차: 내 가장 빠른 달리기를 0.1초마다 적어 두었다가 나란히 달리게 한다. 기록은 이 기기에만 남는다 */
(function(root,make){const M=make();if(typeof module==='object')module.exports=M;else root.NamsanGhost=M;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const GAP=.1,SC=[20,20,20,400,10],mix=(a,b,t)=>a+(b-a)*t;
// 한 칸: x, y, z, 방향(이어진 각), 거리, 표시(1 부스트, 2 브레이크)
function recorder(){let rows=[],next=0,yaw=null;return {
  add(t,c){if(t+1e-6<next)return;let y=c.yaw;if(yaw!==null)y=yaw+Math.atan2(Math.sin(c.yaw-yaw),Math.cos(c.yaw-yaw));yaw=y;while(next<=t+1e-6){rows.push([c.x,c.y,c.z,y,c.d,(c.boosting?1:0)+(c.braking?2:0)]);next+=GAP;}},
  // 되감으면 그 뒤에 적은 것을 지운다
  cut(t){const n=Math.max(0,Math.floor(t/GAP+1e-6));rows.length=Math.min(rows.length,n);next=rows.length*GAP;yaw=rows.length?rows[rows.length-1][3]:null;},
  reset(){rows=[];next=0;yaw=null;},get rows(){return rows;}};}
function pack(rows,info){const was=[0,0,0,0,0];return {v:1,...info,n:rows.length,s:rows.map(r=>r.slice(0,5).map((v,i)=>{const q=Math.round(v*SC[i]),d=q-was[i];was[i]=q;return d;}).join(',')+(r[5]?','+r[5]:'')).join(';')};}
function unpack(o){if(!o||o.v!==1||typeof o.s!=='string'||!(o.time>0))return null;const was=[0,0,0,0,0],rows=[];for(const p of o.s.split(';')){const a=p.split(',').map(Number);if(a.length<5||!a.every(Number.isFinite))return null;rows.push([...was.map((w,i)=>(was[i]=w+a[i])/SC[i]),a[5]||0]);}return rows.length>10?{time:o.time,car:String(o.car||''),name:String(o.name||''),rows}:null;}
// 시각 t의 모습. 달리는 차와 같은 이름의 값을 돌려주어 차 그림이 그대로 받아 쓴다
function player(g){const R=g.rows,c={x:0,y:0,z:0,yaw:0,d:0,vx:0,vz:0,speed:0,steer:0,spin:0,pitch:0,air:0,slip:0,yawRate:0,landed:0,boosting:false,braking:false,isPlayer:false};let last=-1;
 return {car:c,ghost:g,at(t){const f=Math.max(0,Math.min(R.length-1.001,t/GAP)),i=f|0,k=f-i,a=R[i],b=R[i+1];c.x=mix(a[0],b[0],k);c.y=mix(a[1],b[1],k);c.z=mix(a[2],b[2],k);c.yaw=mix(a[3],b[3],k);c.d=mix(a[4],b[4],k);c.vx=(b[0]-a[0])/GAP;c.vz=(b[2]-a[2])/GAP;c.speed=Math.hypot(c.vx,c.vz);c.pitch=Math.atan2(b[1]-a[1],Math.max(1,c.speed*GAP));c.yawRate=(b[3]-a[3])/GAP;c.steer=Math.max(-1,Math.min(1,-c.yawRate*.9));c.boosting=!!(a[5]&1);c.braking=!!(a[5]&2);if(last>=0&&t>last)c.spin+=c.speed*(t-last)/.34;last=t;c.done=t>=(R.length-1)*GAP;return c;},
  // 유령차가 거리 d를 지난 시각
  when(d){let lo=0,hi=R.length-1;if(d>=R[hi][4])return g.time;while(hi-lo>1){const m=(lo+hi)>>1;if(R[m][4]<=d)lo=m;else hi=m;}const a=R[lo][4],b=R[hi][4];return (lo+(b>a?Math.max(0,d-a)/(b-a):0))*GAP;}};}
return {GAP,recorder,pack,unpack,player};
});
