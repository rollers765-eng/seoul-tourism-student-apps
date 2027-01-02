/* 브라우저에서 쓰는 점검 도구. 게임에는 들어가지 않는다.
   게임을 열고 「출발」을 누른 뒤, 개발자 도구의 콘솔에서:
     await import('./tools/measure.js')
     namsanDev.jump(6200)               // 6200m 자리로 건너뛴다
     await namsanDev.flash(6000, 7000)  // 그 구간을 자동으로 달리며 번쩍임을 잰다
     await namsanDev.flash(6000, 7000, 2)  // 씨앗을 바꿔 다시
   번쩍임: 화면의 점 가운데, 지난 1초 동안 밝기가 0.1 넘게 일곱 번 이상 오르내린 점이 몇 %인지.
   「낮음」 화질, 8대 시합에서 잰다. 기준은 가장 높은 값이 25% 아래. */
const A=globalThis.NamsanApp,W=480,H=270,w=240,h=135;
const need=()=>{if(A?.screen!=='race')throw Error('먼저 「출발」을 눌러 달리는 화면을 여세요');};
function jump(d,speed=40){need();const me=A.race.player,p=A.course.at(d);Object.assign(me,{d:p.d,way:0,offset:0,x:p.x,z:p.z,y:p.h,yaw:Math.atan2(p.tx,p.tz),vx:p.tx*speed,vz:p.tz*speed,speed,slip:0,yawRate:0,i:Math.round(d/2),skid:0,out:0,air:0,vy:0});A.camera.userData.ready=false;return `${Math.round(p.d)}m ${A.course.at(me).name}`;}
async function flash(a,b,seed=1){need();const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true}),view=document.getElementById('view'),me=A.race.player,n=w*h,dt=1/20,rnd=Math.random;let s=seed*7919%2147483647;Math.random=()=>(s=s*48271%2147483647)/2147483647;
 const last=new Float32Array(n),dir=new Int8Array(n),hist=Array.from({length:n},()=>[]),lin=Float32Array.from({length:256},(_,i)=>(i/255)**2.2);let t=0,first=true,max=0,at=0,sum=0,f=0,k=0;A.fixed=true;
 try{jump(Math.max(60,a-400));await A.city.ready?.(me.d,null,A.camera.position);
  while(me.d<b&&t<400&&A.screen==='race'){A.frame(dt,.9);t+=dt;if(me.d<a-90)continue;
   g.drawImage(view,0,0,W,H);const B=g.getImageData(0,0,W,H).data;let area=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){let L=0;for(const e of [0,4,W*4,W*4+4]){const p=(y*2*W+x*2)*4+e;L+=(.2126*lin[B[p]]+.7152*lin[B[p+1]]+.0722*lin[B[p+2]])/4;}const i=y*w+x;if(first){last[i]=L;continue;}
    const d=L-last[i];if(Math.abs(d)>=.1&&Math.min(L,last[i])<.8){const q=Math.sign(d);if(q!==dir[i]){dir[i]=q;hist[i].push(t);}last[i]=L;}else if(d*dir[i]>0)last[i]=L;const z=hist[i];while(z.length&&z[0]<t-1)z.shift();if(z.length>=7)area++;}
   first=false;if(me.d>a){const p=area/n*100;sum+=p;f++;if(p>max){max=p;at=Math.round(me.d);}}if(++k%20===0)await new Promise(r=>setTimeout(r,0));}
 }finally{Math.random=rnd;A.fixed=false;}
 const out={구간:`${a}~${b}m`,최고:+max.toFixed(1),곳:at,평균:+(sum/f).toFixed(1),기준:max<25?'맞음':'넘음'};console.table?.([out]);return out;}
globalThis.namsanDev={jump,flash};
