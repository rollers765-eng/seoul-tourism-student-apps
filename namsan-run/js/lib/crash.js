/* 부딪힘: 차끼리나 쇠 난간은 불꽃, 나무는 나무 조각, 돌과 벽돌과 콘크리트는 돌 조각이 튄다. 눈, 꽃 담장, 타이어처럼 따로 정한 것도 있다.
   그림과 소리만 더한다. 부딪힌 뒤의 빠르기는 physics.js가 정하고, 여기서는 앞뒤 화면의 속도를 견주어 얼마나 세게 닿았는지만 읽는다 */
(function(root,make){const M=make(root);if(typeof module==='object')module.exports=M;else root.RallyCrash=M;})(typeof globalThis==='object'?globalThis:this,function(root){
'use strict';
const T=root.THREE,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),rnd=k=>(Math.random()-.5)*k,pick=l=>l[Math.floor(Math.random()*l.length)];
// 1을 0으로 바꾸면 예전처럼 아무것도 튀지 않고 둔탁한 소리만 난다
const ON={debris:1};
/* 울타리 이름마다 재질. 이름은 코스 파일의 fence가 쓰는 것과 같다 */
const STUFF={road:'metal',bridge:'metal',rail:'metal',belt:'metal',hall:'metal',run:'metal',sea:'metal',gold:'metal',rainbow:'metal',shop:'metal',price:'metal',bar:'metal',coin:'metal',
 brick:'stone',mural:'stone',tunnel:'stone',cement:'stone',wall:'stone',stone:'stone',star:'stone',log:'wood',drift:'wood',stick:'wood',
 dirt:'rubber',snow:'snow',puff:'puff',bloom:'leaf',ice:'ice',gum:'jelly',straw:'plastic',market:'cloth',grass:'wood'};
/* 튀는 것. shape 0 불꽃 줄기, 1 길쭉한 조각, 2 모난 덩이, 3 둥근 덩이, 4 잎. size 크기(m), up 솟는 힘, dust 함께 이는 먼지 [빛깔, 짙기] */
const BITS={
 metal:{shape:0,n:1.9,size:[.02,.036],up:4.4,life:[.34,.75],tint:[[2.1,1.0,.16],[2.0,.66,.07],[2.3,1.45,.45]]},
 wood:{shape:1,n:1,size:[.09,.19],up:3.8,life:[.7,1.2],tint:[[.42,.24,.12],[.58,.37,.19],[.30,.16,.08],[.70,.49,.28]],dust:[[.62,.47,.32],.3]},
 stone:{shape:2,n:1.2,size:[.10,.27],up:4.2,life:[.7,1.25],tint:[[.40,.38,.36],[.62,.59,.55],[.27,.26,.25]],dust:[[.62,.60,.57],.4]},
 brick:{shape:2,n:1.2,size:[.10,.25],up:4.2,life:[.7,1.2],tint:[[.46,.20,.13],[.56,.28,.19],[.34,.14,.10],[.62,.52,.42]],dust:[[.66,.47,.38],.38]},
 rubber:{shape:2,n:.8,size:[.08,.18],up:2.6,life:[.6,1],tint:[[.05,.05,.055],[.09,.09,.10]],dust:[[.42,.37,.31],.34]},
 snow:{shape:3,n:1.3,size:[.14,.34],up:4.2,life:[.6,1.05],tint:[[.50,.66,.95],[.66,.80,1],[.86,.94,1.05]],dust:[[.72,.83,1.02],.6]},
 puff:{shape:3,n:.7,size:[.10,.22],up:2.6,life:[.6,1.1],tint:[[.95,.96,1],[1,.80,.88]],dust:[[.96,.97,1.04],.5]},
 leaf:{shape:4,n:1,size:[.09,.17],up:3.6,life:[.8,1.5],tint:[[.20,.42,.13],[.33,.56,.19],[.95,.45,.60],[1,.82,.35]],soft:1},
 ice:{shape:2,n:1.1,size:[.10,.24],up:3.8,life:[.6,1.05],tint:[[.62,.86,1],[.85,.96,1]],dust:[[.85,.94,1.02],.34]},
 jelly:{shape:3,n:.8,size:[.08,.16],up:3.8,life:[.7,1.1],tint:[[1,.20,.26],[1,.50,.08],[.15,.60,.50],[.42,.20,.75]]},
 plastic:{shape:1,n:.75,size:[.09,.17],up:3.8,life:[.7,1.1],tint:[[.95,.96,.95],[.10,.52,.46]]},
 cloth:{shape:4,n:.7,size:[.10,.18],up:3,life:[.8,1.4],tint:[[.66,.13,.08],[.78,.38,.20],[1,.72,.16]],soft:1,dust:[[.60,.54,.47],.25]}};
const stuffOf=k=>STUFF[k]||'metal',bitsOf=k=>k==='brick'?'brick':stuffOf(k);
/* 얼마나 세게 닿았는지 읽는다. 벽을 긁고 가는 동안은 처음 한 번만 세게 튀고, 그 뒤로는 드문드문 조금만 튄다 */
const HARD=1.3;
function watch(){
 const was=new Map(),pair=new Map();
 return {reset(){was.clear();pair.clear();},read(cars,course,now,emit){
  for(const c of cars){let w=was.get(c);if(!w){was.set(c,{vx:c.vx,vz:c.vz,rest:-9,rub:-9,peak:0});continue;}
   const q=course.at(c),lim=q.half+course.margin-1.1,s=Math.sign(c.offset)||1,nx=-q.tz*s,nz=q.tx*s,vn=w.vx*nx+w.vz*nz,off=Math.abs(c.offset),back=c.vx*nx+c.vz*nz,touch=c.air<.7&&(off>lim-.09||vn>HARD&&back<=0&&off>lim-.6);
   if(touch){const along=Math.abs(c.along||0),fresh=now-w.rest>.45;w.rest=now;
    if(vn>HARD&&(fresh||vn>w.peak*1.25&&now-w.rub>.16)){w.peak=vn;w.rub=now;emit({kind:'wall',car:c,v:vn,x:c.x+nx*1.02,y:c.y+.5,z:c.z+nz*1.02,nx:-nx,nz:-nz,tx:c.vx,tz:c.vz});}
    else if(along>9&&now-w.rub>.24){w.rub=now;emit({kind:'rub',car:c,v:1.2,x:c.x+nx*1.02,y:c.y+.45,z:c.z+nz*1.02,nx:-nx,nz:-nz,tx:c.vx,tz:c.vz});}}
   else if(now-w.rest>.45)w.peak=0;
   // 좁은 길에 놓인 것에 부딪힘
   if(c.knock){const v=c.knock,e=c.knockAt;c.knock=0;if(v>HARD&&now-(w.bump??-9)>.3){w.bump=now;emit({kind:'wall',car:c,v,x:e.x,y:c.y+.5,z:e.z,nx:-e.nx,nz:-e.nz,tx:c.vx,tz:c.vz,stuff:e.kind});}}}
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];if(Math.abs(a.x-b.x)+Math.abs(a.z-b.z)>6||Math.abs(a.y-b.y)>2)continue;const A=was.get(a),B=was.get(b);if(!A||!B)continue;let best=null;
   const p=1.05+(A.spec?.long||0),q=1.05+(B.spec?.long||0);for(const s of p>1.6?[-p,0,p]:[-p,p])for(const t of q>1.6?[-q,0,q]:[-q,q]){const ax=a.x+Math.sin(a.yaw)*s,az=a.z+Math.cos(a.yaw)*s,dx=b.x+Math.sin(b.yaw)*t-ax,dz=b.z+Math.cos(b.yaw)*t-az,l=Math.hypot(dx,dz)||.01;if(l<2.3&&(!best||l<best.l))best={l,dx:dx/l,dz:dz/l,x:ax+dx/2,z:az+dz/2};}
   if(!best)continue;const vn=(A.vx-B.vx)*best.dx+(A.vz-B.vz)*best.dz,key=i*16+j,last=pair.get(key)??-9;if(vn<.9||now-last<.28)continue;pair.set(key,now);emit({kind:'car',car:a.isPlayer?a:b,other:a.isPlayer?b:a,v:vn,x:best.x,y:(a.y+b.y)/2+.55,z:best.z,nx:0,nz:0,tx:(a.vx+b.vx)/2,tz:(a.vz+b.vz)/2});}
  for(const c of cars){const w=was.get(c);w.vx=c.vx;w.vz=c.vz;}}};
}
function debris(scene,low){
 const N=low?170:260,g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);
 const at=(k,n)=>{const a=new T.InstancedBufferAttribute(new Float32Array(N*n),n).setUsage(T.DynamicDrawUsage);g.setAttribute(k,a);return a;},P=at('spot',4),V=at('going',4),C=at('tint',4);
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide,
  vertexShader:`attribute vec4 spot,going,tint;varying vec4 c;varying vec3 q;void main(){c=tint;q=vec3(position.xy,going.w);vec4 e=viewMatrix*vec4(spot.xyz,1.);vec2 p=position.xy*(going.w<.5?1.:smoothstep(.4,3.4,-e.z));
   if(going.w<.5){vec3 v=mat3(viewMatrix)*going.xyz;vec2 d=v.xy+vec2(1e-4,0.);float l=length(d);d/=l;p=d*p.x*(spot.w*3.+min(.6,l*.060))+vec2(-d.y,d.x)*p.y*spot.w*1.5;} // 나는 쪽으로 길게
   else{float a=going.x,s=sin(a),k=cos(a);p*=spot.w*vec2(going.w<1.5?2.3:1.,going.w<1.5?.46:.4+.6*abs(cos(going.y)));p=vec2(p.x*k-p.y*s,p.x*s+p.y*k);}
   e.xy+=p;gl_Position=projectionMatrix*e;}`,
  fragmentShader:`varying vec4 c;varying vec3 q;void main(){vec2 p=q.xy*2.;float a=1.,l=1.,hide=c.a;
   if(q.z<.5){float w=mix(.12,1.,smoothstep(-1.,.7,p.x));a=max(0.,1.-p.y*p.y/(w*w))*smoothstep(-1.,.3,p.x)*(1.-smoothstep(.8,1.,p.x));l=.85+.55*smoothstep(.3,.9,p.x);hide=.9*c.a;}
   else if(q.z<1.5){if(abs(p.y)>1.-.35*abs(p.x))discard;l=.82+.3*p.y;}
   else if(q.z<2.5){float r=max(abs(p.x)*.9+p.y*.28,max(abs(p.y)*.95-p.x*.2,-p.x*.55-p.y*.6+.1));if(r>.86)discard;l=.72+.34*(p.y*.6-p.x*.4)+.16*step(.1,p.x+p.y*.6);}
   else if(q.z<3.5){float d=length(p);if(d>.82+.09*sin(p.x*7.+p.y*3.+1.)+.07*sin(p.y*8.-p.x*4.))discard;l=.80+.30*p.y-.12*p.x+.07*sin(p.x*11.)*sin(p.y*9.);}
   else{float d=p.x*p.x+p.y*p.y*3.2;if(d>1.)discard;l=.85+.25*p.x;}
   gl_FragColor=vec4(c.rgb*l*a*c.a,a*hide);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=5;mesh.visible=false;g.instanceCount=0;scene.add(mesh);
 const live=Array.from({length:N},()=>({t:1}));let cur=0;
 return {mesh,rest(){for(const p of live)p.t=1;g.instanceCount=0;mesh.visible=false;},
  throwBits(e,name,k=1,dustTo=null){const B=BITS[name]||BITS.metal,rub=e.kind==='rub',n=Math.round((rub?4:clamp(9+e.v*3.6,11,40))*B.n*k*(low?.72:1)),pw=rub?.55:clamp(.55+e.v*.07,.6,1.7),along=e.kind==='car'?.95:.85,tv=Math.hypot(e.tx,e.tz)||1;e.ux=e.tx/tv;e.uz=e.tz/tv;
   for(let i=0;i<n;i++){const p=live[cur];cur=(cur+1)%N;const a=Math.random()*6.283,o=(.8+Math.random()*3)*pw,side=e.kind==='car'?0:(.2+Math.random()*3.2)*pw;
    const r=e.kind==='car'?rnd(.8):1.1-Math.random()*3.4,f=along*(.42+Math.random()*.58);p.x=e.x+e.ux*r+rnd(.2);p.y=e.y+rnd(.5);p.z=e.z+e.uz*r+rnd(.2);p.vx=e.tx*f+e.nx*side+Math.cos(a)*o;p.vz=e.tz*f+e.nz*side+Math.sin(a)*o;p.vy=(.5+Math.random()*1.3)*B.up*Math.min(1.35,pw)*1.25;
    p.size=B.size[0]+Math.random()*(B.size[1]-B.size[0]);p.life=B.life[0]+Math.random()*(B.life[1]-B.life[0]);p.c=pick(B.tint);p.shape=B.shape;p.soft=B.soft||0;p.g=e.car.y+.04;p.bx=e.tx*.9;p.bz=e.tz*.9;p.t=0;p.r=a;p.w=rnd(B.soft?9:26);p.f=Math.random()*6;}
   if(B.dust&&dustTo&&!rub){const [rgb,al]=B.dust;for(let i=0;i<clamp(1+e.v*.35,2,7);i++)dustTo(e.x+rnd(.5),e.y+rnd(.4),e.z+rnd(.5),e.tx*.45+e.nx*1.6+rnd(2),.5+Math.random()*1.3,e.tz*.45+e.nz*1.6+rnd(2),.35,1.3+Math.min(1.1,e.v*.08),.6+Math.random()*.3,rgb,al,0,e.car.y);}},
  update(dt){let n=0;for(const p of live){if(p.t>=1)continue;p.t+=dt/p.life;if(p.t>=1)continue;const spark=p.shape===0,drag=1-dt*(p.soft?2.6:spark?.9:.35);p.vx*=drag;p.vz*=drag;p.vy-=(p.soft?4.5:spark?11:15)*dt;if(p.soft)p.vy=Math.max(p.vy,-1.5);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<p.g&&p.vy<0){p.y=p.g;p.vy*=spark?-.42:-.34;p.vx*=.72;p.vz*=.72;p.w*=.5;}p.r+=p.w*dt;p.f+=p.w*.6*dt;
    const k=p.t,heat=spark?1-k*.55:1;P.setXYZW(n,p.x,p.y,p.z,p.size);spark?V.setXYZW(n,p.vx-p.bx,p.vy,p.vz-p.bz,0):V.setXYZW(n,p.r,p.f,0,p.shape);C.setXYZW(n,p.c[0]*(spark?1-k*.25:1),p.c[1]*heat*heat,p.c[2]*heat*heat*heat,spark?1-k*k:Math.min(1,(1-k)*4));n++;}
   g.instanceCount=n;mesh.visible=n>0;if(n)for(const a of [P,V,C])a.needsUpdate=true;}};
}
return {ON,STUFF,BITS,stuffOf,bitsOf,watch,debris};
});
