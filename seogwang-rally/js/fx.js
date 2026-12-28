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
function makeParticles(scene,quality,reduced){
 const N=quality.particles,pos=new Float32Array(N*3),col=new Float32Array(N*4),size=new Float32Array(N),g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('tint',new T.BufferAttribute(col,4));g.setAttribute('size',new T.BufferAttribute(size,1));
 const puff=K.texture(K.canvas(64,64,c=>{const r=K.seeded(3);for(let i=0;i<16;i++){const x=32+(r()-.5)*20,y=32+(r()-.5)*20,s=8+r()*12,q=c.createRadialGradient(x,y,0,x,y,s);q.addColorStop(0,'rgba(255,255,255,.3)');q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(0,0,64,64);}}),{srgb:false,repeat:false});
 const u={map:{value:puff},scale:{value:500}},m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:'attribute vec4 tint;attribute float size;varying vec4 c;uniform float scale;void main(){c=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*scale/max(1.,-p.z),scale*.5);}',fragmentShader:'uniform sampler2D map;varying vec4 c;void main(){float a=texture2D(map,gl_PointCoord).a*c.a;if(a<.01)discard;gl_FragColor=vec4(c.rgb,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 const pts=new T.Points(g,m);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);const live=Array.from({length:N},()=>({t:1,life:1}));let next=0;
 function spawn(x,y,z,vx,vy,vz,s0,s1,life,rgb,a){const p=live[next];next=(next+1)%N;Object.assign(p,{x,y,z,vx,vy,vz,s0,s1,life,rgb,a,t:0});}
 // 꽃잎은 카메라 둘레를 돌며 되풀이된다
 const PN=reduced?0:quality.petals,pp=new Float32Array(PN*3),pg=new T.BufferGeometry(),r=K.seeded(12),seed=Array.from({length:PN},()=>[r()*60,r()*18,r()*60,r()*6]);pg.setAttribute('position',new T.BufferAttribute(pp,3));
 const petal=K.texture(K.canvas(32,32,c=>{c.fillStyle='#ffd0de';c.translate(16,16);c.rotate(.6);c.beginPath();c.ellipse(0,0,12,7,0,0,7);c.fill();c.fillStyle='#fff0f4';c.beginPath();c.ellipse(-2,-1,7,4,0,0,7);c.fill();}),{repeat:false}),pm=new T.Points(pg,new T.PointsMaterial({map:petal,size:.13,alphaTest:.4,transparent:false}));pm.frustumCulled=false;if(PN)scene.add(pm);let clock=0;
 const wrap=(v,c)=>c-30+((v-c+30)%60+60)%60;
 return {spawn,scale:v=>{u.scale.value=v;},update(dt,cam){clock+=dt;
  for(let i=0;i<N;i++){const p=live[i],o=i*4;if(p.t>=1){size[i]=0;col[o+3]=0;continue;}p.t=Math.min(1,p.t+dt/p.life);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=1-dt*1.6;p.vz*=1-dt*1.6;p.vy*=1-dt*1.2;pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;size[i]=p.s0+(p.s1-p.s0)*Math.sqrt(p.t);col[o]=p.rgb[0];col[o+1]=p.rgb[1];col[o+2]=p.rgb[2];col[o+3]=p.a*(1-p.t)*Math.min(1,p.t*8+.2);}
  for(const k of ['position','tint','size'])g.attributes[k].needsUpdate=true;
  for(let i=0;i<PN;i++){const s=seed[i];pp[i*3]=wrap(s[0]+clock*1.7+Math.sin(clock+s[3])*1.2,cam.x);pp[i*3+1]=cam.y-5+((s[1]-clock*.85)%14+14)%14;pp[i*3+2]=wrap(s[2]+clock*.8+Math.cos(clock*.8+s[3])*1.2,cam.z);}if(PN)pg.attributes.position.needsUpdate=true;}};
}
function makeSkids(scene,course){
 const N=900,p=new Float32Array(N*18),c=new Float32Array(N*24),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,4));
 const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,side:T.DoubleSide}));m.frustumCulled=false;m.renderOrder=1;scene.add(m);let n=0;const last=new Map();
 return {mark(key,x,z,dx,dz,y,a,dirt){const L=last.get(key),w=.12,q=[x-dz*w,y,z+dx*w,x+dz*w,y,z-dx*w];if(L&&a>0&&Math.hypot(L.x-x,L.z-z)<2.2){if(Math.hypot(L.x-x,L.z-z)<.35)return;const i=n%N;n++;p.set([...L.q,...q.slice(0,3),...L.q.slice(3),...q.slice(3),...q.slice(0,3)],i*18);const k=dirt?[.2,.12,.06]:[.02,.02,.022];for(let v=0;v<6;v++)c.set([...k,a*(dirt?.5:.62)],i*24+v*4);g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;}if(a>0)last.set(key,{x,z,q});else last.delete(key);},clear(){c.fill(0);g.attributes.color.needsUpdate=true;last.clear();}};
}
root.RallyFx={makePost,makeParticles,makeSkids};
})(globalThis);
