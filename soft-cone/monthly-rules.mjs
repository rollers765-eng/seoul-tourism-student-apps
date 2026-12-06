import {Cone,FPS,TAU,RAW_RANGE,MAX_POUR_TICKS,MAX_STACK_HEIGHT,SETTLE_TICKS,clamp,gate,mix} from './physics.mjs?v=cream-p01';

export const VERSION=4;
export const PRICE=Object.freeze({wonPerCm:100,maxShapeBonus:500,roundTo:10});
export const OPENING_RADIUS=1.015, GUIDE_RADIUS=.79, CONE_TRAVEL=1.35;
const GUIDE_ANGLE=2.5*TAU, LEVER_TICKS=12, SECTORS=16, SUPPORT_TICKS=168;
const smooth=1-Math.exp(-20/FPS);
export const orbitAt=h=>CONE_TRAVEL*(1-.40*clamp(h/49));
const angleBetween=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

export class MonthlyCone extends Cone{
 reset(){
  super.reset();
  Object.assign(this,{inputTicks:0,lever:0,armed:false,guideDone:false,guideAngle:0,
   direction:0,previousInput:null,flowing:false,hit:false,missed:0,caught:0,rimMask:0,
   lean:0,spacing:0,spacingCount:0,lastSector:-1,previousSector:-1,caughtTicks:0,supportIndex:0,supportCount:0,missSerial:0,landingX:0,landingZ:0});
  this.support??=new Float64Array(SUPPORT_TICKS*3);
  this.layers??=new Float64Array(SECTORS);
  this.layers.fill(NaN);
 }
 get guideVisible(){return (this.state==='idle'||this.state==='pour')&&!this.guideDone;}
 step(qx=0,qy=0){
  if(this.state!=='pour'){super.step();return;}
  this.inputTicks++;
  const rawX=qx*RAW_RANGE/127,rawZ=qy*RAW_RANGE/127;
  const raw=Math.hypot(rawX,rawZ),gated=gate(rawX,rawZ);
  const angle=Math.atan2(rawZ,rawX);
  const band=Math.abs(raw*CONE_TRAVEL-GUIDE_RADIUS)<=.16;
  const movingInside=raw>=.19&&raw*CONE_TRAVEL<=OPENING_RADIUS;
  const delta=movingInside&&this.previousInput!==null?angleBetween(angle,this.previousInput):0;
  this.previousInput=movingInside?angle:null;
  const coherent=band&&Math.abs(delta)<=.19;

  if(!this.armed){
   if(!movingInside||Math.abs(delta)>.19)this.guideAngle=0;
   else this.guideAngle+=delta;
   if(Math.abs(this.guideAngle)>=.12){
    this.armed=true;this.direction=Math.sign(this.guideAngle);this.guideAngle=0;
   }
  }
  if(this.armed&&this.lever<1)this.lever=Math.min(1,this.lever+1/LEVER_TICKS);
  if(this.lever<1){
   this.x=mix(this.x,gated.x,smooth);this.y=mix(this.y,gated.y,smooth);
   this.r=Math.hypot(this.x,this.y);this.angle=Math.atan2(this.y,this.x);
   this.raw=raw;
   this.landingX=-this.x*CONE_TRAVEL;this.landingZ=-this.y*CONE_TRAVEL;
   return;
  }

  this.flowing=true;
  this.oldHeight=this.tall;this.oldCoil=this.coil;
  super.step(qx,qy);
  if(this.state!=='pour')this.stopFeed();
  if(!this.hit||!coherent)this.guideAngle=0;
  else if(!this.guideDone){
   this.guideAngle+=delta*this.direction;
   // Opposite travel first cancels previous progress. A sustained reversal starts a new lap.
   if(this.guideAngle<-.16){this.direction*=-1;this.guideAngle=0;}
   if(this.guideAngle>=GUIDE_ANGLE)this.guideDone=true;
  }
 }
 deposit(){
  const h=this.oldHeight, orbit=orbitAt(h);
  this.landingX=-this.x*orbit;this.landingZ=-this.y*orbit;
  const withinLip=Math.hypot(this.landingX,this.landingZ)<=OPENING_RADIUS;
  this.hit=h<3.6&&withinLip;
  // A dose can land on the lip while the first layer is forming, or overlap
  // an exposed turn of the existing tube. Match the tube's cone-local coordinates.
  for(let i=0;withinLip&&!this.hit&&i<this.supportCount;i++){
   const o=i*3;
   if(h-this.support[o]>5)continue;
   if(Math.hypot(this.support[o+1]-this.landingX,this.support[o+2]-this.landingZ)<=.40)this.hit=true;
  }
  const dose=(this.tall-h)*this.flow;
  if(!this.hit){
   this.tall=h;this.coil=this.oldCoil;
   this.missed+=dose;this.missSerial++;
   return;
  }
  this.caught+=dose;
  this.lean+=Math.hypot(this.sx,this.sy);
  this.caughtTicks++;
  const radial=Math.hypot(this.landingX,this.landingZ);
  if(radial>.30){
   const angle=(Math.atan2(this.landingZ,this.landingX)+TAU)%TAU;
   const sector=Math.floor(angle*SECTORS/TAU);
   if(h<6&&Math.abs(radial-GUIDE_RADIUS)<=.20)this.rimMask|=1<<sector;
   if(sector!==this.lastSector){
    const pitch=h-this.layers[sector];
    if(sector!==this.previousSector&&Number.isFinite(pitch)){
     this.spacing+=clamp(1-Math.abs(pitch-4.15)/4.15);
     this.spacingCount++;
    }
    this.layers[sector]=h;
    this.previousSector=this.lastSector;this.lastSector=sector;
   }
  }
  this.support.set([this.tall,-this.x*orbitAt(this.tall),-this.y*orbitAt(this.tall)],this.supportIndex*3);
  this.supportIndex=(this.supportIndex+1)%SUPPORT_TICKS;
  this.supportCount=Math.min(SUPPORT_TICKS,this.supportCount+1);
  super.deposit();
 }
 stopFeed(){this.flowing=false;this.lever=0;}
 finish(){super.finish();this.stopFeed();}
 cancel(){
  if(this.state==='settle')this.state='short';
  super.cancel();this.stopFeed();
 }
 score(){
  if(this.state!=='done')return null;
  const ticks=Math.max(1,this.caughtTicks),doses=this.caught+this.missed;
  let sectors=0;
  for(let i=0;i<SECTORS;i++)sectors+=(this.rimMask>>i)&1;
  const shape={
   balance:Math.round(100*clamp(1-this.lean/ticks/.46)),
   spacing:Math.round(100*this.spacing/Math.max(1,this.spacingCount)),
   rim:Math.round(100*sectors/SECTORS),
   clean:Math.round(100*this.caught/doses)
  };
  const shapeScore=Math.round((shape.balance+shape.spacing+shape.rim+shape.clean)/4);
  const price=Math.round((this.result/10*PRICE.wonPerCm+shapeScore/100*PRICE.maxShapeBonus)/PRICE.roundTo)*PRICE.roundTo;
  return {height:this.result,shape,shapeScore,price};
 }
}

export function replayMonthly(proof){
 if(![3,VERSION].includes(proof?.version)||!Array.isArray(proof.frames)||!proof.frames.length||proof.frames.length>MAX_POUR_TICKS)return null;
 let ticks=0;
 for(const item of proof.frames){
  if(!Array.isArray(item)||item.length!==3)return null;
  const [x,y,count]=item;
  if(!Number.isInteger(x)||Math.abs(x)>127||!Number.isInteger(y)||Math.abs(y)>127||
     !Number.isInteger(count)||count<1||(ticks+=count)>MAX_POUR_TICKS)return null;
 }
 const cone=new MonthlyCone(false,proof.version);
 cone.start(...proof.frames[0].slice(0,2));
 let inputPosition=0;
 for(const [x,y,count] of proof.frames)for(let i=0;i<count;i++){
  cone.step(x,y);
  if(cone.state!=='pour')return null;
  if(++inputPosition<ticks&&proof.version===VERSION&&cone.tall>=MAX_STACK_HEIGHT)return null;
 }
 cone.finish();
 for(let i=0;i<SETTLE_TICKS&&cone.state==='settle';i++)cone.step();
 return cone.score();
}

export function cleanNickname(value){
 if(typeof value!=='string')return null;
 const n=value.normalize('NFKC').trim();
 if(!/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9 _-]{2,10}$/.test(n))return null;
 const flat=n.toLowerCase().replace(/[\s_-]/g,'');
 return flat.length>=2&&!/(씨발|시발|ㅅㅂ|ㅂㅅ|병신|개새끼|좆|fuck|shit|bitch|asshole)/i.test(flat)?n:null;
}
