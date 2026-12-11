/* Campus route data from SeoulTourRacing (STR). Only read by this preview. */
const Config=Object.freeze({courseScale:1.30,widthScale:1.25,steeringSensitivity:1.06,steeringDeadzone:.035,driftFriction:.42,autoAcceleration:5.05,brakeStrength:17,baseTopSpeed:11.7,nitroMultiplier:1.176,zoomDistances:[1,1.23,1.49,1.80],cameraFollowSmoothing:6.5,nitroPullback:.065,mobileQuality:{pixelRatio:1.25,skids:48,dust:16}});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const teams=[['카페경영과','#e98868','#ffe2a7'],['관광서비스과','#729dd0','#e1f4f0'],['외식조리과','#68ae98','#fff0b4']];
const routes=[
 {id:'yard',name:'본관 마당',level:'초급',weather:'맑음',width:3.7,points:[[-13,13,.3,'본관 앞길'],[5,13,.35,'남쪽 테니스장'],[18,10,.45,'교문'],[22,0,1.2,'연결 통행로'],[17,-11,2.1,'북쪽 코트'],[2,-15,2.4,'북쪽 마당'],[-9,-11,1.8,'마당 진입로'],[-14,-4,1.1,'굽은 진입로'],[-22,3,.55,'서쪽 분기'],[-21,10,.3,'운동장 복귀']]},
 {id:'hill',name:'후문 언덕길',level:'중급',weather:'비',width:3.3,points:[[-15,15,.3,'은천로15길'],[5,15,.3,'테니스장'],[22,12,.6,'동쪽 골목'],[24,1,2.2,'후문 언덕'],[14,-5,3.6,'굽은 오르막'],[18,-14,5.3,'흙길','dirt'],[8,-21,6.7,'국사봉 방향 능선','dirt'],[-6,-17,5.3,'능선 내리막','dirt'],[-19,-19,3.2,'북쪽 코트'],[-25,-9,1.7,'주택가'],[-19,0,.7,'서쪽 분기'],[-25,8,.3,'국회단지6길 방향']]},
 {id:'pass',name:'능선 연결로',level:'고급',weather:'밤',width:2.8,points:[[-15,27,.3,'은천로15길 남쪽 굽이'],[5,35,.3,'남쪽 주택가'],[21,27,.4,'테니스장 동측'],[22,12,.8,'동쪽 골목'],[23,2,2.3,'좁은 연결부'],[12,-1,3.8,'흙길','dirt'],[7,-11,4.3,'헤어핀','dirt'],[17,-17,5.7,'되돌이길','dirt'],[13,-28,6.6,'능선'],[0,-25,5.5,'북쪽 옹벽'],[-13,-16,3.3,'내리막','dirt'],[-21,-4,1.4,'서쪽 분기'],[-17,1,.7,'주택가'],[-23,10,.4,'국회단지6길 방향']]}];
// Stylized loops traced from the three annotated campus corridors, north up.
const fixedStops=[[[39.801756, 32.248797], [-48.473463, 34.166942], [-29.259776, -66.706558]], [[36.247256, 28.561483], [-50.965533, 39.870933], [-42.307217, -73.369975]], [[35.753666, 56.301226], [-50.628043, 34.984114], [-38.664106, -68.480486]]];
const campusPaths=[[[-12.143,16.927],[1.011,17.103],[13.667,15.056],[19.94,7.232],[20.638,-5.927],[17.159,-19.755],[9.843,-30.505],[0.096,-34.999],[-9.343,-32.801],[-14.601,-24.744],[-17.154,-13.255],[-19.505,-1.427],[-21.533,8.567],[-20.412,14.842]],[[-18.4798,18.0075],[-11.4549,17.827],[-2.827,16.536],[6.646,14.605],[14.6913,11.3742],[21.0257,10.5163],[24.2787,0.5076],[5.1395,-0.3625],[7.9911,-8.7825],[5.8911,-26.8677],[11.2154,-27.4975],[12.9236,-30.2092],[12.5625,-32.9461],[9.7461,-35.5022],[-3.6741,-35.6743],[-16.392,-35.314],[-21.718,-28.444],[-22.398,-17.907],[-22.055,-7.288],[-22.253,2.425],[-23.025,10.8372],[-22.5343,16.4372]],[[-18.303,18.167],[-12.53,21.567],[-7.056,25.812],[-1.44,29.454],[6.17,29.627],[13.592,26.565],[17.159,19.047],[17.895,9.655],[15.506,1.802],[6.506,-3.744],[-2.216,-4.009],[-7.379,-4.274],[-8.881,-10.8],[-6.57,-16.11],[1.31,-18.141],[8.512,-21.77],[11.512,-26.351],[9.512,-31.026],[-0.377,-34.297],[-12.146,-33.887],[-18.758,-28.294],[-20.333,-18.504],[-20.517,-8.508],[-21.028,0.623],[-21.973,8.511],[-21.816,14.48]]];
routes.forEach((r,i)=>{r.width=[4.5,4.25,4.1][i];r.recordKey=r.id+'-campus8c';
 const dirtBends=[[],[16,17,20,21],[20,21,24,25]][i];
 r.points=campusPaths[i].map(([x,z],bend)=>[x*Config.courseScale*1.45,z*Config.courseScale*1.45,0,z<-29?'정상 전망길':z<-15?'믿음관 언덕':z>15?'정문 앞길':'캠퍼스 연결로',dirtBends.includes(bend)?'dirt':'road']);});
const cat=(a,b,c,d,t)=>((1-t)**3*a+(3*t**3-6*t*t+4)*b+(-3*t**3+3*t*t+3*t+1)*c+t**3*d)/6;
// Height above the campus datum in metres. The south terrace is level;
 // the northern road, hillside and stop share a smooth climb onto the ridge.
function landHeight(x,z){
 const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
 return .30+16*smooth((-z-1)/76)+5*smooth((-x-5)/40)*smooth((-z+2)/38)+7*smooth((-x-40)/28)*smooth((-z+18)/42);
}
class Track{
 constructor(data){Object.assign(this,data);this.path=[];let prev=null,len=0;const pts=this.points,n=pts.length;
  for(let i=0;i<n;i++)for(let j=0;j<20;j++){const xyz=[0,1,2].map(k=>cat(pts[(i+n-1)%n][k],pts[i][k],pts[(i+1)%n][k],pts[(i+2)%n][k],j/20));const [x,z]=xyz,h=landHeight(x,z);
   if(prev)len+=Math.hypot(x-prev.x,z-prev.z);prev={x,z,h,d:len,label:pts[i][3],surface:pts[i][4]||'road'};this.path.push(prev);}
  for(let i=0;i<this.path.length;i++){
   const prev=this.path[(i+this.path.length-1)%this.path.length],next=this.path[(i+1)%this.path.length],p=this.path[i];
   const dx=next.x-prev.x,dz=next.z-prev.z,span=Math.hypot(dx,dz);p.tx=dx/span;p.tz=dz/span;
  }
  const mx=this.path.map(p=>p.x),my=this.path.map(p=>p.z);
  const bounds=[Math.min(...mx),Math.max(...mx),Math.min(...my),Math.max(...my)];
  this.stops=fixedStops[routes.findIndex(r=>r.id===this.id)].map(([x,z],i)=>[x,z,['5524번 버스 정류장','2호선 봉천역 입구','관악03 마을버스 정류장'][i]]);this.mapCenter=[(bounds[0]+bounds[1])/2,(bounds[2]+bounds[3])/2];this.mapScale=Math.min(120/(bounds[1]-bounds[0]),72/(bounds[3]-bounds[2]));
  this.gates=[[34,29,'정문'],[this.stops[2][0],this.stops[2][1],'후문']].map(([x,z,name])=>{
   const dist=p=>Math.hypot(p.x-x,p.z-z),road=this.path.reduce((a,b)=>dist(a)<dist(b)?a:b);
   const side=(x-road.x)*road.tz-(z-road.z)*road.tx>=0?1:-1,margin=side*(this.width+2.05);
   return {name,road,x:road.x+margin*road.tz,z:road.z-margin*road.tx};
  });
  const facades=[['사랑관',-.5,12.6,19.8,6.61],['소망관',-.5,2.25,18.74,4.25],['운동장',0,-14.5,12.5,7.6],['체육관',18.4,-12.5,7.85,11.97],['믿음관',-3.65,-34.15,11.28,5.08],['급식실',-.5,-40.75,9.78,4.73]];
  this.frontages=facades.map(([name,cx,cz,w,h])=>{
   const S=Config.courseScale;let best={gap:Infinity};
   for(const road of this.path){const x=clamp(road.x,(cx-w/2)*S,(cx+w/2)*S),z=clamp(road.z,(cz-h/2)*S,(cz+h/2)*S),gap=Math.hypot(road.x-x,road.z-z);
    if(gap<best.gap)best={name,x,z,gap,road};}
   return {...best,cx:cx*S,cz:cz*S,rx:w*S/2,rz:h*S/2,roof:landHeight(cx*S,cz*S)+({'사랑관':5.7,'소망관':6.65,'체육관':5.4,'믿음관':5.15,'급식실':5.4}[name]||1)};
  });
  for(const q of this.path){
   const dist=a=>Math.hypot(q.x-a.road.x,q.z-a.road.z);
   const gate=this.gates.find(g=>dist(g)<5.5);
   const site=this.frontages.filter(a=>a.gap<17).sort((a,b)=>dist(a)-dist(b))[0];
   if(gate)q.label=gate.name;else if(site&&dist(site)<7.5)q.label=site.name+' 앞길';else if(q.label==='정문 앞길')q.label='남쪽 캠퍼스길';
  }
  this.colliders=[];
  // The western descent after the rear entrance, indexed in driving order.
  const rear=this.gates[1].road.d;
  const descent=this.path.filter(q=>q.d>rear+6&&q.x<0&&q.z<16);
  if(descent.length>2){const midpoint=descent.reduce((a,b)=>Math.abs(b.h-8)<Math.abs(a.h-8)?b:a);
   this.brickStart=Math.max(rear+6,midpoint.d-12);this.brickEnd=Math.min(len-5,midpoint.d+14);
  }
  const first=this.path[0];this.length=len+Math.hypot(first.x-prev.x,first.z-prev.z);this.path.push({...first,d:this.length});
 }
 at(distance){let d=(distance%this.length+this.length)%this.length,a=0,b=this.path.length-1;while(b-a>1){const m=(a+b)>>1;if(this.path[m].d>d)b=m;else a=m;}
  const p=this.path[a],q=this.path[b],ds=q.d-p.d,t=(d-p.d)/ds;
  return {x:mix(p.x,q.x,t),z:mix(p.z,q.z,t),h:mix(p.h,q.h,t),tx:mix(p.tx,q.tx,t),tz:mix(p.tz,q.tz,t),grade:(q.h-p.h)/ds,label:p.label,surface:p.surface};
 }
 project(x,z,seed){let d=seed;for(let i=0;i<3;i++){const p=this.at(d);d+=clamp((x-p.x)*p.tx+(z-p.z)*p.tz,-2,2);}const p=this.at(d);return {...p,d,h:landHeight(x,z),lane:(x-p.x)*p.tz-(z-p.z)*p.tx};}
}
function puddleShapeEdge(pool,angle){const f=pool.d*.117;return 1+.13*Math.sin(angle*3+f)+.075*Math.cos(angle*5-f)+.028*Math.sin(angle*9+f*.7);}



const bodyLength=[2.38,3.10,2.80,3.04,2.54,3.04];
