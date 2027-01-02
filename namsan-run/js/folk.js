/* 거리의 사람. 상자가 아니라 둥근 마디를 이어 빚는다. 걷고, 서고, 손을 들어 응원하고, 사진을 찍는다. 모두 지어낸 모습이다 */
(function(root){
'use strict';
const {rgb,tint}=root.NamsanMesher,mix=(a,b,t)=>a+(b-a)*t;
const SKIN=['#eebf98','#e3b088','#f1cdaa','#d39d74','#c98f66'],HAIR=['#1a1513','#241a16','#3a281e','#15151a','#2e211b','#4a3325','#1f1917','#7d7a76'],
 COAT=['#2b3344','#b9a27c','#5d6350','#6b6f76','#7a2e33','#e3dac8','#23262c','#9a6b43','#39506e','#8c8f86','#c9c4ba','#45544a'],BRIGHT=['#b04436','#d9a636','#3a648f','#ece6d9','#3a7358','#c67a8a','#d98a3e','#7fa5b8'],PANTS=['#232c40','#1b1d23','#565a61','#786a53','#3a4d66','#8d8578','#2f3a34'],SHOE=['#ece8df','#22242a','#7b5a3d','#c9c5bc'];
/* 마디: 점을 잇는 둥근 기둥. pts [x,y,z], rad [옆, 앞뒤], col 점마다의 색 */
function loft(m,pts,rad,col,seg,put){const n=pts.length,base=m.v;for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];const l=Math.hypot(...t)||1;t=t.map(v=>v/l);
  // 단면의 두 축: u는 옆, w는 앞뒤
  const f=Math.abs(t[2])>.9?[0,1,0]:[0,0,1];let u=[t[1]*f[2]-t[2]*f[1],t[2]*f[0]-t[0]*f[2],t[0]*f[1]-t[1]*f[0]];const ul=Math.hypot(...u)||1;u=u.map(v=>v/ul);const w=[u[1]*t[2]-u[2]*t[1],u[2]*t[0]-u[0]*t[2],u[0]*t[1]-u[1]*t[0]],[ra,rb]=rad[i],c=rgb(Array.isArray(col)&&col.length===n?col[i]:col);
  for(let k=0;k<seg;k++){const q=k/seg*Math.PI*2,C=Math.cos(q),S=Math.sin(q);put(pts[i][0]+u[0]*C*ra+w[0]*S*rb,pts[i][1]+u[1]*C*ra+w[1]*S*rb,pts[i][2]+u[2]*C*ra+w[2]*S*rb,u[0]*C/ra+w[0]*S/rb,u[1]*C/ra+w[1]*S/rb,u[2]*C/ra+w[2]*S/rb,c);}}
 for(let i=0;i<n-1;i++)for(let k=0;k<seg;k++){const a=base+i*seg+k,b=base+i*seg+(k+1)%seg,c=a+seg,d=b+seg;m.i.push(a,c,b,b,c,d);}}
function ball(m,x,y,z,a,b,c,col,seg,rows,put,from=0,to=1,tilt=0){const base=m.v,ct=Math.cos(tilt),st=Math.sin(tilt),q=rgb(col);for(let j=0;j<=rows;j++){const t=mix(from,to,j/rows)*Math.PI,Y=Math.cos(t),R=Math.sin(t);for(let k=0;k<=seg;k++){const p=k/seg*Math.PI*2,X=Math.cos(p)*R,Z=Math.sin(p)*R,yy=Y*b*ct-Z*c*st,zz=Y*b*st+Z*c*ct;put(x+X*a,y+yy,z+zz,X/a,(Y/b*ct-Z/c*st),(Y/b*st+Z/c*ct),q);}}
 const s=seg+1;for(let j=0;j<rows;j++)for(let k=0;k<seg;k++){const A=base+j*s+k;m.i.push(A,A+1,A+s,A+1,A+s+1,A+s);}}
/* pose: walk, stand, cheer, photo */
function person(m,X,Y,Z,ry,r,{pose='stand',light=false,bright=false,flag=''}={}){
 const pick=a=>a[Math.floor(r()*a.length)],s=Math.sin(ry),c=Math.cos(ry),k=.93+r()*.14,woman=r()<.5,kid=pose==='cheer'&&r()<.12?.72:1,K=k*kid,sg=light?6:9,si=light?5:7,at=m.v;
 const put=(x,y,z,nx,ny,nz,q)=>{const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;m.p.push(X+(x*c+z*s)*K,Y+y*K,Z+(-x*s+z*c)*K);m.n.push(nx*c+nz*s,ny,-nx*s+nz*c);m.u.push(0,0);m.c.push(q[0],q[1],q[2]);m.v++;};
 const skin=pick(SKIN),hair=pick(HAIR),top=bright&&r()<.7?pick(BRIGHT):pick(COAT),leg=pick(PANTS),shoe=pick(SHOE),style=r(),long=style<.28,puffy=!long&&style<.55,inner=pick(['#efe9dd','#2a2d33','#8e3b36','#d8c9a8']),step=pose==='walk'?(r()<.5?1:-1)*(.2+r()*.14)*(long?.55:1):0,skirt=woman&&long&&r()<.5;
 // 다리와 신발
 for(const e of [-1,1]){const a=step*e,hip=[e*.078,.86,0],knee=[e*.088,.47,a*.62+Math.abs(a)*.16],foot=[e*.09,.085+(a<0?-a*.16:0),a*1.35-(a<0?.02:0)],lc=skirt?'#2a2628':leg;
  loft(m,[hip,[mix(hip[0],knee[0],.5),.67,knee[2]*.5],knee,[mix(knee[0],foot[0],.5),mix(knee[1],foot[1],.5),mix(knee[2],foot[2],.45)],foot],[[.074,.09],[.074,.084],[.06,.066],[.056,.062],[.047,.05]],[lc,lc,lc,lc,tint(lc,.82)],si,put);
  ball(m,foot[0],foot[1]-.035,foot[2]+.05,.048,.05,.125,shoe,si,light?3:4,put,0,1,a<0?-.3:0);}
 // 몸: 외투 자락에서 어깨까지. 앞섶으로 속옷이 조금 보인다
 const hem=long?.5:.76,g=puffy?1.13:1,w=woman?.93:1.04,dk=tint(top,.72),R=(a,b)=>[a*w*g,b*g],body=[[0,hem,0],[0,hem+.03,0],[0,long?.72:.83,0],[0,.96,-.004],[0,1.1,0],[0,1.24,.008],[0,1.34,.002],[0,1.405,-.006],[0,1.445,-.01]],br=[R(long?.208:.18,long?.18:.138),R(long?.206:.184,long?.178:.14),R(.186,.142),R(.162,.12),R(.172,.126),R(.184,.128),R(.176,.114),R(.125,.088),[.062,.06]];
 loft(m,body,br,puffy?[dk,top,top,dk,top,dk,top,top,top]:[dk,top,top,long?dk:top,top,top,top,top,tint(top,.85)],sg+2,put);
 ball(m,0,1.4,.052*g,.045,.075,.03,inner,5,3,put,0,1,-.55);
 // 목과 머리
 const nod=pose==='photo'?.02:0;loft(m,[[0,1.42,-.012],[0,1.52,.004+nod]],[[.05,.052],[.046,.05]],skin,si,put);const hy=1.615,hz=.018+nod;ball(m,0,hy,hz,.085,.116,.1,skin,sg,light?5:7,put);
 if(!light){ball(m,0,hy-.014,hz+.098,.012,.02,.016,skin,4,3,put);for(const e of [-1,1]){ball(m,e*.033,hy+.012,hz+.091,.011,.008,.006,'#1b1512',4,2,put);ball(m,e*.084,hy-.01,hz-.005,.012,.026,.018,skin,4,3,put);}ball(m,0,hy-.055,hz+.088,.02,.006,.006,'#a5574a',4,2,put);}
 const cap=r();if(cap<.13){ball(m,0,hy+.018,hz-.008,.094,.112,.106,pick(COAT),sg,light?3:4,put,0,.5);ball(m,0,hy+.03,hz+.1,.07,.012,.075,'#22252b',sg,2,put);ball(m,0,hy-.005,hz-.02,.089,.1,.098,hair,sg,3,put,.3,.72,-.25);}
 else{ball(m,0,hy+.014,hz-.009,.098,.125,.118,hair,sg,light?4:6,put,0,.585,-.62);if(woman){const L=r()<.55?.3:.14;loft(m,[[0,hy+.02,hz-.075],[0,hy-.1,hz-.085],[0,hy-.1-L,hz-.1]],[[.085,.045],[.088,.045],[.066,.025]],hair,si,put);}}
 if(r()<.2)loft(m,[[0,1.405,0],[0,1.44,.004],[0,1.475,.006]],[[.088,.084],[.1,.094],[.074,.07]],pick(BRIGHT),sg,put);
 // 팔: 어깨, 팔꿈치, 손목
 const both=r()<.45,lead=r()<.5?-1:1;for(const e of [-1,1]){const sh=[e*.166*w*g,1.345,-.004];let el,wr;
  if(pose==='cheer'&&(both||e===lead)){const o=.1+r()*.12;el=[sh[0]+e*(.1+o*.5),1.5+r()*.1,.06];wr=[el[0]+e*(r()*.16-.09),el[1]+.23,.07+r()*.06];}
  else if(pose==='photo'){el=[sh[0]+e*.01,1.16,.13];wr=[e*.05,1.4,.3];}
  else if(pose==='cheer'){el=[sh[0]+e*.05,1.12,.02];wr=[e*.1,1.14,.2];}
  else{const a=-step*e;el=[sh[0]+e*.035,1.1,a*.42-.015];wr=[sh[0]+e*.03,.87,a*1.02+.05];}
  const th=puffy?1.25:1,mid=[mix(sh[0],el[0],.5)+e*.008,mix(sh[1],el[1],.5),mix(sh[2],el[2],.5)];
  loft(m,[[sh[0]-e*.055,sh[1]+.056,sh[2]],sh,mid,el,wr],[[.036,.04],[.06*th,.066*th],[.05*th,.052*th],[.045*th,.047*th],[.035*th,.036*th]],[top,top,puffy?dk:top,top,dk],si,put);
  const d=[wr[0]-el[0],wr[1]-el[1],wr[2]-el[2]],dl=Math.hypot(...d),h=[wr[0]+d[0]/dl*.045,wr[1]+d[1]/dl*.045,wr[2]+d[2]/dl*.045];ball(m,...h,.034,.046,.03,skin,5,light?3:4,put);
  if(flag&&e===lead&&pose==='cheer'){loft(m,[[h[0],h[1]-.05,h[2]],[h[0]+e*.03,h[1]+.5,h[2]+.02]],[[.008,.008],[.008,.008]],'#d9d3c5',4,put);const q=rgb(flag),A=[h[0]+e*.03,h[1]+.5,h[2]+.02];for(const f of [1,-1]){const b=m.v;for(let i=0;i<=4;i++)for(const y of [0,-.24]){const t=i/4,z=A[2]+Math.sin(t*5+h[0]*9)*.03*t;put(A[0]+e*t*.36,A[1]+y*(1-t*.08),z,-Math.cos(t*5)*.3*f,.15,f,q.map(v=>v*(.86+.14*Math.cos(t*5))));}for(let i=0;i<4;i++){const a=b+i*2;if(f*e>0)m.i.push(a,a+1,a+2,a+1,a+3,a+2);else m.i.push(a,a+2,a+1,a+1,a+2,a+3);}}}}
 if(pose==='photo')ball(m,0,1.44,.34,.045,.075,.012,'#15171c',4,2,put);
 // 가방
 if(r()<.3&&pose!=='cheer'){const b=pick(COAT);ball(m,0,1.17,-.19*g,.13,.19,.085,b,sg,light?4:5,put);ball(m,0,1.08,-.255*g,.085,.08,.04,tint(b,.8),si,3,put);}
 const ph=r(),amp=pose==='cheer'?.05+r()*.11:0;for(let i=at;i<m.v;i++){m.u[i*2]=ph;m.u[i*2+1]=amp;}
}
root.NamsanFolk={person};
})(globalThis);
