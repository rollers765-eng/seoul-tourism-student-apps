export const FPS=60, SETTLE_TICKS=120, MAX_POUR_TICKS=4500, MAX_STACK_HEIGHT=55, RAW_RANGE=1.48, TAU=Math.PI*2;
export const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const gate=(x,y,max=1)=>{const r=Math.hypot(x,y);return r>max?{x:x/r*max,y:y/r*max}:{x,y};};
const angleDelta=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function quantize(x,y){return [Math.round(clamp(x/RAW_RANGE,-1,1)*127)||0,Math.round(clamp(y/RAW_RANGE,-1,1)*127)||0];}
const turnEase=1-Math.exp(-1/13), easeSettle=1-Math.exp(-5/FPS);
const PROFILES={
  3:Object.freeze({follow:1-Math.exp(-20/FPS),slow:2.35,fast:6.45,mound:.38,thin:.20,flow:.13,bend:.45}),
  4:Object.freeze({follow:1-Math.exp(-12/FPS),slow:2.6,fast:6.0,mound:.46,thin:.30,flow:.23,bend:.68})
};
export class Cone{
 constructor(visual=true,version=4){if(!PROFILES[version])throw new RangeError('Unsupported physics version');this.visual=visual;this.version=version;this.profile=PROFILES[version];this.reset();}
 reset(){
  Object.assign(this,{state:'idle',ticks:0,time:0,tall:0,x:0,y:0,r:0,raw:0,angle:0,rhythm:0,mound:0,thin:0,
   debt:0,sx:0,sy:0,vx:0,vy:0,load:0,coil:0,settled:0,result:0,samples:[],fall:0,sign:1,lastDeposit:0,flow:1,reason:''});
 }
 start(qx=0,qy=0){
  this.reset();this.state='pour';const z=gate(qx*RAW_RANGE/127,qy*RAW_RANGE/127);
  this.x=z.x;this.y=z.y;this.r=Math.hypot(z.x,z.y);this.angle=Math.atan2(z.y,z.x);
 }
 finish(){
  if(this.state!=='pour')return;
  if(this.tall<1.2||this.coil<.26){this.state='short';return;}
  this.state='settle';
 }
 cancel(){if(this.state==='pour')this.state='short';}
 point(){return {h:this.tall,x:-this.x,y:-this.y,flow:this.flow};}
 deposit(){
  if(!this.visual)return;
  const point=this.point(),prev=this.samples.at(-1);
  if(!prev||this.tall-prev.h>.11||Math.hypot(point.x-prev.x,point.y-prev.y)>.055)this.samples.push(point);
 }
 step(qx=0,qy=0){
  if(this.state==='fall'){this.fall+=1/FPS;if(this.fall>=.9)this.state='failed';return;}
  const pour=this.state==='pour';if(!pour&&this.state!=='settle')return;
  this.time+=1/FPS;const profile=this.profile;
  if(pour){
   this.ticks++;const x=qx*RAW_RANGE/127,y=qy*RAW_RANGE/127,z=gate(x,y),ox=this.x,oy=this.y, oldR=this.r;
   this.raw=Math.hypot(x,y);this.x=mix(ox,z.x,profile.follow);this.y=mix(oy,z.y,profile.follow);
   this.r=Math.hypot(this.x,this.y);const a=Math.atan2(this.y,this.x);
   const turn=this.r>.13&&oldR>.13?Math.abs(angleDelta(a-this.angle))*FPS:0;
   const pace=Math.min(22,turn);this.angle=a;this.rhythm=mix(this.rhythm,pace,turnEase);
   const desired=Math.max(.40,.63-this.tall*.0033);
   const radiusOK=clamp(1-(Math.abs(this.r-desired)-.12)*1.52);
   const slow=clamp((profile.slow-this.rhythm)/profile.slow),fast=clamp((this.rhythm-profile.fast)/4.8);
   const quality=radiusOK*(1-.78*slow)*(1-.63*fast);
   this.flow=mix(this.flow,clamp(.99+.53*slow-.59*fast,.45,1.50),profile.flow);
   this.coil+=pace/TAU/FPS*radiusOK;
   this.mound=clamp(this.mound+(slow*.77-quality*.35)/FPS,0,3.70);
   this.thin=clamp(this.thin+(fast*.55-quality*.29)/FPS,0,2.3);
   this.debt=clamp(this.debt+((this.raw>1.15?(this.raw-1.03)*7.3:0)+(this.r>.91?.13:0)-(this.raw<.97?.31:0))/FPS,0,2);
   this.tall+=(.74+quality*2.18+slow*.71-fast*.36)/FPS;
   this.deposit();
  }else{this.settled++;this.x=mix(this.x,0,easeSettle);this.y=mix(this.y,0,easeSettle);}
  const h=clamp(this.tall/48,0,1.8), sign=this.sx<-.035?-1:1;
  const targetX=(pour?-this.x*.29:0)+sign*clamp(this.mound*.28)*h, targetY=pour?-this.y*.25:0;
  const k=10-h*4.1,d=2.15+Math.max(0,1-h)*1.6;
  this.vx+=((targetX-this.sx)*k-this.vx*d)/FPS;
  this.vy+=((targetY-this.sy)*k-this.vy*d)/FPS;
  this.sx+=this.vx/FPS;this.sy+=this.vy/FPS;
  this.load=h**1.72*.78+this.mound*profile.mound+this.thin*profile.thin+this.debt*.49+Math.hypot(this.sx,this.sy)*profile.bend;
  if(this.debt>=1.31||this.load>=1.10){
   this.state='fall';this.sign=sign;this.fall=0;
   this.reason=this.debt>=1.31?'range':this.mound>1.2?'mound':this.thin>1.2?'thin':'weight';
   return;
  }
  if(!pour&&this.settled>=SETTLE_TICKS){this.state='done';this.result=Math.floor(this.tall*10);}
 }
}
export function validateProof(proof){
 if(proof?.version!==2||!Array.isArray(proof.frames)||proof.frames.length<1||proof.frames.length>MAX_POUR_TICKS)return null;
 let n=0;
 for(const triple of proof.frames){if(!Array.isArray(triple)||triple.length!==3)return null;
  const [x,y,t]=triple;if(!Number.isInteger(x)||Math.abs(x)>127||!Number.isInteger(y)||Math.abs(y)>127||!Number.isInteger(t)||t<1||(n+=t)>MAX_POUR_TICKS)return null;
 }
 const s=new Cone(false,3);s.start(...proof.frames[0].slice(0,2));
 for(const [x,y,t] of proof.frames)for(let i=0;i<t;i++){s.step(x,y);if(s.state!=='pour')return null;}
 s.finish();for(let i=0;i<SETTLE_TICKS&&s.state==='settle';i++)s.step();
 return s.state==='done'&&s.result>0?s.result:null;
}
