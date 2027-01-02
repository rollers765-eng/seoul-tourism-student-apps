/* 화면 효과: 젖은 길에 비치는 모습, 전조등 빛줄기, 물체마다 번지는 속도감. 모두 코드로 그린다.
   물리와 기록은 건드리지 않고 그림만 바꾼다. 느린 기기에서는 app.js가 한 단계씩 줄이고, 설정의 「화면 효과」로 끌 수 있다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,k)=>a+(b-a)*k;
// level 3 모두, 2 비침을 끔, 1 번짐도 끔(날씨는 줄임), 0 모두 끔
const FX={level:3,on:true,calm:false,mirroring:false,get n(){return this.on?this.level:0;}};
/* 세기. SMEAR: 가장 빠를 때 길 무늬가 번지는 길이(m). NEAR: 가까이 스치는 울타리는 그 몇 배인지. WET: 웅덩이와 나머지 젖은 길이 비치는 정도. BEAM: 빛줄기 밝기와 길이(m). TRAIL: 뒷등 꼬리의 길이(m)와 밝기 */
const SMEAR=.42,NEAR=1.7,WET=[.95,.34],BEAM=[.46,24],TRAIL=[3.4,.34];
// 빠를 때 가까이 스치는 울타리가 더 번지는 길이(m)와 간판, 벽, 풀밭 무늬가 흐려지는 거리(m)와 정도(그림 단계). 재질의 userData.ease로 따로 정할 수 있다
const EASE=[3.2,[3,16,6]],EASED=['alley','skyport','store'];let easy=0; // 무늬가 세게 깜빡이던 세 코스에만 쓴다. 다른 코스는 그리는 시간을 아낀다
// 코스와 구역마다 전조등을 켜는 정도. 없으면 낮이라 켜지 않는다
const LAMPS={grand:{all:1},alley:{all:.5},skyport:{'지하차도':1,'수하물 처리장':.8},jeju:{'삼나무 터널':.55}};
// 돌길과 벽돌길처럼 무늬가 세서 번쩍이는 코스는 조금 더 번지게 한다
const MORE={jeju:1.9,store:1.45};let more=1;
const WETS={grand:['도심']};
const U={smear:{value:0},rush:{value:0},mir:{value:null},mirM:{value:new T.Matrix4()},mirK:{value:0},time:{value:0},wetOn:{value:1}};
// 재질에 그림 계산을 덧붙인다. 여러 번 덧붙여도 앞의 것이 남는다
function hook(m,key,fn){
 const old=Object.prototype.hasOwnProperty.call(m,'onBeforeCompile')?m.onBeforeCompile:null,was=m.userData.hooks||(old?old.toString():'');
 m.userData.hooks=was+'|'+key;m.onBeforeCompile=(s,r)=>{if(old)old.call(m,s,r);fn(s);};const k=m.userData.hooks;m.customProgramCacheKey=()=>k;return m;
}
/* 길과 울타리의 무늬를 달리는 방향으로 길게 읽는다. 가까이 스쳐 가는 것만 번지고 나란히 달리는 차는 또렷하다. per: 1m가 무늬 그림의 얼마인지 */
function smear(m,axis,per){
 if(!m.map||m.userData.smeared)return m;m.userData.smeared=1;const dir={value:axis==='x'?new T.Vector2(per*NEAR,0):new T.Vector2(0,per)};
 const side=axis==='x';m.userData.eased=1;return hook(m,'smear'+axis,s=>{s.uniforms.smear=U.smear;s.uniforms.smearD=dir;if(side)s.uniforms.rush=U.rush;
  s.fragmentShader='uniform float smear,rush;uniform vec2 smearD;\n'+s.fragmentShader.replace('#include <map_fragment>',`
  vec4 smT=texture2D(map,vMapUv);  vec2 smG=smearD*${side?'(smear+rush*'+Math.min(6,Math.max(EASE[0],.3/per)).toFixed(2)+'*(1.-smoothstep(5.,20.,length(vViewPosition))))':'smear'},smX=dFdx(vMapUv),smY=dFdy(vMapUv);
  if(dot(smG,smG)>max(dot(smX,smX),dot(smY,smY))*.25){if(abs(dot(smX,smG))>abs(dot(smY,smG)))smX+=dot(smX,smG)<0.?-smG:smG;else smY+=dot(smY,smG)<0.?-smG:smG;diffuseColor*=textureGrad(map,vMapUv,smX,smY);}
  else diffuseColor*=smT;`);
  if(m.normalMap)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vNormal),min(.55,smear*.6)));');});
}
/* 가까이 스치는 간판, 벽, 풀밭의 무늬를 빠를 때만 부드럽게 읽는다. 밝고 어두운 무늬가 눈앞에서 번갈아 깜빡이는 것을 막는 것이라 「화면 효과」를 꺼도 남는다. 멀리 있는 것과 느릴 때는 그대로 또렷하다 */
function ease(scene,c){
 easy=EASED.includes(c.id)?1:0;if(!easy)return;
 scene.traverse(o=>{for(const m of [o.material].flat()){if(!m||m.type!=='MeshStandardMaterial'||!m.map||m.alphaTest||m.userData.eased||Object.prototype.hasOwnProperty.call(m,'onBeforeCompile')&&!m.userData.hooks)continue;m.userData.eased=1;const [a,b,k]=m.userData.ease||EASE[1];
  hook(m,'ease'+[a,b,k],s=>{s.uniforms.rush=U.rush;s.fragmentShader='uniform float rush;\n'+s.fragmentShader.replace('#include <map_fragment>',`diffuseColor*=texture2D(map,vMapUv,rush*${k.toFixed(1)}*(1.-smoothstep(${a.toFixed(1)},${b.toFixed(1)},length(vViewPosition))));`);});}});
}
/* 젖은 길. 꼭짓점마다 젖은 정도를 적어 두고, 웅덩이는 매끈하고 어둡게, 나머지는 얇은 물막처럼 윤이 나게 한다 */
let pools=null;
const poolMap=()=>pools||(pools=K.texture(K.canvas(128,128,g=>{const d=g.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,u=x/128,v=y/128;d.data[i]=K.fbm(u,v,4,3,301)*255;d.data[i+1]=K.fbm(u,v,9,3,302)*255;d.data[i+2]=K.fbm(u,v,11,3,303)*255;d.data[i+3]=255;}g.putImageData(d,0,0);}),{srgb:false}));
function wet(g,m,c){
 const names=WETS[c.id];if(!names)return m;const n=g.attributes.position.count/c.track.length;if(!Number.isInteger(n))return m;
 const a=new Float32Array(g.attributes.position.count),W=c.track.map(q=>names.includes(q.name)?1:0),soft=i=>{let s=0;for(let k=-9;k<=9;k++)s+=W[clamp(i+k,0,W.length-1)];return s/19;};
 c.track.forEach((q,i)=>{const w=soft(i);for(let j=0;j<n;j++)a[i*n+j]=w;});g.setAttribute('wetK',new T.BufferAttribute(a,1));const pool={value:poolMap()};
 return hook(m,'wet',s=>{Object.assign(s.uniforms,{mir:U.mir,mirM:U.mirM,mirK:U.mirK,wetT:U.time,wetOn:U.wetOn,pool});
  s.vertexShader='attribute float wetK;varying float vWet;varying vec3 vWp;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWet=wetK;vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader='varying float vWet;varying vec3 vWp;uniform sampler2D mir,pool;uniform mat4 mirM;uniform float mirK,wetT,wetOn;\n'+SEEN+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float wK=vWet*wetOn,pd=0.;if(wK>.01){pd=smoothstep(.49,.60,texture2D(pool,vWp.xz*.041).r*.66+texture2D(pool,vWp.xz*.13).g*.34)*wK;roughnessFactor=mix(mix(roughnessFactor,.34,wK*.85),.09,pd);diffuseColor.rgb*=1.-.3*pd;}`)
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vNormal),max(pd*.94,wK*.45)));')
   .replace('#include <opaque_fragment>',`if(wK*mirK>.01){vec4 mv=mirM*vec4(vWp,1.);
   // 빗방울이 떨어진 자리에 동그란 물결이 퍼진다. 가까운 길에서만 셈한다
   vec2 rp=vec2(0.);float rf=1.-smoothstep(9.,20.,length(vViewPosition));if(rf>.01)for(int i=0;i<2;i++){vec2 rc=vWp.xz*(i==0?1.5:2.3)+float(i)*3.7,ri=floor(rc);float rh=fract(sin(dot(ri,vec2(127.1,311.7)))*43758.5),rt=wetT*(1.5+rh)+rh*7.,rl=fract(rt);vec2 ro=rc-ri-.5-(fract(vec2(rh*17.3,rh*91.7)+floor(rt)*vec2(.37,.71))-.5)*.4;float rd=length(ro);rp+=ro/max(rd,.02)*sin((rd-rl*.42)*52.)*smoothstep(.09,.0,abs(rd-rl*.42))*(1.-rl);}
   vec2 mu=mv.xy/mv.w+rp*rf*.014*(.35+.65*pd)+(texture2D(pool,vWp.xz*.47+vec2(wetT*.11,-wetT*.07)).gb-.5)*mix(.030,.011,pd);
   vec3 mc=texture2D(mir,mu).rgb*.4+texture2D(mir,mu+vec2(0.,.011)).rgb*.25+texture2D(mir,mu-vec2(0.,.011)).rgb*.25+texture2D(mir,mu+vec2(0.,.026)).rgb*.1;
   mc=seen(mc);float ff=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);outgoingLight+=min(mc,vec3(1.6))*(.06+.94*ff)*mix(${WET[1].toFixed(3)},${WET[0].toFixed(3)},pd)*wK*mirK;}
   #include <opaque_fragment>`);});
}
/* 가벼운 화질에서는 비칠 그림도 화면에 나가는 빛깔(색 보정과 눌러 담기를 마친 것)로 그려 둔다. 그러면 모든 재질의 셰이더를 한 벌 더 만들지 않아도 되어 도심에 들어설 때 멈추지 않는다. 길에 비출 때 본디 빛의 세기로 되돌린다 */
const SEEN=`
#ifdef TONE_MAPPING
vec3 seen(vec3 c){int n=int(toneMappingExposure*.1+.001);float e=toneMappingExposure-float(n)*10.;
 vec3 y=clamp(mat3(0.64304,0.05927,0.00596,0.31119,0.93144,0.06393,0.04578,0.00929,0.93012)*pow(clamp(c,0.,1.),vec3(2.2)),0.,.985),a=1.-.983729*y,b=.0245786-.432951*y;
 c=max(mat3(1.76474,-0.14703,-0.03634,-0.67578,1.16025,-0.16244,-0.08896,-0.01322,1.19877)*((sqrt(b*b+4.*a*(.000090537+.238081*y))-b)/(2.*a)),0.)*.6/e;
 float l=dot(c,vec3(.22,.7,.08));c/=mix(TLO[n],THI[n],smoothstep(0.,.8,l));return max(mix(vec3(l),c,1./TSA[n]),0.);}
#else
vec3 seen(vec3 c){return c;}
#endif
`;
/* 젖은 길에 비칠 그림. 길 아래에서 올려다본 모습을 작게 한 번 더 그린다. 젖은 구역에서만 그리고, 가장 좋은 화질이 아니면 두 번에 한 번만 그린다. 비침은 그린 때의 카메라에 맞춰 길에 입히므로 밀리지 않는다 */
function mirror(renderer,course,fine,half=!fine){
 const names=WETS[course.id];if(!names)return null;const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType}),cam=new T.PerspectiveCamera(),dir=new T.Vector3();let k=0,n=0,skip=null;if(!fine){rt.isXRRenderTarget=true;rt.texture.colorSpace=T.SRGBColorSpace;} // 화면에 그릴 때와 같은 셰이더를 쓰게 한다
 // 아래에서 보면 안 보이는 땅과 길은 빼고, 가벼운 화질은 나뭇잎과 사람도 뺀다
 const spare=scene=>{const l=[];scene.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes.normal)return;const N=o.geometry.attributes.normal,I=o.geometry.index,c=I?I.count:N.count,st=Math.max(1,Math.floor(c/40));let up=0,t=0;for(let i=0;i<c;i+=st){up+=N.getY(I?I.getX(i):i);t++;}const m=[o.material].flat()[0];if(up/t>.8&&m.side===T.FrontSide||!fine&&(m.alphaTest>0||o.isInstancedMesh&&o.count>3&&!m.emissiveMap))l.push(o);});return l;};
 return {size(w,h){const f=fine?.5:.3;rt.setSize(Math.max(4,Math.round(w*f)),Math.max(4,Math.round(h*f)));},
  draw(scene,camera,d,dt,hide){const near=names.includes(course.at(d+14).name)||names.includes(course.at(d).name),want=FX.n>2&&near?1:0;k=clamp(k+(want?dt:-dt)*1.6);U.mirK.value=k;FX.mirroring=k>0;if(k<=0||half&&n++%2)return;
   const y=course.at(Math.min(course.length-1,d+10)).h+.11,p=camera.position;camera.getWorldDirection(dir);
   cam.fov=camera.fov;cam.aspect=camera.aspect;cam.near=.3;cam.far=fine?420:170;cam.updateProjectionMatrix();cam.position.set(p.x,2*y-p.y,p.z);cam.up.set(0,-1,0);cam.lookAt(p.x+dir.x,cam.position.y-dir.y,p.z+dir.z);cam.updateMatrixWorld();
   U.mirM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
   skip=skip||spare(scene);const off=[...hide,...skip].filter(o=>o&&o.visible),auto=renderer.shadowMap.autoUpdate,was=renderer.getRenderTarget();for(const o of off)o.visible=false;renderer.shadowMap.autoUpdate=false;U.mir.value=null;const keep=U.mirK.value;U.mirK.value=0;
   renderer.setRenderTarget(rt);renderer.render(scene,cam);renderer.setRenderTarget(was);
   U.mirK.value=keep;U.mir.value=rt.texture;renderer.shadowMap.autoUpdate=auto;for(const o of off)o.visible=true;},
  dispose(){rt.dispose();U.mir.value=null;U.mirK.value=0;FX.mirroring=false;}};
}
/* 차마다 붙는 것: 전조등 빛줄기와 길에 떨어지는 빛, 뒷등 꼬리, 도는 휠의 번짐 */
function trims(scene,course,fine){
 more=MORE[course.id]||1;
 const lit=fine?.3:1; // 밝기를 나중에 눌러 담는 화질에서는 같은 빛도 더 밝게 나온다
 const N=8,cone=new T.CylinderGeometry(1,.07,1,18,1,true);cone.rotateX(Math.PI/2);cone.translate(0,0,.5); // z=0 등, z=1 끝
 const bm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,
  vertexShader:'varying vec3 vN,vV;varying float vT,vH,vS;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vT=position.z;vS=instanceColor.r;vH=w.y-instanceColor.g;mat3 im=mat3(instanceMatrix);vec3 q=normal/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));vN=normalize(mat3(viewMatrix)*(im*q));vec4 e=viewMatrix*w;vV=-e.xyz;gl_Position=projectionMatrix*e;}',
  fragmentShader:'varying vec3 vN,vV;varying float vT,vH,vS;void main(){float r=abs(dot(normalize(vN),normalize(vV)));float a=vS*pow(max(0.,1.-vT),1.7)*smoothstep(.0,.75,r)*smoothstep(.02,.55,vH)*smoothstep(1.,3.5,length(vV));if(a<.003)discard;gl_FragColor=vec4(1.35,1.24,1.,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 const beams=new T.InstancedMesh(cone,bm,N*2);beams.setColorAt(0,new T.Color());beams.frustumCulled=false;beams.renderOrder=4;beams.count=0;scene.add(beams);
 const spot=K.texture(K.canvas(64,128,g=>{const d=g.createImageData(64,128);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const v=1-y/127,u=(x-31.5)/32,w=.28+.72*v,e=clamp(1-Math.abs(u)/w),a=e*e*(3-2*e)*Math.pow(clamp(v*6),1.2)*Math.pow(1-v,1.25);const i=(y*64+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=255;d.data[i+3]=a*255;}g.putImageData(d,0,0);}),{repeat:false,srgb:false});
 const tail=K.texture(K.canvas(32,64,g=>{const d=g.createImageData(32,64);for(let y=0;y<64;y++)for(let x=0;x<32;x++){const v=1-y/63,e=clamp(1-Math.abs((x-15.5)/16)),i=(y*32+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=255;d.data[i+3]=e*e*v*v*255;}g.putImageData(d,0,0);}),{repeat:false,srgb:false});
 const S=root.RallyFx.sheet,pool=S(scene,N*3,true,spot),trail=S(scene,N*3,true,tail);
 const ring=K.texture(K.canvas(64,64,g=>{const q=g.createRadialGradient(32,32,2,32,32,31);for(const [t,a] of [[0,.2],[.5,.55],[.86,.8],[.95,.35],[1,0]])q.addColorStop(t,`rgba(255,255,255,${a})`);g.fillStyle=q;g.fillRect(0,0,64,64);g.strokeStyle='rgba(20,22,26,.35)';for(const r of [12,18,24]){g.lineWidth=2;g.beginPath();g.arc(32,32,r,0,7);g.stroke();}}),{repeat:false});
 const disc=new T.InstancedMesh(new T.CircleGeometry(.205,20).rotateY(Math.PI/2).translate(.112,0,0),new T.MeshStandardMaterial({map:ring,transparent:true,depthWrite:false,roughness:.4,metalness:.3}),N*4);disc.setColorAt(0,new T.Color());disc.frustumCulled=false;disc.renderOrder=3;disc.count=0;scene.add(disc);
 const M=new T.Matrix4(),M2=new T.Matrix4(),P=new T.Vector3(),Q=new T.Quaternion(),E=new T.Euler(0,0,0,'YXZ'),Z=new T.Vector3(),C=new T.Color(),look=new T.Vector3();let lamp=0;
 return {hide:[beams,pool.mesh,trail.mesh,disc],
  update(cars,models,camera,dt,calm){
   const zone=course.at(cars[0].d).name,L=LAMPS[course.id]||{},me=cars.find(c=>c.isPlayer)||cars[0],here=course.at(me.d).name,want=FX.n>0?(L[here]??L.all??0):0;lamp+=(want-lamp)*Math.min(1,dt*2.5);
   camera.getWorldDirection(look);let nb=0,nd=0;pool.start();trail.start();const blur=FX.n>1&&!calm;
   cars.forEach((c,i)=>{const m=models[i];if(!m||!m.group.visible)return;const far=Math.hypot(c.x-camera.position.x,c.z-camera.position.z);if(far>150)return;const t=m.type,fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),v=Math.hypot(c.vx,c.vz),ahead=(c.x-camera.position.x)*look.x+(c.z-camera.position.z)*look.z,near=clamp((150-far)/50)*(ahead>3?1:.3),half=t.half||.87;
    if(lamp>.02){const open=t.open,ly=open?.76:t.out?t.y0+.36:t.hood-.26,wx=open?.3:half-.3,k=lamp*near*(c.isPlayer?1:.72);
     E.set(.045-c.pitch,c.yaw,0);Q.setFromEuler(E);for(const s of [-1,1]){const o=s*wx;P.set(c.x+fx*(t.nose+.02)+fz*o,c.y+.07+ly,c.z+fz*(t.nose+.02)-fx*o);Z.set(3.1,1.35,BEAM[1]);M.compose(P,Q,Z);beams.setMatrixAt(nb,M);if(far<70){const q=15;pool.put(P.x+fx*q/2,P.y+.05-c.pitch*q/2,P.z+fz*q/2,c.yaw,3.1,q,1,.94,.78,.3*k*(fine?.35:1),.0);}beams.setColorAt(nb,C.setRGB(BEAM[0]*k*(fine?.5:1),c.y+.05,0));nb++;}
     if(far<80&&c.air<.3){const a=course.at(c.d+2.5),b=course.at(Math.min(course.length-1,c.d+28)),run=Math.hypot(b.x-a.x,b.z-a.z)||1,l=27,y0=c.y+.36;pool.put(c.x+fx*(t.nose+l/2),y0+(b.h-a.h)/run*(t.nose+l/2),c.z+fz*(t.nose+l/2),c.yaw,10.5,l,1,.92,.74,.55*k*lit,-Math.atan2(b.h-a.h,run)*-1);}}
    // 브레이크를 밟으면 뒤쪽 길바닥이 붉게 물든다
    if(FX.n>0&&c.braking&&far<80&&c.air<.2)trail.put(c.x-fx*(half*.2+1.25-t.tail),c.y+.06,c.z-fz*(half*.2+1.25-t.tail),c.yaw+Math.PI,half*2.3,2.6,1,.015,.008,(.3+.35*lamp)*(fine?.6:1)*near);
    if(blur&&v>15){const k=clamp((v-15)/25)*near,l=TRAIL[0]*k*(c.boosting?1.35:1),ty=t.open?.8:t.out?t.y0+.5:t.deck-.25,dx=c.vx/v,dz=c.vz/v,a=Math.atan2(dx,dz);if(far<90)for(const s of [-1,1]){const o=s*(t.open?.35:half-.2);trail.put(c.x+fx*(t.tail-.04)+fz*o-dx*l/2,c.y+.07+ty,c.z+fz*(t.tail-.04)-fx*o-dz*l/2,a,t.low?.34:.2,l,1.3,.03,.015,TRAIL[1]*(fine?.6:1)*k*(.6+.4*lamp)*(c.braking?1.5:1));}
     if(far<60){m.group.updateMatrixWorld();const f=clamp((v-13)/16)*.9;C.set(m.spec.rim||'#e8e8e4');for(let w=0;w<4;w++){m.wheels.getMatrixAt(w,M);M2.multiplyMatrices(m.group.matrixWorld,M);if(f<.35)continue;disc.setMatrixAt(nd,M2);disc.setColorAt(nd,C);nd++;}}}
   });
   disc.material.opacity=.5;beams.count=nb;beams.visible=nb>0;if(nb){beams.instanceMatrix.needsUpdate=beams.instanceColor.needsUpdate=true;}disc.count=nd;disc.visible=nd>0;if(nd){disc.instanceMatrix.needsUpdate=disc.instanceColor.needsUpdate=true;}pool.end();trail.end();
  }};
}
// 한 화면마다 번짐의 길이를 정한다
function tick(dt,v,boost,calm){U.rush.value+=(easy*clamp((v-15)/20)-U.rush.value)*Math.min(1,dt*6);FX.calm=calm;U.time.value+=dt;U.wetOn.value=FX.on?1:0;const want=FX.n>1&&!calm?clamp((v-14)/32)*SMEAR*more*(boost?1.3:1):0;U.smear.value+=(want-U.smear.value)*Math.min(1,dt*6);}
const rest=()=>{U.smear.value=U.rush.value=0;};
root.RallyShine={FX,U,hook,smear,ease,wet,mirror,trims,tick,rest,LAMPS,WETS};
})(globalThis);
