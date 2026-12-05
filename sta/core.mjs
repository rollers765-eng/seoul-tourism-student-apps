export const FPS=30, END=180*FPS, VERSION='sta-v1';
export const AIR=[
 {name:'소형', color:'#f6cf52',size:22,r:10,approach:13,land:3.5,take:3,wait:35,points:100},
 {name:'중형',color:'#78d4e8',size:29,r:13,approach:15,land:4.5,take:4,wait:42,points:150},
 {name:'대형',color:'#f49a9c',size:35,r:16,approach:18,land:5.5,take:5,wait:50,points:220}
];
export function weekKey(ms=Date.now()){
 const k=new Date(ms+9*3600000);k.setUTCHours(0,0,0,0);k.setUTCDate(k.getUTCDate()+4-(k.getUTCDay()||7));
 const y=k.getUTCFullYear(),w=Math.ceil(((k-Date.UTC(y,0,1))/86400000+1)/7);
 return y+'-W'+String(w).padStart(2,'0');
}
export function schedule(week){
 let h=2166136261; for(const c of VERSION+':'+week){h=Math.imul(h^c.charCodeAt(0),16777619);}
 const rng=()=>{let t=h=h+0x6D2B79F5|0;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 const xs=[{kind:'out',type:0,when:2*FPS},{kind:'in',type:0,when:6*FPS}];
 let last=19, out=2, t=24, n=0;
 while(t<177){
  const kind=n++%2?'out':'in',type=Math.min(2,Math.floor(rng()*(t<65?2:3))),a=AIR[type];
  if(kind==='in'){
   last=Math.max(t+a.approach,last+8);
   if(last<179)xs.push({kind,type,when:Math.round((last-a.approach)*FPS)});
  }else{
   out=Math.max(t,out+6);
   if(out<174)xs.push({kind,type,when:Math.round(out*FPS)});
  }
  t+=(t<70?11:t<130?8:5.5)+rng()*2.8;
 }
 return xs.sort((a,b)=>a.when-b.when).map((a,id)=>({...a,id:id+1}));
}
const C=(x,l=0,r=1)=>Math.min(r,Math.max(l,x)), M=(a,b,u)=>a+(b-a)*C(u);
export const GATES=[300,435,570,700], EXITS=[585,745,830], SPEEDS=[.76,1,1.28];
const HOLD=385, JOIN=420, RX=225, RUNWAY=269, ALIGN=257, TOUCH=280, TAKE_END=[650,745,841];
const laneStop=JOIN-HOLD, gap=47, advanceBy=(a,b,s)=>a+Math.sign(b-a)*Math.min(s,Math.abs(a-b));
function path(p,pts,u){
 const lengths=pts.slice(1).map(([x,y],i)=>Math.hypot(x-pts[i][0],y-pts[i][1])),total=lengths.reduce((a,b)=>a+b,0);
 let at=C(u)*total,i=0;while(i<lengths.length-1&&at>lengths[i])at-=lengths[i++];
 const [x,y]=pts[i], [ex,ey]=pts[i+1], f=lengths[i]?at/lengths[i]:0;
 p.x=M(x,ex,f);p.y=M(y,ey,f);p.angle=Math.atan2(ey-y,ex-x);
}
function turn(p,a,b,c,u){
 const v=1-C(u),t=1-v;
 p.x=v*v*a[0]+2*v*t*b[0]+t*t*c[0];p.y=v*v*a[1]+2*v*t*b[1]+t*t*c[1];
 p.angle=Math.atan2(v*(b[1]-a[1])+t*(c[1]-b[1]),v*(b[0]-a[0])+t*(c[0]-b[0]));
}
function onRunway(p){return (p.alt||0)<5&&(['land','lined','take'].includes(p.state)||(['lineup','exit'].includes(p.state)&&p.y<321));}
export function canOperate(p){return ['join','taxi','hold','lined','approach'].includes(p.state);}
export class Sim{
 constructor(week){this.week=week;this.plan=schedule(week);this.tick=0;this.air=[];this.log=[];this.events=[];this.clear=0;this.penalty=0;this.points=0;this.next=0;this.done='';this.risk=0;}
 get score(){return Math.max(0,this.points-this.penalty+(this.done==='success'?500:0));}
 set(p,state,duration=0){p.state=state;p.at=this.tick;p.until=this.tick+Math.round(duration*FPS);}
 say(p,text,kind){this.events.push({id:p.id,text,kind});}
 approach(p,seconds){this.set(p,'approach');p.x=38;p.y=RUNWAY;p.alt=64;p.rate=1;p.speedMode=1;p.approachTime=seconds;p.travel=seconds;p.angle=0;}
 command(id,action){
  if(this.done||this.log.length>=360)return false;
  const p=this.air.find(p=>p.id===id);if(!p)return false;
  if((action==='lineup'||action==='take')&&p.state==='hold'){
   p.direct=action==='take';this.set(p,'lineup',1.4);
   this.say(p,p.direct?'활주로 진입 후 이륙합니다!':'활주로에 진입해 대기합니다.','radio');
  }else if(action==='take'&&p.state==='lined'){this.set(p,'take',AIR[p.type].take);}
  else if(action==='around'&&p.state==='approach'&&this.eta(p)>4){
   p.goFrom=[p.x,p.y];p.goAlt=p.alt;this.set(p,'around',18);this.say(p,'복행합니다, 다시 돌게요!','radio');
  }else if(p.state==='approach'&&this.eta(p)>4&&['slow','normal','fast'].includes(action)){
   const n=['slow','normal','fast'].indexOf(action);if(p.speedMode===n)return false;
   p.speedMode=n;this.say(p,['감속합니다.','정상 속도로 복귀합니다.','가속합니다.'][n],'radio');
  }else return false;
  this.log.push([this.tick,id,action]);return true;
 }
 eta(p){
  if(p.state!=='approach')return Math.max(0,(p.until-this.tick)/FPS);
  // Integrate the short speed ramp before projecting touchdown time.
  const target=SPEEDS[p.speedMode],delta=target-p.rate,at=Math.abs(delta)/.72,reach=(p.rate+target)*at/2;
  if(p.travel<=reach&&at>0){
   const a=Math.sign(delta)*.72;
   return 2*p.travel/(p.rate+Math.sqrt(Math.max(0,p.rate*p.rate+2*a*p.travel)));
  }
  return at+Math.max(0,p.travel-reach)/target;
 }
 credit(p,text){this.clear++;this.points+=AIR[p.type].points;this.say(p,text,'good');}
 taxiQueue(){
  // A single distance-along-taxiway lane shared by all departures.
  for(const p of this.air.filter(p=>p.state==='join')){
   const limit=this.air.every(o=>o===p||!['taxi','hold'].includes(o.state)||Math.abs(o.lane-p.gate)>=gap);
   p.y=advanceBy(p.y,limit?JOIN:Math.min(p.y,JOIN+gap),49/FPS);
   if(Math.abs(p.y-JOIN)<.01){p.lane=p.gate;this.set(p,'taxi');}
  }
  let tail=-Infinity;
  for(const p of this.air.filter(p=>['taxi','hold'].includes(p.state)).sort((a,b)=>a.lane-b.lane||a.id-b.id)){
   const target=Math.max(-laneStop,tail+gap);
   p.lane=advanceBy(p.lane,Math.min(p.lane,target),56/FPS);
   tail=p.lane;
   p.x=RX+Math.max(0,p.lane);p.y=JOIN+Math.min(0,p.lane);
   // Smooth heading from westbound taxiway to northbound hold-short lane.
   p.angle=M(-Math.PI,-Math.PI/2,C((13-p.lane)/25));
   if(p.lane<=-laneStop+.01&&p.state==='taxi'){this.set(p,'hold');p.waitAt=this.tick;}
  }
 }
 advance(){
  if(this.done)return;this.tick++;this.events.length=0;
  while(this.plan[this.next]?.when<=this.tick){
   const row=this.plan[this.next++],gate=GATES[row.id%GATES.length],p={...row,gate:gate-RX,x:gate,y:510,alt:0,angle:-Math.PI/2};
   if(row.kind==='out')this.set(p,'join');else this.approach(p,AIR[p.type].approach);this.air.push(p);
  }
  this.taxiQueue();
  for(const p of this.air){
   const a=AIR[p.type],u=C((this.tick-p.at)/Math.max(1,p.until-p.at));
   if(p.state==='approach'){
    p.rate=advanceBy(p.rate,SPEEDS[p.speedMode],.72/FPS);p.travel=Math.max(0,p.travel-p.rate/FPS);
    const f=1-p.travel/p.approachTime;p.x=M(38,TOUCH,f);p.alt=64*Math.pow(1-f,1.05);p.angle=0;
    if(p.travel<=1e-6){
     // First available turnoff after the required rollout distance.
     const need=TOUCH+[245,340,430][p.type]+(p.rate-1)*140;
     p.exit=EXITS.find(x=>x>=need)??EXITS.at(-1);
     this.set(p,'land',a.land*(.86+p.rate*.14));p.alt=0;p.touchAt=this.tick;
    }
   }else if(p.state==='land'){
    p.x=M(TOUCH,p.exit-26,1-(1-u)**1.75);p.y=RUNWAY;p.angle=0;
    if(this.tick>=p.until)this.set(p,'exit',1.45);
   }else if(p.state==='exit'){
    turn(p,[p.exit-26,RUNWAY],[p.exit,RUNWAY],[p.exit,330],u);
    if(this.tick>=p.until){this.set(p,'taxiin',6);this.credit(p,'안착했습니다, 감사합니다!');}
   }else if(p.state==='lineup'){
    if(u<.62){p.x=RX;p.y=M(HOLD,310,u/.62);p.angle=-Math.PI/2;}
    else turn(p,[RX,310],[RX,RUNWAY],[ALIGN,RUNWAY],(u-.62)/.38);
    if(this.tick>=p.until){if(p.direct)this.set(p,'take',a.take);else this.set(p,'lined');}
   }else if(p.state==='lined'){
    p.x=ALIGN;p.y=RUNWAY;p.angle=0;
   }else if(p.state==='take'){
    p.x=M(ALIGN,TAKE_END[p.type],u**1.59);p.y=RUNWAY;p.angle=0;
    if(this.tick>=p.until){this.set(p,'climb',3);p.rotateAt=this.tick;this.credit(p,'서광 타워, 사랑합니다!');}
   }else if(p.state==='taxiin'){
    path(p,[[p.exit,330],[p.exit,453],[RX+p.gate,453],[RX+p.gate,515]],u);
    if(this.tick>=p.until)p.state='gone';
   }else if(p.state==='climb'){
    p.x=M(TAKE_END[p.type],1050,u);p.y=RUNWAY;p.alt=52*Math.sin(u*Math.PI/2);p.angle=0;
    if(this.tick>=p.until)p.state='gone';
   }else if(p.state==='around'){
    path(p,[p.goFrom,[315,165],[552,113],[435,74],[36,130],[38,269]],u);p.alt=M(p.goAlt,79,Math.min(1,u*9));
    if(this.tick>=p.until){
     const candidate=this.tick+14*FPS;
     if(this.air.some(o=>o!==p&&o.state==='approach'&&Math.abs(this.tick+this.eta(o)*FPS-candidate)<7*FPS)||
        this.plan.slice(this.next).some(o=>o.kind==='in'&&Math.abs(o.when+AIR[o.type].approach*FPS-candidate)<7*FPS)){
      this.set(p,'around',18);p.goFrom=[38,269];p.goAlt=79;
     }else this.approach(p,14);
    }
   }
   if(['hold','lineup','lined'].includes(p.state)&&p.waitAt!==undefined){
    const wait=(this.tick-p.waitAt)/FPS;
    if(!p.warned&&wait>=a.wait*.7){p.warned=true;this.say(p,'승객들이 기다리고 있어요!','warn');}
    const n=Math.max(0,Math.floor((wait-a.wait)/5));if(n>(p.debits||0)){this.penalty+=30;p.debits=n;}
   }
  }
  this.risk=0;const surface=this.air.filter(onRunway);
  for(let i=0;i<surface.length;i++)for(let j=0;j<i;j++){
   const a=surface[i],b=surface[j],d=Math.hypot(a.x-b.x,a.y-b.y),rr=AIR[a.type].r+AIR[b.type].r;
   if(d<rr){this.done='crash';this.crash=[(a.x+b.x)/2,(a.y+b.y)/2];}
   if(d<rr*2.5)this.risk=2;
  }
  const due=this.air.filter(p=>p.state==='approach').map(p=>this.eta(p)).sort((a,b)=>a-b);
  if(surface.length&&due.length&&due[0]<6)this.risk=Math.max(this.risk,due[0]<3?2:1);
  for(let i=1;i<due.length;i++)if(due[i]-due[i-1]<7)this.risk=Math.max(this.risk,due[i]-due[i-1]<4?2:1);
  if(this.risk>=2&&this.lastRisk!==2)this.say(surface[0]||this.air.find(p=>p.state==='approach')||{id:-1},'트래픽 경보! 간격 주의!','warn');
  this.lastRisk=this.risk;
  this.air=this.air.filter(p=>p.state!=='gone');
  if(this.tick>=END&&!this.done)this.done='success';
 }
}
export function replay(week,log){
 if(!Array.isArray(log)||log.length>360)return null;
 const sim=new Sim(week); for(const row of log){
  if(!Array.isArray(row)||row.length!==3||!Number.isInteger(row[0])||row[0]<sim.tick||row[0]>=END||!Number.isInteger(row[1])||!['lineup','take','around','slow','normal','fast'].includes(row[2]))return null;
  while(sim.tick<row[0]&&!sim.done)sim.advance();
  if(!sim.command(row[1],row[2]))return null;
 }
 while(!sim.done)sim.advance();return sim;
}
export function nickname(v){
 if(typeof v!=='string')return null;
 const s=v.normalize('NFKC').trim();if(!/^(?:[가-힣A-Za-z0-9]){2,10}$/.test(s)||/^[0-9]+$/.test(s))return null;
 if(/시발|씨발|ㅅㅂ|병신|새끼|좆|개새|꺼져|fuck|shit|bitch|asshole|admin|관리자/i.test(s))return null;return s;
}
