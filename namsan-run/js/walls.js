/* 건물 벽. 그림을 늘려 붙이지 않고 화면의 점마다 창을 계산해, 바로 옆을 지나도 또렷하다.
   벽의 결만 사진(벽돌, 모르타르)에서 읽고, 창의 깊이와 틀, 커튼, 유리에 비친 하늘, 물자국, 실외기는 셈으로 그린다 */
(function(root){
'use strict';
const T=root.THREE,K=root.RallyKit,PH=root.NamsanPhoto,{rgb}=root.NamsanMesher;
/* 벽 열 가지. win: 칸 안의 창 [왼쪽, 오른쪽, 아래, 위], span: 창 하나가 차지하는 칸, pane: 유리 짝 수, bar: 가로 살의 높이, frame: 틀 너비(m)와 색, deep: 창이 들어간 깊이(m),
   band: 층 띠의 높이와 색, pier: 기둥의 너비와 색, joint: 판 이음(m), blank: 창 없는 줄의 몫, ac: 실외기가 달린 몫, rail: 난간, sat: 사진 빛깔의 진하기 */
const SKIN=[
 {tex:'brick',tile:2.2,wall:'#a09188',sat:.60,win:[.17,.83,.29,.77],pane:2,frame:[.055,'#ece8de'],deep:.13,band:[.075,'#cfc7ba'],blank:.2,ac:.18},
 {tex:'plaster',tile:3.2,wall:'#d8d2c6',sat:.25,span:2,win:[.05,.95,.25,.8],pane:3,bar:.74,frame:[.06,'#4a4f57'],deep:.1,joint:[1.65,1.45],ac:.2},
 {tex:'plaster',tile:3.6,wall:'#bdb7ab',sat:.3,win:[.015,.985,.27,.79],pane:2,frame:[.05,'#565c64'],deep:.16,joint:[1.65,2.9]},
 {tex:'plaster',tile:4,wall:'#43586a',sat:0,win:[.012,.988,.2,.985],pane:2,frame:[.045,'#aab7c0'],deep:.02,glass:1},
 {tex:'plaster',tile:3.4,wall:'#cfcbc2',sat:.3,span:2,win:[.05,.95,.3,.9],pane:4,frame:[.06,'#f3f1ea'],deep:.3,rail:1},
 {tex:'plaster',tile:2.8,wall:'#cfc8ba',sat:.28,win:[.2,.8,.3,.77],pane:2,frame:[.06,'#d9d3c6'],deep:.12,blank:.3,ac:.42,stain:1},
 {tex:'brick',tile:2.4,wall:'#b0a29b',sat:.42,win:[.14,.86,.22,.82],pane:2,frame:[.06,'#4d5560'],deep:.2,band:[.11,'#a9a7a2']},
 {tex:'brick',tile:2.4,wall:'#6a6a6a',sat:.12,win:[.13,.87,.2,.86],pane:1,bar:.52,frame:[.05,'#59616c'],deep:.24,band:[.06,'#dcdad4'],pier:[.1,'#55524f']},
 {tex:'brick',tile:2.2,wall:'#8d7f74',sat:.3,win:[.11,.89,.2,.84],pane:3,frame:[.055,'#6b6f80'],deep:.22,band:[.08,'#b6b3ae'],pier:[.085,'#6e4436']},
 {tex:'plaster',tile:3,wall:'#a7a39a',sat:.2,win:[.14,.86,.14,.9],pane:2,bar:.34,frame:[.045,'#4b4f52'],deep:.34,pier:[.11,'#cbbb97']}];
const PARS=`
uniform vec4 fWin,fMisc,fBand,fPier,fFrame,fOpt,fOpt2;uniform vec3 fWall,swHor,swZen;vec3 wGlow,wLit;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bx(float a,float b,float x,float e){return clamp((min(b,x+e)-max(a,x-e))/(2.*e),0.,1.);}
`;
/* fMisc: 창 칸 수, 유리 짝, 가로 살, 깊이 · fOpt: 사진 한 장의 너비(m), 진하기, 창 없는 줄, 실외기 · fOpt2: 이음 너비, 이음 높이, 난간, 유리벽 */
const BODY=`{
 float sp=fMisc.x;vec2 P=vMapUv*8.,S=vec2(3.3*sp,2.9);P.x/=sp;
 vec2 gx=dFdx(P),gy=dFdy(P),mv=abs(gx*swV.x+gy*swV.y)*WBLUR,e=max((abs(gx)+abs(gy))*.5+mv*.5,vec2(.0008)),c=floor(P),f=P-c;
 float far=smoothstep(.16,.5,max(e.x,e.y)),bd=floor(P.x*sp/128.),i1=hs(c+.5),i2=hs(c+71.7),i3=hs(c+23.1),col1=hs(vec2(c.x+5.5,bd)),i4=hs(c+41.3);
 vec3 N=normalize(vNormal),V=normalize(vViewPosition),Up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),Tn=cross(Up,N);float nv=max(dot(V,N),.02);
 Tn*=sign(dot(vec2(gx.x,gy.x),vec2(dot(dFdx(-vViewPosition),Tn),dot(dFdy(-vViewPosition),Tn)))+1e-9);
 vec2 vt=vec2(dot(V,Tn),dot(V,Up))/max(nv,.16)/S;
 // 벽의 결: 가까이서는 사진, 멀리서는 고른 색
 vec2 tu=vec2(vMapUv.x*26.4,vMapUv.y*23.2)/fOpt.x;vec3 t1=texture2D(map,tu,log2(1.+swL*WBLUR)).rgb;float t2=texture2D(map,tu*.13+bd*.37).g;
 vec3 w=mix(vec3(dot(t1,vec3(.3,.6,.1))),t1,fOpt.y)*fWall*(.78+.5*t2*fOpt2.w+.44*t2*(1.-fOpt2.w));
 vec2 m=f*S,em=e*S;
 if(fOpt2.x>0.){vec2 j=fract(m/fOpt2.xy)*fOpt2.xy;w*=1.-.38*(1.-far)*max(1.-bx(.02,fOpt2.x-.02,j.x,em.x),1.-bx(.02,fOpt2.y-.02,j.y,em.y));}
 if(fPier.w>0.){float p=1.-bx(fPier.w,1.-fPier.w,f.x,e.x);w=mix(w,fPier.rgb*dot(t1,vec3(.4)),p);w*=1.-.3*bx(fPier.w,fPier.w+.035,f.x,e.x);}
 if(fBand.w>0.){float p=bx(0.,fBand.w,f.y,e.y);w=mix(w,fBand.rgb*(.62+.5*t1.g),p);w*=1.-.4*bx(1.-.03,1.,f.y,e.y);}
 // 물자국과 층 아래 그늘
 float dr=hs(vec2(floor(tu.x*fOpt.x*5.),bd+3.));w*=1.-(.16+.2*fOpt2.z*0.)*step(.62,dr)*smoothstep(fWin.z-.28,fWin.z,f.y)*step(f.y,fWin.z)*(1.-far);w*=.9+.1*smoothstep(1.,.86,f.y);
 float op=step(fOpt.z,col1);
 // 실외기
 if(fOpt.w>0.){float a=step(i2,fOpt.w)*(1.-far);vec2 q=(m-vec2(S.x*.5+(i1-.5)*.8,.36));float bo=a*bx(-.44,.44,q.x,em.x)*bx(-.29,.29,q.y,em.y),sh=a*bx(-.44,.5,q.x,em.x)*bx(-.4,.25,q.y,em.y),r=length(q+vec2(.12,0.));w*=1.-.45*sh;w=mix(w,vec3(.62,.62,.59)*(1.-.55*smoothstep(.25+em.x,.25-em.x,r)*(.7+.3*step(.5,fract(r*16.)))),bo);}
 // 창: 들어간 안쪽 벽, 틀, 유리
 vec4 W=fWin;vec2 g=f-vt*fMisc.w,g2=f-vt*(fMisc.w+.14);
 float O=bx(W.x,W.y,f.x,e.x)*bx(W.z,W.w,f.y,e.y)*op,G=bx(W.x,W.y,g.x,e.x)*bx(W.z,W.w,g.y,e.y),G0=mix(G,1.,far);
 vec3 rv=w*(g.y>W.w?.34:g.y<W.z?1.05:.58);
 vec2 fr=vec2(fFrame.w)/S;float I=bx(W.x+fr.x,W.y-fr.x,g.x,e.x)*bx(W.z+fr.y,W.w-fr.y,g.y,e.y),u=(g.x-W.x)/(W.y-W.x),k=u*fMisc.y,hw=fr.x*.5/(W.y-W.x)*fMisc.y,ek=e.x/(W.y-W.x)*fMisc.y;
 k=fract(k+.5);float mu=step(.5,u*fMisc.y)*step(u*fMisc.y,fMisc.y-.5)*bx(.5-hw,.5+hw,k,ek);
 if(fMisc.z>0.)mu=max(mu,bx(fMisc.z-fr.y*.5,fMisc.z+fr.y*.5,g.y,e.y));
 float gl=mix(I*(1.-mu),.86,far);
 // 방 안: 커튼과 천장 불빛
 vec3 inn=vec3(mix(.34,.74,smoothstep(W.z,W.w,g.y)));float on=step(i2,fOpt2.x>0.?mix(.2,.66,step(.45,hs(vec2(floor(c.x/5.),c.y+17.)))):.46);
 if(far<.98&&on>.5){ // 켜진 방 안: 창을 지난 눈길이 천장, 바닥, 옆벽, 안쪽 벽 가운데 어디에 닿는지 셈한다
  float dep=1.5+2.3*i3;vec2 s1=vec2(abs(vt.x)<1e-3?1e-3:vt.x,abs(vt.y)<1e-3?1e-3:vt.y),a=vec2(s1.x>0.?g.x/s1.x:(g.x-1.)/s1.x,s1.y>0.?(g.y-.03)/s1.y:(g.y-.95)/s1.y);float t=min(dep,min(a.x,a.y));vec2 q=g-vt*t;
  float bk=step(dep-.001,t),fl=(1.-bk)*step(a.y,a.x),up=fl*step(s1.y,0.);
  float shelf=step(q.y,.2+.42*hs(vec2(floor(q.x*4.*sp)+c.x*3.,c.y+9.)))*step(.35,i4),pic=bx(.34,.34+.2*i1,q.x,.01)*bx(.58,.76,q.y,.01)*step(.5,i1);
  float lampy=up*smoothstep(.5,.1,length(vec2((q.x-.5)*S.x*.7,t-dep*.45)));
  float sh=bk*(.36+.34*smoothstep(.1,.85,q.y)-.30*shelf-.18*pic)+(1.-bk)*(fl*(up*.82+(1.-up)*.34)+(1.-fl)*.5);inn=mix(vec3(sh*(1.12-.11*t))+lampy*1.5,inn,far);}
 float v2=(g2.y-W.z)/(W.w-W.z),u2=(g2.x-W.x)/(W.y-W.x),cu=0.;
 if(i1<.34)cu=max(bx(-1.,.12+i2*.3,u2,ek),bx(.9-i3*.2,2.,u2,ek));else if(i1<.58)cu=bx(1.-(.2+i2*.6),2.,v2,e.y/(W.w-W.z));
 vec3 cc=mix(vec3(.62,.58,.5),vec3(.5,.55,.58),step(.5,i3))*(.82+.18*(1.-far)*sin(g2.x*S.x*(i1<.34?38.:0.)+g2.y*S.y*(i1<.34?0.:60.)));
 vec3 room=mix(vec3(.07,.075,.08),vec3(.13,.125,.115),smoothstep(.55,1.1,v2)*i2);room=mix(room,cc*.62,cu*.85);
 // 유리에 비친 하늘과 건너편 건물
 vec3 R=reflect(-V,N);float ry=dot(R,Up)+(i3-.5)*.03,rx=dot(R,Tn)*7.+bd*.7,hl=.07+.34*hs(vec2(floor(rx),3.)),sk=smoothstep(hl-.02-e.y*.2,hl+.02+e.y*.2,ry),fs=.13+.77*pow(1.-nv,3.)+.16*fOpt2.w;
 vec3 rf=mix(mix(swHor*.5,swHor*.42,step(.5,fract(ry*26.))*(1.-far)),mix(swHor,swZen,smoothstep(0.,.62,ry))*.72,sk);
 gl*=G0*O;vec3 wn=mix(rv,mix(fFrame.rgb*(.86+.2*i3*0.),room,mix(I*(1.-mu),.86,far)),G0);
 w=mix(w,wn,O);
 // 창턱과 그 아래 그림자
 if(fOpt2.w<.5&&fOpt2.z<.5){float si=op*bx(W.x-.02,W.y+.02,f.x,e.x);w=mix(w,vec3(.66,.64,.6),si*bx(W.z-.03,W.z,f.y,e.y)*(1.-far*.5));w*=1.-.35*si*bx(W.z-.065,W.z-.03,f.y,e.y);}
 // 발코니 난간
 if(fOpt2.z>.5){float ra=bx(W.x,W.y,f.x,e.x)*max(bx(.535,.56,f.y,e.y),bx(.3,.55,f.y,e.y)*mix(1.-bx(.03,.13,fract(m.x/.13)*.13,em.x),.2,smoothstep(.03,.1,em.x)));w=mix(w,vec3(.72,.73,.72),ra);gl*=1.-ra;}
 diffuseColor.rgb*=w;wGlow=rf*fs*gl;// 방마다 불빛이 다르다: 노란 전구, 흰 등, 푸른 등, 텔레비전 빛
 vec3 tone=i4<.5?vec3(1.,.50,.17):i4<.76?vec3(1.,.70,.38):i4<.94?vec3(.78,.92,1.):vec3(.25,.40,.95)*.7;tone=mix(tone,i4<.35?vec3(1.,.72,.42):vec3(.84,.95,1.),step(.01,fOpt2.x)*.7)*1.25;float lm=hs(c+9.9);lm=.2+.95*lm*lm;
 float fold=.84+.16*(1.-far)*sin(g2.x*S.x*(i1<.34?38.:0.)+g2.y*S.y*(i1<.34?0.:60.)),thru=.34+.5*smoothstep(.9,.1,length(vec2(u2-.5,v2-.8)));
 wLit=gl*on*lm*mix(inn*tone,cc*1.5*thru*fold*tone*vec3(1.,.86,.7),cu);
}`;
function make(Q,sky){
 const TX={};for(const n of ['brick','plaster'])TX[n]=K.texture(K.canvas(512,512,(g,w)=>{if(!PH.tile(g,n,w,w,1)){g.fillStyle='#9a9a9a';g.fillRect(0,0,w,w);}}));
 // 사진의 평균 밝기로 나누어, 벽 색을 적은 그대로 낸다
 const avg=n=>{const p=K.canvas(16,16,g=>g.drawImage(TX[n].image,0,0,16,16)).getContext('2d').getImageData(0,0,16,16).data;let s=0;for(let i=0;i<p.length;i+=4)s+=.3*(p[i]/255)**2.2+.6*(p[i+1]/255)**2.2+.1*(p[i+2]/255)**2.2;return s/256;},A={brick:avg('brick'),plaster:avg('plaster')};
 const mats=SKIN.map(s=>{const m=new T.MeshLambertMaterial({vertexColors:true,map:TX[s.tex],emissive:'#ffffff',emissiveIntensity:0}),v=(c,w)=>{const q=rgb(c);return {value:new T.Vector4(q[0],q[1],q[2],w)};},q=rgb(s.wall),base=q.map(x=>x/A[s.tex]/1.0);
  m.userData.wall={fWin:{value:new T.Vector4(...s.win)},fMisc:{value:new T.Vector4(s.span||1,s.pane,s.bar||0,s.deep)},fBand:v(s.band?.[1]||'#000',s.band?.[0]||0),fPier:v(s.pier?.[1]||'#000',s.pier?.[0]||0),fFrame:v(s.frame[1],s.frame[0]),fWall:{value:new T.Vector3(...base)},
   fOpt:{value:new T.Vector4(s.tile,s.sat,s.blank||0,s.ac||0)},fOpt2:{value:new T.Vector4(s.joint?.[0]||0,s.joint?.[1]||1,s.rail||0,s.glass||0)},swHor:sky.U.horizon,swZen:sky.U.zenith};
  return m;});
 return {mats,mean:SKIN.map(s=>rgb(s.wall).map(v=>v*(s.glass?.6:.72))),PARS,BODY};
}
root.NamsanWalls={make,SKIN};
})(globalThis);
