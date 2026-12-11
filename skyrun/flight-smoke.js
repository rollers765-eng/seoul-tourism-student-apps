/* Bounded, GPU-drawn white wingtip vapour. The flight model never reads it. */
(function(root){
'use strict';
function create(T,scene){
 const count=100,position=new Float32Array(count*3),opacity=new Float32Array(count),diameter=new Float32Array(count);
 const data=Array.from({length:count},()=>({age:2,x:0,y:0,z:0,dx:0,dz:0}));
 const g=new T.BufferGeometry(),p=new T.BufferAttribute(position,3).setUsage(T.DynamicDrawUsage),a=new T.BufferAttribute(opacity,1).setUsage(T.DynamicDrawUsage),d=new T.BufferAttribute(diameter,1).setUsage(T.DynamicDrawUsage);
 g.setAttribute('position',p);g.setAttribute('aOpacity',a);g.setAttribute('aDiameter',d);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{focal:{value:540}},vertexShader:`
 attribute float aOpacity;attribute float aDiameter;varying float vapour;uniform float focal;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*p;
 gl_PointSize=clamp(focal*aDiameter/max(1.0,-p.z),1.0,57.0);
 vapour=aOpacity*(1.0-smoothstep(125.0,285.0,-p.z));}
 `,fragmentShader:`
 varying float vapour;
 void main(){vec2 p=gl_PointCoord*2.0-1.0;float r=length(p);
 float edge=(1.0-smoothstep(0.05,1.0,r))*(.90+.10*cos(p.x*14.0+p.y*12.0));
 gl_FragColor=vec4(.89,.95,1.0,vapour*edge);}
 `});
 const points=new T.Points(g,material);points.frustumCulled=false;points.visible=false;scene.add(points);
 const tip=new T.Vector3();let cursor=0,carry=0,alive=0,emitted=0;
 function reset(){for(const o of data)o.age=2;cursor=carry=alive=emitted=0;points.visible=false;}
 function update(dt,plane,s,emit,focal){
  material.uniforms.focal.value=focal;
  carry=emit?carry+dt:0;
  if(carry>=.029){
   carry-=.029;plane.tilt.updateWorldMatrix(true,false);
   for(const side of [-1,1]){
    tip.set(side*4.04,.63,.23).applyMatrix4(plane.tilt.matrixWorld);
    const o=data[cursor++%count];Object.assign(o,{age:0,x:tip.x,y:tip.y,z:tip.z,dx:side*.25-Math.sin(s.heading)*.8,dz:Math.cos(s.heading)*.8});
    emitted++;
   }
  }
  alive=0;
  for(let i=0;i<count;i++){
   const o=data[i];o.age+=dt;const k=o.age/1.42,j=i*3;
   if(k>=1){opacity[i]=0;diameter[i]=0;continue;}
   alive++;position[j]=o.x+o.dx*o.age;position[j+1]=o.y+o.age*.52;position[j+2]=o.z+o.dz*o.age;
   opacity[i]=.55*(1-k)**1.28;diameter[i]=.42+k*2.25;
  }
  points.visible=alive>0;p.needsUpdate=a.needsUpdate=d.needsUpdate=true;
 }
 return {update,reset,snapshot:()=>({alive,emitted})};
}
root.SkySmoke={create};
})(globalThis);
