import {clamp,mix,TAU} from './physics.mjs';

export const NOZZLE_Y=4.26;
export const NOZZLE_RADIUS=.195;
export const TRAY_Y=-4.16;
const FIRST_TRAVEL=1.66, EASE_HEIGHT=55, MAX_HEAD=.72;
export const stackY=h=>.07+.095*h;
// The nozzle stays fixed; the hand keeps lowering to clear the rising swirl.
export const lowering=h=>Math.max(
 FIRST_TRAVEL*clamp((h-12)/(EASE_HEIGHT-12)),stackY(h)+MAX_HEAD-NOZZLE_Y
);
export const extraLowering=h=>Math.max(0,lowering(h)-FIRST_TRAVEL);
const STACK_RINGS=480, JOIN_RINGS=28, TIP_RINGS=15, SIDES=36, STRIDE=5;
const CAPACITY=STACK_RINGS+JOIN_RINGS+TIP_RINGS+4;

// Bottom to top. The last deposited point is also the root of the live feed or peak.
export function creamPath(s,path){
 const falling=s.state==='fall'||s.state==='failed', fall=clamp(s.fall/.9);
 const spill=fall*fall*(3-2*fall), live=s.state==='pour'&&(s.flowing===undefined||s.flowing&&s.hit);
 const moveX=s.x*1.35,moveY=-lowering(s.tall),moveZ=s.y*1.35;
 let count=0;
 const add=(x,y,z,r,flute=.145)=>{
  const o=count++*STRIDE;
  path[o]=x;path[o+1]=y;path[o+2]=z;path[o+3]=r;path[o+4]=flute;
 };
 const deposit=(h,x,z,flow)=>{
  const f=clamp(h/49), orbit=1.35*(1-.40*f);
  const y=stackY(h);
  const bend=(y+.14)**1.25;
  add(moveX+x*orbit+bend*(s.sx*.45+spill*s.sign*.75),
      moveY+y*(1-.87*spill)-bend*spill*.20,
      moveZ+z*orbit+bend*s.sy*.45,
      (.269-.078*f)*clamp(flow,.45,1.50)*(1+.24*spill));
 };
 if(s.samples.length){
  const first=s.samples[0];
  add(moveX+first.x*1.35,moveY-.11,moveZ+first.y*1.35,.002);
  const intervals=Math.min(STACK_RINGS-1,s.samples.length-1);
  for(let i=0;i<=intervals;i++){
   const p=s.samples[intervals?Math.round(i*(s.samples.length-1)/intervals):0];
   deposit(p.h,p.x,p.y,p.flow);
  }
 }
 if(live||(!falling&&count)){
  const last=s.samples.at(-1);
  if(live&&(!last||s.tall>last.h+.00001||Math.hypot(s.x+last.x,s.y+last.y)>.00001)){
   if(!count)add(moveX,moveY-.10,moveZ,.002);
   deposit(s.tall,-s.x,-s.y,s.flow);
  }
  const o=(count-1)*STRIDE, x=path[o], y=path[o+1], z=path[o+2], r=path[o+3];
  const back=Math.max(0,count-4)*STRIDE;
  const leadX=x-path[back], leadZ=z-path[back+2];
  const inverse=1/Math.max(.05,Math.hypot(leadX,leadZ));
  const dx=leadX*inverse, dz=leadZ*inverse;
  if(live){
   const gap=NOZZLE_Y-y;
   const shoulder=Math.min(.33,gap*.31);
   for(let i=1;i<=JOIN_RINGS;i++){
    const u=i/JOIN_RINGS,v=1-u;
    // Cubic centerline exits the coil tangentially and meets the stationary opening vertically.
    add(v*v*(x+u*(2*x+3*dx*shoulder)),
        y+gap*(3*v*u*u+u*u*u)+3*v*v*u*shoulder*.38,
        v*v*(z+u*(2*z+3*dz*shoulder)),
        mix(r,NOZZLE_RADIUS,u**1.35),mix(.117,.205,u**3));
   }
  }else{
   const height=r*(s.state==='short'?1.10:2.05);
   for(let i=1;i<=TIP_RINGS;i++){
    const u=i/TIP_RINGS, curl=r*(.8*u-.38*u*u);
    add(x+dx*curl,y+height*u,z+dz*curl,Math.max(.0005,r*(1-u)**1.6));
   }
  }
 }
 return count;
}

export function makeCream(T){
 const path=new Float32Array(CAPACITY*STRIDE);
 const vertices=new Float32Array(CAPACITY*SIDES*3);
 const normals=new Float32Array(vertices.length);
 const indices=new Uint16Array((CAPACITY-1)*SIDES*6);
 const radial=new Float32Array(SIDES*3);
 for(let j=0;j<SIDES;j++){
  const a=j*TAU/SIDES;
  radial.set([Math.cos(a),Math.sin(a),Math.cos(6*a)],j*3);
 }
 for(let i=0,k=0;i<CAPACITY-1;i++)for(let j=0;j<SIDES;j++){
  const a=i*SIDES+j,b=i*SIDES+(j+1)%SIDES;
  indices[k++]=a;indices[k++]=b;indices[k++]=a+SIDES;
  indices[k++]=b;indices[k++]=b+SIDES;indices[k++]=a+SIDES;
 }
 const geometry=new T.BufferGeometry();
 const position=new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
 const normal=new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',position);
 geometry.setAttribute('normal',normal);
 geometry.setIndex(new T.BufferAttribute(indices,1));
 const mesh=new T.Mesh(geometry,new T.MeshPhysicalMaterial({
  color:0xffedcf,roughness:.56,clearcoat:.05,clearcoatRoughness:.49
 }));
 mesh.frustumCulled=false;

 const tangent=new T.Vector3(), across=new T.Vector3(), binormal=new T.Vector3();
 const along=new T.Vector3(), around=new T.Vector3(), outward=new T.Vector3();
 function update(s,carrier){
  const n=creamPath(s,path);
  mesh.visible=n>1;
  geometry.setDrawRange(0,Math.max(0,n-1)*SIDES*6);
  across.set(1,0,0);
  for(let i=0;i<n;i++){
   const a=Math.max(0,i-1)*STRIDE,b=Math.min(n-1,i+1)*STRIDE,o=i*STRIDE;
   tangent.set(path[b]-path[a],path[b+1]-path[a+1],path[b+2]-path[a+2]).normalize();
   if(tangent.lengthSq()<.5)tangent.set(0,1,0);
   // Transport each cross section from its neighbor to avoid twisting at vertical tangents.
   across.addScaledVector(tangent,-across.dot(tangent));
   if(across.lengthSq()<.0001){
    across.set(0,Math.abs(tangent.y)<.9?1:0,Math.abs(tangent.y)<.9?0:1);
    across.addScaledVector(tangent,-across.dot(tangent));
   }
   across.normalize();
   binormal.crossVectors(tangent,across);
   for(let j=0;j<SIDES;j++){
    const c=j*3,k=(i*SIDES+j)*3;
    const u=radial[c],v=radial[c+1],r=path[o+3]*(1+path[o+4]*radial[c+2]);
    vertices[k]=path[o]-(carrier?.x??0)+r*(across.x*u+binormal.x*v);
    vertices[k+1]=path[o+1]-(carrier?.y??0)+.89*r*(across.y*u+binormal.y*v);
    vertices[k+2]=path[o+2]-(carrier?.z??0)+r*(across.z*u+binormal.z*v);
   }
  }
  for(let i=0;i<n;i++)for(let j=0;j<SIDES;j++){
   const a=(Math.max(0,i-1)*SIDES+j)*3,b=(Math.min(n-1,i+1)*SIDES+j)*3;
   const c=(i*SIDES+(j+SIDES-1)%SIDES)*3,d=(i*SIDES+(j+1)%SIDES)*3;
   const k=(i*SIDES+j)*3;
   along.set(vertices[b]-vertices[a],vertices[b+1]-vertices[a+1],vertices[b+2]-vertices[a+2]);
   around.set(vertices[d]-vertices[c],vertices[d+1]-vertices[c+1],vertices[d+2]-vertices[c+2]);
   outward.crossVectors(around,along).normalize();
   normals[k]=outward.x;normals[k+1]=outward.y;normals[k+2]=outward.z;
  }
  for(const attribute of [position,normal]){
   attribute.clearUpdateRanges();
   attribute.addUpdateRange(0,n*SIDES*3);
   attribute.needsUpdate=n>1;
  }
 }
 return {mesh,update};
}
