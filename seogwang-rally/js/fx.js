/* 빛 번짐과 색 보정, 흙먼지, 바퀴 자국, 꽃잎 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit;
function makePost(renderer,on,samples=4){
 if(!on)return {setSize(){},render(s,c){renderer.render(s,c);}};
 const rt=(w,h,o={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,...o}),main=rt(4,4,{samples,depthBuffer:true}),lv=[0,1,2,3,4].map(()=>[rt(4,4),rt(4,4)]);
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),tri=new T.Mesh(new T.PlaneGeometry(2,2)),sc=new T.Scene();tri.frustumCulled=false;sc.add(tri);
 const V='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',mk=(f,u)=>new T.ShaderMaterial({vertexShader:V,fragmentShader:'varying vec2 v;uniform sampler2D a;uniform vec2 px;'+f,uniforms:{a:{value:null},px:{value:new T.Vector2()},...u},depthTest:false,depthWrite:false});
 const down=mk('uniform float cut;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec3 s=min(texture2D(a,v+vec2(i,j)*px).rgb,vec3(14.));float l=max(s.r,max(s.g,s.b));c+=s*(cut>0.?smoothstep(cut,cut+1.3,l):1.);}gl_FragColor=vec4(c/9.,1.);}',{cut:{value:0}});
 const up=mk('uniform sampler2D b;void main(){vec3 c=vec3(0.);c+=texture2D(a,v+px*vec2(1,1)).rgb+texture2D(a,v+px*vec2(-1,1)).rgb+texture2D(a,v+px*vec2(1,-1)).rgb+texture2D(a,v-px).rgb;c+=2.*(texture2D(a,v+px*vec2(1,0)).rgb+texture2D(a,v-px*vec2(1,0)).rgb+texture2D(a,v+px*vec2(0,1)).rgb+texture2D(a,v-px*vec2(0,1)).rgb)+4.*texture2D(a,v).rgb;gl_FragColor=vec4(c/16.*.9+texture2D(b,v).rgb,1.);}',{b:{value:null}});
 const fin=mk(`uniform sampler2D b;uniform float speed;void main(){vec2 c=v-.5;float r=dot(c,c);vec3 k=texture2D(a,v).rgb;
  if(speed>.01){float s=speed*smoothstep(.05,.42,r)*.055;for(int i=1;i<6;i++)k+=texture2D(a,v-c*s*float(i)*.4).rgb;k/=6.;}
  k+=texture2D(b,v).rgb*.11;k*=1.-r*.52;float l=dot(k,vec3(.22,.7,.08));k=mix(vec3(l),k,1.13);k*=mix(vec3(.96,.99,1.06),vec3(1.05,1.,.94),smoothstep(0.,.8,l));gl_FragColor=vec4(max(k,0.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,{b:{value:null},speed:{value:0}});
 const pass=(m,src,dst)=>{m.uniforms.a.value=src.texture;m.uniforms.px.value.set(1/src.width,1/src.height);tri.material=m;renderer.setRenderTarget(dst);renderer.render(sc,cam);};
 return {setSize(w,h){main.setSize(w,h);lv.forEach((p,i)=>p.forEach(t=>t.setSize(Math.max(2,w>>(i+1)),Math.max(2,h>>(i+1)))));},
  render(s,c,speed=0){renderer.setRenderTarget(main);renderer.render(s,c);down.uniforms.cut.value=1.15;pass(down,main,lv[0][0]);down.uniforms.cut.value=0;for(let i=1;i<5;i++)pass(down,lv[i-1][0],lv[i][0]);let last=lv[4][0];for(let i=3;i>=0;i--){up.uniforms.b.value=lv[i][0].texture;pass(up,last,lv[i][1]);last=lv[i][1];}fin.uniforms.b.value=last.texture;fin.uniforms.speed.value=speed;pass(fin,main,null);}};
}
/* 먼지·돌·물방울. 늘 카메라를 보는 네모에 뭉게 무늬를 입히고, 땅에 닿는 쪽과 카메라에 가까운 것은 서서히 흐려져 잘린 자국이 없다 */
function sheet(scene,cap,add=false,map=null){
 if(!map)map=K.texture(K.canvas(128,128,g=>{
 const grad=g.createRadialGradient(64,64,0,64,64,64);
 for(const [r,a] of [[0,1],[.12,.91],[.32,.62],[.56,.27],[.78,.08],[1,0]])
  grad.addColorStop(r,'rgba(255,255,255,'+a+')');
 g.fillStyle=grad;g.fillRect(0,0,128,128);
}),{repeat:false,srgb:false});
 const g=new T.BufferGeometry(),ix=[];
 function attr(k,d){const a=new T.BufferAttribute(new Float32Array(cap*4*d),d);
  g.setAttribute(k,a);return a}
 const P=attr('position',3),U=attr('uv',2),C=attr('color',4);
 for(let i=0;i<cap*4;i+=4){
  ix.push(i,i+2,i+1,i+1,i+2,i+3);
  for(let j=0;j<4;j++)U.setXY(i+j,j&1,j>>1);
 }
 g.setIndex(ix);
 const m=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,
  blending:add?T.AdditiveBlending:T.NormalBlending,depthWrite:false,
  side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-2});
 const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=add?4:1;
 scene.add(o);let n=0;
 function put(x,y,z,a,w,h,r,b,c,alpha,p=0){
  if(n>=cap||alpha<=0)return;
  const s=Math.sin(a),k=Math.cos(a);
  for(let j=0;j<4;j++){
   const u=((j&1)-.5)*w,v=((j>>1)-.5)*h,t=v*Math.cos(p),i=n*4+j;
   P.setXYZ(i,x+k*u+s*t,y+v*Math.sin(p),z-s*u+k*t);
   C.setXYZW(i,r,b,c,alpha);
  }n++;
 }
 function end(){o.visible=n>0;g.setDrawRange(0,n*6);P.needsUpdate=C.needsUpdate=true}
 g.setDrawRange(0,0);o.visible=false;
 return {map,put,start(){n=0},end,reset(){n=0;end()},
  dispose(){scene.remove(o);g.dispose();m.dispose()}};
}
const KIND={puff:0,chip:2,drop:3};
function makeParticles(scene,quality,reduced){
 const N=quality.particles,A=new T.InstancedBufferAttribute(new Float32Array(N*4),4),B=new T.InstancedBufferAttribute(new Float32Array(N*4),4),C=new T.InstancedBufferAttribute(new Float32Array(N*4),4),g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);
 g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('at',A);g.setAttribute('tint',B);g.setAttribute('more',C);for(const a of [A,B,C])a.setUsage(T.DynamicDrawUsage);
 // 그림 네 칸: 뭉게먼지 둘, 돌조각, 물방울
 const art=K.texture(K.canvas(256,256,c=>{const r=K.seeded(3),blob=(x,y,s,a)=>{const q=c.createRadialGradient(x,y,0,x,y,s);for(const [t,k] of [[0,1],[.35,.72],[.7,.22],[1,0]])q.addColorStop(t,`rgba(255,255,255,${a*k})`);c.fillStyle=q;c.fillRect(x-s,y-s,s*2,s*2);};
  for(const ox of [0,128])for(let i=0;i<46;i++){const a=r()*7,d=Math.sqrt(r())*34,z=9+r()*17*(1-d/50);blob(ox+64+Math.cos(a)*d,64+Math.sin(a)*d,z,.2+r()*.16);}
  c.fillStyle='#fff';c.beginPath();[[64,158],[92,170],[104,200],[80,226],[42,218],[26,186]].forEach(p=>c.lineTo(...p));c.fill();blob(192,192,40,1);blob(180,206,24,1);}),{srgb:false,repeat:false});
 const m=new T.ShaderMaterial({uniforms:{map:{value:art}},transparent:true,depthWrite:false,vertexShader:`attribute vec4 at,tint,more;varying vec4 c;varying vec3 w;varying vec2 v,q;void main(){c=tint;float s=sin(more.x),k=cos(more.x);vec2 p=position.xy*at.w;if(more.w>.5)p*=vec2(2.3,.47);
p=vec2(p.x*k-p.y*s,p.x*s+p.y*k);vec4 e=viewMatrix*vec4(at.xyz,1.);e.xy+=p;c.a*=smoothstep(.4,2.4,-e.z);
  vec3 up=vec3(viewMatrix[1][0],viewMatrix[1][1],viewMatrix[1][2]);w=vec3(at.y+dot(up.xy,p)-more.z,at.w,more.y);v=(position.xy+.5+vec2(mod(more.y,2.),1.-floor(more.y/2.)))*.5;q=p/at.w;gl_Position=projectionMatrix*e;}`,
  fragmentShader:`uniform sampler2D map;varying vec4 c;varying vec3 w;varying vec2 v,q;void main(){float a=texture2D(map,v).a*c.a;if(w.z<1.5)a*=smoothstep(-.02,.12+w.y*.28,w.x);if(a<.004)discard;gl_FragColor=vec4(c.rgb*(w.z<2.5?.86+q.y*.42:1.),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=5;scene.add(mesh);const live=Array.from({length:N},()=>({t:1}));const level=N<=200?0:N<=440?1:2,W=Math.min(N>>1,[60,140,240][level]),H=Math.min(N>>2,[6,14,24][level]);
const start=[0,N-H-W,N-H],stop=[N-H-W,N-H,N],cursor=start.slice();
let busy=0;
function reset(){
 for(const p of live)p.t=1;
 busy=g.instanceCount=0;mesh.visible=false;
 for(let i=0;i<3;i++)cursor[i]=start[i];
}
 function spawn(x,y,z,vx,vy,vz,s0,s1,life,rgb,a,kind=0,ground=-1e4,lane=0){const p=live[cursor[lane]++];
if(cursor[lane]===stop[lane])cursor[lane]=start[lane];
p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.s0=s0;p.s1=s1;p.life=life;p.rgb=rgb;p.a=a;p.kind=kind||(Math.random()<.5?0:1);p.ground=ground;p.t=0;p.rot=Math.random()*7;p.turn=(Math.random()-.5)*(kind===2?18:1.1);}
 // 꽃잎은 카메라 둘레를 돌며 되풀이된다
 const PN=quality.petals,pp=new Float32Array(PN*3),pg=new T.BufferGeometry(),r=K.seeded(12),seed=Array.from({length:PN},()=>[r()*60,r()*18,r()*60,r()*6]);pg.setAttribute('position',new T.BufferAttribute(pp,3));
 const petal=K.texture(K.canvas(32,32,c=>{c.fillStyle='#ffd0de';c.translate(16,16);c.rotate(.6);c.beginPath();c.ellipse(0,0,12,7,0,0,7);c.fill();c.fillStyle='#fff0f4';c.beginPath();c.ellipse(-2,-1,7,4,0,0,7);c.fill();}),{repeat:false}),pm=new T.Points(pg,new T.PointsMaterial({map:petal,size:.13,alphaTest:.4,transparent:false}));pm.frustumCulled=false;if(PN)scene.add(pm);let clock=0;
 const wrap=(v,c)=>c-30+((v-c+30)%60+60)%60;
 return {reset,get crowded(){return busy>=N*.8},spawn,update(dt,cam){clock+=dt;let n=0;
  for(const p of live){if(reduced()&&p.kind===2&&p.rgb?.[0]>3)p.t=1;if(p.t>=1)continue;p.t+=dt/p.life;if(p.t>=1)continue;const hard=p.kind>1,drag=1-dt*(hard?.5:1.25);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=drag;p.vz*=drag;p.rot+=p.turn*dt;
   if(hard){p.vy-=9.8*dt;if(p.y<p.ground&&p.vy<0){if(p.kind===3)p.t=Math.max(p.t,.9);p.y=p.ground;p.vy*=-.36;p.vx*=.55;p.vz*=.55;p.turn*=.5;}}else p.vy*=1-dt*1.5;
   const o=n*4,k=p.t,fade=hard?Math.min(1,(1-k)*5):Math.min(1,k*20)*(1-k)*(1-k*.45);A.array[o]=p.x;A.array[o+1]=p.y;A.array[o+2]=p.z;A.array[o+3]=p.s0+(p.s1-p.s0)*(1-(1-k)*(1-k));B.array[o]=p.rgb[0];B.array[o+1]=p.rgb[1];B.array[o+2]=p.rgb[2];B.array[o+3]=p.a*fade;C.array[o]=p.rot;C.array[o+1]=p.kind;C.array[o+2]=p.ground;C.array[o+3]=level&&p.kind===2&&p.rgb[0]>3?1:0;
n++;}
  busy=g.instanceCount=n;mesh.visible=n>0;for(const a of [A,B,C])a.needsUpdate=n>0;
  const on=PN&&!reduced();pm.visible=on;if(on){for(let i=0;i<PN;i++){const s=seed[i];pp[i*3]=wrap(s[0]+clock*1.7+Math.sin(clock+s[3])*1.2,cam.x);pp[i*3+1]=cam.y-5+((s[1]-clock*.85)%14+14)%14;pp[i*3+2]=wrap(s[2]+clock*.8+Math.cos(clock*.8+s[3])*1.2,cam.z);}pg.attributes.position.needsUpdate=true;}}};
}
/* 바퀴 자국: 달린 방향에 수직인 띠를 잇는다. 가장자리는 무늬로 흐리고, 오래된 것부터 서서히 옅어진다 */
const RUT={snow:[.42,.5,.62,.55],sand:[.34,.26,.15,.6],scoria:[.13,.045,.03,.7],cloud:[.42,.52,.74,.5],road:[.018,.018,.02,.85],brick:[.05,.035,.03,.75],cement:[.05,.05,.052,.75],dirt:[.15,.09,.045,.72],grass:[.12,.085,.035,.75],wet:[.05,.05,.06,.5]};
function makeSkids(scene){
 const N=1800,g=new T.BufferGeometry(),at=(k,n)=>{const a=new T.BufferAttribute(new Float32Array(N*4*n),n);a.setUsage(T.DynamicDrawUsage);g.setAttribute(k,a);return a;},P=at('position',3),C=at('color',4),U=at('uv',2),S=at('born',1),idx=[];for(let i=0;i<N;i++)idx.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3);g.setIndex(idx);
 const map=K.texture(K.canvas(64,128,c=>{const d=c.createImageData(64,128),r=K.seeded(8);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const e=Math.min(1,Math.min(x,63-x)/13),i=(y*64+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=255;d.data[i+3]=255*e*e*(3-2*e)*(.66+.34*r())*(.8+.2*Math.cos(x*.62));}c.putImageData(d,0,0);})),head={value:0};
 const mat=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,side:T.DoubleSide,forceSinglePass:true});mat.onBeforeCompile=s=>{s.uniforms.head=head;s.vertexShader='attribute float born;uniform float head;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvColor.a*=clamp(('+N+'.-head+born)/500.,0.,1.);');};
 const m=new T.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=1;scene.add(m);let n=0;const last=new Map();
 return {mark(key,x,z,dx,dz,y,a,kind,w=.12){if(a<.03){last.delete(key);return;}const L=last.get(key),gap=L?Math.hypot(L.x-x,L.z-z):9;if(gap<.4)return;const q=[x-dz*w,y,z+dx*w,x+dz*w,y,z-dx*w],k=RUT[kind]||RUT.road,run=(L?L.run:0)+gap*.7;
   if(gap<3){const i=n%N;n++;head.value=n;P.array.set([...L.q,...q],i*12);C.array.set([...L.c,...L.c,k[0],k[1],k[2],k[3]*a,k[0],k[1],k[2],k[3]*a],i*16);U.array.set([0,L.run,1,L.run,0,run,1,run],i*8);S.array.fill(n,i*4,i*4+4);for(const b of [P,C,U,S]){b.addUpdateRange(i*4*b.itemSize,4*b.itemSize);b.needsUpdate=true;}}
   last.set(key,{x,z,q,run,c:[k[0],k[1],k[2],gap<3?k[3]*a:0]});},
  clear(){C.array.fill(0);C.clearUpdateRanges();C.needsUpdate=true;last.clear();}};
}
root.RallyFx={sheet,makePost,makeParticles,makeSkids,KIND};
})(globalThis);
