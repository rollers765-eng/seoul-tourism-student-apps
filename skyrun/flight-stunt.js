/* Arcade aerobatics. Never change a ring's score or disable obstacle checks. */
(function(root,factory){const S=factory();if(typeof module==='object')module.exports=S;else root.SkyStunt=S;})(globalThis,function(){
'use strict';
const TURN=Math.PI*2, TAP_MS=290;
const type=d=>d==='left'||d==='right'||d==='up';
const blend=x=>x*x*(3-2*x);
function taps(){
 let axis=null,last=-Infinity;
 return {hit(dir,at,window=TAP_MS){
  if(!type(dir)){axis=null;last=-Infinity;return false;}
  const doubled=axis===dir&&at>last&&at-last<=window;
  axis=doubled?null:dir;last=doubled?-Infinity:at;return doubled;
 },clear(){axis=null;last=-Infinity;}};
}
function start(s,dir,floor,solid){
 if(!type(dir)||s.phase!=='air'||s.stunt||s.t<(s.stuntReadyAt||0))return false;
 const clearance=Math.max(floor(s.x,s.z),solid(s.x,s.z));
 if(s.y-clearance<(dir==='up'?14:11)||dir==='up'&&s.y>109)return false;
 s.stunt={dir,time:0,length:dir==='up'?2.12:1.02,heading:s.heading};
 s.bank=0;s.pitch=0;s.turn=0;s.climb=0;s.fxRoll=0;s.fxPitch=0;s.stuntEvent='';return true;
}
function stop(s,result){
 s.stunt=null;s.stuntReadyAt=s.t+.48;s.fxRoll=0;s.fxPitch=0;s.stuntEvent=result;
}
function step(s,dt,floor,solid){
 const m=s.stunt,mq=m.time/m.length,n=Math.min(m.length,m.time+dt),q=n/m.length,fwdX=Math.sin(m.heading),fwdZ=-Math.cos(m.heading);
 const isLoop=m.dir==='up',sign=m.dir==='left'?-1:1,theta=TURN*q;
 const forward=isLoop?s.speed*(n-m.time)*.68+15.2*(Math.sin(theta)-Math.sin(TURN*mq)):s.speed*(n-m.time);
 const side=isLoop?0:15*sign*(blend(q)-blend(mq)),rise=isLoop?15.2*(Math.cos(TURN*mq)-Math.cos(theta)):1.9*(Math.sin(Math.PI*q)-Math.sin(Math.PI*mq));
 const x=s.x+fwdX*forward+Math.cos(m.heading)*side,z=s.z+fwdZ*forward+Math.sin(m.heading)*side,y=s.y+rise;
 const mx=(x+s.x)*.5,mz=(z+s.z)*.5,my=(y+s.y)*.5;
 if(y<Math.max(floor(x,z)+5.7,solid(x,z))||my<Math.max(floor(mx,mz)+5.7,solid(mx,mz))||y>146){
  stop(s,'clearance');return s;
 }
 s.x=x;s.y=y;s.z=z;m.time=n;
 if(isLoop)s.fxPitch=theta;
 else{s.fxRoll=sign*TURN*blend(q);s.heading=m.heading+sign*.29*blend(q);}
 if(n>=m.length)stop(s,'done');
 return s;
}
return {taps,start,step};
});
