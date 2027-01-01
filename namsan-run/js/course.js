/* 남산까지 달려: 지도 자료(map.js)로 길을 잇고, 땅 높이와 가까운 길을 셈한다. 화면이 없어도 돌아가 시험할 수 있다 */
(function(root,make){const N=typeof module==='object',M=make(N?require('./map.js'):root.NamsanMap);if(N)module.exports=M;else root.RallyCourse=M;})(typeof globalThis==='object'?globalThis:this,function(D){
'use strict';
const STEP=2,MARGIN=1.5,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
// 보도 폭. 길 가장자리에서 담장까지가 MARGIN, 담장 밖이 보도다
const WALK=5,WATER=1.2,SKIRT=46;
/* 명소. d는 길에서 도장이 떠 있는 자리, say는 모았을 때 보여 주는 한 줄. 사실은 국가유산청, 서울시 자료로 확인했다(tools/README.md) */
const SPOTS=[
 {id:'sangdo',d:2100,o:0,name:'상도터널',en:'Sangdo Tunnel',say:'터널을 나서면 바로 한강이 열려요.'},
 {id:'bridge',d:2350,o:-4,name:'한강대교',en:'Hangang Bridge',say:'1917년, 한강에 처음 놓인 사람이 걷는 다리예요.'},
 {id:'nodeul',d:2510,o:5,name:'노들섬',en:'Nodeul Island',say:'다리 한가운데에 있는 음악과 노을의 섬이에요.'},
 {id:'yongsan',d:3290,o:-5,name:'용산역',en:'Yongsan Station',say:'1900년에 문을 열어 지금도 기차가 떠나는 곳이에요.'},
 {id:'seoul',d:5075,o:5,name:'옛 서울역',en:'Old Seoul Station',say:'1925년에 지은 붉은 벽돌 역, 지금은 전시가 열려요.'},
 {id:'gate',d:5330,o:-4,name:'숭례문',en:'Sungnyemun Gate',say:'1398년에 세운 서울의 남쪽 큰 문, 남대문이에요.'},
 {id:'wall',d:5790,o:3,name:'한양도성',en:'Seoul City Wall',say:'남산을 타고 넘는 서울의 옛 성곽이에요.'},
 {id:'tower',d:6538,o:0,name:'남산타워',en:'Namsan Tower',say:'높이 236.7m, 남산 꼭대기에서 서울을 한눈에 봐요.'}];
function makeCourse(){
 /* 길: 8m마다 있는 점을 매끈하게 잇고 2m로 고르게 나눈다 */
 const R=D.route,cat=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t),pick=i=>R[clamp(i,0,R.length-1)],raw=[];
 for(let i=0;i<R.length-1;i++)for(let k=0;k<8;k++){const t=k/8,p=[pick(i-1),pick(i),pick(i+1),pick(i+2)];raw.push([0,1,2,3].map(j=>j<2||j===3?cat(p[0][j],p[1][j],p[2][j],p[3][j],t):mix(p[1][j],p[2][j],t)));}
 let line=[],len=0,next=0;for(let i=1;i<raw.length;i++){const a=raw[i-1],b=raw[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(next<=len+l){const t=(next-len)/l;line.push(a.map((v,j)=>mix(v,b[j],t)));next+=STEP;}len+=l;}
 for(let k=0;k<14;k++)line=line.map((p,i)=>i&&i<line.length-1?[0,1,2,3].map(j=>(line[i-1][j]+2*p[j]+line[i+1][j])/4):p);
 const zoneAt=d=>{let z=D.zones[0];for(const q of D.zones)if(q[0]<=d)z=q;return z[1];},inside=(d,l)=>l.some(([a,b])=>d>=a&&d<=b);
 const path=line.map((p,i)=>({x:p[0],z:p[1],half:p[2],h:p[3],d:i*STEP})),n=path.length,length=(n-1)*STEP,W=i=>path[clamp(i,0,n-1)];
 path.forEach((p,i)=>{const a=W(i-1),b=W(i+1),l=Math.hypot(b.x-a.x,b.z-a.z);p.tx=(b.x-a.x)/l;p.tz=(b.z-a.z)/l;p.name=zoneAt(p.d);p.tunnel=inside(p.d,D.tunnels);p.bridge=p.d>=D.bridge[0]&&p.d<=D.bridge[1];p.surface='road';});
 path.forEach((p,i)=>{const a=W(i-1),b=W(i+1);p.slope=(b.h-a.h)/(b.d-a.d);const u=W(i-3),v=W(i+3);p.curve=-Math.atan2(u.tz*v.tx-u.tx*v.tz,u.tx*v.tx+u.tz*v.tz)/(v.d-u.d);});
 const at=q=>{const f=clamp(q/STEP,0,n-1),i=Math.min(n-2,Math.floor(f)),t=f-i,a=path[i],b=path[i+1],m=k=>mix(a[k],b[k],t),tx=m('tx'),tz=m('tz'),l=Math.hypot(tx,tz),s=t<.5?a:b;
  return {x:m('x'),z:m('z'),h:m('h'),d:clamp(q,0,length),tx:tx/l,tz:tz/l,half:m('half'),slope:m('slope'),curve:m('curve'),surface:s.surface,name:s.name,tunnel:s.tunnel,bridge:s.bridge};};
 const surfaceAt=()=>'road';
 /* 가까운 길 찾기. 50m 칸마다 지나가는 점을 적어 두어 멀리 있는 점은 보지 않는다 */
 const G=50,grid=new Map(),key=(i,j)=>i*4096+j;path.forEach((p,i)=>{const k=key(Math.floor(p.x/G)+2048,Math.floor(p.z/G)+2048);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);});
 const settle=(x,z,best)=>{let i=Math.min(best,n-2),t=0;const proj=k=>{const a=path[k],b=path[k+1],dx=b.x-a.x,dz=b.z-a.z;return ((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz);};
  t=proj(i);if(t<0&&i>0){i--;t=proj(i);}t=clamp(t,0,1);const a=path[i],b=path[i+1],cx=mix(a.x,b.x,t),cz=mix(a.z,b.z,t),tx=mix(a.tx,b.tx,t),tz=mix(a.tz,b.tz,t);
  return {i:best,d:mix(a.d,b.d,t),dist:Math.hypot(x-cx,z-cz),offset:-(x-cx)*tz+(z-cz)*tx};};
 function nearest(x,z,hint){
  let best=0,bd=Infinity;const look=i=>{const p=path[i],q=(p.x-x)**2+(p.z-z)**2;if(q<bd){bd=q;best=i;}};
  if(hint!==undefined){for(let i=Math.max(0,hint-14);i<=Math.min(n-1,hint+14);i++)look(i);return settle(x,z,best);}
  const ci=Math.floor(x/G)+2048,cj=Math.floor(z/G)+2048;
  for(let r=0;r<9;r++){for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const l=grid.get(key(ci+i,cj+j));if(l)for(const k of l)look(k);}if(bd<(r*G)**2)return settle(x,z,best);}
  for(let i=0;i<n;i+=6)look(i);const b0=best;for(let i=Math.max(0,b0-6);i<=Math.min(n-1,b0+6);i++)look(i);return settle(x,z,best);
 }
 /* 땅 높이: 40m 격자를 잇고, 길 둘레는 길 높이로 부드럽게 맞춘다. 물과 굴 위의 산은 그대로 둔다 */
 const cell=(i,j)=>D.ground[clamp(j,0,D.h-1)*D.w+clamp(i,0,D.w-1)],kindAt=(x,z)=>+D.kind[clamp(Math.round((z-D.z0)/D.cell),0,D.h-1)*D.w+clamp(Math.round((x-D.x0)/D.cell),0,D.w-1)];
 const wild=(x,z)=>{const u=(x-D.x0)/D.cell,v=(z-D.z0)/D.cell,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;return mix(mix(cell(i,j),cell(i+1,j),a),mix(cell(i,j+1),cell(i+1,j+1),a),b);};
 function height(x,z,q=nearest(x,z)){
  const h=wild(x,z),p=at(q.d);if(p.bridge){const s=Math.min(q.d-D.bridge[0],D.bridge[1]-q.d);if(s>14||q.dist>p.half+30)return Math.min(h,Math.max(h,0));}
  const e=q.dist-p.half-MARGIN-WALK;
  if(p.tunnel){const s=Math.min(...D.tunnels.map(([a,b])=>q.d>=a&&q.d<=b?Math.min(q.d-a,b-q.d):1e9)),up=p.h+10.5+6*smooth(s/40);return mix(Math.max(h,up),h,smooth((q.dist-30)/50));}
  return e<SKIRT?mix(p.h-.02,h,smooth(e/SKIRT)):h;
 }
 const floor=(x,z)=>{const q=nearest(x,z),p=at(q.d);return q.dist<p.half+MARGIN+2?p.h:height(x,z,q);};
 const start=40,finish=length-64;
 return {id:'namsan',index:0,name:'서울투어레이싱',goal:'남산',cheer:/은천로|남산 오르막/,margin:MARGIN,walk:WALK,water:WATER,laps:1,lap:length,path,track:path,length,start,show:start+30,finish,buildings:[],pace:PACE,spots:SPOTS,map:D,at,surfaceAt,nearest,height,wild,kindAt,floor,ford:-99,roadHeight:q=>at(q).h};
}
// race.js의 HOLD 여덟 값마다 혼자 달린 완주 시간(초). 길이나 차의 힘을 바꾸면 tools/pace.cjs로 다시 잰다
const PACE=[183.2,165.4,152.7,142.4,131.7,122.7,113.4,105.9];
return {makeCourse,SPOTS,STEP,MARGIN,WALK,clamp,mix,smooth,DEFS:[{id:'namsan',name:'남산까지 달려',laps:1}]};
});
