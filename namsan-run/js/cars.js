/* 차. 공개 모델(스케치팹, CC BY 4.0)을 서라벌 GP가 줄여 둔 파일에서 가져와 두 벌(가벼운 것, 자세한 것)로 나눠 담았다.
   처음에는 가벼운 것만 받고, 고른 차만 자세한 것을 더 받는다. 회사 이름과 로고는 쓰지 않고 이름은 우리가 지었다. 원작자는 credits.js에 적는다
   칠과 등을 나누는 셈(부위 번호)은 서라벌 GP의 car.js를 바탕으로 고쳐 썼다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,HUB=.12,files=new Map();let base='cars/';
// 파일 하나를 푼다: 머리말(JSON) 뒤에 눌러 담은 점과 면이 이어진다
function open(buf){const D=root.MeshoptDecoder,dv=new DataView(buf),hl=dv.getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl))),at=4+hl,out={head:H};
 for(const k in H.m){const m=H.m[k],v=new Uint8Array(m.n*20),ib=new Uint8Array(m.k*4);D.decodeVertexBuffer(v,m.n,20,new Uint8Array(buf,at+m.v[0],m.v[1]));D.decodeIndexBuffer(ib,m.k,4,new Uint8Array(buf,at+m.i[0],m.i[1]));
  const S=new Int16Array(v.buffer),B=new Int8Array(v.buffer),P=new Float32Array(m.n*3),N=new Int8Array(m.n*4),C=new Uint8Array(m.n*4),Q=new Uint8Array(m.n*4);
  for(let i=0;i<m.n;i++){for(let j=0;j<3;j++){P[i*3+j]=S[i*10+j]/32767*m.s+m.c[j];N[i*4+j]=B[i*20+8+j];C[i*4+j]=v[i*20+12+j];Q[i*4+j]=v[i*20+16+j];}}
  const g=new T.BufferGeometry(),I=new Uint32Array(ib.buffer);g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,4,true));g.setAttribute('aCol',new T.BufferAttribute(C,4,true));g.setAttribute('aPrt',new T.BufferAttribute(Q,4,true));g.setIndex(new T.BufferAttribute(m.n<65536?new Uint16Array(I):I,1));g.computeBoundingSphere();g.computeBoundingBox();if(k==='wheel')g.translate(HUB,0,0);out[k]=g;}
 return out;}
const grab=async name=>{await root.MeshoptDecoder.ready;const r=await fetch(base+name+'.bin');if(!r.ok)throw Error('차 파일을 받지 못함: '+name);return open(await r.arrayBuffer());};
function load(file,fine){const k=file+(fine?'-l':'-s');if(!files.has(k))files.set(k,{p:grab(k).then(o=>(files.get(k).o=o)).catch(e=>{files.delete(k);throw e;})});return files.get(k).p;}
const ready=(file,fine)=>files.get(file+(fine?'-l':'-s'))?.o,put=(name,buf)=>{const o=open(buf);files.set(name,{p:Promise.resolve(o),o});};
/* 굴 안의 반사: 차의 겉면에서 튕긴 시선이 천장에 닿는 자리를 셈해, 두 줄로 늘어선 등이 차체와 유리 위를 흘러가게 한다.
   바깥 하늘의 반사는 그만큼 줄인다. 길의 자리는 내 차를 기준으로 모두 함께 쓴다 */
const TUN={tunK:{value:0},tunP:{value:new T.Vector4()},tunD:{value:new T.Vector4(0,1,0,9)},tunC:{value:new T.Color(1,1,1)}},mats=new Map();
const inTun=(m,gloss)=>{mats.set(m,m.envMapIntensity);return s=>{Object.assign(s.uniforms,TUN);s.vertexShader='varying vec3 vTw;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvTw=(modelMatrix*q).xyz;}');
 s.fragmentShader=`varying vec3 vTw;uniform float tunK;uniform vec4 tunP,tunD;uniform vec3 tunC;
 vec3 tunLit(vec3 N,vec3 base){vec3 V=normalize(vTw-cameraPosition),R=reflect(V,N),q=vTw-tunP.xyz;vec2 t=tunD.xy;float a=tunP.w+dot(q.xz,t),s=tunD.z+dot(q.xz,vec2(-t.y,t.x)),ra=dot(R.xz,t),rs=dot(R.xz,vec2(-t.y,t.x)),h=tunD.w;
  float up=max(R.y,.02),l=(5.6-q.y)/up,x=s+rs*l,z=a+ra*l,w=.16+.012*l,bx=abs(abs(x)-h*.5),bz=abs(fract(z/8.)-.5)*8.,fz=clamp(fwidth(z)*.7,.2,8.);
  float lamp=(1.-smoothstep(.22,.3+w*2.2,bx))*mix(1.-smoothstep(2.3,2.9+fz*.5,4.-bz),.62,smoothstep(3.,8.,fz))*smoothstep(.02,.10,R.y)*(1.-smoothstep(60.,150.,l));
  vec3 room=tunC*mix(.10,mix(.42,.13,smoothstep(.2,.7,R.y)),smoothstep(-.15,.12,R.y));float F=${gloss}+(1.-${gloss})*pow(1.-max(dot(-V,N),0.),4.);
  return (base*tunC*(.20+.34*max(N.y,0.)+.10*abs(dot(N.xz,vec2(-t.y,t.x))))+(room+tunC*lamp*5.5)*F)*tunK;}
`+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n if(tunK>.003)totalEmissiveRadiance+=tunLit(inverseTransformDirection(normal,viewMatrix),diffuseColor.rgb);');};};
// k 굴 안에 든 정도, p 길의 자리(course.at), c 내 차, from 굴이 시작하는 거리, warm 노란 등
function tunnel(k,p,c,from=0,warm=true){TUN.tunK.value=k;if(k<=.003&&TUN.was===0)return;TUN.was=k<=.003?0:1;TUN.tunP.value.set(c.x,p.h,c.z,c.d-from-2);TUN.tunD.value.set(p.tx,p.tz,c.offset||0,p.half);TUN.tunC.value.setRGB(...(warm?[1,.84,.60]:[.88,.95,1.05]));for(const [m,v] of mats)m.envMapIntensity=v*(1-.86*k);if(shade)shade.opacity=.9+.1*k;}
function paint(spec,rich){const u={uPaint:{value:new T.Color(spec.color)},uBrake:{value:0},uLamp:{value:0}},o={roughness:.3,metalness:.3,envMapIntensity:1.5};const m=rich?new T.MeshPhysicalMaterial({...o,clearcoat:1,clearcoatRoughness:.04}):new T.MeshStandardMaterial(o),tun=inTun(m,'.07');
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader='attribute vec4 aCol,aPrt;varying vec3 vCol,vPrt,vNo,vO;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCol=aCol.rgb*aCol.rgb;vPrt=aPrt.xyz;vNo=normal;vO=position;');
  s.fragmentShader=`varying vec3 vCol,vPrt,vNo,vO;uniform vec3 uPaint;uniform float uBrake,uLamp;float cR,cM;vec3 cE;\n`+s.fragmentShader
  .replace('#include <color_fragment>',`int part=int(vPrt.x*15.9375+.5);cR=vPrt.y;cM=vPrt.z;cE=vec3(0.);vec3 cc=vCol;
   if(part==0)cc=uPaint*(.93+.07*vNo.y);else if(part==3)cE=vec3(1.,.96,.88)*(.16+uLamp*3.2);else if(part==4){cE=vec3(1.,.012,.006)*(.22+uLamp*.75+uBrake*2.);cc*=vec3(.6,.06,.05);}diffuseColor.rgb=cc;`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>','float metalnessFactor=cM;')
  .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=cE;').replace('#include <clearcoat_normal_fragment_maps>','#include <clearcoat_normal_fragment_maps>');s.fragmentShader=s.fragmentShader.replace('totalEmissiveRadiance+=cE;','totalEmissiveRadiance+=cE;\n#include <emissivemap_fragment>');tun(s);};
 m.customProgramCacheKey=()=>'car'+(rich?1:0);return {m,u};}
// 바퀴 안쪽을 막는 어두운 통. 줄인 모델의 틈으로 바깥이 비쳐 보이지 않게 한다
const SHADE=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const well=new T.CylinderGeometry(1,1,1,14),dark=new T.MeshBasicMaterial({color:'#07080a'}),hollow=new T.MeshBasicMaterial({color:'#07080a',side:T.BackSide,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:8});
let glass,shade;
/* 차 한 대. 돌려주는 모양은 17번의 RallyCar와 같아서 먼지, 불꽃, 불빛을 그대로 쓴다 */
function build(spec,{lite=false}={}){
 const F=!lite&&ready(spec.file,true)||ready(spec.file,false);if(!F)throw Error('아직 받지 않은 차: '+spec.file);const far=ready(spec.file,false)||F;
 const H=F.head,{m,u}=paint(spec,!lite),group=new T.Group(),body=new T.Group(),main=new T.Mesh(F.body,m),b=F.body.boundingBox,tall=b.max.y;main.castShadow=true;main.receiveShadow=true;body.add(main);group.add(body);
 glass=glass||new T.MeshStandardMaterial({color:'#05070a',roughness:.06,metalness:.1,transparent:true,opacity:.72,envMapIntensity:2.2,polygonOffset:true,polygonOffsetFactor:-2});if(!mats.has(glass)){glass.onBeforeCompile=inTun(glass,'.11');glass.customProgramCacheKey=()=>'carglass';}
 const g=F.glass;if(g){const x=new T.Mesh(g,lite?glass:glass);x.renderOrder=2;body.add(x);}
 if(tall<1.72&&H.wb>2)for(const z of [H.wb/2,-H.wb/2]){const w=new T.Mesh(well,dark);w.scale.set(H.r*1.12,(H.track-.2)*2,H.r*1.12);w.rotation.z=Math.PI/2;w.position.set(0,H.r+.03,z);body.add(w);}
 // 바퀴 집 안이 뚫려 있는 모델(seal)은 살짝 줄인 안쪽 면을 창 아래에만 어둡게 깔아 바깥 풍경이 비치지 않게 한다
 if(spec.seal&&!lite){const src=far.body;if(!src.low){const P=src.attributes.position,ix=src.index.array,k=[];for(let t=0;t<ix.length;t+=3)if(Math.max(P.getY(ix[t]),P.getY(ix[t+1]),P.getY(ix[t+2]))<tall*.66)k.push(ix[t],ix[t+1],ix[t+2]);const q=src.low=new T.BufferGeometry();q.setAttribute('position',P);q.setIndex(k);}
  const i=new T.Mesh(src.low,hollow);i.scale.set(.97,.98,.985);i.position.y=tall*.01;body.add(i);}
 shade=shade||new T.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-14,polygonOffsetUnits:-14,map:K.texture(K.canvas(64,64,q=>{const r=q.createRadialGradient(32,32,6,32,32,32);r.addColorStop(0,'rgba(3,4,8,.92)');r.addColorStop(.55,'rgba(3,4,8,.74)');r.addColorStop(1,'rgba(4,6,12,0)');q.fillStyle=r;q.fillRect(0,0,64,64);}),{repeat:false})});
 const under=new T.Mesh(SHADE,shade);under.scale.set(b.max.x*2.9,1,(b.max.z-b.min.z)*1.2);under.position.set(0,.05,(b.max.z+b.min.z)/2);under.renderOrder=4;group.add(under);
 const wheels=new T.InstancedMesh(F.wheel,m,4),at=[[1,H.wb/2,1],[-1,H.wb/2,1],[1,-H.wb/2,0],[-1,-H.wb/2,0]],X=H.track-HUB,E=new T.Euler(0,0,0,'YXZ'),Q=new T.Quaternion(),turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI),M=new T.Matrix4(),p=new T.Vector3(),one=new T.Vector3(1,1,1);wheels.castShadow=true;group.add(wheels);
 const roll=(steer,spin,air)=>{at.forEach(([s,z,f],i)=>{E.set(spin%K.TAU,f?-steer*.46:0,0);Q.setFromEuler(E);if(s<0)Q.multiply(turn);M.compose(p.set(s*X,H.r-(air?.07:0),z),Q,one);wheels.setMatrixAt(i,M);});wheels.instanceMatrix.needsUpdate=true;};roll(0,0);wheels.frustumCulled=false;
 const type={nose:b.max.z,tail:b.min.z,half:b.max.x*.96,y0:.24,r:H.r,fw:H.wb/2,rw:-H.wb/2,wx:H.track,hood:Math.min(1.05,tall*.64),belt:tall*.62,deck:Math.min(1.1,tall*.66),out:null,open:false,tall};
 let nod=0,nv=0,tilt=0,tv=0,was=null,acc=0,sag=0,sv=0;const lim=(v,a)=>Math.max(-a,Math.min(a,v)),heavy=tall>1.6?1.3:1;
 let veil=null;
 return {group,body,wheels,spec,type,tall,u,
  // 유령차: 푸르스름하게 비치고 그림자가 없다
  ghost(){veil=new T.ShaderMaterial({transparent:true,depthWrite:true,uniforms:{a:{value:.4}},vertexShader:'varying vec3 n,v;void main(){vec4 p=vec4(position,1.);vec3 q=normal;\n#ifdef USE_INSTANCING\np=instanceMatrix*p;q=mat3(instanceMatrix)*q;\n#endif\nvec4 e=modelViewMatrix*p;n=normalMatrix*q;v=-e.xyz;gl_Position=projectionMatrix*e;}',fragmentShader:'varying vec3 n,v;uniform float a;void main(){float r=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(mix(vec3(.16,.42,.75),vec3(.75,1.25,1.6),r*r),a*(.45+r*.9));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});under.visible=false;group.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false;if(o!==under){if(o.material!==m)o.visible=false;else{o.material=veil;o.renderOrder=3;}}}});},fade(v){if(veil)veil.uniforms.a.value=v;},
 dispose(){mats.delete(m);m.dispose();veil?.dispose();wheels.dispose();},lamp(v){u.uLamp.value=v;},paint(c){u.uPaint.value.set(c);},
  update(c,dt,calm){group.position.set(c.x,c.y+.06,c.z);group.rotation.set(-c.pitch,c.yaw,0,'YXZ');roll(c.steer,c.spin*.34/H.r,c.air>.09);{const k=TUN.tunK.value;under.scale.set(b.max.x*(2.9+1.25*k),1,(b.max.z-b.min.z)*(1.2+.34*k));under.position.z=(b.max.z+b.min.z)/2-.22*k;}u.uBrake.value+=((c.braking?1:0)-u.uBrake.value)*Math.min(1,dt*18);
   sv+=(-sag*160-sv*13)*dt-(c.landed?Math.min(1.6,c.landed*2):0);sag=lim(sag+sv*dt,.1);if(was===null||dt<=0){was=c.speed;}else{const a=lim((c.speed-was)/dt,26);was=c.speed;acc+=(a-acc)*Math.min(1,dt*14);}
   const on=c.air>.09?0:1,lat=(c.yawRate||0)*Math.abs(c.speed),gn=on*lim(-acc*.0038*heavy,.045)+(c.boosting?-.014:0),gt=on*lim(lat*.0027*heavy,.05),n=Math.max(1,Math.ceil(dt/.02)),h=Math.min(dt,.1)/n;for(let i=0;i<n;i++){nv+=((gn-nod)*105-nv*8.6)*h;nod+=nv*h;tv+=((gt-tilt)*92-tv*8)*h;tilt+=tv*h;}nod=lim(nod,.055);tilt=lim(tilt,.06);
   const k=calm?.5:1;body.rotation.set(nod*k,0,tilt*k);body.position.y=sag+Math.sin((c.d||0)*.9)*.005*Math.min(1,Math.abs(c.speed)/24)*on;}};
}
root.NamsanCars={tunnel,inTun,tunK:TUN.tunK,build,load,ready,put,set base(v){base=v;}};
root.RallyCar={build,TYPES:new Proxy({},{get:()=>({y0:.24,tail:-2.2})})};
})(globalThis);
