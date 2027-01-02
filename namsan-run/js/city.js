/* 길과 도시. 180m마다 한 덩어리로 묶어, 눈앞의 덩어리만 그린다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,{Mesher,rgb,tint}=root.NamsanMesher;
const CH=180,FH=2.9,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
/* 울타리 그림 네 줄: 도심 난간, 다리 난간, 산길 가드레일, 공사장 가림 울타리 */
function fenceMap(px){return K.texture(K.canvas(px,px,g=>{const h=px/4,row=(i,f)=>{g.save();g.translate(0,i*h);g.beginPath();g.rect(0,0,px,h);g.clip();f();g.restore();};
 row(0,()=>{g.fillStyle='#b9c0c4';for(let i=0;i<2;i++)g.fillRect(i*px/2,h*.06,px*.022,h);g.fillRect(0,h*.12,px,h*.06);g.fillRect(0,h*.8,px,h*.05);g.fillStyle='#98a1a6';for(let i=0;i<24;i++)if(i%12)g.fillRect(i*px/24+px*.005,h*.16,px*.009,h*.66);});
 row(1,()=>{g.fillStyle='#8fa4b2';for(let i=0;i<2;i++)g.fillRect(i*px/2,0,px*.035,h);for(const y of [.05,.3,.5,.7])g.fillRect(0,h*y,px,h*(y<.1?.1:.05));g.fillRect(0,h*.88,px,h*.12);});
 row(2,()=>{g.fillStyle='#6b5a48';for(let i=0;i<2;i++)g.fillRect(i*px/2,h*.1,px*.05,h*.9);const q=g.createLinearGradient(0,h*.18,0,h*.62);q.addColorStop(0,'#cdd2d2');q.addColorStop(.35,'#8f989a');q.addColorStop(.5,'#dfe3e3');q.addColorStop(1,'#7d8689');g.fillStyle=q;g.fillRect(0,h*.18,px,h*.44);});
 row(3,()=>{for(let i=0;i<4;i++){g.fillStyle=i%2?'#f2efe6':'#e2762a';g.fillRect(i*px/4+2,h*.14,px/4-4,h*.86);g.fillStyle='rgba(0,0,0,.16)';g.fillRect(i*px/4+px*.03,h*.5,px*.19,h*.1);g.fillRect(i*px/4+px*.03,h*.74,px*.19,h*.06);}});}));}
const soft=(a,b)=>K.texture(K.canvas(64,64,g=>{const q=g.createRadialGradient(32,32,1,32,32,31);q.addColorStop(0,`rgba(255,255,255,${a})`);q.addColorStop(.3,`rgba(255,255,255,${b})`);q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);}),{repeat:false});
/* 두 맵이 함께 쓰는 재료와 도구: 재료 M, 덩어리 chunks, 길을 따라 단면을 미는 sweep, 덩어리를 장면에 올리는 raise */
function base(scene,C,Q,sky){
 const D=C.map,rnd=K.seeded(77),nC=Math.ceil(C.length/CH),S=root.NamsanSkins,fpx=Q.tex>=512?1024:512,WL=root.NamsanWalls.make(Q,sky),F=WL.mats,SH=S.shops(fpx),SG=S.signs(fpx),BD=S.boards(C.id),G=S.grounds(Q.tex),time={value:0};
 const at=(d,w)=>C.at(d,w),P=(d,o)=>{const p=at(d);return [p.x-p.tz*o,p.z+p.tx*o,p.h,p];};
 /* 재료. REACH: 벽 무늬가 번지는 가장 긴 길이(화면 점) */
 const WBLUR='.11',HAZE='.84'; // WBLUR: 벽 무늬가 번지는 몫, HAZE: 스치는 것의 밝기가 거리 평균에 섞이는 가장 큰 몫
 const lam=o=>new T.MeshLambertMaterial({vertexColors:true,...o}),lit=m=>lam({map:m.map,emissive:'#ffffff',emissiveMap:m.lit,emissiveIntensity:0});
 const M={};F.forEach((f,i)=>{M['f'+i]=f;});
 M.shop=lit(SH);M.sign=lit(SG);M.dong=lam({map:S.dongs(Q.tex>=512?1024:512)});M.board=lam({map:BD,emissive:'#ffffff',emissiveMap:BD,emissiveIntensity:.05});
 const tex=(t,o={})=>new T.MeshStandardMaterial({vertexColors:true,map:t.map,normalMap:Q.bump?t.normalMap:null,roughness:.92,metalness:0,envMapIntensity:.35,...o});
 M.road=tex(G.road,{roughness:.86,normalScale:new T.Vector2(.45,.45)});M.conc=lam({map:G.conc||null});M.walk=tex(G.walk);M.stone=tex(G.stone,{roughness:.95,envMapIntensity:.2,normalMap:G.stone.normalMap,normalScale:new T.Vector2(.9,.9)});M.city=lam({map:G.city.map});M.leafy=lam({map:G.leafy.map});M.grass=lam({map:G.grass.map});
 // 아스팔트: 넓은 얼룩과 갈라진 금을 자리마다 다르게. 잔무늬 그림 한 장을 크기를 달리해 겹쳐 읽는다
 {const n=256,nz=new T.DataTexture((()=>{const o=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n,i=(y*n+x)*4;o[i]=K.fbm(u,v,10,3,71)*255;o[i+1]=K.fbm(u,v,4,4,72)*255;o[i+2]=K.fbm(u,v,24,3,73)*255;o[i+3]=255;}return o;})(),n,n);nz.wrapS=nz.wrapT=T.RepeatWrapping;nz.minFilter=T.LinearMipmapLinearFilter;nz.magFilter=T.LinearFilter;nz.generateMipmaps=true;nz.needsUpdate=true;
  M.road.userData.maps={nz:{value:nz}};M.road.onBeforeCompile=s=>{s.uniforms.nz=M.road.userData.maps.nz;s.vertexShader='varying vec2 rW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrW=position.xz;');s.fragmentShader='uniform sampler2D nz;varying vec2 rW;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  {vec3 a=texture2D(nz,rW*.019).rgb,b=texture2D(nz,rW*.083).rgb,c=texture2D(nz,rW*.047+.31).rgb;float k=smoothstep(95.,12.,length(vViewPosition));
   float c1=smoothstep(.011,.003,abs(c.r-.5))*smoothstep(.50,.60,a.r)*smoothstep(.42,.52,b.g),c2=smoothstep(.020,.006,abs(b.r-.47))*smoothstep(.58,.68,a.g)*.7;
   diffuseColor.rgb*=(.74+.52*a.g)*(.90+.20*b.r)*(1.-.30*max(c1,c2*.7)*k);}`);};M.road.customProgramCacheKey=()=>'road2';}
 M.paint=lam({map:S.paints(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 M.plain=lam({});M.mark=lam({polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});M.fence=lam({map:fenceMap(Q.tex>=512?512:256),alphaTest:.5,side:T.DoubleSide});
 // 가까이 스치는 것은 셔터가 열린 동안 지나간 길을 따라 섞인다. 벽 무늬는 그 길을 여섯 번 읽어 흐르게 하고(층의 가로줄과 먼 벽은 또렷하다),
 // 빠르게 스칠수록 밝기도 거리의 평균 빛에 가까워져(빛깔은 그대로), 밝은 띠와 어두운 틈이 눈앞에서 번쩍이지 않는다
 const SW={swWas:{value:new T.Matrix4()},swNow:{value:new T.Matrix4()},swSpan:{value:new T.Vector2()},swH:{value:720},swTone:{value:new T.Vector3()},swCalm:{value:1}},sweepBy=(m,hz=HAZE,cap='3.')=>{const old=m.onBeforeCompile,key=m.customProgramCacheKey();const W=m.userData.wall;if(W)m.extensions={derivatives:true};m.onBeforeCompile=(s,r)=>{old.call(m,s,r);Object.assign(s.uniforms,SW,W||{});
   s.vertexShader='uniform mat4 swWas,swNow;varying vec3 swA,swB;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nw=modelMatrix*w;swA=(swWas*w).xyw;swB=(swNow*w).xyw;}');
   s.fragmentShader=(W?WL.PARS:'')+'uniform vec2 swSpan;uniform float swH,swCalm;uniform vec3 swTone;varying vec3 swA,swB;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec2 swV=(swB.xy/swB.z-swA.xy/max(swA.z,.1))*swSpan;float swL=length(swV),swK=min(swCalm,1.5),swQ=smoothstep(.0025,.06/(swK*swK*swK),swL/swH);
`+(W?WL.BODY.replace(/WBLUR/g,WBLUR):'#include <map_fragment>')).replace('#include <opaque_fragment>',`{const vec3 Y=vec3(.2126,.7152,.0722);float a=max(dot(outgoingLight,Y),.004),b=dot(swTone,Y);outgoingLight*=min(mix(a,b,min(.96,swQ*${hz}*swCalm))/a,${cap});}\n#include <opaque_fragment>`);if(m.alphaTest&&m.userData.leaf)s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>','if(diffuseColor.a<mix(alphaTest,.3,swQ))discard;diffuseColor.a=1.;');if(W)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance=totalEmissiveRadiance*wLit+wGlow;');};m.customProgramCacheKey=()=>key+'|sweep'+(W?1:m.userData.leaf?2:0)+hz+cap;return m;};
 const look=(cam,dt,h=720,still=false)=>{SW.swCalm.value=1+(still===true?1:+still)*.5;cam.updateMatrixWorld();SW.swWas.value.copy(SW.swNow.value);SW.swNow.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const e=dt>0?h*.5/Math.max(.5,dt*25):0;SW.swSpan.value.set(e*cam.aspect,e);SW.swH.value=h;const a=sky.hemi,b=sky.sun;for(const [i,k] of [['x','r'],['y','g'],['z','b']])SW.swTone.value[i]=.3/Math.PI*((a.color[k]+a.groundColor[k])*.5*a.intensity+b.color[k]*b.intensity*.35);};
 M.glow=new T.MeshBasicMaterial({vertexColors:true});M.tube=new T.MeshBasicMaterial({vertexColors:true,fog:false,map:S.tube(Q.tex>=512?1024:512)});M.pool=new T.MeshBasicMaterial({vertexColors:true,map:soft(.8,.5),transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,fog:false});
 M.tpool=M.pool.clone();M.tpool.opacity=.5;
 const halo=new T.PointsMaterial({vertexColors:true,map:soft(1,.34),size:8.5,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false});
 let held=null;const hold=c=>{held=c;};const chunks=Array.from({length:nC},(_,i)=>({d:(i+.5)*CH,g:new T.Group(),m:{},halo:[]})),CK=d=>{if(held)return held;const W=typeof d==='object'?d.way&&C.ways[d.way]:0;if(W)return W.chunks[clamp(Math.floor((d.s??at(d).s)/CH),0,W.chunks.length-1)];return chunks[clamp(Math.floor((d.d??d)/CH),0,nC-1)];};for(const W of C.forks){W.chunks=Array.from({length:Math.ceil(W.len/CH)},(_,i)=>({d:W.along(Math.min(W.len,(i+.5)*CH)).d,way:W.no,g:new T.Group(),m:{},halo:[]}));chunks.push(...W.chunks);}const B=(d,k)=>{const c=CK(d);return c.m[k]||(c.m[k]=new Mesher());};
 const lampAt=(d,x,y,z,color='#ffd9a0',k=1)=>{CK(d).halo.push([x,y,z,...tint(color,k)]);};
 /* 길을 따라 단면을 민다. 단면은 왼쪽에서 오른쪽 차례로 적으면 위와 길 안쪽이 겉이 된다 */
 const norm=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;return n.map(q=>q/l);};
 function sweep(key,d0,d1,step,prof,color,{uv=null,skip=null,P:PT=P,key:KD=d=>d}={}){for(let d=d0;d<d1-.01;){const e=Math.min(d1,Math.min((Math.floor(d/CH+1e-6)+1)*CH,d+step));if(skip&&skip((d+e)/2)){d=e;continue;}const A=PT(d),E=PT(e),pa=prof(A[3]),pb=prof(E[3]),pt=(p,[o,y])=>[p.x-p.tz*o,p.h+y,p.z+p.tx*o],m=B(KD(d),key);
   for(let i=0;i<pa.length-1;i++){const a=pt(A[3],pa[i]),b=pt(A[3],pa[i+1]),c=pt(E[3],pb[i+1]),f=pt(E[3],pb[i]),q=typeof color==='function'?color(d,i,A[3]):color;if(!q)continue;let U;if(uv==='world'||uv==='fine'){const k=uv==='fine'?3.2:6;U=[a[0]/6,-a[2]/6,b[0]/6,-b[2]/6,c[0]/6,-c[2]/6,f[0]/6,-f[2]/6].map(v=>v*6/k);}else if(uv)U=uv(d,e,i,pa);else U=[0,0,1,0,1,1,0,1];m.quad(a,b,c,f,norm(a,b,c),U,q);}d=e;}}
 // 스치는 것의 밝기를 모은다. 재료가 다 갖춰진 뒤 한 번만
 const soften=()=>{for(const k in M)if(/^f\d/.test(k))sweepBy(M[k],'.62','(1.7+max(0.,swCalm-1.5)*4.)');else if(/^(shop|sign)/.test(k))sweepBy(M[k]);else if(/^(plain|dong|board|fence)/.test(k))sweepBy(M[k]);else if(k==='stone')sweepBy(M[k],'.55','2.');else if(k==='mark'||k==='paint')sweepBy(M[k],'.6','1.');};
 /* 덩어리를 장면에 올린다. 재료 하나가 메시 하나 */
 const mesh1=(c,k)=>{const mm=c.m[k];if(!mm.v)return 0;const q=mm.i.length/3,mesh=new T.Mesh(mm.geometry(),M[k]);mesh.castShadow=/^f|shop|plain|sign|tube|conc|dong/.test(k)&&k!=='fence';mesh.receiveShadow=!/glow|pool|tube/.test(k);if(/pool/.test(k)){mesh.renderOrder=3;if(k==='pool')c.pool=mesh;}c.g.add(mesh);return q;};
 const seal=c=>{if(c.halo.length){const g=new T.BufferGeometry(),p=[],q=[];for(const h of c.halo){p.push(h[0],h[1],h[2]);q.push(h[3],h[4],h[5]);}g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(q,3));g.computeBoundingSphere();c.pts=new T.Points(g,halo);c.pts.renderOrder=4;c.g.add(c.pts);}c.m=null;scene.add(c.g);c.g.updateMatrixWorld(true);c.g.matrixAutoUpdate=false;c.g.traverse(o=>{o.matrixAutoUpdate=false;});
  const s=new T.Sphere();let first=true;c.g.traverse(o=>{if(o.geometry?.boundingSphere){if(first){s.copy(o.geometry.boundingSphere);first=false;}else s.union(o.geometry.boundingSphere);}});c.s=s;};
 // 하늘의 지금 빛에 맞추어 창, 가게, 간판, 가로등의 밝기를 바꾼다
 const glowAll=now=>{for(let i=0;i<F.length;i++)M['f'+i].emissiveIntensity=now.win*1.15;M.shop.emissiveIntensity=.25+now.win*.85;M.sign.emissiveIntensity=.2+now.win*.9;M.board.emissiveIntensity=.06+now.lamp*.3;M.glow.color.setScalar(.35+now.lamp*1.5);halo.opacity=Math.min(.95,now.lamp*.8);M.pool.opacity=Math.min(.55,now.lamp*.42);};
 return {hold,D,rnd,nC,S,WL,F,G,M,time,at,P,sweepBy,look,halo,chunks,CK,B,lampAt,norm,sweep,soften,mesh1,seal,glowAll};
}
function make(scene,C,Q,sky){
 const {D,rnd,S,WL,F,M,time,at,P,sweepBy,look,chunks,B,lampAt,norm,sweep,soften,mesh1,seal,glowAll}=base(scene,C,Q,sky);
 const inTunnel=d=>D.tunnels.some(([a,b])=>d>=a&&d<=b),onBridge=d=>d>=D.bridge[0]-4&&d<=D.bridge[1]+4,hill=d=>d>5470,wk=d=>inTunnel(d)?.9:onBridge(d)?3.1:hill(d)?2.6:C.walk;
 const mouth=(d,s,pad=0)=>D.cross.some(c=>c[1]===s&&Math.abs(c[0]-d)<c[3]+2.2+pad)||C.gap(d,s)<2.6+pad||C.gap(d-pad,s)<1||C.gap(d+pad,s)<1;
 const zone=d=>{let z=D.zones[0][1];for(const q of D.zones)if(q[0]<=d)z=q[1];return z;};
 /* 차도와 차선 */
 const L=C.length,MG=C.margin;
 const LANE=[-1,-.86,-.64,-.5,-.36,-.14,0,.14,.36,.5,.64,.86,1],crown=t=>.05*(1-t*t);
 sweep('road',0,L,4,p=>[[-p.half-MG,0],...LANE.map(t=>[t*p.half,crown(t)]),[p.half+MG,0]],(d,i)=>{const e=Math.min(i,LANE.length-i),rut=i===0||i===LANE.length?.92:[,1,.92,1,1,.94,1][e]||1,v=rut*1.2*(.84+K.noise(d*.03+i*.9,i*.31,997,3)*.3);return [v*.985,v*1.0,v*1.01];},{uv:'world'});
 const line=(d0,d1,o,w,c,y=.065)=>sweep('mark',d0,d1,4,p=>{const q=o(p);return [[q-w/2,y-Math.abs(q)*.003],[q+w/2,y-Math.abs(q)*.003]];},d0<190?tint(c,.74+.26*smooth((d0-130)/60)):c);
 const WHITE='#d9d9d2',YEL='#d79a20',wide=D.cross.filter(c=>c[3]>=6).map(c=>c[0]),near=(d,r)=>wide.some(w=>Math.abs(w-d)<r);
 for(let d=0;d<L;d+=4)if(!near(d+2,13)){for(const o of [-.17,.17])line(d,d+4,()=>o,.12,YEL);}
 for(let d=2;d<L;d+=18)if(!near(d+1.5,18))for(const s of [-1,1])line(d,Math.min(L,d+7),p=>s*p.half*.5,.13,WHITE);
 for(const s of [-1,1])for(let d=0;d<L;d+=4)if(C.gap(d+2,s)>.9)line(d,Math.min(L,d+4),p=>s*(p.half-.05),.13,WHITE,.06);else if(d%8<4)line(d,d+3,p=>s*(p.half-.05),.26,WHITE,.06);
 for(const w of [...new Set(wide)])if(!inTunnel(w))for(const e of [-1,1]){const d=w+e*13.5;if(d<20||d>L-20||hill(d)||wide.some(q=>q!==w&&Math.abs(q-d)<9))continue;const p=at(d);for(let o=-p.half+.5;o<p.half-.4;o+=1.15)line(d-1.9,d+1.9,()=>o,.56,WHITE,.07);if(e<0)line(d-4.6,d-4.1,()=>p.half*.5,p.half*.94,WHITE,.07);}
 // 때운 자국, 맨홀, 이음매: 되풀이되지 않게 아무 데나 둔다
 for(let d=30;d<L-30;d+=7+rnd()*16){if(inTunnel(d)||near(d,15))continue;const p=at(d),q=rnd(),o=(rnd()*2-1)*(p.half-1.6),y=.056;if(q<.5){const w=.9+rnd()*1.7,l=2+rnd()*6,v=.5+rnd()*.22,f=p=>{const a=o-w/2,b=o+w/2,c=q=>crown(q/p.half)+.014;return [[a,c(a)],[b,c(b)]];};sweep('road',d,d+l,3,f,[v*1.25,v*1.25,v*1.27],{uv:'world'});{const E=[.045,.045,.048],y2=.074;for(const e of [o-w/2,o+w/2])line(d,d+l,()=>e,.07,E,y2);for(const e of [d,d+l-.08])line(e,e+.08,()=>o,w,E,y2);}}else if(q<.72){const [x,z,h]=P(d,o),n=14,ring=(r,c,yy)=>{const m=B(d,'mark');for(let i=0;i<n;i+=2){const a=i/n*6.28319,b=(i+1)/n*6.28319,e=(i+2)/n*6.28319,f=t=>[x+Math.cos(t)*r,h+yy+(Math.cos(t)*p.tx+Math.sin(t)*p.tz)*r*p.slope,z+Math.sin(t)*r];m.quad([x,h+yy,z],f(e),f(b),f(a),[0,1,0],[0,0,1,0,1,1,0,1],c);}};ring(.42,[.05,.05,.05],y+.006);ring(.34,[.13,.13,.125],y+.012);}else if(q<.8)line(d,d+.14,()=>0,p.half*2,[.05,.05,.052],y);}
 /* 길바닥 글씨와 화살표. 칸: 천천히, 50, 곧장, 곧장과 오른쪽, 왼쪽, 마름모, 학교 앞, 30 */
 const decal=(d0,len,o,w,c,back)=>{const X0=(c%4)/4+.004,Y0=c<4?.5:0,n=Math.ceil(len/1.6),V=t=>Y0+.004+(back?1-t:t)*.492;for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,A=P(d0+a*len),E=P(d0+b*len),pt=(p,q)=>{const k=o(p)+q;return [p.x-p.tz*k,p.h+crown(k/p.half)+.07,p.z+p.tx*k];},l=back?X0+.242:X0,r=back?X0:X0+.242;B(d0+a*len,'paint').quad(pt(A[3],-w/2),pt(A[3],w/2),pt(E[3],w/2),pt(E[3],-w/2),[0,1,0],[l,V(a),r,V(a),r,V(b),l,V(b)],'#dededa');}};
 {const SEQ=[[6,5,2.9],[0,5.4,2.7],[2,4.6,1.5],[7,4.4,2.1],[3,4.6,2],[5,4.6,1.5],[0,5.4,2.7],[1,4.4,2.1],[2,4.6,1.5]];for(const back of [0,1])for(let d=back?52:88,i=back*4;d<L-90;d+=(d<1650?31:hill(d)?64:42)+rnd()*18,i++){if(inTunnel(d-6)||inTunnel(d+10)||near(d+2,19)||onBridge(d+4)&&i%2)continue;const [c,l,w]=SEQ[i%SEQ.length],both=c===2||c===0;for(const q of both?[.25,.75]:[rnd()<.5?.25:.75])decal(d,l,p=>(back?-1:1)*p.half*q,w,c===2&&q>.5&&i%2?3:c===2&&q<.5&&i%4===0?4:c,back);}}
 /* 연석, 보도, 울타리 */
 // 보도 끝의 모양: 0 난간, 1 낮은 산울타리, 2 말뚝. 학교 앞과 길목은 난간
 const edge=(d,s)=>d<116||onBridge(d)||d>5440?0:[1,2,0,1,2][Math.floor(K.noise(Math.floor(d/46)*1.7+s*9.3,3.3,997,12)*4.99)];
 for(const s of [-1,1]){
  const pf=f=>p=>{const q=f(p);return s>0?q:q.map(([o,y])=>[-o,y]).reverse();},skipT=d=>inTunnel(d)||C.gap(d,s)<.9,wide1=p=>Math.min(wk(p.d),Math.max(.5,C.gap(p.d,s)-.3));
  // 가까이 보는 구간: 물받이 띠와 넓은 화강석 연석, 이음매
  sweep('plain',0,L,4,pf(p=>[[p.half+MG-.42,.016],[p.half+MG,.02]]),d=>tint('#a5a39c',d<200?.95:.86+K.noise(d*.21,s*3,997,6)*.24),{skip:skipT});
  sweep('plain',0,L,2,pf(p=>[[p.half+MG,0],[p.half+MG+.05,.17],[p.half+MG+.36,.178]]),d=>tint(d<200?'#a3a5a6':'#b3b5b6',d<200?.93+K.noise((d/2|0)*3.1,s*7,997,7)*.08:.82+K.noise((d/2|0)*3.1,s*7,997,7)*.26),{skip:skipT});
  sweep('mark',0,5440,4,pf(p=>[[p.half+MG+2.62,.182],[p.half+MG+2.92,.182]]),d=>tint('#b8963f',.8+K.noise(d*.3,s*5,997,8)*.22),{skip:d=>skipT(d)||onBridge(d)||mouth(d,s,.5)});
  sweep('grass',116,5440,2,pf(p=>{const h=.60+K.noise(p.d*.35,s*4,997,9)*.2,o=p.half+MG;return [[o+.42,.17],[o+.44,h],[o+.66,h+.07],[o+1.0,h],[o+1.02,.17]];}),(d,i)=>{const v=(i===(s>0?0:3)?.62:i===(s>0?3:0)?.5:.95)*(.85+K.noise(d*.9,s,997,10)*.3);return [.52*v,.74*v,.36*v];},{uv:'fine',skip:d=>skipT(d)||mouth(d,s,1)||edge(d,s)!==1});
  for(let d=117;d<5440;d+=2.1)if(edge(d,s)===2&&!skipT(d)&&!mouth(d,s,.5)){const [x,z,h]=P(d,s*(at(d).half+MG+.5)),m=B(d,'plain');m.cyl('#7d8387',x,h+.17,z,.085,.82,7,.075);m.cyl('#e2b43c',x,h+.78,z,.088,.1,7);}
  sweep('walk',0,L,4,pf(p=>[[p.half+MG+.36,.17],[p.half+MG+wide1(p),.17]]),d=>hill(d)?'#cfc8b8':tint('#eef0f2',.9+K.noise(d*.12,s*5,997,11)*.2),{uv:'fine',skip:skipT});
  sweep('plain',0,L,6,pf(p=>[[p.half+MG+wk(p.d),.17],[p.half+MG+wk(p.d)+.25,-2.4]]),'#8b857a',{skip:d=>skipT(d)||onBridge(d)||C.gap(d,s)<20});
  // 울타리
  const KIND=d=>onBridge(d)?1:hill(d)?2:0;const hi=[1.12,1.35,.95,1.05];
  sweep('fence',0,L,4,pf(p=>{const k=mouth(p.d,s)?3:KIND(p.d),h=hi[k],o=p.half+MG+.02;return [[o,.12],[o,.12+h]];}),'#ffffff',{skip:d=>skipT(d)||mouth(d,s)||edge(d,s)!==0,uv:(d,e)=>{const k=KIND(d),v0=1-(k+1)/4+.004,v1=1-k/4-.004,u=x=>x/4;return s>0?[u(d),v0,u(d),v1,u(e),v1,u(e),v0]:[u(d),v1,u(d),v0,u(e),v0,u(e),v1];}});
  // 골목 어귀를 막은 주황 가림막
  for(const c of D.cross)if(c[1]===s){const w=c[3]+2.2,n=Math.max(2,Math.round(w));for(let i=0;i<n;i++){const d=c[0]-w+(i+.5)*w*2/n,[x,z,h,p]=P(d,s*(at(d).half+MG+.25)),ry=Math.atan2(p.tx,p.tz)+Math.PI/2;const m=B(d,'plain');m.box(i%2?'#ece8dc':'#dd6f26',x,h+.02,z,w*2/n-.12,.62,.34,ry);m.box(i%2?'#ece8dc':'#dd6f26',x,h+.62,z,w*2/n-.12,.26,.18,ry);if(i%2===0)B(d,'glow').box('#ff9a3c',x,h+.9,z,.14,.14,.14,ry);}}}
 /* 옆길 */
 for(const [d,s,an,hw] of D.cross){const [x0,z0]=P(d,s*(at(d).half+MG-.3)),dx=Math.sin(an),dz=Math.cos(an),len=hw>5?150:80,nx=-dz,nz=dx;let pa=null;for(let t=0;t<=len;t+=8){const x=x0+dx*t,z=z0+dz*t,q=C.nearest(x,z),h=Math.max(C.height(x,z,q),q.dist<at(q).half+MG+C.walk+4?at(q).h:-9)+(t<8?.03:.14);const a=[x-nx*hw,h,z-nz*hw],b=[x+nx*hw,h,z+nz*hw];if(pa){const m=B(d,'road');m.quad(pa[0],pa[1],b,a,[0,1,0],[pa[0],pa[1],b,a].flatMap(p=>[p[0]/6,-p[2]/6]),[.8,.8,.82]);if(t>16&&t%16<8){const g=B(d,'mark');const w=.1,c0=[(pa[0][0]+pa[1][0])/2,pa[0][1]+.05,(pa[0][2]+pa[1][2])/2],c1=[(a[0]+b[0])/2,a[1]+.05,(a[2]+b[2])/2];g.quad([c0[0]-nx*w,c0[1],c0[2]-nz*w],[c0[0]+nx*w,c0[1],c0[2]+nz*w],[c1[0]+nx*w,c1[1],c1[2]+nz*w],[c1[0]-nx*w,c1[1],c1[2]-nz*w],[0,1,0],[0,0,1,0,1,1,0,1],YEL);}}pa=[a,b];}}
 let lawn=()=>false;
 /* 땅: 10m 칸. 물가는 부드럽게 꺼지고, 길 밑은 살짝 낮춘다. 굴 어귀에 걸친 칸은 비운다 */
 {const g0=10,seen=new Map(),key=(i,j)=>i*8192+j,node=new Map(),RNG=Q.ground;
  const wet=(x,z)=>{const u=(x-D.x0)/D.cell,v=(z-D.z0)/D.cell,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,w=(p,q)=>D.kind[clamp(j+q,0,D.h-1)*D.w+clamp(i+p,0,D.w-1)]==='2'?1:0;return mix(mix(w(0,0),w(1,0),a),mix(w(0,1),w(1,1),a),b);};
  const N=(i,j)=>{const k=key(i,j);let n=node.get(k);if(!n){const x=i*g0,z=j*g0,q=C.nearest(x,z),p=at(q);let h=C.height(x,z,q);const w=wet(x,z),in_=q.dist<p.half+MG+(q.way?C.ways[q.way].walk:wk(q.d))+1.5;if(w>0&&!(in_&&!p.bridge))h=mix(h,-5,smooth((w-.3)/.34));else if(in_&&!p.tunnel&&!p.bridge)h-=.35;if(p.bridge&&q.dist<p.half+14)h=Math.min(h,p.h-4);n={x,z,h,q,t:p.tunnel,w,c:+D.kind[clamp(Math.round((z-D.z0)/D.cell),0,D.h-1)*D.w+clamp(Math.round((x-D.x0)/D.cell),0,D.w-1)]};node.set(k,n);}return n;};
  for(let d=0;d<L;d+=8){const p=at(d),R=RNG;const i0=Math.floor((p.x-R)/g0),i1=Math.ceil((p.x+R)/g0),j0=Math.floor((p.z-R)/g0),j1=Math.ceil((p.z+R)/g0);if(d%40&&d<L-8)continue;for(let i=i0;i<i1;i++)for(let j=j0;j<j1;j++){const k=key(i,j);if(!seen.has(k))seen.set(k,[i,j]);}}
  for(const W of C.forks)for(let s=0;s<W.len;s+=30){const p=W.along(s),R=130;for(let i=Math.floor((p.x-R)/g0);i<(p.x+R)/g0;i++)for(let j=Math.floor((p.z-R)/g0);j<(p.z+R)/g0;j++){const k=key(i,j);if(!seen.has(k))seen.set(k,[i,j]);}}
  const nrm=(i,j)=>{const n=N(i,j);if(!n.n){const a=N(i-1,j).h,b=N(i+1,j).h,c=N(i,j-1).h,e=N(i,j+1).h,l=Math.hypot(a-b,2*g0,c-e);n.n=[(a-b)/l,2*g0/l,(c-e)/l];}return n.n;};
  const full=new Set();for(const b of D.bld){const x=(b[0]+D.x0)/g0,z=(b[1]+D.z0)/g0,r=Math.hypot(b[2],b[3])/2/g0+.2;for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(z-r);j<=z+r;j++)full.add(key(i,j));}
  // 건물이 없는 길가의 빈 땅은 잔디로 덮고 나무를 심는다
  lawn=(x,z,q)=>!full.has(key(Math.floor(x/g0),Math.floor(z/g0)))&&q.dist<80&&!onBridge(q.d)&&!D.cross.some(c=>!q.way&&Math.abs(c[0]-q.d)<c[3]+7&&c[1]===Math.sign(q.offset));
  for(const [I,j] of seen.values()){const n=[N(I,j+1),N(I+1,j+1),N(I+1,j),N(I,j)];if(n.every(q=>q.w>.72))continue;const T1=n.filter(q=>q.t&&q.q.dist<24).length,T0=n.filter(q=>!q.t&&q.q.dist<24).length;if(T1&&T0)continue;
   const m=n[3],steep=Math.max(...n.map(q=>q.h))-Math.min(...n.map(q=>q.h))>3.2&&!onBridge(m.q.d),kind=steep||m.c===3||(hill(m.q.d)&&m.q.dist>14&&m.c!==0)?'leafy':m.c===1||m.w>.12||lawn(m.x+5,m.z+5,m.q)?'grass':'city',v=.82+K.noise(I*.37,j*.41,997,8)*.3,c=kind==='leafy'?[v,v,v*.96]:kind==='grass'?[v*1.02,v,v*.9]:[v*1.42,v*1.45,v*1.5],mm=B(m.q,kind),s=kind==='city'?1/7:1/6;
   mm.quad(...n.map(q=>[q.x,q.h,q.z]),[0,1,0],n.flatMap(q=>[q.x*s,-q.z*s]),c);const R=[nrm(I,j+1),nrm(I+1,j+1),nrm(I+1,j),nrm(I,j)];mm.n.splice(-12,12,...R.flat());}}
 soften();
 // 벽마다 평균 빛깔. 층의 턱과 기둥을 벽과 어울리는 밝기로 칠한다
 const mean=WL.mean;
 const ctx={edge,mean,sweepBy,photo:!!root.NamsanPhoto?.has('plaster'),scene,C,Q,sky,ads:[],D,M,B,P,at,sweep,lampAt,rnd,K,inTunnel,onBridge,hill,wk,mouth,zone,CH,FH,L,MG,S,chunks,norm,time};
 root.NamsanBuild.buildings(ctx);root.NamsanBuild.street(ctx);const marks=root.NamsanBuild.landmarks(ctx),life=root.NamsanLife.life(ctx),ways=root.NamsanWays.dress(ctx),vista=root.NamsanVista.make(ctx);
 /* 나무 */
 const trees=[],plant=root.NamsanTrees.make(Q),T1=['#f6cc3c','#f0bb30','#f7d65c','#e4c146'],T2=['#c2482a','#d9692b','#b8352a','#dd8a35'],T3=['#8fa04a','#a3a048','#7c9446','#b59a3e'],T4=['#4d6a3a','#58733f','#435f36','#62793f'],green=['#6f8a45','#7f9650'];
 const addT=(kind,d,x,z,y,s,o={})=>!ctx.open(x,z)&&trees.push({kind,x,y,z,s:s*1,ry:rnd()*6.3,color:(kind==='ginkgo'?T1:kind==='plane'?T3:kind==='pine'?T4:rnd()<.16?green:T2)[Math.floor(rnd()*(rnd()<.16?2:4))]||T1[0],chunk:Math.floor(d/CH),...o});
 for(let d=46;d<L-60;d+=d<1650?21:hill(d)?13.5:19)for(const s of [-1,1]){if(inTunnel(d)||inTunnel(d+14)||inTunnel(d-14)||onBridge(d)||mouth(d,s,3)||(d<600&&s>0))continue;const [x,z,h,p]=P(d+rnd()*2,s*(at(d).half+MG+(hill(d)?4.2:1.7)));if(hill(d)){if(rnd()<.8)addT(rnd()<.2?'pine':'maple',d,x,z,C.height(x,z)-.1,.8+rnd()*.5);}else {const k=rnd(),g=d>1650?k<.68:d<600?k<.72:k<.38;addT(g?'ginkgo':'plane',d,x,z,h+.15,.78+rnd()*.24);}}
 {const n=Q.trees;let c=0;for(let k=0;k<n*14&&c<n;k++){const d=k%5?5400+rnd()*(L-5400):rnd()*5400,s=rnd()<.5?-1:1,o=s*(at(d).half+13+Math.pow(rnd(),1.4)*190),[x,z]=P(d,o),q=C.nearest(x,z);if(q.dist<at(q).half+MG+wk(q.d)+2.5)continue;const t=C.kindAt(x,z);if(!(t===3||(t===1&&rnd()<.35)||(q.d>5470&&t!==2&&rnd()<.5)||(t===0&&q.d<5470&&lawn(x,z,q)&&rnd()<.3)))continue;if(at(q).tunnel&&q.dist<9&&rnd()<.6)continue;if(ctx.taken(x,z,3.5))continue;c++;const near=q.dist<34;addT(rnd()<.3?'pine':q.d<1650&&rnd()<.6?'plane':'maple',q.d,x,z,C.height(x,z,q)-.2,1+rnd()*.7,{deep:!near});}}
 ways.trees(addT);
 for(const k in plant.KIND)for(const m of [plant.KIND[k].leaf,plant.bark])if(m&&!m.userData.sw){m.userData.sw=1;m.userData.leaf=1;sweepBy(m,'.85','1.8');}const wood=plant.plant(scene,trees,CH);
 /* 덩어리를 장면에 올린다 */
 let quads=0;for(const c of chunks){for(const k in c.m)quads+=mesh1(c,k);seal(c);}
 const v=new T.Vector3();
 function update(dt,cam,d){time.value+=dt;const now=sky.now;glowAll(now);
  for(const c of chunks){const q=v.copy(cam).distanceTo(c.s.center)-c.s.radius;c.g.visible=q<Q.far&&Math.abs(c.d-d)<Q.far*2.2+CH;if(c.pts)c.pts.visible=now.lamp>.05;if(c.pool)c.pool.visible=now.lamp>.05;}wood.update(dt,cam);marks.update(dt,cam,d);ways.update(now);life.update(dt,cam,d);vista.update(d,cam);}
 return {look,update,M,plant,chunks,quads,trees:trees.length,time,marks,life};
}
root.NamsanCity={make,base,CH,build:(scene,C,Q,sky)=>C.id!=='namsan'?root.NamsanAir.make(scene,C,Q,sky):make(scene,C,Q,sky)};
})(globalThis);
