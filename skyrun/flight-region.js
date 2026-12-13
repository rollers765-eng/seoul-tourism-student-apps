/* Fictional flight scenery beyond the exact STR campus. All measurements are game metres. */
(function(root,factory){const C=factory();if(typeof module==='object')module.exports=C;else root.SkyRegion=C;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const RUNWAY=Object.freeze({x:-87,z:-42,y:20.75,length:70,width:14,radius:145});
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const ROADS=[
 [-62,-106,-62,83,2.8],[55.5,-106,55.5,83,2.8],[-305,83,305,83,3.9],
 [-305,144,305,144,3.4],[-305,216,305,216,3.0],[-305,282,305,282,2.7],
 [-310,-106,305,-106,3.8],[-310,-156,305,-156,3.0],
 [-125,-106,-125,282,3.3],[-188,-156,-188,282,3.15],[-252,-156,-252,282,2.9],
 [104,-156,104,282,3.0],[172,-156,172,282,3.1],[242,-156,242,282,3.1],
 [0,83,0,282,3.0]
];
function distance(x,z,r){const [a,b,c,d]=r,dx=c-a,dz=d-b,k=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a-dx*k,z-b-dz*k);}
function inRunway(x,z,p=RUNWAY,margin=0){return Math.abs(x-p.x)<=p.width/2+margin&&Math.abs(z-p.z)<=p.length/2+margin;}
// Keep the original village seed sequence, then trim the new approach corridor.
function villageClearing(x,z,r){
 return (Math.abs(x+87)<24+r&&Math.abs(z+19)<93+r)||(Math.abs(x+70)<22+r&&Math.abs(z-26)<9+r);
}
function inReserve(x,z,r=0){
 return Math.abs(x-RUNWAY.x)<RUNWAY.width/2+15+r&&Math.abs(z-RUNWAY.z)<RUNWAY.length/2+91+r;
}
function roadClear(x,z,r=0){return ROADS.every(road=>distance(x,z,road)>road[4]+2+r);}
const outside=(x,z,r=0)=>x-r>77||x+r<-74||z-r>89||z+r<-82;
function ridge(x,z){const ell=(cx,cz,sx,sz,h)=>h*Math.exp(-(((x-cx)/sx)**2+((z-cz)/sz)**2));return ell(-145,-287,76,65,39)+ell(-8,-336,115,73,57)+ell(170,-290,96,65,51)+ell(303,-214,87,118,35)+ell(-344,-179,74,95,38)+ell(175,190,95,85,24)+ell(-211,111,74,93,15);}
function height(base,x,z){
 const h=base(x,z),m=smooth((Math.max(Math.abs(x),Math.abs(z))-100)/133);
 const natural=h+m*(ridge(x,z)+Math.sin(x*.029+z*.019)*4+Math.cos(z*.024)*4);
 const p=RUNWAY;
 // Flat through both thresholds, including a full terrain cell outside the strip.
 const across=smooth((Math.abs(x-p.x)-p.width/2-6)/17);
 const along=smooth((Math.abs(z-p.z)-p.length/2-20)/(z<p.z?115:82));
 const blend=(1-across)*(1-along);
 return natural+(p.y-natural)*blend;
}
function layout(){
 let seed=711;const r=()=>((seed=seed*16807%2147483647)/2147483647),buildings=[],trees=[],grounds=[];
 const meadows=[{x:-157,z:112,r:18,pond:true},{x:132,z:-70,r:20,pond:true},{x:75,z:160,r:19},{x:-219,z:-46,r:22},{x:139,z:191,r:24},{x:7,z:-130,r:17}];
 const open=(x,z,r)=>meadows.every(m=>Math.hypot(x-m.x,z-m.z)>=m.r+r);
 const xs=[-310,-252,-188,-125,-62,0,55.5,104,172,242,305],zs=[-156,-106,-42,22,83,144,216,282];
 for(let j=0;j<zs.length-1;j++)for(let i=0;i<xs.length-1;i++){
  const x0=xs[i],x1=xs[i+1],z0=zs[j],z1=zs[j+1];
  if((i+j*2)%6===1||(i*2+j)%8===4)continue;
  for(let iz=0;iz<2;iz++)for(let ix=0;ix<3;ix++){
   const x=x0+(x1-x0)*(.20+ix*.30)+(r()-.5)*3,z=z0+(z1-z0)*(.27+iz*.46)+(r()-.5)*4;
   if(Math.hypot(x,z)>340||((i*3+ix+j+iz)%5===2))continue;
   const apartment=(i*3+j+iz)%8===0,w=apartment?8+r()*4:5+r()*3,d=apartment?5+r()*3:4+r()*2,h=apartment?5.6+r()*1.8:2.65+r()*2.2;
   const radius=Math.hypot(w,d)/2+1;
   if(!outside(x,z,radius)||!open(x,z,radius)||villageClearing(x,z,radius)||!roadClear(x,z,radius)||buildings.some(b=>Math.hypot(x-b.x,z-b.z)<b.r+radius))continue;
   buildings.push({x,z,w,d,h,r:radius,apartment,tint:Math.floor(r()*6)});
  }
 }
 for(let i=0;i<1750;i++){
  const x=r()*790-395,z=r()*695-407,h=2.2+r()*4.8,k=h*.35;
  if(!outside(x,z,k)||!open(x,z,k)||villageClearing(x,z,k)||!roadClear(x,z,k)||Math.hypot(x,z)>402||buildings.some(b=>Math.hypot(x-b.x,z-b.z)<b.r+k))continue;
  if(z> -161&&Math.sin(x*.063)*Math.cos(z*.052)<-.18&&r()<.85)continue;
  trees.push({x,z,h,r:k,tint:Math.floor(r()*5),pine:z<-155||r()<.38});
 }
 const clear=q=>!inReserve(q.x,q.z,q.r);
 return {buildings:buildings.filter(clear),trees:trees.filter(clear),meadows};
}
return {RUNWAY,ROADS,distance,inRunway,inReserve,roadClear,height,layout};
});
