/* 하늘과 해. 늦은 오후에 학교를 나서 한강에서 노을을 만나고, 남산에 닿으면 밤이 된다. 빛은 달린 거리를 따라 바뀐다 */
(function(root){
'use strict';
const T=root.THREE,v3=(...a)=>new T.Vector3(...a),col=c=>{const k=new T.Color(c);return v3(k.r,k.g,k.b);},mix=(a,b,t)=>a+(b-a)*t;
const DAY=1.31,DUSK=-.38,sunAt=(e,az=DUSK)=>v3(Math.sin(az)*Math.cos(e),Math.sin(e),-Math.cos(az)*Math.cos(e)),TURN=1880,MOON=v3(.42,.62,-.66).normalize();
/* d: 달린 거리. sun 해의 높이, lamp 가로등, win 켜진 창, env 비치는 빛의 세기 */
const KEYS=[
 {d:0,e:.80,zenith:v3(.20,.42,.76),horizon:v3(.80,.87,.93),haze:v3(1.02,.94,.82),cloud:v3(1.15,1.08,1.),shade:v3(.66,.70,.78),warm:v3(1.4,1.1,.78),fog:col('#c4d5e3'),far:760,sun:col('#fff3e3'),k:4.2,hemi:[col('#e9e8e4'),col('#b8b0a4')],hk:2.95,night:0,lamp:0,win:.06,glow:.35},
 {d:1600,e:.68,zenith:v3(.18,.37,.72),horizon:v3(.90,.84,.78),haze:v3(1.16,.86,.6),cloud:v3(1.25,.98,.82),shade:v3(.58,.58,.7),warm:v3(1.6,.96,.5),fog:col('#cfd2d2'),far:700,sun:col('#ffe9cb'),k:4.2,hemi:[col('#e0dfde'),col('#b0a392')],hk:2.8,night:0,lamp:.15,win:.2,glow:.9},
 {d:1960,far:900,e:.17,zenith:v3(.14,.26,.60),horizon:v3(1.0,.66,.44),haze:v3(1.4,.66,.3),cloud:v3(1.4,.78,.54),shade:v3(.48,.42,.6),warm:v3(1.85,.8,.27),fog:col('#d19c7c'),sun:col('#ffc08c'),k:3.8,hemi:[col('#b9bed6'),col('#8a7564')],hk:2.3,night:0,lamp:.3,win:.32,glow:1},
 {d:2450,far:980,e:.13,zenith:v3(.14,.22,.55),horizon:v3(1.02,.56,.34),haze:v3(1.5,.58,.22),cloud:v3(1.5,.66,.42),shade:v3(.42,.32,.52),warm:v3(2.0,.74,.20),fog:col('#cf8f70'),sun:col('#ffbf8f'),k:3.5,hemi:[col('#b2bad0'),col('#857263')],hk:2.25,night:.05,lamp:.45,win:.45,glow:1},
 {d:3900,far:760,e:.0,zenith:v3(.07,.11,.34),horizon:v3(.60,.34,.40),haze:v3(1.0,.40,.28),cloud:v3(.72,.36,.42),shade:v3(.17,.15,.30),warm:v3(1.5,.5,.22),fog:col('#705f72'),sun:col('#ffa070'),k:1.1,hemi:[col('#9aa6c2'),col('#6f6054')],hk:1.9,night:.35,lamp:.95,win:.85,glow:.8},
 {d:5300,far:700,e:-.12,zenith:v3(.022,.04,.14),horizon:v3(.20,.20,.44),haze:v3(.52,.28,.36),cloud:v3(.22,.2,.36),shade:v3(.06,.07,.17),warm:v3(.7,.3,.3),fog:col('#33345c'),sun:col('#c2cdf6'),k:1.5,hemi:[col('#93a2cc'),col('#665347')],hk:2.1,night:.9,lamp:1.2,win:1.05,glow:.25},
 {d:6700,far:760,e:-.2,zenith:v3(.012,.024,.09),horizon:v3(.13,.16,.37),haze:v3(.42,.27,.36),cloud:v3(.17,.17,.32),shade:v3(.05,.06,.15),warm:v3(.5,.3,.3),fog:col('#272a50'),sun:col('#c2cdf6'),k:1.9,hemi:[col('#90a0cf'),col('#604e44')],hk:2.1,night:1,lamp:1.3,win:1.1,glow:0}];
const VEC=['zenith','horizon','haze','cloud','shade','warm','fog','sun'];
/* 맵마다 다른 하루: keys 거리마다의 빛, turn 낮의 해에서 저녁 해로 바뀌는 자리, az 두 해의 방위, moon 달빛으로 바뀌는 자리, envs 비치는 빛을 미리 찍는 자리 */
const NAMSAN={keys:KEYS,turn:TURN,az:[DAY,DUSK],moon:4300,fade:d=>d>3300&&d<5000?Math.min(1,Math.abs(d-4300)/700+.12):1,photo:d=>d<TURN?1:0,envs:[0,1500,2600,3900,5400],dark:3500,soft:d=>Math.max(0,Math.min(1,(210-d)/60))};
function make(scene,Q,PLAN=NAMSAN){
 const KEYS=PLAN.keys,TURN=PLAN.turn,[DAY,DUSK]=PLAN.az;
 const U={};for(const k of ['zenith','horizon','haze','cloud','shade','warm'])U[k]={value:v3()};Object.assign(U,{sun:{value:v3()},moon:{value:MOON},night:{value:0},glow:{value:0},time:{value:0},gain:{value:1},photo:{value:0},day:{value:null}});const im=root.NamsanPhoto?.IMG.sky_day;if(im){U.day.value=root.RallyKit.texture(root.RallyKit.canvas(im.width,im.height,g=>g.drawImage(im,0,0)),{srgb:false});U.day.value.wrapT=T.ClampToEdgeWrapping;U.day.value.generateMipmaps=false;U.day.value.minFilter=T.LinearFilter;}
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:U,
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:`varying vec3 d;uniform vec3 sun,moon,zenith,horizon,haze,cloud,shade,warm;uniform float time,gain,night,glow,photo;uniform sampler2D day;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<${Q.post?5:3};i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sun),0.);
   vec3 c=mix(horizon,zenith,pow(y,.5));c=mix(c,haze,pow(1.-y,7.)*(.4+.55*s*s)*(1.-night*.4));
   float low=pow(1.-y,2.2),mie=.46*pow(s,3.)*low+.0125*.4224/pow(1.5776-1.52*s,1.5)*(.45+.55*low);c=mix(c,warm*(1.-.25*(1.-y)*(1.-s)),min(.85,mie*glow));
   // 높은 새털구름과 낮은 뭉게구름
   vec2 q=v.xz/(y+.16)*1.25+time*.004;float f=fb(q*vec2(.8,1.25)),g=fb(q*vec2(.8,1.25)+sun.xz*.16),k=smoothstep(.49,.80,f)*smoothstep(.02,.20,y);
   vec3 cl=mix(cloud,shade,clamp((g-.42)*1.9,0.,1.));cl=mix(cl,warm*1.15,min(.8,glow*pow(s,3.)*(1.15-k)));c=mix(c,cl,k*.88);
   ${U.day.value?`if(photo>.003){float az=atan(v.x,-v.z),su=atan(sun.x,-sun.z);vec2 w=vec2(fract((az-su)/6.28318+.603),1.-clamp(asin(y)/1.5708,0.,1.));
    vec3 p=texture2D(day,vec2(w.x,1.-w.y)).rgb;float cw=smoothstep(.50,.86,min(p.r,p.g)/max(p.b,.01));p=mix(mix(p,vec3(.56,.74,.94),.46),p*1.10+.05,cw);p=mix(p,horizon*1.03,(.80-.25*cw)*pow(1.-y,10.));c=mix(c,p*1.04,photo);}`:''}
   if(night>.2){vec2 w=v.xz/(y+.35)*90.;float t=h(floor(w));c+=night*vec3(.9,.95,1.)*step(.986,t)*smoothstep(.45,.0,length(fract(w)-.5))*smoothstep(.06,.3,y)*(1.-k)*(.5+.5*sin(time*2.+t*900.));float m=max(dot(v,moon),0.);c+=night*(vec3(.5,.6,.95)*pow(m,60.)*.2+vec3(1.9,1.85,1.6)*smoothstep(.9988,.9991,m));}
   float up=smoothstep(-.03,.03,sun.y);c+=up*(vec3(1.,.72,.42)*(pow(s,9.)*.16+pow(s,220.)*1.1)+vec3(7.,4.8,2.6)*smoothstep(.9989,.9994,s));
   // 눈에 보일 빛깔로 적은 값을 빛의 양으로 바꾼다. 그래야 가벼운 화질과 좋은 화질의 하늘이 같다
   gl_FragColor=vec4(pow(clamp(c,0.,5.),vec3(2.2))*.82*gain,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
 const mesh=new T.Mesh(new T.SphereGeometry(10,40,24),mat);mesh.frustumCulled=false;mesh.renderOrder=10;scene.add(mesh);
 const hemi=new T.HemisphereLight('#fff','#888',1),sun=new T.DirectionalLight('#fff',5);sun.castShadow=Q.shadow>0;sun.shadow.mapSize.set(Q.shadow||512,Q.shadow||512);
 const sc=sun.shadow.camera,R=Q.shadowRange;Object.assign(sc,{left:-R,right:R,top:R,bottom:-R,near:10,far:460});sc.updateProjectionMatrix();sun.shadow.bias=-.0005;sun.shadow.normalBias=.07;sun.shadow.radius=2.4;scene.add(hemi,sun,sun.target);
 scene.fog=new T.Fog('#ccc',120,Q.far*.97);
 const now={lamp:0,win:0,night:0},tmp=v3(),dir=v3();let at=-1;
 // 그림자가 어른거리지 않게 빛의 방향은 세 가지만 쓰고, 해가 진 뒤 달빛으로 바꾼다
 const LIGHT=[sunAt(.86,DAY),sunAt(.52),MOON,PLAN.rise?sunAt(.46,PLAN.rise.az):null];
 function set(d,force){if(!force&&Math.abs(d-at)<3)return now;at=d;let i=0;while(i<KEYS.length-2&&d>KEYS[i+1].d)i++;const a=KEYS[i],b=KEYS[i+1],t=Math.max(0,Math.min(1,(d-a.d)/(b.d-a.d))),V={};
  for(const k of VEC)V[k]=tmp.clone().lerpVectors(a[k],b[k],t);for(const k of ['zenith','horizon','haze','cloud','shade','warm'])U[k].value.copy(V[k]);
  const m=k=>mix(a[k],b[k],t);U.sun.value.copy(sunAt(m('e'),PLAN.rise&&d>PLAN.rise.at?PLAN.rise.az:d<TURN?DAY:DUSK));U.photo.value=PLAN.photo(d);U.night.value=now.night=m('night');U.glow.value=m('glow');now.lamp=m('lamp');now.win=m('win');
  scene.fog.color.setRGB(V.fog.x,V.fog.y,V.fog.z);{const E=Q.far*.97,f=k=>k.far||E;scene.fog.far=mix(f(a),f(b),t);scene.fog.near=scene.fog.far>E?mix(120,60,Math.min(1,(scene.fog.far-E)/300)):120;}scene.userData.haze=scene.fog.color;
  hemi.color.setRGB(...tmp.lerpVectors(a.hemi[0],b.hemi[0],t).toArray());hemi.groundColor.setRGB(...tmp.lerpVectors(a.hemi[1],b.hemi[1],t).toArray());hemi.intensity=m('hk');
  sun.color.setRGB(V.sun.x,V.sun.y,V.sun.z);let k=m('k');const dawn=PLAN.rise&&d>PLAN.rise.light,dark=!dawn&&d>PLAN.moon;dir.copy(dawn?LIGHT[3]:dark?LIGHT[2]:d<TURN?LIGHT[0]:LIGHT[1]);k*=PLAN.fade(d);const soft=PLAN.soft(d);sun.intensity=k*(1-api.dim*.96)*(1-.26*soft);hemi.intensity=m('hk')*(1-api.dim*.3)*(1+.18*soft);return now;}
 /* 그림자 그림의 점이 땅 위에서 기어 다니지 않게, 해에서 본 가로와 세로로 꼭 한 점씩 옮긴다 */
 const sx=new T.Vector3(),sy=new T.Vector3(),sz=new T.Vector3();
 const follow=f=>{const g=R*2/(Q.shadow||512);sz.copy(dir).normalize();sx.set(0,1,0).cross(sz).normalize();sy.copy(sz).cross(sx);const a=Math.round(sx.dot(f)/g)*g,b=Math.round(sy.dot(f)/g)*g,c=Math.round(sz.dot(f)/4)*4;const t=sun.target.position.set(0,0,0).addScaledVector(sx,a).addScaledVector(sy,b).addScaledVector(sz,c);sun.position.copy(t).addScaledVector(sz,200);};
 const api={plan:PLAN,mesh,mat,U,set,follow,now,sun,hemi,KEYS,dim:0};set(0,true);return api;
}
root.NamsanSky={make,KEYS};
})(globalThis);
