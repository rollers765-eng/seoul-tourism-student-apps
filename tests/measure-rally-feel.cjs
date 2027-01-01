// 서광 랠리 손맛 재기: node tests/measure-rally-feel.cjs
// 손맛 재기: 0→몇 초, 드리프트 들어갈 때·나올 때 속도, 놓고 2초 뒤 속도. 평지 곧은 길 대신 코스의 같은 굽이에서 같은 조작
const R=require('path').join(__dirname,'../seogwang-rally/js/'),P=require(R+'physics.js'),C=require(R+'course.js'),DT=1/120;
const flat={id:'x',length:4000,start:10,finish:3990,lap:3980,laps:1,margin:900,path:[],track:[],local:false};
for(let i=0;i<=2000;i++)flat.path.push({x:0,z:i*2,h:0,slope:0,d:i*2,half:900,tx:0,tz:1,curve:0,surface:'road',name:'길'});flat.track=flat.path;flat.at=d=>flat.path[Math.max(0,Math.min(2000,Math.round(d/2)))];flat.surfaceAt=()=>'road';flat.nearest=(x,z)=>{const i=Math.max(0,Math.min(2000,Math.round(z/2)));return {i,d:z,offset:-x,dist:Math.abs(x)};};flat.height=()=>0;flat.floor=()=>-9;
const out={};const k=P.CARS[0],go=(c,inp,t,f)=>{for(let i=0;i<t/DT;i++){P.step(c,{steer:0,throttle:0,brake:0,hand:false,boost:false,...inp},flat,DT);f&&f(c,(i+1)*DT);}};
{const c=P.makeCar(k,flat,20,0),s=[];c.assist=.6;go(c,{throttle:1},12,(c,t)=>{if(Math.abs(t-Math.round(t))<1e-6)s.push(+(c.speed*3.6).toFixed(0));});out['1~12초 속도(km/h)']=s.join(' ');}
for(const [nm,T] of [['짧은',.8],['보통',1.5],['긴',2.5]]){const c=P.makeCar(k,flat,20,0);c.assist=.6;go(c,{throttle:1},5);const V=()=>Math.hypot(c.vx,c.vz)*3.6,a=V(),y=Math.atan2(c.vx,c.vz);go(c,{throttle:1,steer:1,hand:true},T);const b=V(),turn=Math.abs(Math.atan2(c.vx,c.vz)-y)*57.3;go(c,{throttle:1},1);const d=V();go(c,{throttle:1},1);out[nm+' 드리프트 '+T+'초']=`들어갈 때 ${a.toFixed(0)} → 끝 ${b.toFixed(0)} → 1초 뒤 ${d.toFixed(0)} → 2초 뒤 ${V().toFixed(0)} (돈 각 ${turn.toFixed(0)}°, 부스트 +${(c.boost-.35).toFixed(2)})`;}
for(const q in out)console.log('  '+q+':',out[q]);
if(true){ // 곧은 길 지그재그
 const run=f=>{const c=P.makeCar(k,flat,20,0);c.assist=.6;let t=0;while(c.d<2500&&t<120){const i={steer:0,throttle:1,brake:0,hand:false,boost:c.boost>.3||c.boosting,...f(t)};P.step(c,i,flat,DT);t+=DT;}return t.toFixed(1);};
 console.log('  곧은 길 2.5km: 그냥',run(()=>({boost:false})),'| 부스트만',run(()=>({})),...[[.9,.3],[1.2,.3],[1.2,.8],[1.6,.8],[.8,.15]].map(([a,b])=>`| 지그재그 ${a}/${b} `+run(t=>{const q=t%(2*(a+b)),s=q<a+b?1:-1,w=q%(a+b);return t<2?{}:w<a?{steer:s,hand:true}:{};})));
}
