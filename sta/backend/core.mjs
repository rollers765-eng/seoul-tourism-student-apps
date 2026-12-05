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
const gates=[220,380,540,700];
const path=(p,pts,u)=>{let f=C(u)* (pts.length-1),i=Math.min(pts.length-2,Math.floor(f));const [x,y]=pts[i], [ex,ey]=pts[i+1];p.x=M(x,ex,f-i);p.y=M(y,ey,f-i);p.angle=Math.atan2(ey-y,ex-x);};
export class Sim{
 constructor(week){this.week=week;this.plan=schedule(week);this.tick=0;this.air=[];this.log=[];this.events=[];this.clear=0;this.penalty=0;this.points=0;this.next=0;this.done='';this.risk=0;}
 get score(){return Math.max(0,this.points-this.penalty+(this.done==='success'?500:0));}
 set(p,state,duration=0){p.state=state;p.at=this.tick;p.until=this.tick+Math.round(duration*FPS);}
 say(p,text,kind){this.events.push({id:p.id,text,kind});}
 command(id,action){
  if(this.done)return false; const p=this.air.find(p=>p.id===id);if(!p)return false;
  if(action==='take'&&p.state==='hold'&&this.air.find(a=>a.state==='hold')===p){p.goFrom=[p.x,p.y];this.set(p,'take',AIR[p.type].take);this.log.push([this.tick,id,action]);return true;}
  if(action==='around'&&p.state==='approach'&&p.until-this.tick>FPS*4){p.goFrom=[p.x,p.y];this.set(p,'around',18);this.say(p,'복행합니다, 다시 돌게요!','radio');this.log.push([this.tick,id,action]);return true;}
  return false;
 }
 eta(p){return Math.max(0,(p.until-this.tick)/FPS);}
 credit(p,text){this.clear++;this.points+=AIR[p.type].points;this.say(p,text,'good');}
 advance(){
  if(this.done)return; this.tick++;this.events.length=0;
  while(this.plan[this.next]?.when<=this.tick){
   const row=this.plan[this.next++],p={...row,x:row.kind==='out'?gates[row.id%4]:45,y:row.kind==='out'?510:269,angle:0};
   this.set(p,row.kind==='out'?'taxi':'approach',row.kind==='out'?6:AIR[row.type].approach);this.air.push(p);
  }
  for(const p of this.air){
   const a=AIR[p.type],u=C((this.tick-p.at)/Math.max(1,p.until-p.at));
   if(p.state==='taxi'){
    path(p,[[gates[p.id%4],510],[gates[p.id%4],422],[225,422],[225,385]],u);
    if(this.tick>=p.until){this.set(p,'hold');p.waitAt=this.tick;}
   }else if(p.state==='approach'){
    path(p,[[38,269],[280,269]],u);
    if(this.tick>=p.until){this.set(p,'land',a.land);}
   }else if(p.state==='land'){
    path(p,[[280,269],[745,269]],1-(1-u)**1.5);
    if(this.tick>=p.until){this.set(p,'taxiin',6);this.credit(p,'안착했습니다, 감사합니다!');}
   }else if(p.state==='take'){
    path(p,[p.goFrom,[225,269],[842,269]],u);
    if(this.tick>=p.until){this.set(p,'climb',3);this.credit(p,'서광 타워, 사랑합니다!');}
   }else if(p.state==='taxiin'){
    path(p,[[745,269],[745,420],[gates[p.id%4],420],[gates[p.id%4],515]],u);
    if(this.tick>=p.until)p.state='gone';
   }else if(p.state==='climb'){
    path(p,[[842,269],[1050,269]],u);
    if(this.tick>=p.until)p.state='gone';
   }else if(p.state==='around'){
    path(p,[p.goFrom,[315,148],[552,112],[435,64],[36,130],[38,269]],u);
    if(this.tick>=p.until){
     const candidate=this.tick+14*FPS;
     if(this.air.some(o=>o!==p&&o.state==='approach'&&Math.abs(o.until-candidate)<7*FPS)||
        this.plan.slice(this.next).some(o=>o.kind==='in'&&Math.abs(o.when+AIR[o.type].approach*FPS-candidate)<7*FPS)){
      this.set(p,'around',18);p.goFrom=[38,269];
     }else this.set(p,'approach',14);
    }
   }
  }
  const holds=this.air.filter(p=>p.state==='hold');
  holds.forEach((p,i)=>{
   p.x=225-i*37;p.y=386;p.angle=-Math.PI/2;
   const wait=(this.tick-p.waitAt)/FPS,a=AIR[p.type];
   if(!p.warned&&wait>=a.wait*.7){p.warned=true;this.say(p,'승객들이 기다리고 있어요!','warn');}
   const n=Math.max(0,Math.floor((wait-a.wait)/5));if(n>(p.debits||0)){this.penalty+=30;p.debits=n;}
  });
  this.risk=0;const on=p=>['land','take'].includes(p.state)||(p.state==='taxiin'&&p.y<322);
  const surface=this.air.filter(on);
  for(let i=0;i<surface.length;i++) for(let j=0;j<i;j++){
   const a=surface[i],b=surface[j],d=Math.hypot(a.x-b.x,a.y-b.y),rr=AIR[a.type].r+AIR[b.type].r;
   if(d<rr){this.done='crash';this.crash=[(a.x+b.x)/2,(a.y+b.y)/2];}
   if(d<rr*2.5)this.risk=2;
  }
  const eta=Math.min(Infinity,...this.air.filter(p=>p.state==='approach').map(p=>this.eta(p)));
  if(surface.length&&eta<6)this.risk=Math.max(this.risk,eta<3?2:1);
  if(this.risk>=2&&this.lastRisk!==2)this.say(surface[0]||{id:-1},'트래픽 경보! 간격 주의!','warn');
  this.lastRisk=this.risk;
  this.air=this.air.filter(p=>p.state!=='gone');
  if(this.tick>=END&&!this.done)this.done='success';
 }
}
export function replay(week,log){
 if(!Array.isArray(log)||log.length>140)return null;
 const sim=new Sim(week); for(const row of log){
  if(!Array.isArray(row)||row.length!==3||!Number.isInteger(row[0])||row[0]<sim.tick||row[0]>=END||!Number.isInteger(row[1])||!['take','around'].includes(row[2]))return null;
  while(sim.tick<row[0]&&!sim.done)sim.advance();
  if(!sim.command(row[1],row[2]))return null;
 }
 while(!sim.done)sim.advance(); return sim;
}
export function nickname(v){
 if(typeof v!=='string')return null;
 const s=v.normalize('NFKC').trim();if(!/^(?:[가-힣A-Za-z0-9]){2,10}$/.test(s)||/^[0-9]+$/.test(s))return null;
 if(/시발|씨발|ㅅㅂ|병신|새끼|좆|개새|꺼져|fuck|shit|bitch|asshole|admin|관리자/i.test(s))return null;return s;
}
