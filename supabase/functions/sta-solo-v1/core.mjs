// Deterministic fixed-step simulation; rendering can use requestAnimationFrame.
const FPS=30, HALF=180*FPS, VERSION='sta-crossing-v1', WIDTH=1200;
const DEFAULT_STAGE=1;
let departureDispatch=false,approvalRules=false,changiTaxi=false,changiSketch=false,changiFlow=false,changiGates=false,complexFlow=false,complexFlow21=false,finalTaxi=false,changiTaxi23=false,changiCurve24=false,resourceTaxi25=false;
let STAGE=DEFAULT_STAGE, thresholdRules=true, clearanceRules=true, terminalRules=true, smoothApproach=true,trafficRules=true,cargoDockRules=false,junctionRules=false,finalExpansion=false,finalGates=false,timingTraffic=false,splitShifts=false,sectorTraffic=false;
const HEIGHT=675;
const twoHalves=()=>splitShifts&&STAGE>=4;
const endTick=()=>twoHalves()?2*HALF:HALF;
// Abstract game timings, not real-world aircraft performance data.
const fleetRow=(name,code,grade,color,size,r,approach,land,take,rotateAt,wait,points)=>({name,code,grade,color,size,r,approach,land,take,rotateAt,wait,points});
const AIR=[
 fleetRow('A320','A320','중·소형','#38c9ac',25,10,13,4.40,4.15,.76,35,100),
 fleetRow('B737-800','B738','중·소형','#304d89',26,10,13.4,4.65,4.35,.78,36,110),
 fleetRow('A350-900','A359','대형','#43abdf',34,13,15,5.75,5.35,.85,41,160),
 fleetRow('B787-9 드림라이너','B789','대형','#2357bd',33,13,15.6,6.0,5.6,.87,42,175),
 fleetRow('B747-8','B748','점보','#dc484a',39,16,17,7.2,6.9,.93,48,220),
 fleetRow('A380-800','A388','점보','#228668',41,17,17.6,7.75,7.45,.95,50,240),
 fleetRow('ATR 72 소형 여객기','AT72','소형','#e78830',22,8,14.4,3.45,3.35,.68,32,85),
 fleetRow('E190 전세기','E190','소형','#af70cf',24,9,13.6,3.95,3.85,.72,34,95),
 fleetRow('G650 비즈니스 제트','G650','소형','#876a59',20,8,12.6,3.15,3.05,.66,31,90),
 fleetRow('B777F 화물기','B77F','대형','#c39645',36,14,15.8,6.45,5.9,.88,45,180),
 fleetRow('C-130 군용 수송기','C130','대형','#697b62',30,13,16.3,5.5,5.4,.80,45,165)
];
const isFreighter=p=>p.type===9||p.type===10;
const terminalFor=p=>p.type===9?2:p.type===10?3:1;
const standName=p=>p.terminal===2?'T2 화물터미널':p.terminal===3?'수송기 전용 계류장':'여객터미널';
let tuning26=false,rules27=false,SPEEDS=[.48,1,1.75], SPEED_RESPONSE=1.8;
const APPROACH_SCALE=1.4, END_GRACE=100*FPS, TAXI_NORMAL=45, TAXI_SPECIAL=55;
const trialFinalTime=type=>AIR[type].approach*21/13;
function glideEta(distance,rate,target){
 const delta=target-rate,t=Math.abs(delta)/SPEED_RESPONSE,reach=(rate+target)*t/2;
 if(distance<=reach&&t>0)return 2*distance/(rate+Math.sqrt(Math.max(0,rate*rate+2*Math.sign(delta)*SPEED_RESPONSE*distance)));
 return t+Math.max(0,distance-reach)/target;
}
const motionName=i=>['감속','보통','가속'][i??1];
const C=(x,l=0,r=1)=>Math.min(r,Math.max(l,x)),M=(a,b,u)=>a+(b-a)*C(u);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],sc=(a,f)=>[a[0]*f,a[1]*f];
const hypot=([x,y])=>Math.hypot(x,y), cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const on=(r,f)=>add(r.from,sc(r.vec,f));
function metric(pts){
 let length=0;
 const parts=pts.slice(1).map((p,i)=>{
  const a=pts[i],dif=sub(p,a),dist=hypot(dif),initial=length;length+=dist;
  return {a,dif,dist,initial,angle:Math.atan2(dif[1],dif[0])};
 });
 return {parts,length};
}
function returnRoute(from,b,c,to){
 const points=[from];
 for(let k=1;k<=64;k++){
  const t=k/64,v=1-t;
  points.push([v*v*v*from[0]+3*v*v*t*b[0]+3*v*t*t*c[0]+t*t*t*to[0],
   v*v*v*from[1]+3*v*v*t*b[1]+3*v*t*t*c[1]+t*t*t*to[1]]);
 }
 return metric(points);
}
const CIRCLE=2*Math.PI,rad=a=>((a%CIRCLE)+CIRCLE)%CIRCLE,dir=a=>[Math.cos(a),Math.sin(a)],left=a=>[-Math.sin(a),Math.cos(a)];
function turnRoute(from,face,to,heading,radius){
 let best=null;
 for(const start of [1,-1])for(const finish of [1,-1]){
  const ca=add(from,sc(left(face),start*radius)),cb=add(to,sc(left(heading),finish*radius)),delta=sub(cb,ca),d=hypot(delta);
  if(d<=Math.abs(start-finish)*radius+.001)continue;
  const tang=Math.atan2(delta[1],delta[0])+Math.asin((start-finish)*radius/d),points=[from];
  function arc(center,entry,exit,sign){
   const travel=rad((exit-entry)*sign),span=travel>CIRCLE-1e-8?0:travel,n=Math.ceil(span/.065);
   for(let i=1;i<=n;i++)points.push(sub(center,sc(left(entry+sign*span*i/n),sign*radius)));
  }
  arc(ca,face,tang,start);
  const join=sub(cb,sc(left(tang),finish*radius));
  const last=points[points.length-1];
  for(let i=1,n=Math.ceil(hypot(sub(join,last))/18);i<=n;i++)points.push(add(last,sc(sub(join,last),i/n)));
  arc(cb,tang,heading,finish);
  points[points.length-1]=to;
  const track=metric(points);
  const edge=points.reduce((pts,[x,y])=>pts+(x<18||x>WIDTH-18||y<18||y>HEIGHT-18?1:0),0);
  const score=track.length+edge*3.6;
  if(!best||score<best.score)best={score,track};
 }
 return best?.track;
}
function taxiTrial(p,route,at,end,oldSpeed,key){
 if(!tuning26)return mov(at,end,oldSpeed/FPS);
 if(Math.abs(end-at)<1e-7){p.taxiMotion=null;return at;}
 const sign=Math.sign(end-at),d=Math.abs(end-at),slow=key==='access'||key==='exit'?TAXI_SPECIAL:TAXI_NORMAL;
 const sample=at2=>{const v={};path(v,route,at2);return v.angle;};
 const ang=sample(at),ahead=sample(mov(at,end,19)),delta=Math.abs(Math.atan2(Math.sin(ahead-ang),Math.cos(ahead-ang)));
 const corner=delta>.65?27:delta>.34?35:slow;
 const goal=Math.min(corner,Math.sqrt(2*37*d));
 const old=p.taxiMotion,prior=old?.route===route&&old.sign===sign?old.speed:0;
 const v=mov(prior,goal,(prior<goal?30:55)/FPS);
 p.taxiMotion={route,sign,speed:v};
 return mov(at,end,Math.min(d,Math.max(.45,v)/FPS));
}
function stopTaxiTrial(p){if(tuning26)p.taxiMotion=null;}
function path(p,route,d,orientation=true){
 const s=route.parts.find(x=>d<=x.initial+x.dist)||route.parts[route.parts.length-1];
 const f=(d-s.initial)/s.dist,[x,y]=add(s.a,sc(s.dif,f));
 p.x=x;p.y=y;if(orientation)p.angle=s.angle;
}
// [x,y] anchors are in the original 1672 x 941 images. All artwork and paths use the same scale.
const mapTurn=()=>STAGE===2&&clearanceRules?Math.PI/12:0;
const photo=points=>points.map(([x,y])=>{
 const a=mapTurn(),dx=(x/1672-.5)*WIDTH,dy=(y/941-.5)*HEIGHT;
 return [WIDTH/2+dx*Math.cos(a)-dy*Math.sin(a),HEIGHT/2+dx*Math.sin(a)+dy*Math.cos(a)];
});
const maps={
 1:[['A',[202,335],[1520,341],.105,174,52,
  [[762,525],[740,507],[724,487],[718,472],[705,456],[685,447],[350,447],[335,443],[324,434],[319,421],[318,395],[319,382]],
  [.914,[[1410,342],[1413,394],[1416,426],[1417,453],[1408,467],[1388,476],[755,476],[738,482],[730,497],[736,514],[758,523],[970,523]]]]],
 2:[
  ['A',[373,157],[1187,831],.426,236*APPROACH_SCALE,34,
   [[1023,209],[1011,228],[988,230],[965,217],[946,214],[922,237],[752,386],[732,404],[730,419],[725,432]],
   [.941,[[1147,787],[1153,750],[1194,707],[1200,690],[1178,675],[1101,656],[1065,656],[1049,633],[1029,616]]]],
  ['B',[410,853],[1035,270],.738,190*APPROACH_SCALE,34,
   [[1083,465],[1049,469],[1020,444],[991,466],[978,484],[958,500],[943,499],[916,476],[898,458],[885,447]],
   [.951,[[1019,286],[1058,262],[1080,280],[1112,310],[1145,339],[1160,360],[1155,380],[1139,401],[1106,411]]]]
 ],
 3:[
  ['A',[523,42],[518,878],.041,230,21,
   [[754,228],[724,205],[673,162],[656,143],[642,114],[614,103],[589,87],[562,64],[546,55],[535,57]],
   [.963,[[521,857],[549,840],[551,603],[554,584],[573,570],[598,572],[792,634],[881,656],[940,636],[965,613]]]],
  ['B',[225,819],[902,202],.027,250,21,
   [[297,806],[290,819],[274,827],[255,825],[243,819],[237,810]],
   [.960,[[894,210],[923,247],[927,260],[913,277],[866,323],[861,343],[870,364],[894,385]]]],
  ['C',[1206,790],[1492,579],.055,240,16,
   [[1070,660],[1104,676],[1104,699],[1090,714],[1163,729],[1190,739],[1197,761],[1209,778]],
   [.926,[[1485,598],[1450,565],[1438,559],[1422,559],[1398,571],[1371,590],[1347,616],[1326,632]]]]
 ],
 4:[
  ['A',[370,177],[1336,177],.055,290,19,
   [[470,456],[442,451],[436,481],[426,502],[405,508],[389,496],[383,462],[379,398],[369,366],[369,220],[381,195],[404,190]],
   [.954,[[1307,178],[1329,205],[1331,361],[1321,377],[1294,386],[1179,387],[1166,400],[1167,414]]]],
  ['B',[1335,308],[368,308],.055,266,19,
   [[1269,412],[1296,401],[1323,388],[1330,365],[1329,337],[1316,323],[1293,321]],
   [.954,[[400,316],[381,344],[381,366],[396,382],[420,388],[432,403],[435,441],[464,444],[523,445]]]],
  ['C',[432,433],[1135,101],.090,260,18,
   [[574,448],[550,437],[520,432],[507,424],[502,415]],
   [.968,[[1127,110],[1139,136],[1162,136],[1308,136],[1329,145],[1340,171],[1338,370],[1322,388],[1287,394],[1235,408]]]]
 ],
 5:[
  ['A',[423,88],[367,821],.106,266,24,
   [[658,182],[643,205],[620,220],[618,252],[606,283],[588,283],[544,244],[490,197],[446,156],[433,147]],
   [.905,[[372,769],[391,739],[421,714],[502,644],[578,576],[598,554],[620,575],[620,611]]]],
  ['B',[1297,821],[1244,88],.104,268,24,
   [[1023,606],[1054,592],[1081,571],[1102,591],[1156,636],[1231,702],[1268,734],[1277,743]],
   [.923,[[1249,123],[1225,145],[1184,182],[1137,223],[1087,269],[1055,302],[1034,324],[1002,345],[978,367],[965,394]]]]
 ]

};
// Stage 2 threshold taxiways are in source-image coordinates. Both start
// outside the runway safety strip and join only near the departure threshold.
// Game-map coordinates traced from the Stage 3 annotated screenshot.
// A = eastern parallel, B = long diagonal, C = western parallel, D = short southeast.
// Every route includes an apron stand, a feeder, and an off-runway hold point.
const stage3South=[[907,651],[851,645],[798,629],[721,607],[655,587],[603,573],[574,574],[553,588],[553,816],[552,866]];
const stage3CrossingSouth=[[554,884],[532,899],[484,901],[441,898],[385,899]];
const stage3Paths={
 A:[
  [[858,433],[843,407],[818,373],[773,331],[739,300],[712,269],[662,220],[605,166],[570,129],[557,95],[552,72]],
  [[858,433],[830,477],[821,504],[841,550],[871,588],[907,628],...stage3South,[552,878]]
 ],
 B:[
  [[943,608],[933,635],...stage3South,...stage3CrossingSouth, [359,895],[333,878],[322,854],[309,841],[282,842],[255,835]],
  [[943,608],[909,578],[865,541],[803,486],[777,467],[776,450],[828,399],[864,355],[899,319],[922,279],[918,251],[917,222]]
 ],
 C:[
  [[1001,636],[974,655],[944,656],...stage3South,...stage3CrossingSouth,[382,887]],
  [[1001,636],[957,622],[899,568],[845,512],[822,477],[844,436],[871,400],[832,366],[778,319],[725,266],[675,215],[623,168],[576,129],[548,128],[506,128],[474,129],[472,310],[450,342],[390,342],[356,342],[330,341],[328,109],[332,70]]
 ],
 D:[
  [[1106,650],[1104,685],[1138,708],[1176,726],[1192,748],[1192,768]],
  [[1106,650],[1104,685],[1138,708],[1176,726],[1192,750],[1195,781],[1201,814],[1224,818],[1274,779],[1336,730],[1402,676],[1456,631],[1497,597],[1506,572]]
 ]
};
// Stage 3 uses a one-way taxi circuit. The eight runway thresholds branch
// off it; runway exits merge beyond the hold bays rather than through them.
const loop20=[
 [892,387],[938,510],[896,576],[920,632],[1000,649],[1078,642],[1154,654],
 [1180,708],[1203,736],[1211,789],[1220,817],[1244,810],[1340,738],[1440,665],[1511,607],
 [1535,579],[1491,544],[1437,551],[1364,596],[1286,655],[1199,710],
 [1127,733],[1054,730],[982,709],[904,662],[813,641],[725,613],[640,585],[575,573],[554,594],
 [554,854],[538,900],[479,902],[417,902],[363,900],[329,878],[322,830],[328,735],[329,678],
 [330,340],[328,105],[322,65],[310,35],[340,28],[388,28],[445,29],[509,28],[556,36],[578,66],
 [597,96],[647,137],[699,182],[746,226],[796,270],[841,309],[865,340]
];
const ends20={
 A:[{out:48,hold:[587,55],back:49,leave:[[604,78]],clear:[566,153],in:51,merge:[[601,169],[646,171]]},{out:30,hold:[614,870],back:31,leave:[[608,906],[571,916]],clear:[602,797],in:31,merge:[[601,843],[592,876],[571,900]]}],
 B:[{out:36,hold:[250,858],back:36,clear:[293,762],in:37},{out:0,via:[[912,349],[940,307],[946,269]],hold:[935,236],back:0,leave:[[943,274],[928,328]],clear:[925,278],in:0,merge:[[937,315],[919,352]]}],
 C:[{out:34,hold:[434,850],back:33,clear:[395,789],in:34,merge:[[407,834],[417,870],[415,917],[375,919]]},{out:41,hold:[277,76],back:42,clear:[303,158],in:41,merge:[[303,102],[307,69]]}],
 D:[{out:8,hold:[1149,768],back:8,clear:[1236,737],in:22,merge:[[1203,737],[1130,758],[1072,748]]},{out:14,hold:[1578,578],back:15,clear:[1468,596],in:17}]
};
const docks20={
 G1:{at:[973,324],in:55,out:0,lead:[[910,334]],depart:[[951,348],[921,369]]},
 G2:{at:[968,392],in:0,out:1,lead:[[949,386]],depart:[[974,466]]},
 G3:{at:[899,475],in:0,out:1,lead:[[867,432]],depart:[[916,482]]},
 G4:{at:[971,565],in:1,out:4,lead:[[952,579]],depart:[[975,612]]},
 G5:{at:[1033,612],in:4,out:5,lead:[[1014,634]]},
 G6:{at:[1115,628],in:5,out:6,lead:[[1100,646]]}
};
const loop21=[...loop20,[911,442]];
const ends21={...ends20,D:[{...ends20.D[0],back:23,leave:[[1114,774],[1056,758],[1007,736]]},ends20.D[1]]};
const docks21={...docks20,
 G2:{at:[982,392],in:0,out:56,lead:[[951,386]],depart:[[973,430],[949,447]]},
 G3:{at:[1006,504],in:1,out:2,lead:[[961,500],[983,495]],depart:[[1006,530],[981,547],[933,563]]},
 G4:{at:[1031,582],in:4,out:5,lead:[[1010,616]],depart:[[1055,613],[1073,634]]}
};
let loop3=loop20,end3=ends20,docks3=docks20;
const flowStage3=()=>complexFlow&&STAGE===3;
const sharedFlow=()=>flowStage3()||finalFlow()||changiFlow&&STAGE===4;
const route3=pts=>metric(photo(pts).filter((p,i,a)=>!i||hypot(sub(p,a[i-1]))>1e-6));
function loopPath3(a,b){
 // The D runway loop is a branch, not a mandatory detour for the other strips.
 const edges=loop3.map((_,i)=>[(i+1)%loop3.length]);edges[3].push(24);
 if(complexFlow21){edges[0]=[56];edges[56]=[1];edges[55]=[0];}
 const ds=loop3.map(()=>Infinity),prev=loop3.map(()=>-1),todo=new Set(loop3.keys());ds[a]=0;
 while(todo.size){
  const u=[...todo].reduce((x,y)=>ds[x]<=ds[y]?x:y);if(u===b||!Number.isFinite(ds[u]))break;
  todo.delete(u);for(const v of edges[u]){const d=ds[u]+hypot(sub(loop3[u],loop3[v]));if(d<ds[v]){ds[v]=d;prev[v]=u;}}
 }
 const out=[];for(let j=b;j>=0;j=prev[j])out.unshift(loop3[j]);return out;
}
function departure3(stand,r,heading){
 const e=end3[r.id][heading===1?0:1],lane=r.routes[heading===1?0:1];
 return metric([...photo([stand.at,...(stand.depart??stand.lead),...loopPath3(stand.out,e.out),...(e.via??[])]),lane.hold]);
}
function exit3(p,r){
 const e=end3[r.id][D(p)===1?1:0],at=.896,origin=on(r,F(p,at)),[target]=photo([e.clear]);
 const along=axis(p,r),toward=sub(target,origin);
 return {at,apronExit:true,rollExit:returnRoute(origin,add(origin,sc(along,19)),sub(target,sc(toward,.24)),target),end3:e};
}
function arrival3(e,stand){
 return route3([e.clear,...(e.merge??[]),...loopPath3(e.in,stand.in),...stand.lead,stand.at]);
}

// Changi uses the two unmistakable parallel runways plus its diagonal strip.
const chart4=points=>photo(points.map(([x,y])=>[370+(x-32)*1.83,177+(y-105)*1.84]));
// One-way perimeter based on the drawn yellow line. Inbound and outbound use
// different branches at stands and runway thresholds; no gate lies on the loop.
const changiLoop=[[32,79],[58,80],[173,82],[386,46],[452,41],[525,43],[558,56],[577,92],[587,135],[592,176],[592,214],[589,251],[584,272],[555,284],[506,289],[476,286],[443,240],[406,214],[332,214],[258,214],[174,215],[126,215],[84,215],[50,214],[32,191],[25,156],[25,112]];
const ring19=changiLoop.map((p,i)=>i===16?[429,254]:p);
const flowChangi=()=>STAGE===4&&changiTaxi23;
const ring23=[...ring19,[207,215]];
const ring4=()=>flowChangi()?ring23:changiGates?ring19:changiLoop;
const next4=(i,n)=>flowChangi()&&i===19?27:flowChangi()&&i===27?20:(i+1)%(flowChangi()?n-1:n);
const changiStands={
 A:{gate:[486,239],in:13,out:16,bay:[[550,255],[537,229],[518,221]]},
 B:{gate:[109,276],in:20,out:21,bay:[[158,236],[148,265],[131,285]]},
 C:{gate:[210,250],in:19,out:21,bay:[[247,247],[242,279],[217,284]]}
};
const baseThresholds4={
 A:[{hold:[58,85],out:0,in:2,leave:[[112,82]]},{hold:[544,86],out:5,in:7,leave:[[563,85]]}],
 B:[{hold:[548,214],out:10,in:11,leave:[[568,202],[574,223]]},{hold:[59,146],out:25,in:26,leave:[[44,135]]}],
 C:[{hold:[58,255],out:22,in:24,leave:[[32,247],[19,228],[18,208]]},{hold:[497,72],out:4,in:6,leave:[[518,73],[548,66]]}]
};
const changiChords=[[20,2,[[174,180],[174,143],[174,109]]],[17,4,[[410,179],[410,144],[416,122],[451,101]]],[4,16,[[487,115],[458,132],[440,151],[441,180],[443,210]]]];
const changiLinks=()=>flowChangi()?[...changiChords,changiCurve24?[2,27,[[195,89],[227,107],[236,146],[236,180],[229,201]]]:[2,19,[[201,105],[201,152],[201,189],[221,209]]],[16,4,[[458,210],[458,184],[445,146],[438,112],[435,78],[437,57]]]]:changiFlow?[...changiChords,[2,19,[[201,105],[201,152],[201,189],[221,209]]],[16,5,[[458,210],[466,184],[466,136],[482,100],[514,73]]]]:changiChords;
const thresholds4=id=>changiFlow&&id==='A'?[{hold:[65,144],out:25,in:26,leave:[[45,135]]},baseThresholds4.A[1]]:baseThresholds4[id];
function loop4(from,to){
 const n=ring4().length,dist=Array(n).fill(Infinity),paths=[],visited=new Set();
 dist[from]=0;paths[from]=[ring4()[from]];
 for(;;){
  let at=-1;for(let i=0;i<n;i++)if(!visited.has(i)&&(at<0||dist[i]<dist[at]))at=i;
  if(at===to)return paths[at];
  visited.add(at);
  const edges=[[next4(at,n),[]],...changiLinks().filter(e=>e[0]===at).map(([,end,extra])=>[end,extra])];
  for(const [end,extra] of edges){
   const points=[ring4()[at],...extra,ring4()[end]],cost=metric(points).length+(extra.length?26:0);
   if(dist[at]+cost<dist[end]){dist[end]=dist[at]+cost;paths[end]=[...paths[at],...points.slice(1)];}
  }
 }
}
const terminalDocks={
 A:{gate:[510,229],bridge:[505,244],in:13,out:16,bay:[[551,261],[550,235],[537,224],[523,224]]},
 B:{gate:[99,252],bridge:[108,259],in:21,out:20,depart:[[125,268],[151,257],[170,234]],bay:[[118,227],[138,250],[129,254]]},
 C:{gate:[234,265],bridge:[234,254],in:18,out:19,bay:[[309,227],[288,251],[267,264]]}
};
const terminalGates19={
 A1:{...terminalDocks.A,gate:[516,235],bridge:[516,245],out:14,depart:[[530,248],[528,270]]},
 A2:{gate:[474,242],bridge:[475,254],in:14,out:17,bay:[[491,277],[477,266]],depart:[[458,226],[431,225]]},
 B1:{...terminalDocks.B,gate:[90,253],bridge:[90,244],out:21,bay:[[116,231],[113,249]],depart:[[105,264],[114,244]]},
 B2:{gate:[155,287],bridge:[155,274],in:20,out:21,bay:[[180,254],[174,274]],depart:[[136,288],[122,268],[123,245]]},
 C1:{...terminalDocks.C,gate:[231,266],bridge:[229,253]},
 C2:{gate:[296,257],bridge:[295,246],in:18,out:19,bay:[[313,223],[313,249]],depart:[[281,268],[265,260],[258,239]]}
};
const gates23={
 ...terminalGates19,
 A1:{...terminalGates19.A1,depart:[[516,260],[512,280]]},
 C1:{...terminalGates19.C1,in:19,out:27,bay:[[231,235]],depart:[[216,277],[206,258],[209,234]]},
 C2:{...terminalGates19.C2,in:18,out:19,bay:[[319,229],[310,248]],depart:[[289,280],[269,277],[261,252],[258,230]]}
};
const stand4=id=>flowChangi()?gates23[id]??gates23[id+'1']:changiGates?(terminalGates19[id]??terminalGates19[id+'1']):(changiFlow?terminalDocks:changiStands)[id];
const dockKeys4=()=>changiGates?Object.keys(terminalGates19):['A','B','C'];
function taxi4Departure(from,id,direction){
 const stand=stand4(from),a=thresholds4(id)[direction===1?0:1],r=get(id);
 const pts=chart4([stand.gate,...(stand.depart??[]),...loop4(stand.out,a.out)]);
 pts.push(markedRoute({dir:direction},r).hold);
 return metric(pts);
}
function taxi4Arrival(r,k,stand=stand4(r.id)){
 const a=thresholds4(r.id)[k];
 return chart4([...a.leave,...loop4(a.in,stand.in),...stand.bay,stand.gate]);
}
const stage4Paths={
 A:[
  [[1227,486],[1298,498],[1325,474],[1328,408],[1312,385],[1240,386],[1068,387],[956,388],[807,387],[666,387],[543,385],[441,386],[399,383],[376,361],[377,266],[389,217],[407,202]],
  [[1227,486],[1298,498],[1340,473],[1370,412],[1377,367],[1381,295],[1363,245],[1336,220],[1305,201]]
 ],
 B:[
  [[495,446],[537,436],[569,413],[603,389],[716,386],[870,387],[1040,387],[1198,386],[1299,380],[1321,365],[1326,345],[1306,333]],
  [[495,446],[459,431],[427,410],[399,383],[377,361],[379,343],[402,333]]
 ],
 C:[
  [[685,397],[646,388],[596,390],[560,408],[518,438],[478,453],[451,450]],
  [[685,397],[741,389],[810,386],[911,388],[1008,388],[1049,373],[1061,333],[1061,218],[1073,193],[1112,182],[1138,160],[1150,121]]
 ]
};
// In the final map only the two strips with threshold markings are runways.
const stage5Paths={
 A:[
  [[695,400],[682,359],[655,327],[610,293],[570,252],[529,215],[507,177],[529,139],[515,99],[473,90],[445,93],[433,103]],
  [[695,400],[682,449],[657,488],[611,528],[562,574],[518,615],[492,652],[493,725],[515,745],[523,774],[507,800],[438,818],[398,817],[389,794]]
 ],
 B:[
  [[968,400],[977,450],[1000,488],[1053,535],[1102,578],[1134,631],[1159,674],[1163,729],[1158,782],[1175,816],[1231,818],[1273,813],[1282,795]],
  [[968,400],[974,353],[1005,316],[1042,283],[1084,241],[1114,203],[1132,173],[1135,138],[1142,109],[1160,92],[1210,94],[1231,112],[1222,128]]
 ]
};
// Final airport: chart coordinates measured from the supplied landscape sketch.
// Left and right reclaimed banks each have an intersecting runway pair.
const finalChart=points=>points.map(([x,y])=>[x*1.672,y*941/563]);
const FINAL_RUNWAYS=[
 ['A',[254,72],[219,463],24],['B',[305,66],[305,447],23],
 ['C',[676,68],[681,433],23],['D',[744,67],[772,462],24],
 ['E',[49,456],[222,66],21],['F',[74,64],[199,443],21],
 ['G',[796,454],[945,85],21],['H',[780,65],[939,469],21]
];
const OUTER_FINAL=[['I',[27,57],[29,440],19],['J',[968,75],[971,449],19]];
const FINAL_KEYS=[...FINAL_RUNWAYS,...OUTER_FINAL].map(r=>r[0]);
// Gate latch point, bridge anchor and departure lead, traced from the blue marks.
const FINAL_STANDS={
 A:[[444,196],[461,193],[413,194]],B:[[444,250],[461,250],[409,250]],
 C:[[556,194],[539,193],[584,192]],D:[[556,250],[539,250],[591,250]],
 E:[[417,329],[427,343],[394,311]],F:[[419,151],[435,134],[392,163]],
 G:[[580,323],[567,340],[609,305]],H:[[579,154],[563,135],[608,166]],
 I:[[447,310],[458,326],[426,280]],J:[[554,310],[545,326],[576,281]]
};
// The finale has two directed perimeter circuits and two apron service loops.
// All ground movements use this same surveyed game-map graph; the former
// point-to-point shortcuts through adjacent stands are not used.
const finalNet=(()=>{
 const pts={},edges={},bays={};
 const set=(id,p)=>{pts[id]=p;return id;};
 const chain=ids=>{for(let j=1;j<ids.length;j++)(edges[ids[j-1]]??=[]).push(ids[j]);};
 const n=(id,x,y)=>set(id,[x,y]);
 const strips=[...FINAL_RUNWAYS,...OUTER_FINAL];
 const offsets={A:[12,17],B:[3,-1],C:[17,14],D:[4,4],E:[21,-13],F:[4,-15],G:[6,-13],H:[9,-7],I:[4,6],J:[-7,-8]};
 const exitOffsets={A:[-14,40],B:[20,23],C:[-19,-16],D:[20,-21],E:[48,-30],F:[24,-31],G:[49,-31],H:[33,-24],I:[-18,-13],J:[17,17]};

 for(const [id,a,b] of strips){
  const end=(p,i)=>{
   const north=p[1]<260,sign=north?-1:1,west=p[0]<500,zone=(west?'L':'R')+(north?'N':'S');
   const hold=[p[0]+offsets[id][i],north?43:487],x=hold[0],y=north?9:528;
   const branch=n(id+i+'branch',Math.max(west?9:655,Math.min(west?350:994,x)),y);
   const ex=p[0]+exitOffsets[id][i];
   const eastOuter=id==='J'&&north;
   const exit=eastOuter?n(id+i+'merge',999,142):n(id+i+'merge',Math.max(west?1:650,Math.min(west?350:999,ex)),y);
   const split=eastOuter?n(id+i+'exit',992,111):n(id+i+'exit',ex,north?32:501);
   (edges[split]??=[]).push(exit);
   return {zone,branch,exit,split,hold,bank:west?'L':'R',north};
  };
  bays[id]=[end(a,0),end(b,1)];
 }
 const bank=(side,x0,x1,dockX,apronX)=>{
  const nw=n(side+'nw',x0,9),ne=n(side+'ne',x1,9),sw=n(side+'sw',x0,528),se=n(side+'se',x1,528);
  const north=[],south=[];
  for(const ends of Object.values(bays))for(const e of ends)if(e.bank===side){const side=e.north?north:south;side.push(e.branch);if(pts[e.exit][1]===pts[e.branch][1])side.push(e.exit);}
  chain([nw,...north.sort((a,b)=>pts[a][0]-pts[b][0]),ne]);
  chain([se,...south.sort((a,b)=>pts[b][0]-pts[a][0]),sw]);
  const west=side==='L',inner=west?x1:x0,outer=west?x0:x1;
  const innerTop=n(side+'upper',inner,95),innerBottom=n(side+'lower',inner,447);
  chain(west?[ne,innerTop,innerBottom,se]:[sw,innerBottom,innerTop,nw]);
  chain(west?[sw,n(side+'outerS',outer,460),n(side+'outerN',outer,63),nw]:
             [ne,n(side+'outerN',outer,64),bays.J[0].exit,n(side+'outerS',outer,463),se]);
  const live=[];
  for(const [id,[at,,lead]] of Object.entries(FINAL_STANDS)){
   if((at[0]<500)!==west)continue;
   const y=at[1],gate=n('gate'+id,...at);
   const special={
    E:[366,338,[406,348],[411,334]], I:[303,274,[417,304],[422,292]],
    G:[343,376,[594,343],[585,350]], J:[272,301,[581,277],[583,306]]
   }[id];
   const arrival=n('in'+id,dockX,special?.[0]??y+(west?20:-20)),departure=n('out'+id,dockX,special?.[1]??y+(west?-20:20));
   const d=Math.sign(at[0]-dockX),entry=special?set('lead'+id,special[2]):n('lead'+id,dockX+d*27,y+(west?9:-9)),push=special?set('push'+id,special[3]):n('push'+id,dockX+d*27,y+(west?-11:11));
   chain([arrival,entry,gate,push,departure]);live.push(arrival,departure);
   pts[gate]=at;
  }
  live.sort((a,b)=>(pts[b][1]-pts[a][1])*(west?1:-1));
  const low=n(side+'apronS',dockX,394),high=n(side+'apronN',dockX,105);
  chain(west?[innerBottom,n('LinC',405,454),n('Lwide',414,417),low,...live,high,n('LoutC',apronX,77),innerTop]:
             [innerTop,n('RinC0',650,54),n('RinC',598,69),high,...live,low,n('RoutC',apronX,426),innerBottom]);
 };
 bank('L',1,350,385,373);bank('R',650,999,615,630);
 chain(['Lne',n('bridgeE1',435,9),n('bridgeE2',565,9),'Rnw']);
 chain(['Rupper',n('bridgeW1',632,49),n('bridgeW2',552,49),n('bridgeW3',449,49),n('bridgeW4',371,56),'Lupper']);
 // A short east-to-west transfer avoids sending taxiing planes around a
 // runway island before they can cross to the other terminal bank.
 chain(['RoutC',n('bridgeS1',612,398),n('bridgeS2',558,385),n('bridgeS3',447,385),n('bridgeS4',436,406),'Lwide']);
 return {pts,edges,bays};
})();
const finalFlow=()=>finalTaxi&&STAGE===5;
const fchart=pts=>photo(finalChart(pts));
const finalRouteCache=new Map();
function finalPath(a,b){
 const key=a+'>'+b;if(finalRouteCache.has(key))return finalRouteCache.get(key);
 const {pts,edges}=finalNet,ds={[a]:0},previous={},todo=new Set(Object.keys(pts));
 while(todo.size){
  let u=null;for(const k of todo)if(ds[k]!=null&&(u===null||ds[k]<ds[u]))u=k;
  if(u===null||u===b)break;todo.delete(u);
  for(const v of edges[u]??[]){
   // Live gates are not allowed as shortcuts while going somewhere else.
   if(v!==b&&v.startsWith('gate'))continue;
   const d=ds[u]+hypot(sub(pts[u],pts[v]));
   if(d<(ds[v]??Infinity)){ds[v]=d;previous[v]=u;}
  }
 }
 if(ds[b]==null)throw new Error('Unconnected taxi lane: '+key);
 const path=[];for(let u=b;u;u=previous[u])path.unshift(pts[u]);
 finalRouteCache.set(key,path);return path;
}
function finalMetric(list){
 const p=fchart(list);return metric(p.filter((q,i)=>!i||hypot(sub(q,p[i-1]))>1e-6));
}
function finalDeparture(stand,r,d){
 const e=finalNet.bays[r.id][d===1?0:1];
 return finalMetric([...finalPath('gate'+stand,e.branch),e.hold]);
}
function finalExit(p,r){
 const e=finalNet.bays[r.id][D(p)===1?1:0],at=.920,origin=on(r,F(p,at)),[target]=fchart([finalNet.pts[e.split]]);
 // Clear the threshold before the exit lane curves away. No turn onto a
 // departure hold or a stand is made while rolling down the runway.
 const v=axis(p,r),last=on(r,F(p,1.015)),x=sub(target,last);
 const rollExit=returnRoute(origin,add(origin,sc(v,19)),sub(target,sc(x,.30)),target);
 return {at,apronExit:true,rollExit,finalBay:e};
}
function finalArrival(e,stand){
 if(!resourceTaxi25)return finalMetric(finalPath(e.split,'gate'+stand));
 return finalInbound5(finalPath(e.split,'in'+stand),stand);
}
function finalInbound5(prefix,stand){
 const route=finalMetric(prefix);
 const gate=finalMetric(finalPath('in'+stand,'gate'+stand));
 return {parts:route.parts.concat(gate.parts.map(s=>({...s,initial:s.initial+route.length}))),
  length:route.length+gate.length,gateEntry:route.length};
}
function spliceFinal5(route,tail){
 const at=route.gateEntry;
 return {parts:route.parts.filter(p=>p.initial+p.dist<=at+1e-6)
  .concat(tail.parts.map(p=>({...p,initial:p.initial+at}))),length:at+tail.length,gateEntry:at+tail.gateEntry};
}
const gateOccupants=['gateWait','departRequest',...['unload','cleaning','fueling','boarding']];
const finalLeadCache=new Map();
const taxiLabel=id=>'SG'+String(id).padStart(2,'0');

const finalOuterPaths={
 I:[
  [[373,264],[347,248],[342,204],[341,157],[339,92],[335,56],[310,36],[250,36],[187,32],[128,32],[75,34],[57,43],[59,62]],
  [[373,335],[350,350],[340,398],[339,449],[326,477],[288,485],[230,487],[163,485],[96,484],[63,481],[56,463]]
 ],
 J:[
  [[625,261],[647,247],[655,202],[656,165],[652,107],[661,68],[682,51],[743,49],[810,43],[865,43],[916,44],[938,47],[942,75]],
  [[624,333],[651,360],[653,400],[653,449],[666,476],[708,479],[768,480],[832,478],[888,476],[936,488],[947,477]]
 ]
};
// The colored sketch's terminal leads and the two long diagonal connectors
// are used by the simulation, not just painted onto the background.
function finalRoutes(id){
 const [gate,,lead]=FINAL_STANDS[id],base=finalGatePaths[id]??finalOuterPaths[id];
 return base.map((route,i)=>{
  let trail=finalGatePaths[id]?route.slice(1):route;
  if(id==='E'&&i===1)trail=[[384,297],[359,280],[324,251],[285,217],[246,180],[207,143],[164,104],[119,65],[91,47],[115,40],[151,39],[188,41],[190,59]];
  if(id==='G'&&i===0)trail=[[624,292],[652,313],[684,343],[722,379],[762,418],[797,453],[828,480],[839,460]];
  return [gate,lead,...trail];
 });
}
const finalLeftNorth=[[344,112],[341,67],[329,47],[298,38],[271,39],[244,41],[223,40],[179,36],[132,33],[89,35]];
const finalLeftSouth=[[338,389],[337,449],[327,478],[305,490],[263,493],[233,491],[205,488],[172,482],[139,485],[93,487],[57,483]];
const finalRightNorth=[[650,122],[650,70],[656,43],[685,38],[721,38],[751,40],[777,34],[814,29],[860,27],[903,29],[940,43]];
const finalRightSouth=[[643,386],[648,440],[652,470],[677,487],[716,494],[753,493],[785,493],[820,492],[858,499],[897,499],[931,496]];
const finalGatePaths={
 A:[[[370,184],[346,151],[340,100],[329,61],[302,49],[277,48],[259,47],[225,49],[218,75]],
    [[370,184],[348,220],[336,289],[333,362],...finalLeftSouth.slice(0,6),[181,477],[186,449]]],
 B:[[[357,246],[335,196],[330,132],[327,83],[336,52],[312,38],[282,43],[271,72]],
    [[357,246],[334,278],[325,338],...finalLeftSouth.slice(0,4),[266,475],[270,450]]],
 C:[[[641,176],[647,150],...finalRightNorth.slice(0,3),[697,40],[711,71]],
    [[641,176],[653,230],[650,317],...finalRightSouth.slice(0,4),[716,472],[716,431]]],
 D:[[[646,248],[662,191],[675,150],[690,111],[691,70],[700,48],[723,47],[753,42],[773,49],[778,75]],
    [[646,248],[658,288],[658,342],...finalRightSouth.slice(0,6),[800,481],[806,457]]],
 E:[[[374,291],[350,332],[341,366],...finalLeftSouth,[31,480],[24,461],[20,444]],
    [[374,291],[343,254],[338,193],[344,146],...finalLeftNorth.slice(0,6),[204,29],[185,31],[188,60]]],
 F:[[[391,330],[353,295],[339,215],[341,151],...finalLeftNorth,[65,34],[48,48],[42,71]],
    [[391,330],[361,362],...finalLeftSouth.slice(0,8),[164,461],[165,439]]],
 G:[[[622,283],[638,326],...finalRightSouth.slice(0,7),[830,480],[830,450]],
    [[622,283],[645,246],[654,192],...finalRightNorth,[966,52],[977,78],[975,99]]],
 H:[[[609,329],[643,290],[654,219],[656,165],...finalRightNorth.slice(0,8),[822,44],[815,69]],
    [[609,329],[636,353],...finalRightSouth,[954,492],[964,477],[972,458]]]
};
function finalLanes(){
 return (finalGates?[...FINAL_RUNWAYS,...OUTER_FINAL]:FINAL_RUNWAYS).map(([id,a,b,width])=>{
  const paths=finalGates?finalRoutes(id):finalGatePaths[id],normal=finalChart(paths[0]);
  return [id,...finalChart([a,b]),.047,265,width,normal,[.95,normal.slice().reverse()]];
 });
}
function stage3Lanes(){
 const old=maps[3],c=[[357,876],[360,45]],south=stage3Paths.C[0];
 return [old[0],old[1],['C',c[0],c[1],.047,224,21,south,[.953,south.slice().reverse()]],['D',...old[2].slice(1)]];
}
const stage2Access={
 A:{hold:[747,377],via:[[722,369],[680,331],[609,274],[535,214],[467,157],[430,128],[409,119],[390,125]]},
 B:{hold:[943,500],via:[[899,458],[875,431],[837,398],[802,376],[775,380],[744,410],[703,448],[649,503],[583,565],[520,624],[454,683],[399,735],[379,777],[379,809],[393,823]]}
};
// Revised taxi routes follow the four marked threshold waiting areas.
// No departures use the former diagonal shortcut across the center.
const markedStage2={
 A:[
  [[981,523],[941,495],[902,450],[840,392],[767,353],[695,295],[601,210],[519,152],[468,124],[430,115]],
  [[981,523],[996,565],[1029,609],[1079,657],[1133,708],[1180,752],[1220,783]]
 ],
 B:[
  [[1018,538],[959,506],[926,532],[874,573],[806,631],[739,689],[658,762],[589,813],[536,824]],
  [[1018,538],[1028,496],[1069,437],[1086,397],[1098,349],[1117,298],[1114,247],[1092,217],[1058,208],[1024,211],[989,220],[961,237]]
 ]
};
// Calibrated directly against the annotated, already rotated 1411×793 preview.
const annotated=pts=>pts.map(([x,y])=>[x/1411*WIDTH,y/793*HEIGHT]);
const eastPaths={
 A:[
  [[832,477],[783,456],[748,418],[701,342],[644,259],[586,180],[528,103],[476,39],[456,24]],
  [[832,477],[801,491],[832,550],[881,624],[925,691],[952,732]]
 ],
 B:[
  [[850,487],[793,458],[751,471],[681,507],[592,552],[510,592],[432,618],[369,629],[341,635]],
  [[850,487],[888,448],[928,393],[918,369],[902,352],[900,341]]
 ]
};
const westPaths={
 A:[
  [[446,362],[448,321],[442,289],[419,235],[394,181],[371,133],[354,105],[367,91],[380,88]],
  [[446,362],[491,384],[538,365],[580,346],[624,322],[666,301],[727,274],[789,245],[836,229],[913,278],[947,331],[934,383],[892,433],[833,472],[804,487],[830,547],[879,619],[925,690],[952,732]]
 ],
 B:[
  [[397,422],[370,426],[320,453],[275,483],[244,507],[253,530],[271,563]],
  [[397,422],[441,398],[489,383],[540,361],[579,343],[623,320],[664,298],[722,270],[787,239],[832,218],[841,233]]
 ]
};
// Dedicated marked stands on the outside of the T2 building footprint.
const cargoBays={A:[460,315],B:[417,451]};
const cargoLeads={
 A:[[[457,301],[445,296]],[[482,326],[498,353],[507,379],[528,371]]],
 B:[[[402,452],[389,444],[369,442],[320,453]],[[438,442],[463,421],[477,396]]]
};
const cargoPaths=(id,i)=>{
 const points=westPaths[id][i];
 return [cargoBays[id],...cargoLeads[id][i],...points.slice(id==='B'&&!i?3:2)];
};
function markedRouteBuild(r,points,i){
 const hold=points[points.length-1],dir=i?-1:1,merge=on(r,i?.953:.047),to=add(merge,sc(r.unit,-17*dir));
 const tangent=sub(hold,points[points.length-2]);
 const first=add(hold,sc(tangent,Math.min(21,hypot(tangent))/hypot(tangent)));
 const curve=[hold,...Array.from({length:12},(_,j)=>{const p={};cubic(p,hold,first,to,merge,(j+1)/12);return [p.x,p.y];})];
 return {points,queue:metric(points),hold,curve,access:metric(curve)};
}
// A separate inbound taxi lane prevents head-on waits on the outbound feeder.
// Both ends stitch into the exact threshold exit and the marked apron position.
function returnTaxi(points){
 const at=i=>{
  const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
  const [x,y]=sub(next,prev),len=Math.max(.1,Math.hypot(x,y));
  return add(points[i],[-y/len*36,x/len*36]);
 };
 const end=points.length-1,pts=[points[0],at(0)];
 for(let i=1;i<end;i++)pts.push(at(i));
 pts.push(at(end),points[end]);
 return pts.reverse();
}
// Keep the wing tips of stopped jets clear of adjacent strips too.
function finalSafeHold(r,point){
 const neighbors=[...FINAL_RUNWAYS,...OUTER_FINAL].filter(a=>a[0]!==r.id).map(([,a,b])=>photo(finalChart([a,b])));
 const safe=q=>{
  if(q[0]<19||q[0]>WIDTH-19||q[1]<28||q[1]>HEIGHT-47)return false;
  const d=sub(q,r.from);if(Math.abs(d[0]*r.normal[0]+d[1]*r.normal[1])<r.width/2+25)return false;
  return neighbors.every(([a,b])=>{
   const v=sub(b,a),p=sub(q,a),t=C((p[0]*v[0]+p[1]*v[1])/(v[0]*v[0]+v[1]*v[1]));
   return hypot(sub(p,sc(v,t)))>=42;
  });
 };
 if(safe(point))return point;
 for(let rad=5;rad<=120;rad+=5){
  for(let i=0;i<32;i++){
   const q=add(point,[rad*Math.cos(i*Math.PI/16),rad*Math.sin(i*Math.PI/16)]);
   if(safe(q))return q;
  }
 }
 return point;
}
const makeRunways=stage=>(stage===3&&junctionRules?stage3Lanes():stage===5&&finalExpansion?finalLanes():maps[stage]).map(([id,start,finish,lineFraction,approachLength,width,queue,[at,exit]])=>{
 const [from,to]=photo([start,finish]),taxi=photo(queue),vec=sub(to,from),length=hypot(vec),unit=sc(vec,1/length),normal=[-unit[1],unit[0]];
 const access=stage===2&&thresholdRules&&!clearanceRules?stage2Access[id]:null;
 if(access){taxi.pop();while(taxi.length>2&&hypot(sub(taxi[taxi.length-1],photo([access.hold])[0]))<39)taxi.pop();taxi.push(photo([access.hold])[0]);}
 const info={id,from,to,vec,length,unit,normal,width,lineFraction,approachLength,heading:Math.atan2(unit[1],unit[0]),taxi,taxiMetric:metric(taxi),taxiHold:taxi[taxi.length-1],apron:taxi[0]};
 const points=[on(info,at),...photo(exit)];
 info.arrivalApron=points[points.length-1];info.exits=[{at,points,metric:metric(points)}];
 if(access){
  const merge=on(info,.047),edge=photo([access.via[access.via.length-1]])[0],direction=sub(edge,photo([access.via[access.via.length-2]])[0]);
  const a=add(edge,sc(direction,Math.min(16,hypot(direction))/hypot(direction))),b=add(merge,sc(unit,-17));
  const bend=Array.from({length:9},(_,i)=>{const p={};cubic(p,edge,a,b,merge,(i+1)/9);return [p.x,p.y];});
  info.access=metric([...photo([access.hold,...access.via]),...bend]);
  info.accessPoints=[...photo([access.hold,...access.via]),...bend];
  info.holdMark=access.hold;
 }
 if(stage>=3&&junctionRules){
  const network=stage===3?stage3Paths:stage===4?(changiSketch?{[id]:thresholds4(id).map(a=>[stand4(id).gate,ring4()[a.out],a.hold])}:stage4Paths):finalExpansion?{[id]:(finalGates?finalRoutes(id):finalGatePaths[id]).map(finalChart)}:stage5Paths;
  info.routes=network[id].map((p,i)=>{
   if(finalTaxi&&stage===5){
    const e=finalNet.bays[id][i],pts=fchart([finalNet.pts[e.branch],e.hold]);
    return markedRouteBuild(info,pts,i);
   }
   let stand=stage===3&&complexFlow?[...loopPath3(0,end3[id][i].out),...(end3[id][i].via??[]),end3[id][i].hold]:p;
   if(!changiSketch&&departureDispatch&&stage===4&&id==='C')stand=[[676,447],[678,429],[684,415],...p];
   // Pull the west stand clear of the C feeder; a parked jet must not
   // occupy a through lane before it has even requested pushback.
   if(!changiSketch&&changiTaxi&&stage===4&&id==='B')stand=[[501,498],[505,478],...p];
   if(!changiSketch&&changiTaxi&&stage===4&&id==='A')stand=[[1200,527],[1230,525],[1265,514],...p.slice(1)];
   const pts=(changiSketch&&stage===4?chart4:photo)(stand),last=pts.length-1,d=sub(pts[last],info.from),side=d[0]*normal[0]+d[1]*normal[1],res=width/2+26;
   if(Math.abs(side)<res)pts[last]=add(pts[last],sc(normal,(Math.sign(side)||1)*(res-Math.abs(side))));
   if(finalGates&&stage===5)pts[last]=finalSafeHold(info,pts[last]);
   let inbound=changiSketch&&stage===4?[pts.at(-1),...taxi4Arrival(info,i)]:returnTaxi(pts);
   if(!changiSketch&&changiTaxi&&stage===4&&id==='A'&&i===1){
    inbound=[...inbound.slice(0,-3),...photo([[1380,494],[1347,547],[1295,575],[1210,567],[1165,548]]),pts[0]];
   }
   if(!changiSketch&&changiTaxi&&stage===4&&id==='B'&&i===1){
    // West arrivals bypass the outbound A bend, then come in behind
    // the west stands rather than crossing the pushback throat.
    inbound=[pts.at(-1),...photo([[410,369],[408,408],[422,444],[445,477],[460,502],[480,515]]),pts[0]];
   }
   return {...markedRouteBuild(info,pts,i),inbound};
  });
  info.apron=info.arrivalApron=finalTaxi&&stage===5?fchart([FINAL_STANDS[id][0]])[0]:info.routes[0].points[0];
 }else if(stage===2&&terminalRules){
  info.routes=eastPaths[id].map((p,i)=>markedRouteBuild(info,annotated(p),i));
  info.westRoutes=westPaths[id].map((p,i)=>markedRouteBuild(info,annotated(cargoDockRules?cargoPaths(id,i):p),i));
  if(trafficRules){
   const spur=id==='A'?[[304,327],[324,337],[360,339],[409,351]]:[[283,362],[311,384],[336,402],[371,411]];
   info.transportRoutes=westPaths[id].map((p,i)=>markedRouteBuild(info,annotated([...spur,...p]),i));
  }
 }else if(stage===2&&clearanceRules){
  info.routes=markedStage2[id].map((waypoints,i)=>{
   const points=photo(waypoints),hold=points[points.length-1],dir=i?-1:1;
   const merge=on(info,i?.953:.047),to=add(merge,sc(unit,-17*dir));
   const tangent=sub(hold,points[points.length-2]);
   const first=add(hold,sc(tangent,Math.min(21,hypot(tangent))/hypot(tangent)));
   const curve=[hold,...Array.from({length:12},(_,j)=>{const p={};cubic(p,hold,first,to,merge,(j+1)/12);return [p.x,p.y];})];
   return {points,queue:metric(points),hold,curve,access:metric(curve)};
  });
 }
 info.approachFrom=add(from,sc(unit,-approachLength));info.touch=on(info,.095);info.linePoint=on(info,lineFraction);
 return info;
});
// Apron connectors follow the airport image's service corridors, not a straight
// teleport across the map. Route choice is fixed, including the jumbo-safe exit.
const connectors={
 1:{A:['A',[[912,525],[838,525]]]},
 2:{A:['B',[[1033,576],[1030,543],[1010,502],[1025,478],[1049,469]]],
    B:['B',[[1113,429],[1108,450]]]},
 3:{A:['C',[[1015,621],[1045,644]]],B:['A',[[862,364],[847,337],[817,290],[779,260]]],
    C:['C',[[1238,645],[1170,650]]]},
 4:{A:['B',[[1201,417],[1243,419]]],B:['C',[[549,446]]],Bjumbo:['A',[[500,447],[482,452]]],
    C:['B',[[1251,410]]]},
 5:{A:['A',[[583,586],[550,541],[550,467],[557,412],[582,373],[601,325],[605,260],[618,234],[639,205]]],
    B:['B',[[1003,408],[1043,437],[1060,473],[1078,514],[1075,552],[1053,587]]]}
};
function yardLink(p,r){
 if(junctionRules&&(STAGE===3||STAGE===5&&finalExpansion))return {rwy:r.id,origin:r.id,metric:null};
 if(trafficRules&&STAGE===2&&isFreighter(p)&&(p.exit?.freight||(cargoDockRules&&p.type===9))){
  const dest=get(p.rwy),route=markedRoute({dir:p.dir,terminal:p.terminal},dest),d=route.points[0];
  const at=[p.x,p.y];
  return {rwy:p.rwy,origin:p.rwy,terminal:p.terminal,metric:hypot(sub(at,d))<.01?null:metric([at,d])};
 }
 if(r.routes&&p.dir===-1&&p.reversedApron){
  const via=r.id==='A'?[[1034,245],[1069,291],[1098,347],[1116,397],[1095,446],[1024,489]]:[[1104,469],[1050,495]];
  return {rwy:r.id,origin:r.id,metric:metric([[p.x,p.y],...photo(via),r.routes[0].points[0]])};
 }
 if(p.dir===-1&&p.reversedApron)return {rwy:r.id,origin:r.id,metric:null};
 const stage=connectors[STAGE],route=stage[p.rwy+'jumbo']&&AIR[p.type].grade==='점보'?stage[p.rwy+'jumbo']:stage[p.rwy];
 const [to,wps]=route??[r.id,[]],q=get(to);
 return {rwy:q.id,origin:r.id,metric:metric([r.arrivalApron,...photo(wps),q.routes?.[0].points[0]??q.apron])};
}
function departureRoutes(p,direction){
 if(finalFlow())return Object.fromEntries(RUNWAYS.map(r=>[r.id,finalDeparture(p.stand5,r,direction)]));
 if(flowStage3())return Object.fromEntries(RUNWAYS.map(r=>[r.id,departure3(docks3[p.stand3],r,direction)]));
 if(changiSketch&&STAGE===4){
  const from=p.stand4??p.rwy;
  return Object.fromEntries(RUNWAYS.filter(r=>r.id!=='C'||AIR[p.type].grade!=='점보').map(r=>[r.id,taxi4Departure(from,r.id,direction)]));
 }
 const origin=get(p.rwy),d={...p,dir:direction},from=[p.x,p.y],current=markedRoute(d,origin)?.points??origin.taxi;
 if(STAGE===1&&p.fromTurnaround){
  // Use the apron-side lane, not the occupied inbound stand approach.
  const points=[from,...photo([[971,564],[922,570],[790,570],[768,558]]),current[0]];
  return {A:metric(points)};
 }
 const oldLink=p.fromTurnaround?yardLink(p,origin):null;
 const pts=[],arcs=[],addNode=q=>{pts.push(q);arcs.push([]);return pts.length-1;};
 const link=(a,b)=>{if(a!==b){const w=hypot(sub(pts[a],pts[b]));arcs[a].push([b,w]);arcs[b].push([a,w]);}};
 const put=points=>{const ids=points.map(addNode);for(let i=1;i<ids.length;i++)link(ids[i-1],ids[i]);return ids;};
 const start=addNode(from),targets=new Map(),entryNodes=[];
 for(const r of RUNWAYS){
  if(STAGE===4&&r.id==='C'&&AIR[p.type].grade==='점보')continue;
  const options=r.routes?[markedRoute(d,r).points,markedRoute({...d,dir:-direction},r).points]:[r.taxi];
  for(const [i,points] of options.entries()){
   // Stop the network graph before the holding point; a route to a gate
   // must not use a runway or a holding position as a shortcut.
   const ids=put(points.length>2?points.slice(0,-1):points);
   if(!i)targets.set(r.id,ids[0]);
   if(changiTaxi&&STAGE===4&&!i){
    let join=0;ids.forEach((node,k)=>{
     if(k)join+=hypot(sub(points[k],points[k-1]));
     if(k&&join>42&&k<ids.length-1)entryNodes.push({id:r.id,node,join});
    });
   }
  }
 }
 if(oldLink?.metric){
  const m=oldLink.metric,last=m.parts.at(-1),ids=put([...m.parts.map(k=>k.a),add(last.a,last.dif)]);
  if(hypot(sub(pts[ids[0]],from))<.05)link(start,ids[0]);
 }
 const safeJoin=(q,p)=>{
  const mid=sc(add(q,p),.5);
  return !RUNWAYS.some(r=>{const x=runwayDistance({x:mid[0],y:mid[1]},r);return x.f>0&&x.f<1&&x.dist<r.width/2+5;});
 };
 for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){
  const w=hypot(sub(pts[i],pts[j]));
  if(w<.05||(w<=25&&safeJoin(pts[i],pts[j])))link(i,j);
 }
 // A freshly spawned departure is already at its runway's marked apron.
 if(!p.fromTurnaround&&hypot(sub(from,current[0]))<.1&&targets.has(origin.id))link(start,targets.get(origin.id));
 const dist=pts.map(()=>Infinity),prev=pts.map(()=>-1),used=new Set();dist[start]=0;
 for(let i=0;i<pts.length;i++){
  let a=-1;for(let j=0;j<pts.length;j++)if(!used.has(j)&&(a===-1||dist[j]<dist[a]))a=j;
  if(a<0||dist[a]===Infinity)break;
  used.add(a);for(const [b,w] of arcs[a])if(dist[a]+w<dist[b]){dist[b]=dist[a]+w;prev[b]=a;}
 }
 const routes={};
 for(const [id,first] of targets){
  let j=first,entry=0;
  if(changiTaxi&&STAGE===4&&id!==origin.id){
   const merges=entryNodes.filter(e=>e.id===id&&Number.isFinite(dist[e.node]));
   // Join the selected feeder at a junction rather than driving to the
   // gate at the wrong end of the feeder and turning back.
   merges.sort((a,b)=>(dist[a.node]-a.join)-(dist[b.node]-b.join)||a.join-b.join);
   if(merges.length){j=merges[0].node;entry=merges[0].join;}
  }
  if(!Number.isFinite(dist[j]))continue;
  const result=[];for(let k=j;k>=0;k=prev[k])result.unshift(pts[k]);
  const tidy=result.filter((q,i)=>!i||hypot(sub(q,result[i-1]))>.001);
  routes[id]=tidy.length>1?{...metric(tidy),entry}:null;
 }
 return routes;
}
function holdingTrack(r){
 const a=on(r,.24),cx=C(a[0]-r.normal[0]*72,104,WIDTH-104),cy=C(a[1]-r.normal[1]*72,94,HEIGHT-94);
 const pts=Array.from({length:49},(_,i)=>{
  const t=i*Math.PI/24;
  return add([cx,cy],add(sc(r.unit,-84*Math.cos(t)),sc(r.normal,49*Math.sin(t))));
 });
 return {start:pts[0],heading:Math.atan2(pts[1][1]-pts[0][1],pts[1][0]-pts[0][0]),metric:metric(pts)};
}
const crosses=[];
let RUNWAYS=[],CROSSING=null;
function configureStage(stage){
 if(![1,2,3,4,5].includes(stage))throw new RangeError('Unknown stage');
 STAGE=stage;RUNWAYS=makeRunways(stage);crosses.length=0;
 for(let i=0;i<RUNWAYS.length;i++)for(let j=i+1;j<RUNWAYS.length;j++){
 const a=RUNWAYS[i],b=RUNWAYS[j],delta=sub(b.from,a.from),den=cross(a.vec,b.vec);
 if(Math.abs(den)<1e-6)continue;
 const u=cross(delta,b.vec)/den,v=cross(delta,a.vec)/den;
 if(u>0&&u<1&&v>0&&v<1)crosses.push({a:a.id,b:b.id,u,v,point:on(a,u)});
}
 CROSSING=crosses[0]?.point??null;
}
configureStage(STAGE);
const get=id=>RUNWAYS.find(r=>r.id===id)??RUNWAYS[0];
const approachSeconds=type=>tuning26?trialFinalTime(type):AIR[type].approach*APPROACH_SCALE;
function tuneTraffic(rows){
 // Taper arrivals at each shift's end; retain the earlier multi-runway pairing.
 const drop={1:[154-21],2:[154],3:[99,151],4:[151,335],5:[86,108,156,246,282,317,339]}[STAGE];
 return rows.filter(r=>r.kind!=='in'||!drop.some(t=>Math.abs(r.when/FPS-t)<5)).map(r=>STAGE===5&&r.kind==='out'&&r.when>325*FPS?{...r,when:r.when-12*FPS}:r).sort((a,b)=>a.when-b.when||a.id-b.id);
}
function weekKey(ms=Date.now()){
 const k=new Date(ms+9*3600000);k.setUTCHours(0,0,0,0);k.setUTCDate(k.getUTCDate()+4-(k.getUTCDay()||7));
 const y=k.getUTCFullYear(),w=Math.ceil(((k-Date.UTC(y,0,1))/86400000+1)/7);
 return y+'-W'+String(w).padStart(2,'0');
}
function schedule(week){
 let h=2166136261;for(const c of VERSION+':'+week)h=Math.imul(h^c.charCodeAt(0),16777619);
 const rng=()=>{let t=h=h+0x6D2B79F5|0;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 // Riverside is the tutorial: two scheduled departures, then reuse the
 // arrivals after gate service rather than spawning a second parallel queue.
 // Schedule by normal touchdown slots so a heavier type can't compress the gap.
 if(STAGE===1){
  const rows=[{kind:'out',type:0,rwy:'A',when:2*FPS},{kind:'out',type:1,rwy:'A',when:31*FPS}];
  const slots=[6+approachSeconds(0),57,85,109,132,154];
  for(let i=0;i<slots.length;i++){
   const type=i===0?0:i<=2?Math.floor(rng()*2):[0,1,6,2][Math.floor(rng()*4)];
   const shift=i===0?0:(rng()-.5)*2.4;
   rows.push({kind:'in',type,rwy:'A',when:Math.round((slots[i]+shift-approachSeconds(type))*FPS)});
  }
  return rows.sort((a,b)=>a.when-b.when).map((row,i)=>({...row,id:i+1}));
 }
 if(gateNetwork()&&STAGE===3){
  const table=[[2,'out','A'],[7,'in','B'],[18,'out','B'],[31,'in','C'],[46,'out','C'],[57,'in','D'],[68,'out','D'],[82,'in','A'],[99,'in','D'],[118,'out','A'],[135,'in','C'],[151,'in','B']];
  return table.map(([time,kind,rwy],i)=>({id:i+1,when:Math.round((time+(i>2?(rng()-.5)*1.6:0))*FPS),kind,rwy,type:i<3?i%2:[0,1,6,7,2][Math.floor(rng()*5)]}));
 }
 if(timingTraffic&&STAGE>=4){
  // Paired demand, not a higher spawn count: early same-strip choices,
  // then overlap with the diagonal strip mid-stage. All arrivals still
  // require player clearance and can be slowed or sent around.
  const table=STAGE===4
   ?[[1,'out','A',6],[7,'in','A',0],[16,'out','C',7],[25,'in','A',2],[37,'out','B',1],[48,'in','C',8],[59,'in','B',3],[73,'out','A',4],[86,'in','A',5],[100,'in','C',7],[117,'out','B',2],[136,'in','B',4],[151,'in','A',6]]
   :[[2,'out','I',0],[7,'in','I',2],[16,'out','H',7],[24,'in','J',8],[34,'out','C',1],[44,'in','E',4],[54,'in','B',3],[64,'out','G',5],[75,'in','H',5],[86,'in','C',6],[96,'out','F',2],[108,'in','G',3],[125,'out','J',6],[135,'in','A',4],[147,'in','I',2],[156,'in','F',1]];
  if(twoHalves())table.push(...(STAGE===4
   ?[[185,'out','A',1],[192,'in','A',2],[207,'in','C',7],[218,'out','B',0],[230,'in','B',3],[248,'out','C',8],[263,'in','A',4],[282,'in','C',6],[299,'out','B',1],[320,'in','B',2],[335,'in','A',1]]
   :[[185,'out','I',1],[191,'in','I',0],[204,'in','H',2],[215,'out','E',1],[226,'in','E',3],[238,'out','D',6],[246,'in','B',2],[258,'in','D',5],[271,'out','J',7],[282,'in','J',3],[299,'in','G',4],[317,'in','A',6],[330,'out','C',8],[339,'in','C',2]]));
  return table.map(([time,kind,rwy,type],i)=>({id:i+1,kind,rwy,type,when:Math.round((time+(i>2?(rng()-.5)*1.9:0))*FPS)}));
 }
 if(finalGates&&STAGE===5){
  const table=[[2,'out','I',0],[7,'in','D',2],[16,'out','H',7],[24,'in','J',8],[34,'out','C',1],[44,'in','E',4],[54,'in','B',3],[64,'out','G',5],[75,'in','H',5],[86,'in','C',6],[96,'out','F',2],[108,'in','G',3],[125,'out','J',6],[135,'in','A',4],[147,'in','I',2],[156,'in','F',1]];
  return table.map(([time,kind,rwy,type],i)=>({id:i+1,kind,rwy,type,when:Math.round((time+(i>2?(rng()-.5)*1.9:0))*FPS)}));
 }
 if(finalExpansion&&STAGE===5){
  const table=[[2,'out','A',0],[7,'in','D',2],[16,'out','H',7],[24,'in','F',8],[34,'out','C',1],[44,'in','E',4],[54,'in','B',3],[64,'out','G',5],[75,'in','H',5],[86,'in','C',6],[96,'out','F',2],[108,'in','G',3],[125,'out','B',6],[135,'in','A',4],[147,'in','D',2],[156,'in','E',1]];
  return table.map(([time,kind,rwy,type],i)=>({id:i+1,kind,rwy,type,when:Math.round((time+(i>2?(rng()-.5)*1.9:0))*FPS)}));
 }
 if(gateNetwork()&&STAGE>=4){
  const table=STAGE===4
   ?[[1,'out','A',6],[7,'in','B',0],[16,'out','C',7],[25,'in','A',2],[37,'out','B',1],[48,'in','C',8],[59,'in','B',3],[73,'out','A',4],[86,'in','A',5],[100,'in','C',7],[117,'out','B',2],[136,'in','B',4],[151,'in','A',6]]
   :[[2,'out','A',0],[7,'in','B',2],[18,'out','B',7],[30,'in','A',8],[42,'out','A',1],[52,'in','B',4],[63,'in','A',3],[75,'out','B',5],[89,'in','B',5],[100,'in','A',6],[116,'out','A',2],[134,'in','A',4],[147,'in','B',3],[159,'in','A',1]];
  return table.map(([time,kind,rwy,type],i)=>({id:i+1,kind,rwy,type,when:Math.round((time+(i>2?(rng()-.5)*1.9:0))*FPS)}));
 }
 if(clearanceRules&&STAGE===2){
  const early=[{kind:'out',type:0,rwy:'A',when:2*FPS},{kind:'in',type:0,rwy:'A',when:6*FPS},{kind:'out',type:1,rwy:'B',when:20*FPS}];
  for(const [sec,kind,rwy] of [[34,'in','B'],[50,'out','A'],[64,'in','A'],[83,'in','B'],[105,'in','A'],[133,'in','B'],[154,'in','A']]){
   early.push({kind,rwy,when:Math.round((sec+(rng()-.5)*2)*FPS),type:sec>64?[0,1,6,7][Math.floor(rng()*4)]:Math.floor(rng()*2)});
  }
  if(trafficRules)for(const [i,type] of [[2,9],[3,10],[6,9],[8,10]])early[i].type=type;
  return early.sort((a,b)=>a.when-b.when).map((row,i)=>({...row,id:i+1}));
 }
 const xs=[{kind:'out',type:0,rwy:'A',when:2*FPS},{kind:'in',type:0,rwy:'A',when:6*FPS},{kind:'out',type:1,rwy:RUNWAYS[1]?.id??'A',when:20*FPS}];
 let last=6+approachSeconds(0),out=20,t=24,n=0,arr=0,dep=0;
 const advanced=STAGE>=4,showcase=[6,7,2,3,8,4,5];
 while(t<173){
  const slot=n++,kind=slot%2?'out':'in',pick=rng();
  const type=advanced?(showcase[slot]??[0,1,2,3,4,5,6,7,8][Math.floor(pick*9)]):(t<54?Math.floor(pick*2):Math.floor(pick*4));
  const a=AIR[type];
  let runwayIdx=((kind==='in'?arr++:dep++)+1)%RUNWAYS.length;
  if(STAGE===4&&a.grade==='점보'&&runwayIdx===2)runwayIdx=slot%2;
  const rwy=RUNWAYS[runwayIdx].id;
  if(kind==='in'){
   last=Math.max(t+a.approach,last+(advanced?9:8.4));
   if(last<177)xs.push({kind,type,rwy,when:Math.round((last-approachSeconds(type))*FPS)});
  }else{
   out=Math.max(t,out+(STAGE===5?4.9:5.7));
   if(out<172)xs.push({kind,type,rwy,when:Math.round(out*FPS)});
  }
  const phase=t<45?0:t<100?1:t<144?2:3;
  const gap=[10.6,8.4,6.1,4.5][phase]-(STAGE-1)*.24-(STAGE===5&&phase>0?.70:0);
  const burst=phase>=2&&kind==='in'?.75:0;
  t+=Math.max(3.15,gap-burst)+rng()*(phase>1?1.75:2.45);
 }
 return xs.sort((a,b)=>a.when-b.when).map((x,id)=>({...x,id:id+1}));
}
// Published weekly seed: independent shuffled directions, same traffic volume.
const sectorNames=['서쪽','북쪽','동쪽','남쪽'];
const seats=[180,189,325,290,410,525,72,100,19,0,0]; // simulated capacity, not aircraft specifications
const paxLoad=(p,out)=>Math.round((seats[p.type]||0)*(.72+((p.id*17+p.type*11+(out?9:0))%23)/100));
const airSpeedStates=['outer','requesting','returning'];
function assignSectors(plan,week){
 let h=2166136261;for(const k of week+':entry:'+STAGE)h=Math.imul(h^k.charCodeAt(0),16777619);
 const pick=n=>{h^=h<<13;h^=h>>>17;h^=h<<5;return (h>>>0)%n;};
 let bag=[],last=-1;
 for(const row of plan)if(row.kind==='in'){
  if(!bag.length){bag=[0,1,2,3];for(let i=3;i>0;i--){const j=pick(i+1);[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag[3]===last)[bag[3],bag[2]]=[bag[2],bag[3]];}
  row.sector=last=bag.pop();row.lateral=(pick(81)-40)/100;
 }
 return plan;
}
const GAP=49,ON_PAVEMENT=['take','land','lined','backtrack','turning','landBacktrack','landTurn','windVacate'];
const thresholdTaxi=p=>['thresholdTaxi','thresholdReturn'].includes(p.state);
const qualified=p=>(thresholdTaxi(p)&&p.pavement)||ON_PAVEMENT.includes(p.state)||(p.state==='lineup'&&p.pavement)||(['exit','windExit'].includes(p.state)&&p.pavement);
const mov=(a,b,s)=>a+Math.sign(b-a)*Math.min(s,Math.abs(a-b));
function cubic(p,a,b,c,d,t){
 const v=1-t,point=add(add(sc(a,v*v*v),sc(b,3*v*v*t)),add(sc(c,3*v*t*t),sc(d,t*t*t)));
 const heading=add(add(sc(sub(b,a),v*v),sc(sub(c,b),2*v*t)),sc(sub(d,c),t*t));
 [p.x,p.y]=point;p.angle=Math.atan2(heading[1],heading[0]);
}
const D=p=>p.dir===-1?-1:1,F=(p,f)=>D(p)===1?f:1-f;
const axis=(p,r)=>sc(r.unit,D(p)),heading=(p,r)=>r.heading+(D(p)===1?0:Math.PI);
const inEntry=(p,r)=>D(p)===1?r.approachFrom:add(r.to,sc(r.unit,r.approachLength));
const touch=(p,r)=>on(r,F(p,.095));
const feeder=(p,r)=>F(p,r.lineFraction);
const markedRoute=(p,r)=>(p.terminal===3&&r.transportRoutes?r.transportRoutes:p.terminal===2&&r.westRoutes?r.westRoutes:r.routes)?.[D(p)===-1?1:0];
const accessRoute=(p,r)=>markedRoute(p,r)?.access??r.access;
const hasThreshold=(p,r)=>!!r.routes||!!r.access&&D(p)===1;
const clearanceStates=['requesting','around','aroundQueued','windHold'];
const serviceStates=['unload','cleaning','fueling','boarding'];
const gateNetwork=()=>junctionRules&&STAGE>=3;
const gradeSize={'소형':0,'중·소형':1,'대형':2.75,'점보':4.5};
function gateService(type,state){
 const i=serviceStates.indexOf(state),airport=STAGE-1,aircraft=gradeSize[AIR[type].grade]??0;
 return [4.2,2.9,2.9,6.2][i]+[.35,.38,.52,.47][i]*airport+[.55,.55,.70,.8][i]*aircraft;
}
const needsBacktrack=(p,r)=>!hasThreshold(p,r)&&(STAGE===2||D(p)===-1)&&feeder(p,r)>.085;
const departFraction=(p,r)=>hasThreshold(p,r)||needsBacktrack(p,r)?.047:feeder(p,r);
const departureStart=p=>on(get(p.rwy),F(p,departFraction(p,get(p.rwy))));
function onLane(p,r,f,d=D(p)){[p.x,p.y]=on(r,f);p.angle=r.heading+(d===1?0:Math.PI);p.s=f;}
function onActive(p,r,f,back=false){onLane(p,r,F(p,f),back?-D(p):D(p));}
function pivot(p,r,f,dir,u){
 const a=on(r,F(p,f)),d=sc(r.unit,dir),n=sc(r.normal,dir);
 cubic(p,a,add(add(a,sc(d,-13)),sc(n,7)),add(add(a,sc(d,-13)),sc(n,-7)),a,u);
}
function runwayDistance(p,r){const d=sub([p.x,p.y],r.from);return {dist:Math.abs(cross(d,r.unit)),f:(d[0]*r.unit[0]+d[1]*r.unit[1])/r.length};}
function angles(a,b,s){let d=(b-a+Math.PI*3)%(2*Math.PI)-Math.PI;return a+Math.sign(d)*Math.min(Math.abs(d),s);}
function canOperate(p){return ['outer','requesting','join','taxi','hold','departRequest','gateWait','thresholdTaxi','thresholdReturn','lineup','backtrack','turning','lined','approach','around','aroundQueued','windHold','returning','unload','cleaning','fueling','boarding','apronTaxi'].includes(p.state);}
const takeEnd=(p,r)=>Math.min(.97,Math.max(AIR[p.type].rotateAt,departFraction(p,r)+.37));
const takeTime=(p,r)=>AIR[p.type].take*(needsBacktrack(p,r)?1.16:1);
const rollout=(u)=>1-(1-u)**1.7;
const invLand=x=>1-(1-C(x))**(1/1.7);
const invTake=x=>C(x)**(1/1.65);
const crossBuffer=.93;
// Controlled runway exits are separate from the opposite-direction entry
// holds. An incoming aircraft never has to pass through a parked departure.
const changiExitSpurs={
 A:[{at:.90,clear:[523,129],via:[[541,153],[566,164],[581,174]],join:9},
    {at:.90,clear:[85,71],via:[[108,69],[148,75]],join:2}],
 B:[{at:.90,clear:[88,201],via:[[75,213],[61,216]],join:23},
    {at:.90,clear:[499,151],via:[[533,153],[567,162]],join:9}],
 C:[{at:.90,clear:[398,56],via:[[413,47]],join:4},
    {at:.86,clear:[151,253],via:[[163,251],[173,234]],join:20}]
};
const westBRelief={at:.806,clear:[148,198],via:[[158,214],[166,226],[179,227]],join:19};
function exit4(p,r,variant=0){
 const lane=variant?westBRelief:changiExitSpurs[r.id][D(p)===1?0:1],start=on(r,F(p,lane.at)),aim=chart4([lane.clear,...lane.via]),end=aim[0];
 const unit=axis(p,r),d=sub(aim[1]??end,end),len=Math.max(1,hypot(d));
 const track=returnRoute(start,add(start,sc(unit,24)),sub(end,sc(d,Math.min(18,len*.70)/len)),end);
 return {at:lane.at,apronExit:true,rollExit:track,changiLane:lane};
}
function dockPath4(lane,stand){
 const main=[lane.clear,...lane.via,...loop4(lane.join,stand.in)];
 if(flowChangi())return gateTrack4(main,stand);
 const pts=chart4([...main,...stand.bay,stand.gate]);
 return metric(pts.filter((q,i)=>!i||hypot(sub(q,pts[i-1]))>.001));
}
function gateTrack4(main,stand){
 const toMetric=pts=>{const x=chart4(pts);return metric(x.filter((q,i)=>!i||hypot(sub(q,x[i-1]))>.001));};
 const t=toMetric([...main,...stand.bay,stand.gate]);
 t.gateEntry=toMetric(main).length;
 return t;
}
function getExit(p,r,v){
 if(finalFlow())return finalExit(p,r);
 if(flowStage3())return exit3(p,r);
 if(changiFlow&&STAGE===4)return exit4(p,r);
 if(gateNetwork()){
  const a=markedRoute({dir:-D(p)},r);
  return {at:.953,apronExit:true,rollExit:metric(a.curve.slice().reverse()),yard:metric(a.inbound)};
 }
 if(trafficRules&&STAGE===2&&isFreighter(p)&&r.westRoutes){
  const a=markedRoute({terminal:terminalFor(p),dir:-D(p)},r),points=a.curve.slice().reverse();
  return {at:.953,freight:true,rollExit:metric(points),yard:metric(a.points.slice().reverse())};
 }
 const need=AIR[p.type].rotateAt-.12+(v-1)*.17;
 if(D(p)===1)return r.exits.find(x=>x.at>=need)??r.exits[r.exits.length-1];
 const lower=feeder(p,r),end=Math.min(.97,Math.max(lower,need+.06));
 const n=sub(r.taxiHold,r.taxi[r.taxi.length-2]),back=end>lower+.02,dir=back?sc(r.unit,-D(p)):axis(p,r),entry=r.linePoint;
 const b=add(entry,sc(dir,16)),c=add(r.taxiHold,sc(n,Math.min(21,hypot(sub(r.taxiHold,entry))*.5)/hypot(n)));
 // Return via the feeder, then along exactly the original taxiway in reverse.
 return {at:end,feed:lower,reversed:true,back,points:[entry,b,c,r.taxiHold,...r.taxi.slice(0,-1).reverse()]};
}
function runwaySeconds(p){const r=get(p.rwy);return p.kind==='out'?takeTime(p,r)+(clearanceRules&&p.state==='hold'?(hasThreshold(p,r)?accessRoute(p,r).length/64:1.4+(needsBacktrack(p,r)?Math.max(1,Math.abs(feeder(p,r)-departFraction(p,r))*r.length/59)+1.15:0)):0):AIR[p.type].land*(.88+SPEEDS[p.speedMode??1]*.12)+1.67;}
const landingTaxiBack=(r,e)=>Math.max(.8,Math.abs(e.at-e.feed)*r.length/53);
const landingBackSlot=(r,e,g)=>e.back&&g>=e.feed&&g<=e.at? (e.at-g)/(e.at-e.feed)*landingTaxiBack(r,e):Infinity;
function fromTouchdown(p,r,g,v=1,e=getExit(p,r,v),roll=AIR[p.type].land*(.88+v*.12)){
 const first=g<.095||g>e.at?Infinity:invLand((g-.095)/(e.at-.095))*roll;
 const second=e.back?roll+1.1+landingBackSlot(r,e,g):Infinity;
 return [first,second].filter(Number.isFinite);
}
class Sim{
 constructor(week){
  this.week=week;this.end=endTick();this.goArounds=0;this.plan=tuning26?tuneTraffic(schedule(week)):schedule(week);if(sectorTraffic)assignSectors(this.plan,week);this.paxOff=0;this.paxOn=0;this.tick=0;this.air=[];this.log=[];this.events=[];this.clear=0;this.departures=0;this.arrivals=0;this.penalty=0;this.points=0;this.complaints=0;this.next=0;this.reversedArrivals=[];this.done='';this.risk=0;
  this.wind='normal';this.windReversed=false;this.direction=1;this.satisfaction=78;this.praiseAt=-Infinity;this.dangerAt=-Infinity;this.queueCounter=0;this.inboundCounter=0;this.riskRunways=new Set();this.riskByRunway={A:0,B:0,C:0,D:0};this.waitingGates=[];this.crossingRisk=0;this.activeCrossings=new Map();this.groundResources=new Map();
 }
 get draining(){return tuning26&&this.tick>=this.end;}
 get deadline(){return this.end+(tuning26?END_GRACE:0);}
 unfinished(){return this.waitingGates.concat(this.reversedArrivals,this.air.filter(p=>p.state!=='gone'&&(p.kind==='out'?!p.departureCredited&&!p.closeoutOptional:!p.arrivalCredited)));}
 // 선택 출발이라도 이미 보낸 기체는 제한 시간 안에서 이륙까지 기다려 점수를 준다.
 bonusFlight(){return rules27&&this.air.some(p=>p.kind==='out'&&p.closeoutOptional&&!p.departureCredited&&!['gone','departRequest'].includes(p.state));}
 get score(){return Math.max(0,this.points-this.penalty+(this.done==='success'?500:0));}
 set(p,state,duration=0){const previous=p.state;if(sharedFlow()&&previous!==state){p.flowBacking=null;p.flowBlock=null;p.flowWaitSince=null;p.taxiYield=null;}if(resourceTaxi25&&previous!==state){p.groundWait=null;p.lastGroundProgress=this.tick;}p.state=state;p.at=this.tick;p.until=this.tick+Math.round(duration*FPS);if(previous!==state&&state==='take')this.events.push({sfx:'takeoff'});else if(previous!==state&&state==='land')this.events.push({sfx:'landing'});}
 satisfy(amount){this.satisfaction=C(this.satisfaction+amount,0,100);}
 say(p,text,kind,voice=null){this.events.push({id:p.id,text,kind,voice});}
 complaint(p,text,source){
  if(p.lastComplaintAt!=null&&this.tick-p.lastComplaintAt<12*FPS)return;
  p.lastComplaintAt=this.tick;this.complaints++;this.satisfy(source==='air'?-4:-3);this.say(p,'승객 불만 · '+text,'complaint','complaint');
  if(source==='air')p.airComplaint=true;
 }
 outerFlight(p,r){
  if(sectorTraffic){
   const f=p.lateral||0;
   const outer=[
    [[-20,HEIGHT*(.58+f*.42)],[245,HEIGHT*(.59+f*.37)]],
    [[WIDTH*(.54+f*.64),-20],[WIDTH*(.48+f*.53),224]],
    [[WIDTH+20,HEIGHT*(.55+f*.42)],[WIDTH-245,HEIGHT*(.58+f*.37)]],
    [[WIDTH*(.52+f*.64),HEIGHT+20],[WIDTH*(.55+f*.53),HEIGHT-224]]
   ];
   const [from,to]=outer[p.sector??0];const length=hypot(sub(to,from));
   p.outer={from,to,length,seconds:length/34};p.outerDistance=0;p.rate=1;p.speedMode=1;p.airSpeed=34;
   [p.x,p.y]=from;p.angle=Math.atan2(to[1]-p.y,to[0]-p.x);p.alt=89;
   this.set(p,'outer',p.outer.seconds);return;
  }
  const d={...p,dir:this.direction},entry=inEntry(d,r),u=axis(d,r),index=(p.id-1)%4;
  const start=[C(entry[0]-u[0]*120,14,WIDTH-14),C(entry[1]-u[1]*120,13,HEIGHT-13)];
  const side=sc(r.normal,(index-1.5)*31),guide=add(on(r,F(d,.13)),side);
  const stop=[C(guide[0]-u[0]*145,62,WIDTH-62),C(guide[1]-u[1]*145,65,HEIGHT-65)];
  const at=add(start,sc(side,.45));if(at[0]<320&&at[1]<164)at[1]=164;
  let from=[C(at[0],10,WIDTH-10),C(at[1],10,HEIGHT-10)];
  if(gateNetwork()){
   const ray=add(on(r,F(d,0)),sc(r.normal,(index-1.5)*20)),ts=[];
   if(u[0]>.001)ts.push((ray[0]+22)/u[0]);else if(u[0]<-.001)ts.push((ray[0]-WIDTH-22)/u[0]);
   if(u[1]>.001)ts.push((ray[1]+22)/u[1]);else if(u[1]<-.001)ts.push((ray[1]-HEIGHT-22)/u[1]);
   from=add(ray,sc(u,-Math.max(0,Math.min(...ts))));
  }
  let to=stop,seconds=9;
  if(smoothApproach){
   // Edge clamping can leave almost no approach distance. Keep the aircraft visible
   // long enough to answer the clearance request at a normal game speed.
   if(hypot(sub(to,from))<190){const toward=sub([WIDTH*.5,HEIGHT*.5],from);to=add(from,sc(toward,190/Math.max(190,hypot(toward))));}
   seconds=hypot(sub(to,from))/34;
  }
  p.outer={from,to,seconds};if(trafficRules)p.airSpeed=hypot(sub(to,from))/seconds;
  [p.x,p.y]=from;p.angle=Math.atan2(to[1]-p.y,to[0]-p.x);p.alt=89;
  this.set(p,'outer',seconds);
 }
 approach(p,seconds,entry=null,carry=0){
  const r=get(p.rwy);this.set(p,'approach');p.approachEntry=entry;const start=entry??inEntry(p,r);
  p.alt=62;p.rate=1;p.speedMode=1;p.approachTime=seconds;p.travel=Math.max(0,seconds-carry);p.angle=heading(p,r);
  if(trafficRules)p.airSpeed=hypot(sub(touch(p,r),start))/seconds;
  const end=touch(p,r),f=1-p.travel/seconds;[p.x,p.y]=[M(start[0],end[0],f),M(start[1],end[1],f)];
 }
 command(id,action){
  if(this.done||this.log.length>=360)return false;
  const p=this.air.find(p=>p.id===id);if(!p)return false;
  if(approvalRules&&p.kind==='out'&&['hold','lined'].includes(p.state)&&['take','cancelTake'].includes(action)){
   if(action==='cancelTake'){
    if(p.takeOrder==null)return false;
    p.takeOrder=null;p.takeSaid=false;this.say(p,'이륙 승인 요청이 취소되었습니다.','radio');
   }else{
    if(p.takeOrder!=null)return false;
    p.takeOrder=this.tick;
    if(!this.releaseTake(p))this.say(p,'이륙 요청 접수 · '+this.takeBlock(p),'radio');
   }
   this.log.push([this.tick,id,action]);return true;
  }
  if((action==='lineup'||action==='take'||action.startsWith('dep'))&&this.wind==='pending')return false;
  if(departureDispatch&&p.state==='departRequest'&&/^dep[A-J]$/.test(action)){
   const lane=action.slice(-1),routes=this.departOptions(p);
   if(!Object.hasOwn(routes,lane))return false;
   if(!rules27)p.closeoutOptional=false;p.apronLink={origin:p.rwy,rwy:lane,metric:routes[lane]};p.apronDistance=0;p.apronSince=this.tick;p.dispatchDir=this.direction;p.apronReleased=false;
   p.waitAt=undefined;this.set(p,'apronTaxi');
   this.say(p,lane+' 활주로 출발 대기선까지 이동하세요.','radio');
   this.log.push([this.tick,id,action]);return true;
  }
  if(departureDispatch&&action==='lineup')return false;
  if((action==='lineup'||action==='take')&&p.state==='hold'){
   p.dir=this.direction;const r=get(p.rwy),back=needsBacktrack(p,r);
   if(sectorTraffic&&this.taxiBlocksRunway(p,r))return false;
   if(departureDispatch&&this.air.some(o=>o!==p&&o.rwy===r.id&&qualified(o)))return false;
   if(r.routes&&p.routeDir!==this.direction)return false;
   if(hasThreshold(p,r)){
    if(this.thresholdBusy(p))return false;
    p.direct=action==='take';p.accessDistance=0;p.pavement=false;
    this.set(p,'thresholdTaxi',accessRoute(p,r).length/64);
    this.say(p,departureDispatch?'이륙 승인합니다.':p.direct?'출발 유도로를 따라 이동한 뒤 이륙하세요.':'출발 유도로를 따라 이동한 뒤 정대하세요.','radio',departureDispatch?'takeApproved':p.direct?'take':'lineup');
    this.log.push([this.tick,id,action]);return true;
   }
   p.direct=action==='take'&&(!back||clearanceRules);this.set(p,'lineup',1.4);
   if(!this.riskByRunway[p.rwy]&&!(this.risk>1))this.satisfy(1);
   this.say(p,departureDispatch?'이륙 승인합니다.':back?'활주로 끝까지 이동 후 이륙 허가를 기다리세요.':p.direct?'활주로 진입 후 이륙을 허가합니다.':'활주로 진입 후 대기하세요.','radio',departureDispatch?'takeApproved':p.direct?'take':'lineup');
  }else if(clearanceRules&&p.kind==='in'&&clearanceStates.includes(p.state)&&/^land[A-J]$/.test(action)){
   const lane=action.slice(-1),r=RUNWAYS.find(r=>r.id===lane);
   if(!r||(r.id==='C'&&STAGE===4&&AIR[p.type].grade==='점보')||(p.cleared&&p.rwy===lane))return false;
   p.rwy=lane;p.cleared=true;p.landClearAt=this.tick;
   const first=p.state==='requesting';if(first)this.startHold(p,'aroundQueued');else p.state='aroundQueued';
   if(!this.connectApproach(p,r)){this.say(p,'활주로 '+lane+' 대기 · 안전 간격이 생기면 착륙 허가를 전송합니다.','radio','wait');}
  }else if(action==='take'&&p.state==='lined'){if(sectorTraffic&&this.taxiBlocksRunway(p,get(p.rwy)))return false;if(!this.riskByRunway[p.rwy]&&!(this.risk>1))this.satisfy(1);this.set(p,'take',takeTime(p,get(p.rwy)));this.say(p,departureDispatch?'이륙 승인합니다.':'이륙을 허가합니다.','radio',departureDispatch?'takeApproved':'take');}
  else if(action==='around'&&((p.state==='approach'&&this.eta(p)>4)||(sectorTraffic&&p.state==='returning'))){
   p.orbits=(p.orbits||0)+1;this.goArounds++;if(clearanceRules){p.cleared=false;}this.startHold(p,'around');
   this.say(p,'복행하세요. 착륙 허가를 기다리세요.','radio','around');if(!clearanceRules&&p.orbits>1)this.complaint(p,'또 선회하나요? 언제 착륙하나요?','air');
  }else if(!clearanceRules&&action==='land'&&p.state==='around'){
   this.set(p,'aroundQueued');p.landClearAt=this.tick;if(this.risk<2)this.satisfy(1);
   this.say(p,'착륙을 허가합니다. 안전한 간격에 다시 접근하세요.','radio','landClear');
  }else if(((p.state==='approach'&&this.eta(p)>4)||(sectorTraffic&&airSpeedStates.includes(p.state)))&&['slow','normal','fast'].includes(action)){
   const n=['slow','normal','fast'].indexOf(action);if(p.speedMode===n)return false;
   p.speedMode=n;this.say(p,['감속합니다.','정상 속도로 복귀합니다.','가속합니다.'][n],'radio','speed');
  }else return false;
  this.log.push([this.tick,id,action]);return true;
 }
 takeBlock(p){
  if(this.wind==='pending'||p.state==='hold'&&get(p.rwy).routes&&p.routeDir!==this.direction)return '풍향 전환을 기다립니다.';
  if(finalFlow()&&this.air.some(o=>o!==p&&o.rwy===p.rwy&&(o.state==='land'||o.state==='exit'||thresholdTaxi(o))))return '활주로를 벗어나는 항공기를 기다립니다.';
  if(changiTaxi)return '';
  const r=get(p.rwy);
  for(const o of this.air){
   if(o===p||o.state==='gone'||o.state==='parked')continue;
   if(o.rwy===p.rwy&&(qualified(o)||thresholdTaxi(o)||o.state==='lineup'||o.state==='exit'||o.state==='climb'&&o.alt<=12))return '같은 활주로의 항공기가 빠져나가기를 기다립니다.';
   if(o.alt>12)continue;
   // Check only the current aircraft footprint, not hypothetical taxi
   // positions. A following aircraft may never reach those while we wait.
   const q=runwayDistance(o,r),physical=q.f>=-.012&&q.f<=1.012&&q.dist<r.width/2+4;
   if(physical&&(qualified(o)||o.state==='climb'||['take','land','lineup','taxi','taxiin','apronTaxi'].includes(o.state)))return '활주로를 통과 중인 항공기를 기다립니다.';
  }
  return '';
 }
 releaseTake(p){
  if(p.takeOrder==null||!['hold','lined'].includes(p.state))return false;
  const blocked=this.takeBlock(p);
  if(blocked){
   const r=get(p.rwy),owner=this.air.find(o=>o!==p&&o.rwy===r.id&&(qualified(o)||thresholdTaxi(o)||o.state==='exit'||o.state==='lineup'));
   this.groundBlock(p,this.wind==='pending'?'wind':'runway',this.wind==='pending'?'wind':'runway:'+r.id,owner);
   return false;
  }
  const r=get(p.rwy);p.dir=this.direction;p.direct=true;
  const hold=p.state==='hold';
  if(hold&&hasThreshold(p,r)){
   p.accessDistance=0;p.pavement=false;this.set(p,'thresholdTaxi',accessRoute(p,r).length/64);
  }else{
   if(!this.riskByRunway[p.rwy]&&!(this.risk>1))this.satisfy(1);
   this.set(p,hold?'lineup':'take',hold?1.4:takeTime(p,r));
  }
  if(!p.takeSaid){this.say(p,'이륙 승인합니다.','radio','takeApproved');p.takeSaid=true;}
  if(!hold)p.takeOrder=null;
  return true;
 }
 thresholdBusy(p){
  const r=get(p.rwy);
  return (sectorTraffic&&this.taxiBlocksRunway(p,r))||this.air.some(o=>o!==p&&(thresholdTaxi(o)||(o.rwy===p.rwy&&['lined','take','lineup','windVacate','windExit'].includes(o.state))||
   (gateNetwork()&&['taxi','taxiin'].includes(o.state)&&o.alt===0&&(()=>{
    const q=runwayDistance(o,r);return q.f>=-.02&&q.f<=1.02&&q.dist<r.width/2+9;
   })())));

 }
 thresholdStep(p,r){
  const prior=p.angle,returning=p.state==='thresholdReturn',access=accessRoute(p,r);
  const nextDistance=sharedFlow()?mov(p.accessDistance,returning?0:access.length,(tuning26?55:64)/FPS):taxiTrial(p,access,p.accessDistance,returning?0:access.length,64,'access'),next={};
  path(next,access,nextDistance);
  // Yield before an intermediate runway crossing; do not stop on the runway.
  const blocked=(!(sharedFlow())&&gateNetwork()&&this.taxiConflict(p,next))||RUNWAYS.some(other=>{
   const a=runwayDistance(p,other),b=runwayDistance(next,other),width=other.width/2+22;
   if((other===r&&nextDistance>access.length-72)||a.dist<=width||b.dist>width||b.f<0||b.f>1)return false;
   return this.air.some(o=>o!==p&&o.rwy===other.id&&((qualified(o)&&Math.hypot(o.x-next.x,o.y-next.y)<125)||(o.state==='approach'&&this.eta(o)<3.7)));
  });
  p.accessHeld=blocked;
  if(blocked){stopTaxiTrial(p);const cross=this.crossingBlock(p,next);this.groundBlock(p,'runway','runway:'+(cross?.rwy??r.id),cross?.other);return;}
  if(sharedFlow()){
   const past=p.accessDistance;
   p.accessDistance=this.flowTaxi(p,access,past,returning?0:access.length,64,'access',4.5);
   p.accessHeld=past===p.accessDistance;
  }else{
   p.accessDistance=nextDistance;
   Object.assign(p,next);
   p.angle=angles(prior,p.angle+(returning?Math.PI:0),4.5/FPS);
  }
  p.pavement=RUNWAYS.some(other=>{const d=runwayDistance(p,other);return d.f>=0&&d.f<=1&&d.dist<other.width/2+5;});
  if(returning&&p.accessDistance<=0){
   p.q=markedRoute(p,r)?.queue.length??r.taxiMetric.length;p.queueOrder=Math.min(this.queueCounter+1,...this.air.filter(o=>o!==p&&o.rwy===r.id&&(!r.westRoutes||(o.terminal??1)===(p.terminal??1))&&['join','taxi','hold'].includes(o.state)).map(o=>o.queueOrder??o.id))-.5;
   p.waitAt=this.tick;p.debits=0;p.pavement=false;this.set(p,'hold');
  }else if(!returning&&p.accessDistance>=access.length){
   onActive(p,r,departFraction(p,r));
   if((changiSketch&&STAGE===4||finalFlow())&&this.wind==='pending'&&p.direct)this.set(p,'take',takeTime(p,r));
   else if(approvalRules){this.set(p,'lined');this.releaseTake(p);}
   else if(p.direct&&(!sectorTraffic||!this.taxiBlocksRunway(p,r)))this.set(p,'take',takeTime(p,r));else this.set(p,'lined');
  }
 }
 eta(p){
  if(p.state!=='approach')return Math.max(0,(p.until-this.tick)/FPS);
  if(tuning26)return glideEta(p.travel,p.rate,SPEEDS[p.speedMode]);
  const target=SPEEDS[p.speedMode],delta=target-p.rate,t=Math.abs(delta)/SPEED_RESPONSE,reach=(p.rate+target)*t/2;
  if(p.travel<=reach&&t>0){const a=Math.sign(delta)*SPEED_RESPONSE;return 2*p.travel/(p.rate+Math.sqrt(Math.max(0,p.rate*p.rate+2*a*p.travel)));}
  return t+Math.max(0,p.travel-reach)/target;
 }
 credit(p,text){
  const departure=p.kind==='out',flag=departure?'departureCredited':'arrivalCredited';if(p[flag])return false;
  p[flag]=true;this.clear++;if(departure)this.departures++;else this.arrivals++;
  this.points+=AIR[p.type].points;this.satisfy(!p.warned&&!p.airComplaint?4:2);this.say(p,text,'good',departure?'thanks':'land');
  if(this.satisfaction>=82&&this.tick-this.praiseAt>=29*FPS){this.praiseAt=this.tick;this.say(p,departure?'기장 칭찬 · 매끄러운 관제 덕분에 안전하게 이륙했습니다.':'승객 칭찬 · 부드럽고 안전한 착륙이었어요.','praise','praise');}
  return true;
 }
 startHold(p,state){
  const r=get(p.rwy),hold=holdingTrack(r),from=[p.x,p.y],unit=[Math.cos(p.angle),Math.sin(p.angle)],toward=[Math.cos(hold.heading),Math.sin(hold.heading)];
  if(trafficRules){
   const speed=p.airSpeed||34, radius=C(speed*1.85,46,83);
   const turn=p.angle, options=[1,-1].map(sign=>[sign,add(from,sc(left(turn),sign*radius))]);
   const penalty=([,a])=>Math.max(0,radius+24-a[0])+Math.max(0,a[0]+radius+24-WIDTH)+Math.max(0,radius+24-a[1])+Math.max(0,a[1]+radius+24-HEIGHT);
   options.sort((a,b)=>penalty(a)-penalty(b));
   const [sign,center]=options[0];p.holdCircle={sign,center,radius,turn,speed};p.holdSince=this.tick;p.returnCheck=this.tick;
   this.set(p,state);return;
  }
  const leg=Math.max(3,Math.min(6,hypot(sub(hold.start,from))/70));
  p.holdSince=this.tick;p.holdEntry={from,b:add(from,sc(unit,40)),c:add(hold.start,sc(toward,-30)),to:hold.start,alt:p.alt,ticks:Math.round(leg*FPS)};
  p.holdTrack=hold.metric;p.holdDistance=0;p.returnCheck=this.tick;this.set(p,state);
 }
 windStep(){
  if(STAGE===1)return;
  if(this.wind==='normal'&&this.tick>=120*FPS){
   this.wind='pending';this.windHoldAt=this.tick;
   this.say({id:-1},'기상 변화 · 기존 접근과 활주로 점유를 정리합니다. 신규 진입 대기.','radio','windHold');
   for(const p of this.air){
    if((p.state==='approach'&&this.eta(p)>12)||p.state==='returning'){
     p.landClearAt??=this.tick;this.startHold(p,'windHold');
    }
   }
  }
  if(this.wind==='pending'&&sharedFlow()&&this.tick-this.windHoldAt>=8*FPS){
   for(const p of this.air.filter(p=>p.state==='thresholdTaxi'&&p.accessHeld&&!p.pavement)){
    this.set(p,'thresholdReturn',p.accessDistance/58);p.flowBacking=null;
   }
  }
  if(this.wind==='pending'&&this.tick-this.windHoldAt>=Math.round(1.4*FPS)&&!this.air.some(p=>qualified(p)||thresholdTaxi(p)&&(!(sharedFlow())||p.state!=='thresholdReturn'||p.pavement)||p.state==='exit'&&(!(sharedFlow())||p.pavement)||['lineup','windExit','approach','returning'].includes(p.state))){
   this.windReversed=true;this.wind='reversed';this.direction=-1;this.windSwitchedAt=this.tick;
   this.say({id:-1},'풍향 전환 완료 · 반대 방향으로 이착륙합니다.','radio','windReverse');
  }
 }
 // Sequencing for automatically dispatched traffic only. Player-issued speed
 // and departure commands can still create conflicts with visible traffic.
 // Automatic taxi can get stuck behind a queue. Only for that
 // non-commandable hazard, retain landing clearance but retry the approach.
 taxiBlocksRunway(p,r){
  return this.air.some(o=>{
   if(o===p||!['taxi','hold','taxiin',...(departureDispatch?['apronTaxi']:[])].includes(o.state)||o.alt!==0)return false;
   const q=runwayDistance(o,r);
   const gap=sectorTraffic?Math.max(r.width/2+12,AIR[p.type].r+AIR[o.type].r+9):r.width/2+12;
   const blocked=a=>a.f>=-.012&&a.f<=1.012&&a.dist<gap;
   if(blocked(q))return true;
   if(sectorTraffic){
    const or=get(o.rwy), inbound=o.state==='taxiin',
     track=inbound?o.taxiIn:o.state==='taxi'?(or.routes?markedRoute(o,or)?.queue:or.taxiMetric):null,
     distance=inbound?o.taxiInDistance:o.q;
    if(track&&Number.isFinite(distance))for(const lead of [32,64,96,128,160,192]){
     const test={};path(test,track,Math.min(track.length,distance+lead));
     if(blocked(runwayDistance(test,r)))return true;
    }
   }
   return false;
  });
 }
 arrivalOccupancy(p,r,v){
  const e=getExit(p,r,v);
  return AIR[p.type].land*(.88+v*.12)+(e.back?1.1+landingTaxiBack(r,e):0)+(tuning26&&sharedFlow()&&e.rollExit?Math.max(1.67,e.rollExit.length/45+.5):1.67);
 }
 reverseSlot(p,seconds,v=1){
  const r=get(p.rwy),end=seconds+this.arrivalOccupancy(p,r,v);
  if((twoHalves()||sectorTraffic)&&this.taxiBlocksRunway(p,r))return false;
  for(const o of this.air){
   if(o.id===p.id)continue;
   if(o.rwy===p.rwy){
    if(['lineup','lined','backtrack','turning','windVacate','windExit'].includes(o.state))return false;
    if(['take','climb'].includes(o.state)&&this.eta(o)+1.4>seconds)return false;
    if(['land','landTurn','landBacktrack','exit'].includes(o.state)){
     let left=this.eta(o);
     if(o.state==='land'&&o.exit.back)left+=1.1+landingTaxiBack(r,o.exit);
     if(o.state==='landTurn')left+=landingTaxiBack(r,o.exit);
     if(o.state!=='exit')left+=1.67;
     if(left+2>seconds)return false;
    }
    if(o.state==='approach'||o.state==='returning'){
     const due=this.eta(o)+(o.state==='returning'?o.returnSeconds:0);
     const occupiedUntil=due+this.arrivalOccupancy(o,r,SPEEDS[o.speedMode??1]);
     if(seconds<occupiedUntil+2&&due<end+2)return false;
    }
   }
  }
  if(finalExpansion&&STAGE===5&&this.air.some(o=>{
   if(o===p||!['taxi','taxiin','thresholdTaxi','thresholdReturn'].includes(o.state))return false;
   const q=runwayDistance(o,r);return q.f>=0&&q.f<=1&&q.dist<r.width/2+4&&seconds<4.0;
  }))return false;
  for(const c of crosses){
   if(c.a!==r.id&&c.b!==r.id)continue;
   const own=c.a===r.id?c.u:c.v,other=c.a===r.id?c.b:c.a,g=c.a===r.id?c.v:c.u;
   const arrivals=fromTouchdown(p,r,F(p,own),v).map(t=>seconds+t);
   if(arrivals.length&&this.air.some(o=>o.rwy===other&&this.crossingWindows(o,g).some(t=>t>=-1&&arrivals.some(a=>Math.abs(a-t)<4.2))))return false;
  }
  return true;
 }
 connectApproach(p,r){
  if((clearanceRules&&!p.cleared)||this.wind==='pending'||!changiTaxi&&this.air.some(o=>o!==p&&o.rwy===p.rwy&&['lineup','lined','backtrack','turning','windVacate','windExit'].includes(o.state)))return;
  const from=[p.x,p.y],future={...p,dir:this.direction},dir=[Math.cos(p.angle),Math.sin(p.angle)];
  let entry=inEntry(future,r),rejoin=clearanceRules?approachSeconds(p.type)*.76:14*APPROACH_SCALE;
  let leg=clearanceRules?Math.max(2.4,Math.min(6,hypot(sub(from,entry))/90)):Math.max(4.2,Math.min(8,hypot(sub(from,entry))/68));
  let curve,mode=p.speedMode??1,finalBase=34,turnRate=1;
  if(smoothApproach){
   const u=axis(future,r),threshold=on(r,F(future,0)),delta=sub(from,threshold),lead=-(delta[0]*u[0]+delta[1]*u[1]);
   entry=add(threshold,sc(u,-C(lead,105,Math.max(105,r.approachLength*.88))));
   const d=hypot(sub(from,entry)),reach=C(d*.36,24,105);
   const b=add(from,sc(dir,reach)),c=add(entry,sc(u,-reach));
   const track=returnRoute(from,b,c,entry);
   const measured=p.prev?hypot(sub(from,p.prev))*FPS:0;
   const fallback=p.outer&&!p.holdTrack?hypot(sub(p.outer.to,p.outer.from))/(p.outer.seconds??9):p.holdTrack?.length/18;
   const speed=trafficRules?(p.airSpeed||34):measured>1?measured:(fallback>1?fallback:28);
   const route=trafficRules?(turnRoute(from,p.angle,entry,heading(future,r),C(speed*1.85,46,83))??track):track;
   leg=route.length/speed;rejoin=hypot(sub(touch(future,r),entry))/speed;
   curve={from,b,c,to:entry,alt:p.alt,track:route,speed,distance:0};
   if(tuning26){
    const dist=hypot(sub(touch(future,r),entry));
    finalBase=C(dist/approachSeconds(p.type),18,42);
    turnRate=speed/34;
    const target=SPEEDS[mode],secs=glideEta(route.length/34,turnRate,target);
    const joinRate=mov(turnRate,target,SPEED_RESPONSE*secs)*34/finalBase;
    leg=secs;rejoin=glideEta(dist/finalBase,joinRate,target);
    curve.finalBase=finalBase;
   }
  }
  const candidate=this.tick+(leg+rejoin)*FPS;
  if(!changiTaxi||tuning26){
  if((clearanceRules||this.direction===-1)&&!this.reverseSlot(future,leg+rejoin,1))return;
  const due=o=>o.state==='approach'?this.eta(o):o.state==='returning'?this.eta(o)+o.returnSeconds:Infinity;
  const slotGap=this.direction===-1?11:8.8;
  const scheduled=clearanceRules?[]:this.plan.slice(this.next).filter(o=>o.kind==='in');
  const touchdown=o=>o.when+approachSeconds(o.type)*FPS;
  const near=this.air.some(o=>o!==p&&o.rwy===p.rwy&&Math.abs(this.tick+due(o)*FPS-candidate)<slotGap*FPS)
   ||scheduled.some(o=>o.rwy===p.rwy&&Math.abs(touchdown(o)-candidate)<slotGap*FPS);
  if(near)return;
  for(const cross of crosses.filter(c=>c.a===p.rwy||c.b===p.rwy)){
   const other=cross.a===p.rwy?cross.b:cross.a, ownG=cross.a===p.rwy?cross.u:cross.v, otherG=cross.a===p.rwy?cross.v:cross.u;
   const own=fromTouchdown(future,r,F(future,ownG)).map(t=>t+leg+rejoin);
   const overlap=slots=>own.some(a=>slots.some(b=>Math.abs(a-b)<3.6));
   if(this.air.some(o=>o.rwy===other&&overlap(this.crossingWindows(o,otherG)))
     ||scheduled.some(o=>{
      if(o.rwy!==other)return false;
      const arrival={...o,dir:this.direction};
      return overlap(fromTouchdown(arrival,get(other),F(arrival,otherG)).map(t=>t+(touchdown(o)-this.tick)/FPS));
     }))return;
  }
  if(this.air.some(o=>o!==p&&o.rwy===p.rwy&&['aroundQueued','windHold'].includes(o.state)&&(o.landClearAt<p.landClearAt||(o.landClearAt===p.landClearAt&&o.id<p.id))))return;
  }
  p.dir=this.direction;p.returnLeg=curve??{from,b:add(from,sc(dir,Math.min(86,leg*14))),c:add(entry,sc(axis(p,r),-64)),to:entry,alt:p.alt};
  p.returnSeconds=rejoin;this.set(p,'returning',leg);
  if(sectorTraffic&&curve&&tuning26){
   p.rate=turnRate;p.speedMode=mode;curve.speed=34;p.normalReturnSeconds=hypot(sub(touch(p,r),entry))/finalBase;
  }else if(sectorTraffic&&curve){
   p.rate=C(curve.speed/34,SPEEDS[0],SPEEDS[2]);
   p.speedMode=SPEEDS.reduce((n,v,i)=>Math.abs(v-p.rate)<Math.abs(SPEEDS[n]-p.rate)?i:n,1);
   p.normalReturnSeconds=rejoin*curve.speed/34;curve.speed=34;
  }
  if(curve)p.until=this.tick+Math.ceil(leg*FPS);
  if(clearanceRules){this.say(p,'승인합니다. 활주로 '+r.id+'로 착륙하세요.','radio','clear'+r.id);}
  return true;
 }
 holdFlight(p,r){
  const prior=p.angle,elapsed=this.tick-p.holdSince,e=p.holdEntry;
  if(trafficRules&&p.holdCircle){
   const h=p.holdCircle,theta=h.turn+h.sign*h.speed*elapsed/(h.radius*FPS);
   [p.x,p.y]=sub(h.center,sc(left(theta),h.sign*h.radius));p.angle=Math.atan2(Math.sin(theta),Math.cos(theta));p.alt=mov(p.alt,84,6/FPS);
   if(!p.airComplaint&&elapsed>=CIRCLE*h.radius/h.speed*FPS){
    this.complaint(p,'기장 보고 · 두 번째 선회입니다. '+(isFreighter(p)?'운항 일정이 지연되고 있습니다.':'승객 항의가 들어오고 있습니다.'),'air');
    const last=this.events[this.events.length-1];if(!isFreighter(p)&&last?.kind==='complaint'&&last.id===p.id)last.voice='pilotOrbit';
   }
   if((p.state==='aroundQueued'||p.state==='windHold')&&this.tick>=p.returnCheck){
    p.returnCheck=this.tick+Math.round(.8*FPS);this.connectApproach(p,r);
   }
   return;
  }
  if(elapsed<=e.ticks){
   const t=C(elapsed/e.ticks);cubic(p,e.from,e.b,e.c,e.to,t);p.alt=M(e.alt,84,t);
  }else{
   p.holdDistance=(p.holdDistance+p.holdTrack.length/(18*FPS))%p.holdTrack.length;
   path(p,p.holdTrack,p.holdDistance);p.alt=84;
  }
  p.angle=angles(prior,p.angle,3.1/FPS);
  if(clearanceRules){
   if(!p.airComplaint&&elapsed>=e.ticks+18*FPS){
    this.complaint(p,'기장 보고 · 두 번째 선회입니다. 승객 항의가 들어오고 있습니다.','air');
    const last=this.events[this.events.length-1];if(last?.kind==='complaint'&&last.id===p.id)last.voice='pilotOrbit';
   }
  }else if(!p.airComplaint&&elapsed>=13*FPS)this.complaint(p,'선회가 길어져 승객이 착륙 시간을 묻고 있습니다.','air');
  if((p.state==='aroundQueued'||p.state==='windHold')&&elapsed>=e.ticks&&this.tick>=p.returnCheck){
   p.returnCheck=this.tick+Math.round(.8*FPS);this.connectApproach(p,r);
  }
 }
 departOptions(p){
  if(p.optionsDir!==this.direction){p.optionsDir=this.direction;p.departPaths=departureRoutes(p,this.direction);
   // The published apron connector remains available when the current
   // stand is not connected to other runway taxiways.
   if(p.fromTurnaround){
    const def=yardLink(p,get(p.rwy));
    if(!Object.hasOwn(p.departPaths,def.rwy)&&def.metric)p.departPaths[def.rwy]=def.metric;
   }
  }
  return p.departPaths;
 }
 requestDeparture(p,turnaround=false){
  p.kind='out';p.fromTurnaround=turnaround;p.closeoutOptional=tuning26&&turnaround&&this.tick>=this.end-(STAGE===5?110:STAGE===4?65:26)*FPS;p.optionsDir=null;p.waitAt=this.tick;
  p.warned=false;p.debits=0;this.set(p,'departRequest');
  const cargo=isFreighter(p);
  this.say(p,cargo?'적재 완료, 활주로 지정 바랍니다.':'탑승 완료, 활주로 지정 바랍니다.','radio',cargo?'cargoDepart':'pilotDepart');
 }
 changiHoldBusy(p){return this.air.some(o=>o!==p&&o.rwy===p.apronLink.rwy&&(o.state==='hold'||thresholdTaxi(o)));}
 groundStep(p,route,dist,target,speed,key,turn){
  const test=(pose)=>!this.crossingHeld(p,pose)&&!this.taxiConflict(p,pose);
  if(p.bypass?.key===key){
   const b=p.bypass,next={},d=Math.min(b.track.length,b.done+speed/FPS);
   path(next,b.track,d);
   if(test(next)){const old=p.angle;Object.assign(p,next);p.angle=angles(old,p.angle,turn/FPS);b.done=d;
    if(d===b.track.length){delete p.bypass;return b.finish;}}
   return dist;
  }
  const next={},proposed=mov(dist,target,speed/FPS);
  path(next,route,proposed);
  if(test(next)){p.groundDelay=0;const old=p.angle;Object.assign(p,next);p.angle=angles(old,p.angle+(target<dist?Math.PI:0),turn/FPS);return proposed;}
  if(target<=dist||proposed===dist)return dist;
  p.groundDelay=(p.groundDelay||0)+1;
  if(p.groundDelay<45||this.tick%12!==p.id%12||this.air.some(o=>o!==p&&o.bypass&&Math.hypot(o.x-p.x,o.y-p.y)<150))return dist;
  const start=[p.x,p.y];
  const neighbors=this.air.filter(o=>o!==p&&o.alt<=8&&!['gone','parked'].includes(o.state)&&Math.hypot(o.x-p.x,o.y-p.y)<190);
  if(!neighbors.length)return dist;
  const clear=pos=>{
   if(pos.x<24||pos.x>WIDTH-24||pos.y<205||pos.y>434)return false;
   if(RUNWAYS.some(r=>{const q=runwayDistance(pos,r);return q.f>=-.02&&q.f<=1.02&&q.dist<r.width/2+8;}))return false;
   return neighbors.every(o=>Math.hypot(o.x-pos.x,o.y-pos.y)+.1>=Math.min(Math.hypot(o.x-start[0],o.y-start[1]),Math.max(25,AIR[p.type].r+AIR[o.type].r+5)));
  };
  for(const advance of [54,78,104,126]){
   const finish=Math.min(target,dist+advance);if(finish-dist<36)continue;
   const end={};path(end,route,finish);
   const v=sub([end.x,end.y],start),l=hypot(v);if(l<34||l>130)continue;
   const n=[-v[1]/l,v[0]/l];
   for(const offset of [32,-32,45,-45]){
    const track=returnRoute(start,add(add(start,sc(v,.04)),sc(n,offset*1.65)),add(add(start,sc(v,.96)),sc(n,offset*1.65)),[end.x,end.y]);
    if(track.parts.every(({a})=>clear({x:a[0],y:a[1]}))&&clear(end)){
     p.bypass={key,track,finish,done:0};p.groundDelay=0;return dist;
    }
   }
  }
  return dist;
 }
 // This controller only owns taxi movements. It never issues or cancels a
 // runway clearance and it never moves an aircraft through its neighbor.
 flowTrack(p){
  if(p.state==='exit'&&p.exit?.rollExit)return {route:p.exit.rollExit,at:p.flowExitDistance??0,end:p.exit.rollExit.length};
  if(p.state==='taxiin')return {route:p.taxiIn,at:p.taxiInDistance,end:this.flowArrivalCap(p)};
  if(p.state==='apronTaxi'&&p.apronReleased)return {route:p.apronLink.metric,at:p.apronDistance,end:p.apronLink.metric.length};
  if(thresholdTaxi(p)){const route=accessRoute(p,get(p.rwy));return {route,at:p.accessDistance,end:p.state==='thresholdReturn'?0:route.length};}
  return null;
 }
 gateBusy4(id,p){
  return this.air.some(o=>o!==p&&o.stand4===id&&(
   ['gateWait','departRequest',...serviceStates].includes(o.state)||
   o.state==='apronTaxi'&&o.apronDistance<49||
   o.state==='taxiin'&&(o.taxiInDistance>(o.taxiIn.gateEntry??Infinity)+.001||o.inboundOrder<p.inboundOrder)));
 }
 divertGate4(p){
  const t=p.taxiIn,stand=stand4(p.stand4);
  if(t.gateEntry==null||p.taxiInDistance+49/FPS<t.gateEntry||p.taxiInDistance>t.gateEntry+.001||!this.gateBusy4(p.stand4,p))return;
  const n=next4(stand.in,ring4().length),current=ring4()[stand.in];
  const choices=dockKeys4()
   .filter(id=>!this.gateBusy4(id,p))
   .map(id=>({id,route:gateTrack4([current,...loop4(n,stand4(id).in)],stand4(id))}))
   .sort((a,b)=>a.route.length-b.route.length);
  const pick=choices[0]??{id:p.stand4,route:gateTrack4([current,...loop4(n,stand.in)],stand)};
  // Preserve the exact distance to the split and motion already travelled.
  const tail=pick.route,at=t.gateEntry;
  const parts=t.parts.filter(x=>x.initial+x.dist<=at+1e-6)
   .concat(tail.parts.map(x=>({...x,initial:at+x.initial})));
  p.taxiIn={parts,length:at+tail.length,gateEntry:at+tail.gateEntry};p.stand4=pick.id;
  p.flowBacking=null;p.flowBlock=null;p.flowWaitSince=null;
 }
 groundClear(p){
  if(!resourceTaxi25)return;
  p.groundWait=null;p.lastGroundProgress=this.tick;
 }
 groundBlock(p,kind,resource,other){
  if(!resourceTaxi25)return;
  const prev=p.groundWait;
  p.lastGroundProgress??=this.tick;
  p.groundWait={kind,resource,by:other?.id??null,since:prev?.resource===resource&&prev.by===(other?.id??null)?prev.since:this.tick};
 }
 groundOwner(key,p,other,test){
  // Gates, threshold queues and named routes share this owner registry.
  // Check live ownership before each request: there is no stale lease on
  // a parked aircraft or a route changed during a wind reversal.
  const id=this.groundResources.get(key),known=this.air.find(o=>o.id===id);
  if(known!==p&&known&&test(known))return known;
  if(known!==p)this.groundResources.delete(key);
  const owner=other??this.air.find(o=>o!==p&&test(o));
  if(owner)this.groundResources.set(key,owner.id);
  return owner;
 }
 gateOwner5(id,p){
  const test=o=>o.stand5===id&&o.alt===0&&(gateOccupants.includes(o.state)||
   o.state==='apronTaxi'&&o.apronDistance<64||
   o.state==='taxiin'&&(o.gateLock5===id||o.taxiInDistance>(o.taxiIn.gateEntry??Infinity)+.001));
  return this.groundOwner('gate:'+id,p,null,test);
 }
 finalLeadOwner(id,p){
  if(!finalLeadCache.has(id))finalLeadCache.set(id,finalMetric(finalPath('in'+id,'gate'+id)));
  const lead=finalLeadCache.get(id);
  return this.air.find(o=>o!==p&&o.alt===0&&[
    ...gateOccupants,'apronTaxi'].includes(o.state)&&(o.state!=='apronTaxi'||o.apronDistance<72)&&
    lead.parts.some(a=>{
     const v=sub([o.x,o.y],a.a),d=a.dif;
     const f=C((v[0]*d[0]+v[1]*d[1])/(a.dist*a.dist));
     return hypot(sub(v,sc(d,f)))<Math.max(24,AIR[p.type].r+AIR[o.type].r+5);
    }));
 }
 divertGate5(p){
  const route=p.taxiIn,at=p.taxiInDistance,id=p.stand5,into=route.gateEntry;
  if(into==null||at<into-49/FPS||p.gateLock5===id)return true;
  const owner=this.gateOwner5(id,p)??this.finalLeadOwner(id,p);
  if(!owner){
   p.gateLock5=id;this.groundResources.set('gate:'+id,p.id);return true;
  }
  if(at>into+.001){
   // Legacy snapshots or a recovery already in progress: back along the
   // same lead to the split, never snap to it. A follower can clear first.
   this.groundBlock(p,'gate','gate:'+id,owner);
   this.backGate5(p,owner,into);
   return false;
  }
  p.gateLock5=null;
  const from='in'+id;
  const vacant=Object.keys(FINAL_STANDS).filter(k=>k!==id&&!this.gateOwner5(k,p)&&!this.finalLeadOwner(k,p))
   .map(k=>({id:k,route:finalInbound5(finalPath(from,'in'+k),k)}))
   .sort((a,b)=>a.route.length-b.route.length||a.id.localeCompare(b.id));
  const pick=vacant[0]??{id,route:(()=>{
   const next=finalNet.edges[from].find(n=>!n.startsWith('lead'));
   return finalInbound5([finalNet.pts[from],...finalPath(next,from)],id);
  })()};
  p.taxiIn=spliceFinal5(route,pick.route);p.stand5=pick.id;p.flowBacking=null;
  p.groundRouteNotice={until:this.tick+7*FPS,text:vacant.length?'G'+id+' 사용 중 · G'+pick.id+' 빈 탑승구로 이동':'탑승구 만석 · 유도로 순환 후 다시 배정'};
  return true;
 }
 backGate5(p,owner,split,trail=new Set()){
  if(trail.has(p.id)||trail.size>=this.air.length)return;
  trail.add(p.id);
  const route=p.taxiIn,at=p.taxiInDistance,next={},step=mov(at,split,23/FPS);
  if(at<=split+1e-6||this.flowOnPavement(p))return;
  path(next,route,step);
  if(this.flowOnPavement(next)||this.crossingHeld(p,next))return;
  const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const blocker=this.air.find(o=>o!==p&&o.alt===0&&!['gone','parked'].includes(o.state)&&
   delta(next,o)+1e-7<delta(p,o)&&delta(next,o)<Math.max(24,AIR[p.type].r+AIR[o.type].r+4));
  if(blocker){
   if(blocker.state==='taxiin'&&blocker.taxiIn===route&&blocker.taxiInDistance<at){
    blocker.gateRetreat5={until:this.tick+2,other:p.id};
    this.groundBlock(blocker,'yield','taxi:gate:'+p.stand5,p);
    this.backGate5(blocker,owner,Math.max(0,blocker.taxiInDistance-4),trail);
   }
   return;
  }
  const angle=p.angle;Object.assign(p,next);p.angle=angles(angle,p.angle+Math.PI,4.2/FPS);
  p.taxiInDistance=step;p.lastGroundProgress=this.tick;p.gateMovedAt=this.tick;
  p.groundRouteNotice={until:this.tick+6*FPS,text:'탑승구 진입로 양보 · 분기점으로 돌아가는 중'};
 }
 flowArrivalCap(p){
  if(resourceTaxi25&&finalFlow())return p.taxiIn.length;
  if(flowChangi())return p.taxiIn.length;
  if(finalFlow()){
   const busy=this.air.some(o=>o!==p&&o.stand5===p.stand5&&o.alt===0&&(
    ['gateWait','departRequest',...serviceStates].includes(o.state)||
    o.state==='apronTaxi'&&o.apronDistance<43||
    o.state==='taxiin'&&o.inboundOrder<p.inboundOrder));
   return busy?Math.max(0,p.taxiIn.length-45):p.taxiIn.length;
  }
  if(flowStage3()){
   const busy=this.air.some(o=>o!==p&&o.stand3===p.stand3&&o.alt===0&&(
    ['gateWait','departRequest',...serviceStates].includes(o.state)||o.state==='apronTaxi'&&o.apronDistance<42||
    o.state==='taxiin'&&o.inboundOrder<p.inboundOrder));
   return busy?Math.max(0,p.taxiIn.length-49):p.taxiIn.length;
  }
  const reserved=this.air.some(o=>o!==p&&o.stand4===p.stand4&&(
   ['gateWait','departRequest',...serviceStates].includes(o.state)||o.state==='apronTaxi'&&o.apronDistance<45||
   o.state==='taxiin'&&o.inboundOrder<p.inboundOrder&&o.taxiInDistance>o.taxiIn.length-70));
  return reserved?Math.max(0,p.taxiIn.length-44):p.taxiIn.length;
 }
 flowPriority(p){return thresholdTaxi(p)||p.state==='exit'&&p.pavement?0:p.state==='taxiin'||p.state==='exit'?1:2;}
 flowWest(p,pose){
  // The three crossings near southwest C share one protected block. The
  // blue stands and run-up pads sit just outside it, so waiting there
  // does not occupy the block or prevent the leader from leaving.
  const inside=q=>q.x>247&&q.x<416&&q.y>227&&q.y<309;
  const holder=this.air.find(o=>o.id===this.westOwner&&(['taxiin','exit','apronTaxi'].includes(o.state)||thresholdTaxi(o))&&inside(o));
  if(!inside(pose))return null;
  if(changiGates&&holder&&holder!==p&&['exit','taxiin'].includes(holder.state)&&['exit','taxiin'].includes(p.state)){
   const dx=pose.x-p.x,dy=pose.y-p.y,dist=Math.hypot(dx,dy),facing=holder.angle;
   if(dist>.0001&&(dx*Math.cos(facing)+dy*Math.sin(facing))>.55*dist)return null;
  }
  if(!holder||holder===p||p.state==='exit'&&this.flowOnPavement(p)&&!this.flowOnPavement(holder)){this.westOwner=p.id;return null;}
  return holder;
 }
 flowOnPavement(p){return RUNWAYS.some(r=>{const x=runwayDistance(p,r);return x.f>=0&&x.f<=1&&x.dist<r.width/2+6;});}
 flowTaxi(p,route,at,end,speed,key,turn){
  if(!route)return at;
  const b=p.flowBacking?.key===key&&p.flowBacking.route===route?p.flowBacking:null;
  if(!b&&Math.abs(end-at)<1e-6){stopTaxiTrial(p);p.taxiYield=null;return rules27?end:at;}
  const nearby=this.air.filter(o=>o!==p&&o.alt===0&&!this.mayPass(p,o)&&Math.hypot(o.x-p.x,o.y-p.y)<132&&
   ['gateWait','departRequest','apronTaxi','taxi','hold','taxiin','unload','cleaning','fueling','boarding','thresholdTaxi','thresholdReturn','exit'].includes(o.state));
  const clearance=o=>Math.max(24,AIR[p.type].r+AIR[o.type].r+4);
  const distance=(pos,o)=>Math.hypot(o.x-pos.x,o.y-pos.y);
  const hard=pose=>nearby.find(o=>distance(pose,o)+1e-7<distance(p,o)&&distance(pose,o)<clearance(o));
  const safe=pose=>!hard(pose)&&(key==='access'||key==='exit'||!this.crossingHeld(p,pose));
  if(b){
   const leader=this.air.find(o=>o.id===b.other&&o.alt===0&&o.state!=='gone');
   if(at===b.to){
    if(leader&&Math.hypot(leader.x-b.origin[0],leader.y-b.origin[1])<78&&this.tick<b.until){
     p.taxiYield='교차로 대기 · 우선 기체 통과 중';return at;
    }
    p.flowBacking=null;p.flowWaitSince=this.tick;return at;
   }
   const step=mov(at,b.to,33/FPS),pos={};path(pos,route,step);
   if(!safe(pos)||!this.flowOnPavement(p)&&this.flowOnPavement(pos)||tuning26&&key==='access'&&this.crossingHeld(p,pos)){
    p.flowBacking=null;p.flowWaitSince=this.tick;return at;
   }
   const old=p.angle;Object.assign(p,pos);p.angle=angles(old,p.angle+(step<at?Math.PI:0),turn/FPS);
   this.groundClear(p);p.taxiYield='유도로 되돌아가는 중';return step;
  }
  const sign=Math.sign(end-at),step=taxiTrial(p,route,at,end,speed,key),pos={};path(pos,route,step);
  const blocker=hard(pos);let yieldTo=flowStage3()||finalFlow()||flowChangi()?null:this.flowWest(p,pos);
  // Compare the next two short legs, not just the aircraft noses. Yield
  // early at intersecting approaches, but never stop a leader for a follower.
  if(!blocker&&!yieldTo&&!this.flowOnPavement(p)){
   const a=[],look=64, sample=(tr,base,goal,dist)=>{const v={};path(v,tr,mov(base,goal,dist));return v;};
   for(let d=0;d<=look;d+=8){if(d>0&&d>Math.abs(end-at)+7)break;a.push(sample(route,at,end,d));}
   for(const o of nearby){
    if(o.flowBacking||distance(p,o)<clearance(o)+4)continue;
     if(flowStage3()||finalFlow()||flowChangi()){
      let follower=false;
      for(let j=14;j<=65;j+=8){
       const behind={};path(behind,route,Math.max(0,Math.min(route.length,at-sign*j)));
       if(distance(behind,o)<13){follower=true;break;}
      }
      if(follower)continue;
     }
    const q=this.flowTrack(o);if(!q?.route||Math.abs(q.end-q.at)<4)continue;
    const ahead=sample(q.route,q.at,q.end,13),mine=a[Math.min(2,a.length-1)];
    if(!mine)continue;
    const v=[mine.x-p.x,mine.y-p.y],w=[ahead.x-o.x,ahead.y-o.y];
    if(v[0]*w[0]+v[1]*w[1]>.78*hypot(v)*hypot(w))continue;
    let hit=null;
    for(let j=0;j<=look;j+=8){
     if(j>Math.abs(q.end-q.at)+7)break;
     const near=sample(q.route,q.at,q.end,j);
     for(let i=0;i<a.length;i++)if(distance(a[i],near)<clearance(o)+7&&(!hit||i*8+j<hit[0]+hit[1]))hit=[i*8,j];
    }
    if(!hit)continue;
     if(resourceTaxi25&&finalFlow()&&key==='depart'&&o.state==='taxiin'&&
      (o.stand5===p.stand5&&this.gateOwner5(o.stand5,o)===p||
       o.groundWait?.kind==='gate'&&o.groundWait.by===p.id))continue;
    const [i,j]=hit;
    const owner=this.flowPriority(o)<this.flowPriority(p)||this.flowPriority(o)===this.flowPriority(p)&&(o.at<p.at||o.at===p.at&&o.id<p.id);
    if(owner&&i<=46){yieldTo=o;break;}
   }
  }
  if(blocker||yieldTo||key!=='access'&&key!=='exit'&&this.crossingHeld(p,pos)){
   stopTaxiTrial(p);const other=blocker||yieldTo;if(rules27&&other)p.heldBy={id:other.id,tick:this.tick};
   p.flowWaitSince??=this.tick;p.flowBlock=other?.id??null;
   if(resourceTaxi25){
    const crossing=!other&&RUNWAYS.find(r=>{const q=runwayDistance(pos,r);return q.f>=-.02&&q.f<=1.02&&q.dist<r.width/2+35;});
    const traffic=other??this.crossingBlock(p,pos)?.other;
    const keyName=crossing?'runway:'+crossing.id:'junction:'+Math.round(pos.x/36)+','+Math.round(pos.y/36);
    this.groundBlock(p,crossing?'runway':blocker?'traffic':'yield',keyName,traffic);
    if(traffic)this.groundResources.set(keyName,traffic.id);
   }
   p.taxiYield=other?'교차로 대기 · '+('SG'+String(other.id).padStart(2,'0'))+' 먼저 통과':'활주로 횡단 대기';
   const loop=[];let node=other;
   while(node&&!loop.includes(node.id)&&loop.length<10){loop.push(node.id);if(node.id===p.id)break;node=this.air.find(x=>x.id===node.flowBlock);}
   if(other&&loop.includes(p.id)&&this.tick-p.flowWaitSince>=2.2*FPS&&this.tick-(other.flowWaitSince??this.tick)>=2.2*FPS&&
    (this.flowPriority(p)>this.flowPriority(other)||this.flowPriority(p)===this.flowPriority(other)&&p.id>other.id||
     this.tick-(p.flowWaitSince??this.tick)>5*FPS)&&
    (!this.flowOnPavement(p)||tuning26&&key==='access'&&!this.crossingHeld(p,pos))&&!nearby.some(o=>o.flowBacking)){
    const limit=sign>0?0:route.length,back=mov(at,limit,82),probe={};path(probe,route,mov(at,back,8));
    if(Math.abs(back-at)>(resourceTaxi25&&finalFlow()?2:9)&&safe(probe)&&(!this.flowOnPavement(probe)||tuning26&&key==='access'&&this.flowOnPavement(p)&&!this.crossingHeld(p,probe))){
     p.flowBacking={key,route,to:back,other:other.id,origin:[p.x,p.y],until:this.tick+12*FPS};
     p.taxiYield='유도로 되돌아가는 중';
    }
   }
   return at;
  }
  p.flowBlock=null;p.flowWaitSince=null;p.taxiYield=null;this.groundClear(p);
  const old=p.angle;Object.assign(p,pos);p.angle=angles(old,p.angle+(sign<0?Math.PI:0),turn/FPS);
  return step;
 }
 sketchDeparture(p,r,route){
  if(!p.apronReleased){
   if(this.wind==='pending'){this.groundBlock(p,'wind','wind');return;}
   if(!resourceTaxi25&&finalFlow()&&p.stand5&&this.air.some(o=>o!==p&&o.state==='taxiin'&&o.stand5&&o.stand5!==p.stand5&&
    Math.hypot(o.x-p.x,o.y-p.y)<44&&o.taxiIn.length-o.taxiInDistance<60))return;
   if(changiFlow&&STAGE===4&&this.air.some(o=>o!==p&&o.state==='exit'&&Math.hypot(o.x-p.x,o.y-p.y)<70))return;
   const occupies=o=>((o.state==='hold'||thresholdTaxi(o))&&o.rwy===r.id||
     o.state==='apronTaxi'&&o.apronReleased&&o.apronLink.rwy===r.id);
   const owner=resourceTaxi25?this.groundOwner('hold:'+r.id,p,null,occupies):this.air.find(o=>o!==p&&occupies(o));
   if(owner){this.groundBlock(p,'hold','hold:'+r.id,owner);return;}
   p.apronReleased=true;
   if(resourceTaxi25){this.groundResources.set('hold:'+r.id,p.id);this.groundClear(p);}
  }
  const next={},step=Math.min(route.length,p.apronDistance+61/FPS);path(next,route,step);
  if(sharedFlow()){
   p.apronDistance=this.flowTaxi(p,route,p.apronDistance,route.length,60,'depart',4.4);
  }else{
   if(this.crossingHeld(p,next)||this.taxiConflict(p,next))return;
   const old=p.angle;p.apronDistance=step;Object.assign(p,next);p.angle=angles(old,p.angle,4.4/FPS);
  }
  if(p.apronDistance===route.length){
   p.rwy=r.id;p.routeDir=p.dispatchDir;p.dir=p.dispatchDir;p.q=markedRoute(p,r).queue.length;
   p.queueOrder=++this.queueCounter;p.waitAt=this.tick;this.set(p,'hold');
  }
 }
 dispatchTaxi(p){
  if((flowStage3()||finalFlow()||changiTaxi&&STAGE===4)&&!p.apronReleased){
   if(this.wind==='pending'){this.groundBlock(p,'wind','wind');return;}
   if(p.dispatchDir!==this.direction){
    const options=this.departOptions(p);
    if(!Object.hasOwn(options,p.apronLink.rwy)){
     this.requestDeparture(p,p.fromTurnaround);return;
    }
    p.apronLink.metric=options[p.apronLink.rwy];p.dispatchDir=this.direction;
   }
  }
  const {rwy,metric:route}=p.apronLink,r=get(rwy),dir=p.dispatchDir;
  const queue=markedRoute({...p,dir},r)?.queue??r.taxiMetric;
  if(flowStage3()||finalFlow()||changiSketch&&STAGE===4){this.sketchDeparture(p,r,route);return;}
  const local=changiTaxi&&STAGE===4,entry=local?(route?.entry??0):0;
  if(local&&!p.apronReleased){
   // Meter conflicting directions at the gate, before nose-to-nose
   // conflicts can form on the shared west/east cross-field link.
   if(this.air.some(o=>o!==p&&(o.state==='taxi'||o.state==='join'||
    o.state==='apronTaxi'&&(o.apronReleased||(o.apronSince<p.apronSince||o.apronSince===p.apronSince&&o.id<p.id)&&!this.changiHoldBusy(o)))))return;
   if(this.changiHoldBusy(p))return;
   p.apronReleased=true;
  }
  const canMerge=!this.air.some(o=>o!==p&&o.rwy===r.id&&(!r.westRoutes||o.terminal===p.terminal)&&['join','taxi','hold'].includes(o.state)&&o.q<entry+GAP);
  if(route){
   const target=canMerge?route.length:Math.max(0,route.length-25);
   const proposed=taxiTrial(p,route,p.apronDistance,Math.max(p.apronDistance,target),47,'depart'),next={};
   path(next,route,proposed);
   const blocked=this.air.some(o=>{
    if(o===p||o.alt!==0||['gone','parked'].includes(o.state))return false;
    const a=Math.hypot(o.x-p.x,o.y-p.y),b=Math.hypot(o.x-next.x,o.y-next.y);
    return b+1e-7<a&&b<Math.max(24,AIR[p.type].r+AIR[o.type].r+4);
   });
   if(local)p.apronDistance=this.groundStep(p,route,p.apronDistance,Math.max(p.apronDistance,target),47,'apron',3.8);
   else if(!blocked&&!this.crossingHeld(p,next)){const angle=p.angle;Object.assign(p,next);p.angle=angles(angle,p.angle,3.8/FPS);p.apronDistance=proposed;}else stopTaxiTrial(p);
  }
  if(canMerge&&(!route||p.apronDistance>=route.length-.001)){
   p.waitAt=undefined;
   p.rwy=r.id;p.q=entry;p.routeDir=dir;p.queueOrder=++this.queueCounter;this.set(p,'taxi');
   path(p,queue,entry,false);
  }
 }
 turnaround(p,r,u){
  if(terminalRules&&serviceStates.indexOf(p.state)>=0&&p.state!=='boarding'){
   if(this.tick>=p.until){
    if(sectorTraffic&&p.state==='unload')this.paxOff+=paxLoad(p,false);
    const next=serviceStates[serviceStates.indexOf(p.state)+1];this.set(p,next,gateService(p.type,next));
    if(next==='boarding'){if(trafficRules&&isFreighter(p))this.say(p,'화물 적재를 시작합니다.','radio');else this.say(p,'승객 탑승을 시작합니다.','radio','boarding');}
   }
  }else if(p.state==='unload'){
   if(this.tick>=p.until){this.set(p,'boarding',STAGE===1?10.5+AIR[p.type].r*.26:5.2+AIR[p.type].r*.25);this.say(p,'승객 탑승을 시작합니다.','radio','boarding');}
  }else if(p.state==='boarding'){
   if(this.tick>=p.until){
    if(sectorTraffic)this.paxOn+=paxLoad(p,true);
    if(departureDispatch){this.requestDeparture(p,true);return;}
    p.apronLink=yardLink(p,r);p.apronDistance=0;p.apronSince=this.tick;p.kind='out';p.waitAt=undefined;p.warned=false;p.debits=0;
    this.set(p,'apronTaxi');if(trafficRules&&isFreighter(p))this.say(p,'화물 적재를 마쳤습니다. 출발 대기선으로 이동합니다.','radio','taxiOut');else this.say(p,'탑승을 마쳤습니다. 출발 대기선으로 이동합니다.','radio','taxiOut');
   }
  }else{
   if(departureDispatch){this.dispatchTaxi(p);return;}
   const link=p.apronLink,route=link.metric,dest=get(link.rwy);
   const canMerge=!this.air.some(o=>o!==p&&o.rwy===dest.id&&(trafficRules&&STAGE===2?o.terminal===p.terminal:o.terminal!==2)&&['join','taxi','hold'].includes(o.state)&&o.q<GAP);
   if(!route){if(canMerge){p.rwy=dest.id;p.q=0;p.routeDir=this.direction;p.queueOrder=++this.queueCounter;this.set(p,'taxi');}return;}
   let max=canMerge?route.length:Math.max(0,route.length-24);
   for(const lead of this.air){
    if(lead===p||lead.state!=='apronTaxi'||lead.apronLink.origin!==link.origin||lead.apronLink.rwy!==link.rwy)continue;
    if(lead.apronSince<p.apronSince||(lead.apronSince===p.apronSince&&lead.id<p.id))max=Math.min(max,Math.max(0,lead.apronDistance-42));
   }
   const prior=p.angle;
   p.apronDistance=mov(p.apronDistance,Math.max(p.apronDistance,max),47/FPS);
   path(p,route,p.apronDistance);p.angle=angles(prior,p.angle,3.8/FPS);
   if(canMerge&&p.apronDistance>=route.length-.001){
    p.rwy=dest.id;p.q=0;p.routeDir=this.direction;p.queueOrder=++this.queueCounter;this.set(p,'taxi');
   }
  }
 }
 markedQueue(r,terminal=1){
  if(finalFlow()){
   if(this.wind==='pending')return;
   const p=this.air.find(p=>p.rwy===r.id&&p.state==='hold'&&p.routeDir!==this.direction);
   if(p){
    const i=p.routeDir===1?0:1,[a,b]=i?finalNet.bays[r.id].slice().reverse():finalNet.bays[r.id];
    p.apronLink={origin:r.id,rwy:r.id,metric:finalMetric([a.hold,...finalPath(a.branch,b.branch),b.hold])};
    p.apronDistance=0;p.apronSince=this.tick;p.apronReleased=true;p.dispatchDir=this.direction;this.set(p,'apronTaxi');
   }
   return;
  }
  if(flowStage3()){
   if(this.wind==='pending')return;
   const p=this.air.find(p=>p.rwy===r.id&&p.state==='hold'&&p.routeDir!==this.direction);
   if(p){
    const i=p.routeDir===1?0:1,old=end3[r.id][i],next=end3[r.id][1-i],dest=r.routes[1-i];
    p.apronLink={origin:r.id,rwy:r.id,metric:metric([[p.x,p.y],...photo([...(old.leave??(old.via??[]).slice().reverse()),...loopPath3(old.back,next.out),...(next.via??[])]),dest.hold])};
    p.dispatchDir=this.direction;p.apronDistance=0;p.apronSince=this.tick;p.apronReleased=true;this.set(p,'apronTaxi');
   }
   return;
  }
  if(changiSketch&&STAGE===4){
   for(const p of this.air.filter(p=>p.rwy===r.id&&p.state==='hold'&&p.routeDir!==this.direction)){
    if(this.wind==='pending')continue;
    const from=p.routeDir===1?0:1,to=1-from;
    const a=thresholds4(r.id)[from],b=thresholds4(r.id)[to];
    const pts=[[p.x,p.y],...chart4([...a.leave,...loop4(a.in,b.out)]),r.routes[to].hold];
    p.apronLink={origin:r.id,rwy:r.id,metric:metric(pts)};
    p.apronDistance=0;p.apronSince=this.tick;p.apronReleased=true;p.dispatchDir=this.direction;this.set(p,'apronTaxi');
   }
   return;
  }
  const direction=this.direction,all=this.air.filter(p=>p.rwy===r.id&&(!r.westRoutes||(p.terminal??1)===terminal)&&['join','taxi','hold'].includes(p.state));
  let backLimit=-GAP;
  const changes=all.filter(p=>p.routeDir!==direction).sort((a,b)=>a.q-b.q||a.id-b.id);
  for(const p of changes){
   if(changiTaxi&&STAGE===4)delete p.bypass;
   const previous=markedRoute({dir:p.routeDir,terminal},r),old=p.angle,oldQ=p.q;
   let switchAt=0;
   if(changiTaxi&&STAGE===4){
    const replacement=markedRoute({dir:direction,terminal},r);
    for(let i=1;i<Math.min(previous.points.length,replacement.points.length);i++){
     if(hypot(sub(previous.points[i],replacement.points[i]))>.1)break;
     switchAt+=hypot(sub(previous.points[i],previous.points[i-1]));
    }
   }
   if(changiTaxi&&STAGE===4)switchAt=Math.min(switchAt,p.q);
   p.q=mov(p.q,Math.max(switchAt,backLimit+GAP),58/FPS);backLimit=p.q;
   const fallback={};path(fallback,previous.queue,p.q);
   if(gateNetwork()&&(this.crossingHeld(p,fallback)||this.taxiConflict(p,fallback))){p.q=oldQ;backLimit=p.q;}else{Object.assign(p,fallback);p.angle=angles(old,p.angle+Math.PI,3.5/FPS);}
   if(p.q<=switchAt+.00001&&!all.some(o=>o!==p&&o.routeDir===direction&&Math.abs(o.q-switchAt)<GAP&&o.q>=0)){
    p.q=switchAt;p.routeDir=direction;p.queueOrder=++this.queueCounter;
   }
   p.waitAt=undefined;this.set(p,'taxi');
  }
  const route=markedRoute({dir:direction,terminal},r);let leader=this.air.some(p=>p.rwy===r.id&&(!r.westRoutes||(p.terminal??1)===terminal)&&(thresholdTaxi(p)||p.state==='lined'))?route.queue.length-12:Infinity;
  for(const p of all.filter(p=>p.routeDir===direction).sort((a,b)=>b.q-a.q||(a.queueOrder??a.id)-(b.queueOrder??b.id))){
   const blocked=changes.some(o=>o.routeDir!==direction&&o.q>=0&&o.q<GAP*1.4);
   const target=Math.min(route.queue.length,leader-GAP,blocked?-GAP:Infinity),prior=p.angle;
   const next=taxiTrial(p,route.queue,p.q,this.wind==='pending'?target:Math.max(target,p.q),gateNetwork()?65:51,'depart'),pose={};
   path(pose,route.queue,next);
   if(changiTaxi&&STAGE===4)p.q=this.groundStep(p,route.queue,p.q,this.wind==='pending'?target:Math.max(target,p.q),65,'out',3.5);
   else if(!this.crossingHeld(p,pose)&&!this.taxiConflict(p,pose)){p.q=next;Object.assign(p,pose);p.angle=angles(prior,p.angle,3.5/FPS);}else stopTaxiTrial(p);
   leader=p.q;
   if(p.state==='join'&&p.q>=0)this.set(p,'taxi');
   if(p.state==='hold'&&p.q<route.queue.length-.01)this.set(p,'taxi');
   if(p.state==='taxi'&&p.q>=route.queue.length-.01){this.set(p,'hold');p.waitAt??=this.tick;}
  }
 }
 crossingHeld(p,pose){return !!this.crossingBlock(p,pose);}
 crossingBlock(p,pose){
  const close=sectorTraffic&&this.air.find(o=>{
   if(o===p||!qualified(o))return false;
   const a=Math.hypot(o.x-p.x,o.y-p.y),b=Math.hypot(o.x-pose.x,o.y-pose.y);
   return b+1e-7<a&&b<AIR[p.type].r+AIR[o.type].r+13;
  });
  if(close)return {other:close,rwy:close.rwy};
  for(const r of RUNWAYS){
   const a=runwayDistance(p,r),b=runwayDistance(pose,r),size=r.width/2+(finalFlow()?11:trafficRules?35:22);
   if(!trafficRules){
    if(a.dist<=size||b.dist>size||b.f<0||b.f>1)continue;
    const other=this.air.find(o=>o!==p&&((o.rwy===r.id&&o.state==='approach'&&this.eta(o)<4.2)||(qualified(o)&&Math.hypot(o.x-pose.x,o.y-pose.y)<125)));
    if(other)return {other,rwy:r.id};
    continue;
   }
   const within=q=>q.dist<=size&&q.f>=-.012&&q.f<=1.012;
   if(within(a)||!within(b))continue;
   const other=this.air.find(o=>{
    if(o===p)return false;
    if(qualified(o)&&Math.hypot(o.x-pose.x,o.y-pose.y)<(finalFlow()?80:165))return true;
    if(o.rwy!==r.id)return false;
    if(['take','land','landTurn','landBacktrack','lineup','lined','turning','backtrack'].includes(o.state))return true;
    if(o.state==='returning'||o.state==='approach'){
     const due=this.eta(o)+(o.state==='returning'?o.returnSeconds:0);
     return due<7.8;
    }
    return false;
   });
   if(other)return {other,rwy:r.id};
  }
  return null;
 }
 standUsers5(id,except){
  return this.air.filter(o=>o!==except&&o.stand5===id&&(
   ['land','exit','taxiin','gateWait','departRequest',...serviceStates].includes(o.state)||
   o.state==='apronTaxi'&&o.apronDistance<43)).length;
 }
 standUsers3(id,except){
  return this.air.filter(o=>o!==except&&o.stand3===id&&
   (['land','exit','taxiin','gateWait','departRequest',...serviceStates].includes(o.state)||
    o.state==='apronTaxi'&&o.apronDistance<45)).length;
 }
 gateUsers4(id,except){
  return this.air.filter(o=>o!==except&&o.stand4===id&&
   (['land','exit','taxiin','gateWait','departRequest',...serviceStates].includes(o.state)||o.state==='apronTaxi'&&o.apronDistance<47)).length;
 }
 gateAvailable(r,p){
  if(finalFlow()){
   const a=FINAL_STANDS[r.id][0],ordered=Object.keys(FINAL_STANDS).sort((x,y)=>hypot(sub(FINAL_STANDS[x][0],a))-hypot(sub(FINAL_STANDS[y][0],a)));
   for(const id of ordered){
    const [x,y]=fchart([FINAL_STANDS[id][0]])[0];
    if(this.standUsers5(id,p)||this.air.some(o=>o.alt===0&&o.state!=='gone'&&Math.hypot(o.x-x,o.y-y)<36))continue;
    p.stand5=id;p.gate=[x,y];return true;
   }
   return false;
  }
  if(flowStage3()){
   for(const [id,stand] of Object.entries(docks3)){
    const [x,y]=photo([stand.at])[0];
    if(this.standUsers3(id,p)||this.air.some(o=>o!==p&&o.alt===0&&o.state!=='gone'&&Math.hypot(o.x-x,o.y-y)<39))continue;
    p.stand3=id;p.gate=[x,y];return true;
   }
   return false;
  }
  if(changiGates&&STAGE===4){
   const groups=dockKeys4().filter(id=>id[0]===r.id);
   for(const id of groups){
    const [x,y]=chart4([stand4(id).gate])[0];
    if(this.gateUsers4(id,p)||this.air.some(o=>o.state!=='gone'&&o.alt===0&&Math.hypot(o.x-x,o.y-y)<36))continue;
    p.stand4=id;p.gate=[x,y];return true;
   }
   return false;
  }
  const [x,y]=departureDispatch?(p?.gate??r.apron):r.apron;
  if(changiSketch&&STAGE===4)return !this.air.some(o=>o.state!=='gone'&&(o.stand4===r.id&&['taxiin','land','exit','gateWait',...serviceStates,'departRequest'].includes(o.state)||(o.alt===0&&Math.hypot(o.x-x,o.y-y)<45)));
  return !this.air.some(o=>o.alt===0&&o.state!=='gone'&&(Math.hypot(o.x-x,o.y-y)<(changiTaxi&&STAGE===4?(o.state==='taxiin'?103:52):29)||changiTaxi&&STAGE===4&&o.rwy===r.id&&['taxi','hold','thresholdTaxi','thresholdReturn'].includes(o.state)));
 }
 parkDeparture(p,r){
  [p.x,p.y]=departureDispatch?(p.gate??r.apron):r.apron;p.angle=(markedRoute({dir:this.direction,terminal:p.terminal},r)?.queue??r.taxiMetric).parts[0].angle;
  if(changiSketch&&STAGE===4&&!changiGates)p.stand4=r.id;
  if(changiGates&&STAGE===4){const stand=stand4(p.stand4),[a,b]=chart4([stand.gate,stand.depart?.[0]??ring4()[stand.out]]);p.angle=Math.atan2(b[1]-a[1],b[0]-a[0]);}
  if(finalFlow()){
   const t=finalDeparture(p.stand5,r,this.direction);p.angle=t.parts[0].angle;
  }
  this.set(p,'gateWait',3+(p.id%3)*.54);this.air.push(p);if(sectorTraffic)this.paxOn+=paxLoad(p,true);
  this.say(p,'계류장에서 출발을 준비합니다.','radio');
 }
 mayPass(p,o){return rules27&&p.pass!=null&&this.tick<p.pass.until&&p.pass.ids.includes(o.id);}
 // 지상 기체들이 서로를 기다리는 고리에 갇히면 풀 수 있는 명령이 없다. 12초 동안
 // 아무도 나아가지 못한 고리만 골라, 한 대에게 고리 안의 기체 옆을 지나갈 권한을 준다.
 // 활주로 횡단·점유 검사는 그대로 지킨다.
 freeGridlock(){
  const along=p=>p.state==='taxiin'?p.taxiInDistance:p.state==='exit'?p.flowExitDistance:p.state==='apronTaxi'?p.apronDistance:p.state==='taxi'?p.q:p.state==='thresholdTaxi'?p.accessDistance:p.state==='thresholdReturn'?-p.accessDistance:null;
  const wait=12*FPS,stuck=[];
  for(const p of this.air){
   const at=p.alt===0?along(p):null;
   if(at==null){p.reach=null;continue;}
   if(p.reach?.state!==p.state||at>p.reach.at+1||at<p.reach.at-120)p.reach={state:p.state,at,tick:this.tick};
   if(this.tick-p.reach.tick>=wait)stuck.push(p);
  }
  if(stuck.length<2||stuck.some(p=>p.pass&&this.tick<p.pass.until))return;
  const next=p=>[p.heldBy&&this.tick-p.heldBy.tick<5*FPS?p.heldBy.id:null,p.groundWait?.by].filter(id=>id!=null).map(id=>stuck.find(o=>o.id===id)).filter(Boolean);
  const loopOf=start=>{
   const from=new Map([[start,null]]),list=[start];
   while(list.length){const p=list.shift();for(const o of next(p)){if(o===start){const loop=[];for(let q=p;q;q=from.get(q))loop.push(q);return loop;}if(!from.has(o)){from.set(o,p);list.push(o);}}}
   return null;
  };
  let pick=null,ring=null;
  for(const p of stuck){
   if(!(p.heldBy&&this.tick-p.heldBy.tick<5*FPS)||this.tick-(p.passedAt??-Infinity)<25*FPS)continue;
   const loop=loopOf(p);if(!loop)continue;
   if(!pick||this.flowPriority(p)<this.flowPriority(pick)||this.flowPriority(p)===this.flowPriority(pick)&&(p.reach.tick<pick.reach.tick||p.reach.tick===pick.reach.tick&&p.id<pick.id)){pick=p;ring=loop;}
  }
  if(!pick)return;
  pick.pass={ids:ring.filter(o=>o!==pick).map(o=>o.id),until:this.tick+10*FPS};pick.passedAt=this.tick;pick.flowBacking=null;pick.flowWaitSince=null;
  this.say(pick,'서로 길이 막혔습니다. 먼저 천천히 통과하겠습니다.','radio','taxiOut');
 }
 taxiConflict(p,pose){
  if(gateNetwork())return this.air.some(o=>{
   if(o===p||this.mayPass(p,o)||!['gateWait',...(departureDispatch?['departRequest','apronTaxi']:[]),'taxi','hold','taxiin','unload','cleaning','fueling','boarding','thresholdTaxi','thresholdReturn'].includes(o.state))return false;
   const a=Math.hypot(o.x-p.x,o.y-p.y),b=Math.hypot(o.x-pose.x,o.y-pose.y);
   const hit=b+1e-7<a&&b<Math.max(23,AIR[p.type].r+AIR[o.type].r+3);
   if(hit&&rules27)p.heldBy={id:o.id,tick:this.tick};
   return hit;
  });
  // Stable priority at crossing feeders, while an aircraft already moving through can clear it.
  return this.air.some(o=>{
   if(p===o||this.mayPass(p,o)||o.rwy===p.rwy&&(!get(p.rwy).westRoutes||(p.terminal??1)===(o.terminal??1))||o.kind!=='out'||(o.q??-1)<0||!['taxi','hold'].includes(o.state))return false;
   const a=Math.hypot(o.x-p.x,o.y-p.y),b=Math.hypot(o.x-pose.x,o.y-pose.y);
   const hit=b<a&&b<30&&(o.state==='hold'||o.id<p.id||a<22);
   if(hit&&rules27)p.heldBy={id:o.id,tick:this.tick};
   return hit;
  });
 }
 taxiQueue(r){
  if(r.routes){this.markedQueue(r);if(r.westRoutes)this.markedQueue(r,2);if(r.transportRoutes)this.markedQueue(r,3);return;}
  const evacuating=this.wind==='pending'&&this.air.some(p=>p.rwy===r.id&&(thresholdTaxi(p)||['lineup','lined','backtrack','turning','windVacate','windExit'].includes(p.state)));
  let leader=evacuating?r.taxiMetric.length:Infinity;
  for(const p of this.air.filter(p=>p.rwy===r.id&&['join','taxi','hold'].includes(p.state)).sort((a,b)=>(a.queueOrder??a.id)-(b.queueOrder??b.id))){
   const target=Math.min(r.taxiMetric.length,leader-GAP);
   p.q=taxiTrial(p,r.taxiMetric,p.q,evacuating?target:Math.max(p.q,target),evacuating&&p.q>target?40:59,'depart');leader=p.q;
   const lastAngle=p.angle;path(p,r.taxiMetric,p.q);
   p.angle=angles(lastAngle,p.angle,3.5/FPS);
   if(p.state==='join'&&p.q>=0)this.set(p,'taxi');
   if(p.state==='hold'&&p.q<r.taxiMetric.length-.001)this.set(p,'taxi');
   if(p.state==='taxi'&&p.q>=r.taxiMetric.length-.001){this.set(p,'hold');p.waitAt??=this.tick;}
  }
 }
 warnFor(planes,level,crossing=false){
  this.risk=Math.max(this.risk,level);if(crossing)this.crossingRisk=Math.max(this.crossingRisk,level);
  for(const p of planes){this.riskRunways.add(p.rwy);this.riskByRunway[p.rwy]=Math.max(this.riskByRunway[p.rwy],level);}
 }
 crossingWindows(p,g){
  const r=get(p.rwy),t=(this.tick-p.at)/FPS;
  if(!Number.isFinite(g))return [];
  const absolute=g;g=F(p,g);
  const inLine=(a,b)=>g>=Math.min(a,b)&&g<=Math.max(a,b);
  const groundBack=Math.max(1,Math.abs(feeder(p,r)-departFraction(p,r))*r.length/59);
  if(p.state==='returning')return fromTouchdown(p,r,g).map(x=>this.eta(p)+p.returnSeconds+x);
  if(p.state==='approach')return fromTouchdown(p,r,g,SPEEDS[p.speedMode]).map(x=>this.eta(p)+x);
  if(p.state==='land')return fromTouchdown(p,r,g,p.rate,p.exit,(p.until-p.at)/FPS).map(x=>x-t);
  if(p.state==='landTurn'||p.state==='landBacktrack'){
   const slot=landingBackSlot(r,p.exit,g);
   return Number.isFinite(slot)?[slot+(p.state==='landTurn'?this.eta(p):-t)]:[];
  }
  if(p.state==='backtrack'||(p.state==='lineup'&&needsBacktrack(p,r))){
   const a=feeder(p,r),b=departFraction(p,r);
   return inLine(a,b)?[((a-g)/(a-b))*groundBack+(p.state==='lineup'?this.eta(p):-t)]:[];
  }
  if(p.state==='windVacate'){
   const a=p.vacateFrom,b=r.lineFraction,total=(p.until-p.at)/FPS;
   return a!==b&&absolute>=Math.min(a,b)&&absolute<=Math.max(a,b)?[((absolute-a)/(b-a))*total-t]:[];
  }
  const start=departFraction(p,r);
  if(!inLine(start,takeEnd(p,r)))return [];
  const time=invTake((g-start)/(takeEnd(p,r)-start))*takeTime(p,r);
  if(p.state==='take')return [time-t];
  if(p.state==='lineup'&&p.direct)return [this.eta(p)+time];
  return [];
 }
 crossingETA(p,g){
  if(!Number.isFinite(g)){const found=crosses.find(c=>c.a===p.rwy||c.b===p.rwy);g=found?.[found.a===p.rwy?'u':'v'];}
  const entries=this.crossingWindows(p,g);
  return entries.find(t=>t>=-crossBuffer)??entries[entries.length-1]??Infinity;
 }
 windExit(p,r){
  p.vacateFrom=p.s??F(p,departFraction(p,r));this.set(p,'windVacate',Math.max(.45,Math.abs(p.vacateFrom-r.lineFraction)*r.length/63));
  this.say(p,'풍향 전환 안내 · 유도로로 복귀하세요.','radio','windHold');
 }

 advance(){
  if(this.done)return;
  const wasPending=this.wind==='pending';
  this.tick++;this.events.length=0;this.windStep();
  while(!this.draining&&this.plan[this.next]?.when<=this.tick){
   if(tuning26){
    const candidate=this.plan[this.next],active=this.unfinished();
    const airCount=active.filter(p=>p.kind==='in'&&p.alt>12).length;
    const cap=[0,4,4,5,6,5][STAGE],inCap=[0,2,2,2,3,3][STAGE];
    if(this.tick-(this.lastAdmission??-Infinity)<6*FPS||active.length>=cap||candidate.kind==='in'&&airCount>=inCap)break;
    this.lastAdmission=this.tick;
   }
   const row=this.plan[this.next++],r=get(row.rwy),[x,y]=r.apron;
   const p={...row,rwy:r.id,dir:this.direction,routeDir:this.direction,x,y,alt:0,angle:r.taxiMetric.parts[0].angle};
   if(sectorTraffic&&row.kind==='out'&&!gateNetwork()&&!approvalRules)this.paxOn+=paxLoad(p,true);
   if(trafficRules&&STAGE===2)p.terminal=terminalFor(p);
   if(r.routes&&row.kind==='out'){
    if(r.westRoutes&&!trafficRules)p.terminal=row.rwy==='B'||row.id>1?2:1;
    const a=markedRoute(p,r);[p.x,p.y]=a.points[0];p.angle=a.queue.parts[0].angle;
   }
   if((gateNetwork()||departureDispatch)&&row.kind==='out'){
    if(departureDispatch&&r.routes){const a=markedRoute(p,r);p.gate=a.points[0];p.angle=a.queue.parts[0].angle;}
    else if(departureDispatch)p.gate=r.apron;
    if(this.gateAvailable(r,p))this.parkDeparture(p,r);else this.waitingGates.push(p);
    continue;
   }
   if(cargoDockRules&&STAGE===2&&row.kind==='out'&&p.type===9){
    this.set(p,'boarding',gateService(p.type,'boarding'));
    this.say(p,'제2터미널에서 화물 적재 중입니다.','radio');
   }else if(row.kind==='out'){
    const tail=Math.min(Infinity,...this.air.filter(o=>o.rwy===r.id&&(!r.westRoutes||(o.terminal??1)===(p.terminal??1))&&['join','taxi','hold'].includes(o.state)).map(o=>o.q));
    p.q=Math.min(-22,tail-GAP);p.queueOrder=++this.queueCounter;this.set(p,'join');
   }else if(clearanceRules){this.outerFlight(p,r);
   }else if(this.wind==='reversed'){
    this.reversedArrivals.push(p);continue;
   }else if(this.wind!=='pending'){
    this.approach(p,approachSeconds(p.type));this.say(p,'최종 접근 중입니다.','radio','approach');
   }
   else {this.approach(p,approachSeconds(p.type));p.landClearAt=this.tick;this.startHold(p,'windHold');}
   this.air.push(p);
  }
  if((gateNetwork()||departureDispatch)&&this.waitingGates.length){
   this.waitingGates=this.waitingGates.filter(p=>{const r=get(p.rwy);if(!this.gateAvailable(r,p))return true;this.parkDeparture(p,r);return false;});
  }
  if(this.wind==='reversed'&&this.reversedArrivals.length&&this.tick%6===0){
   const held=new Set();
   this.reversedArrivals=this.reversedArrivals.filter(p=>{
    const seconds=approachSeconds(p.type);
    if(held.has(p.rwy)||!this.reverseSlot(p,seconds)){held.add(p.rwy);return true;}
    this.approach(p,seconds);this.say(p,'최종 접근 중입니다.','radio','approach');this.air.push(p);
    return false;
   });
  }
  if(wasPending||this.wind==='pending')for(const p of this.air){
   if(p.waitAt!==undefined)p.waitAt++;
  }
  for(const r of RUNWAYS)this.taxiQueue(r);
  for(const p of this.air){
   const a=AIR[p.type],r=get(p.rwy),u=C((this.tick-p.at)/Math.max(1,p.until-p.at));
   p.prev=[p.x,p.y];
   if(p.state==='outer'||p.state==='requesting'){
    if(p.outerAt===undefined)p.outerAt=p.at;
    if(sectorTraffic){p.rate=mov(p.rate,SPEEDS[p.speedMode],SPEED_RESPONSE/FPS);p.airSpeed=34*p.rate;p.outerDistance+=p.airSpeed/FPS;}
    const f=C(sectorTraffic?p.outerDistance/p.outer.length:(this.tick-p.outerAt)/((p.outer.seconds??9)*FPS));
    [p.x,p.y]=[M(p.outer.from[0],p.outer.to[0],f),M(p.outer.from[1],p.outer.to[1],f)];p.alt=M(89,75,f);
    if(p.state==='outer'&&f>=.38){this.set(p,'requesting');this.say(p,'서광 타워, 착륙을 허가해 주세요.','radio','requestLand');}
    if(f>=1)this.startHold(p,'around');
   }else if(p.state==='gateWait'){
    if(departureDispatch&&this.tick>=p.until)this.requestDeparture(p);
    else if(!departureDispatch&&this.tick>=p.until&&this.wind!=='pending'&&!this.air.some(o=>o!==p&&o.rwy===p.rwy&&['join','taxi','hold'].includes(o.state)&&o.q<GAP)){
     p.q=0;p.routeDir=this.direction;p.queueOrder=++this.queueCounter;this.set(p,'taxi');
     this.say(p,'계류장을 나와 이륙 대기선으로 이동합니다.','radio','taxiOut');
    }
   }else if(p.state==='approach'){
    if(!changiTaxi&&(twoHalves()||sectorTraffic)&&this.eta(p)<=5&&this.taxiBlocksRunway(p,r)){
     this.goArounds++;this.startHold(p,'aroundQueued');this.say(p,'유도로 기체가 아직 활주로를 지나고 있습니다. 잠시 뒤 다시 접근합니다.','radio','around');continue;
    }
    p.rate=mov(p.rate,SPEEDS[p.speedMode],SPEED_RESPONSE/FPS);p.travel=Math.max(0,p.travel-p.rate/FPS);
    if(trafficRules)p.airSpeed=hypot(sub(touch(p,r),p.approachEntry??inEntry(p,r)))/p.approachTime*p.rate;
    const f=1-p.travel/p.approachTime,entry=p.approachEntry??inEntry(p,r),ground=touch(p,r);
    [p.x,p.y]=[M(entry[0],ground[0],f),M(entry[1],ground[1],f)];p.alt=62*(1-f)**1.12;
    if(p.travel<=1e-6){
     p.exit=getExit(p,r,p.rate);
     if(finalFlow()){
      const e=p.exit,choices=Object.keys(FINAL_STANDS).map(id=>({id,route:finalArrival(e.finalBay,id),busy:this.standUsers5(id,p)}));
      choices.sort((a,b)=>a.busy-b.busy||a.route.length-b.route.length);
      p.stand5=choices[0].id;p.exit={...e,yard:choices[0].route};
     }else if(flowStage3()){
       const e=p.exit, choices=Object.entries(docks3).map(([id,stand])=>({id,route:arrival3(e.end3,stand),busy:this.standUsers3(id,p)}));
       choices.sort((a,b)=>a.busy-b.busy||a.route.length-b.route.length);
       p.stand3=choices[0].id;p.exit={...e,yard:choices[0].route};
      }else if(changiGates&&STAGE===4){
      const canRelieve=!flowChangi()&&r.id==='B'&&D(p)===1,lanes=canRelieve?[p.exit,exit4(p,r,1)]:[p.exit];
      const assigned=lanes.flatMap(e=>dockKeys4().map(id=>{
       const route=dockPath4(e.changiLane,stand4(id)),slot=this.gateUsers4(id,p);
       const queue=this.air.filter(o=>o!==p&&o.exit?.changiLane===e.changiLane&&(['land','exit'].includes(o.state)||o.state==='taxiin'&&o.taxiInDistance<100)).length;
       return {id,e,route,score:slot*1450+queue*990+route.length};
      })).sort((a,b)=>a.score-b.score)[0];
      p.stand4=assigned.id;p.exit={...assigned.e,yard:assigned.route};
     }else if(changiSketch&&STAGE===4){
      const used=id=>this.air.filter(o=>o!==p&&o.stand4===id&&(['land','exit','taxiin','gateWait','departRequest',...serviceStates].includes(o.state)||o.state==='apronTaxi'&&o.apronDistance<47)).length;
      const available=[r.id,...RUNWAYS.map(a=>a.id).filter(id=>id!==r.id)].sort((a,b)=>used(a)-used(b));
      p.stand4=available[0];
      const k=D(p)===1?1:0,side=r.routes[k];
      p.exit.yard=changiFlow?dockPath4(p.exit.changiLane,stand4(p.stand4)):metric([side.hold,...taxi4Arrival(r,k,stand4(p.stand4))]);
     }
     this.set(p,'land',a.land*(.88+p.rate*.12));p.alt=0;p.touchAt=this.tick;
    }
   }else if(p.state==='land'){
    onActive(p,r,M(.095,p.exit.at,rollout(u)));
    if(this.tick>=p.until){p.flowExitDistance=0;this.set(p,p.exit.back?'landTurn':'exit',p.exit.back?1.1:1.67);}
   }else if(p.state==='landTurn'){
    pivot(p,r,p.exit.at,-D(p),u);
    if(this.tick>=p.until)this.set(p,'landBacktrack',landingTaxiBack(r,p.exit));
   }else if(p.state==='landBacktrack'){
    onActive(p,r,M(p.exit.at,p.exit.feed,u),true);
    if(this.tick>=p.until)this.set(p,'exit',1.67);
   }else if(p.state==='exit'){
    if(sharedFlow()&&p.exit.rollExit){
     p.flowExitDistance=this.flowTaxi(p,p.exit.rollExit,p.flowExitDistance??0,p.exit.rollExit.length,this.flowOnPavement(p)?82:56,'exit',4.2);
    }else if(p.exit.freight||p.exit.apronExit){
     const prior=p.angle;path(p,p.exit.rollExit,Math.min(p.exit.rollExit.length,p.exit.rollExit.length*u));p.angle=angles(prior,p.angle,4.2/FPS);
    }else if(p.exit.reversed){
     const [a,b,c,d]=p.exit.points;cubic(p,a,b,c,d,u);
    }else{
     const [a,b,c]=p.exit.points,toward=sub(p.exit.points[3],c);
     cubic(p,a,b,add(c,sc(toward,-Math.min(18,hypot(toward)*.55)/hypot(toward))),c,u);
    }
    p.pavement=runwayDistance(p,r).dist<r.width/2+6;
    if(sharedFlow()&&p.exit.rollExit?p.flowExitDistance>=p.exit.rollExit.length-.001:this.tick>=p.until){
     p.reversedApron=!!p.exit.reversed;p.taxiIn=p.exit.yard??metric(p.exit.points.slice(p.exit.reversed?3:2));p.taxiInDistance=0;p.inboundOrder=++this.inboundCounter;
     this.set(p,'taxiin',p.taxiIn.length/64);
    }
   }else if(thresholdTaxi(p)){
    if(this.wind==='pending'&&p.state==='thresholdTaxi'&&!((changiSketch&&STAGE===4||finalFlow())&&p.direct))this.set(p,'thresholdReturn',p.accessDistance/64);
    this.thresholdStep(p,r);
   }else if(p.state==='lineup'){
    const a=r.taxiHold,d=r.linePoint,n=sub(a,r.taxi[r.taxi.length-2]),forward=needsBacktrack(p,r)?-D(p):D(p);
    const b=add(a,sc(n,Math.min(24,hypot(sub(d,a))*.5)/hypot(n))),c=add(d,sc(r.unit,-16*forward));
    cubic(p,a,b,c,d,u);
    p.pavement=runwayDistance(p,r).dist<r.width/2+6;
    if(this.tick>=p.until){
     p.s=r.lineFraction;
     if(this.wind==='pending')this.windExit(p,r);
     else if(needsBacktrack(p,r))this.set(p,'backtrack',Math.max(1,Math.abs(feeder(p,r)-departFraction(p,r))*r.length/59));
     else if(p.direct)this.set(p,'take',takeTime(p,r));
     else this.set(p,'lined');
    }
   }else if(p.state==='backtrack'){
    onActive(p,r,M(feeder(p,r),departFraction(p,r),u),true);
    if(this.tick>=p.until)this.set(p,'turning',1.15);
   }else if(p.state==='turning'){
    pivot(p,r,departFraction(p,r),D(p),u);
    if(this.tick>=p.until){onActive(p,r,departFraction(p,r));if(clearanceRules&&p.direct&&this.wind!=='pending'&&(!approvalRules||!this.takeBlock(p)))this.set(p,'take',takeTime(p,r));else this.set(p,'lined');}
   }else if(p.state==='lined'){
    onActive(p,r,departFraction(p,r));
    if(this.wind==='pending'){
     if(hasThreshold(p,r)){p.accessDistance=accessRoute(p,r).length;this.set(p,'thresholdReturn',p.accessDistance/64);}
     else this.windExit(p,r);
    }
   }else if(p.state==='windVacate'){
    const dir=p.vacateFrom>r.lineFraction?-1:1;
    onLane(p,r,M(p.vacateFrom,r.lineFraction,u),dir);
    if(this.tick>=p.until){p.exitFacing=dir;this.set(p,'windExit',1.7);}
   }else if(p.state==='windExit'){
    const a=r.linePoint,d=r.taxiHold,n=sub(d,r.taxi[r.taxi.length-2]),c=add(d,sc(n,Math.min(19,hypot(sub(a,d))*.51)/hypot(n)));
    cubic(p,a,add(a,sc(r.unit,15*p.exitFacing)),c,d,u);p.pavement=runwayDistance(p,r).dist<r.width/2+6;
    if(this.tick>=p.until){
     p.q=r.taxiMetric.length;p.queueOrder=Math.min(this.queueCounter+1,...this.air.filter(o=>o!==p&&o.rwy===r.id&&['join','taxi','hold'].includes(o.state)).map(o=>o.queueOrder??o.id))-.5;
     this.set(p,'hold');p.waitAt=this.tick;p.debits=0;
    }
   }else if(p.state==='take'){
    if(approvalRules)p.takeOrder=null;
    onActive(p,r,M(departFraction(p,r),takeEnd(p,r),u**1.65));
    if(this.tick>=p.until){this.set(p,'climb',3.1);p.rotateAt=this.tick;this.credit(p,'서광 타워, 사랑합니다!');}
   }else if(p.state==='taxiin'){
    if(resourceTaxi25&&finalFlow()&&(p.gateMovedAt===this.tick||p.gateRetreat5?.until>=this.tick||!this.divertGate5(p)))continue;
    if(flowChangi())this.divertGate4(p);
    let safeEnd=p.taxiIn.length;
    for(const lead of this.air){
     if(lead===p||lead.rwy!==p.rwy||(trafficRules&&STAGE===2&&lead.terminal!==p.terminal))continue;
     if(changiTaxi&&STAGE===4&&lead.state==='taxiin'&&lead.taxiIn!==p.taxiIn){
      const a=p.taxiIn.parts.at(-1),b=lead.taxiIn.parts.at(-1);
      if(a&&b&&hypot(sub(add(a.a,a.dif),add(b.a,b.dif)))>1)continue;
     }
     if(changiTaxi&&STAGE===4){
      const end=p.taxiIn.parts.at(-1),gate=add(end.a,end.dif);
      if((['gateWait','departRequest','apronTaxi',...serviceStates].includes(lead.state))&&Math.hypot(lead.x-gate[0],lead.y-gate[1])<39)
       safeEnd=Math.min(safeEnd,p.taxiIn.length-(p.rwy==='A'?142:90));
      else if(lead.state==='taxiin'&&lead.inboundOrder<p.inboundOrder&&lead.dir===p.dir)
       safeEnd=Math.min(safeEnd,lead.taxiInDistance-45);
      continue;
     }
     if(serviceStates.includes(lead.state)||gateNetwork()&&lead.state==='gateWait'||departureDispatch&&['gateWait','departRequest'].includes(lead.state)||(lead.state==='apronTaxi'&&lead.apronDistance<42))safeEnd=Math.min(safeEnd,p.taxiIn.length-45);
     else if(lead.state==='taxiin'&&lead.inboundOrder<p.inboundOrder)safeEnd=Math.min(safeEnd,lead.taxiInDistance-45);
    }
    const proposed=sharedFlow()?p.taxiInDistance:taxiTrial(p,p.taxiIn,p.taxiInDistance,Math.max(p.taxiInDistance,safeEnd),64,'arrive'),next={},old=p.angle;
    path(next,p.taxiIn,proposed);
    if(sharedFlow()){
     p.taxiInDistance=this.flowTaxi(p,p.taxiIn,p.taxiInDistance,Math.max(p.taxiInDistance,this.flowArrivalCap(p)),49,'arrive',4.2);
    }else if(changiSketch&&STAGE===4){
     const reserved=this.air.some(o=>o!==p&&o.stand4===p.stand4&&(
      ['gateWait','departRequest',...serviceStates].includes(o.state)||o.state==='apronTaxi'&&o.apronDistance<45||
      o.state==='taxiin'&&o.inboundOrder<p.inboundOrder&&o.taxiInDistance>o.taxiIn.length-75));
     const cap=reserved?Math.max(0,p.taxiIn.length-51):p.taxiIn.length;
     const step=Math.max(p.taxiInDistance,Math.min(cap,p.taxiInDistance+64/FPS)),pos={};path(pos,p.taxiIn,step);
     if(!this.crossingHeld(p,pos)&&!this.taxiConflict(p,pos)){p.taxiInDistance=step;Object.assign(p,pos);p.angle=angles(old,p.angle,4.2/FPS);}
    }else if(changiTaxi&&STAGE===4)p.taxiInDistance=this.groundStep(p,p.taxiIn,p.taxiInDistance,Math.max(p.taxiInDistance,safeEnd),64,'in',4.2);
    else if(!((p.exit.freight||p.exit.apronExit||sectorTraffic)&&(this.crossingHeld(p,next)||this.taxiConflict(p,next)))){p.taxiInDistance=proposed;Object.assign(p,next);p.angle=angles(old,p.angle,4.2/FPS);}else stopTaxiTrial(p);
    if(p.taxiInDistance>=p.taxiIn.length-.001){
     this.credit(p,trafficRules&&isFreighter(p)?standName(p)+'에 도착했습니다.':'주기장에 도착했습니다. 하기를 시작합니다.');
     this.set(p,'unload',terminalRules?gateService(p.type,'unload'):STAGE===1?7.3+a.r*.22:3.8+a.r*.18);
     if(trafficRules&&isFreighter(p))this.say(p,'화물을 내리고 있습니다.','radio');else this.say(p,'승객이 내리고 있습니다.','radio','unload');
    }
   }else if(serviceStates.includes(p.state)||p.state==='apronTaxi'){
    this.turnaround(p,r,u);
   }else if(p.state==='climb'){
    onActive(p,r,takeEnd(p,r)+u*.47);p.alt=68*Math.sin(u*Math.PI/2);
    if(this.tick>=p.until)p.state='gone';
   }else if(p.state==='around'||p.state==='aroundQueued'||p.state==='windHold'){
    this.holdFlight(p,r);
   }else if(p.state==='returning'){
    const leg=p.returnLeg,prior=p.angle;
    if(leg.track){
     if(sectorTraffic){
      p.rate=mov(p.rate,SPEEDS[p.speedMode],SPEED_RESPONSE/FPS);p.airSpeed=leg.speed*p.rate;
      if(tuning26){
       const target=SPEEDS[p.speedMode],secs=glideEta((leg.track.length-leg.distance)/leg.speed,p.rate,target);
       p.until=this.tick+Math.ceil(secs*FPS);
       const joinRate=mov(p.rate,target,SPEED_RESPONSE*secs)*leg.speed/(leg.finalBase??leg.speed);
       p.returnSeconds=glideEta(p.normalReturnSeconds,joinRate,target);
      }else {p.until=this.tick+Math.ceil((leg.track.length-leg.distance)/p.airSpeed*FPS);p.returnSeconds=p.normalReturnSeconds/p.rate;}
     }
     const speed=sectorTraffic?p.airSpeed:leg.speed,remaining=leg.track.length-leg.distance,stride=speed/FPS;
     if(remaining<=stride+1e-8){
      const rate=tuning26?speed/(leg.finalBase??leg.speed):p.rate,mode=p.speedMode,carry=Math.max(0,(stride-remaining)/speed);
      this.approach(p,sectorTraffic?p.normalReturnSeconds:p.returnSeconds,leg.to,sectorTraffic?carry*rate:carry);
      if(sectorTraffic){p.rate=rate;p.speedMode=mode;p.airSpeed=speed;}
      this.say(p,'다시 최종 접근합니다.','radio','reapproach');
     }
     else{leg.distance+=stride;path(p,leg.track,leg.distance);p.angle=angles(prior,p.angle,3.8/FPS);p.alt=M(leg.alt,62,leg.distance/leg.track.length);}
    }else{
     cubic(p,leg.from,leg.b,leg.c,leg.to,u);p.angle=angles(prior,p.angle,3.8/FPS);p.alt=M(leg.alt,62,u);
     if(this.tick>=p.until){this.approach(p,p.returnSeconds);this.say(p,'다시 최종 접근합니다.','radio','reapproach');}
    }
   }
   if(this.wind!=='pending'&&!wasPending&&['hold','lineup','lined',...(departureDispatch?['departRequest']:[])].includes(p.state)&&p.waitAt!==undefined){
    const wait=(this.tick-p.waitAt)/FPS;
    if(!p.warned&&wait>=a.wait*.7){p.warned=true;this.complaint(p,'출발이 늦어지고 있어요. 언제 이륙하나요?','ground');}
    const n=Math.max(0,Math.floor((wait-a.wait)/5));if(n>(p.debits||0)){this.penalty+=30;p.debits=n;}
   }
  }
  if(approvalRules){
   const ordered=this.air.filter(p=>p.takeOrder!=null&&['hold','lined'].includes(p.state)).sort((a,b)=>a.takeOrder-b.takeOrder||a.id-b.id);
   for(const p of ordered)this.releaseTake(p);
  }
  this.risk=0;this.riskRunways.clear();this.riskByRunway.A=0;this.riskByRunway.B=0;this.riskByRunway.C=0;this.riskByRunway.D=0;this.crossingRisk=0;this.activeCrossings.clear();
  const surface=this.air.filter(qualified);
  if(clearanceRules&&(STAGE===2||gateNetwork()))for(const p of this.air){
   if(gateNetwork()?(!['taxi','hold','taxiin'].includes(p.state)||p.state!=='taxiin'&&p.q<0):(!['taxi','hold'].includes(p.state)||p.kind!=='out'||p.q<0))continue;
   if(RUNWAYS.some(r=>{const d=runwayDistance(p,r);return d.f>=0&&d.f<=1&&d.dist<r.width/2+4;}))surface.push(p);
  }
  const lowClimbs=this.air.filter(p=>p.state==='climb'&&p.alt<=12);
  for(const {a,b,u,v,point} of crosses){
   for(const p of lowClimbs){
    if(p.rwy!==a&&p.rwy!==b)continue;
    const r=get(p.rwy),g=F(p,p.rwy===a?u:v),start=takeEnd(p,r);
    const lowEnd=start+.47*2/Math.PI*Math.asin(12/68);
    if(g<start||g>lowEnd)continue;
    for(const q of surface){
     if(q.rwy!==(p.rwy===a?b:a))continue;
     const rr=AIR[p.type].r+AIR[q.type].r,limit=rr*2.3;
     if(hypot(sub([p.x,p.y],point))>=limit||hypot(sub([q.x,q.y],point))>=limit)continue;
     const d=Math.hypot(p.x-q.x,p.y-q.y);
     if(d>=limit)continue;
     this.warnFor([p,q],2,true);this.activeCrossings.set(point,2);
     if(d<rr){this.done='crash';this.crash=[(p.x+q.x)/2,(p.y+q.y)/2];this.collisionRunways=[p.rwy,q.rwy];}
    }
   }
  }
  for(let i=0;i<surface.length;i++)for(let j=0;j<i;j++){
   const a=surface[i],b=surface[j],d=Math.hypot(a.x-b.x,a.y-b.y),rr=AIR[a.type].r+AIR[b.type].r;
   if(d<rr){this.done='crash';this.crash=[(a.x+b.x)/2,(a.y+b.y)/2];this.collisionRunways=[...new Set([a.rwy,b.rwy])];}
   if(d<rr*2.3)this.warnFor([a,b],2,crosses.some(c=>[c.a,c.b].includes(a.rwy)&&[c.a,c.b].includes(b.rwy)&&a.rwy!==b.rwy));
  }
  this.airGap=null;
  if(sectorTraffic){
   const flying=this.air.filter(p=>p.state==='approach'||p.state==='returning');
   const sample=(p,t)=>{
    if(p.state==='returning'){
     const leg=p.returnLeg,d=leg.distance+(p.airSpeed||leg.speed)*t;
     if(d<leg.track.length){const q={};path(q,leg.track,d);return [q.x,q.y,M(leg.alt,62,d/leg.track.length)];}
     const r=get(p.rwy),end=touch(p,r),f=(d-leg.track.length)/Math.max(1,hypot(sub(end,leg.to)));
     return f>=1?null:[M(leg.to[0],end[0],f),M(leg.to[1],end[1],f),62*(1-f)**1.12];
    }
    const f=1-(p.travel-t*p.rate)/p.approachTime;if(f>=1)return null;
    const r=get(p.rwy),entry=p.approachEntry??inEntry(p,r),end=touch(p,r);
    return [M(entry[0],end[0],f),M(entry[1],end[1],f),62*(1-f)**1.12];
   };
   for(let i=0;i<flying.length;i++)for(let j=0;j<i;j++){
    const a=flying[i],b=flying[j],dx=a.x-b.x,dy=a.y-b.y;
    if(Math.abs(dx)>410||Math.abs(dy)>410)continue;
    const rr=AIR[a.type].r+AIR[b.type].r;
    if(Math.abs(a.alt-b.alt)<9&&Math.hypot(dx,dy)<rr*.72){
     this.done='crash';this.crash=[(a.x+b.x)/2,(a.y+b.y)/2];this.airCollision=true;this.airGap=[a,b,0];this.warnFor([a,b],2);continue;
    }
    if(this.tick%6!==0&&Math.hypot(dx,dy)>rr*2)continue;
    for(let t=0;t<=5;t+=.5){
     const q=sample(a,t),r=sample(b,t);if(!q||!r||Math.abs(q[2]-r[2])>=12||Math.hypot(q[0]-r[0],q[1]-r[1])>=rr*1.8)continue;
     if(!this.airGap||t<this.airGap[2])this.airGap=[a,b,t];this.warnFor([a,b],t<2?2:1);break;
    }
   }
   // Preserve the five-second advisory between forecast updates.
   if(this.airGap)this.lastAirGap={pair:this.airGap,tick:this.tick};
   else if(this.tick%6!==0&&this.lastAirGap&&this.tick-this.lastAirGap.tick<6&&this.lastAirGap.pair.slice(0,2).every(p=>flying.includes(p))){
    this.airGap=this.lastAirGap.pair;this.warnFor(this.airGap.slice(0,2),this.airGap[2]<2?2:1);
   }
  }
  for(const r of RUNWAYS){
   const active=surface.filter(p=>p.rwy===r.id),due=this.air.filter(p=>p.state==='approach'&&p.rwy===r.id).sort((a,b)=>this.eta(a)-this.eta(b));
   if(active.length&&due.length&&this.eta(due[0])<6)this.warnFor([active[0],due[0]],this.eta(due[0])<3?2:1);
   for(let i=1;i<due.length;i++)if(this.eta(due[i])-this.eta(due[i-1])<6)this.warnFor([due[i-1],due[i]],this.eta(due[i])-this.eta(due[i-1])<3.5?2:1);
  }
  for(const {a,b,u,v,point} of crosses){
   const times=this.air.filter(p=>p.rwy===a||p.rwy===b).flatMap(p=>this.crossingWindows(p,p.rwy===a?u:v).map(t=>[p,t])).filter(([,t])=>t>=-crossBuffer&&t<=8);
   for(let i=0;i<times.length;i++)for(let j=0;j<i;j++){
    const [p,x]=times[i],[q,y]=times[j];if(p.rwy===q.rwy||Math.abs(x-y)>2*crossBuffer)continue;
    const level=Math.min(x,y)<3.25?2:1;this.warnFor([p,q],level,true);this.activeCrossings.set(point,Math.max(level,this.activeCrossings.get(point)||0));
   }
  }
  if(this.risk>=2&&this.lastRisk!==2){
   if(this.tick-this.dangerAt>10*FPS){this.dangerAt=this.tick;this.satisfy(-6);}
   this.say(surface[0]||this.air.find(p=>p.state==='approach')||{id:-1},this.airGap?'공중 항공기 간격 주의!':this.crossingRisk?'교차점 충돌 경보!':'트래픽 경보! 간격 주의!','warn','warning');
  }
  if(this.done==='crash')this.satisfy(-18);
  this.lastRisk=this.risk;
  this.air=this.air.filter(p=>p.state!=='gone');
  if(rules27&&this.tick%30===0&&!this.done)this.freeGridlock();
  if(this.tick>=this.end&&!this.done){
   if(!tuning26||(!this.unfinished().length&&!this.bonusFlight()&&!this.air.some(p=>p.state==='climb'||qualified(p)||thresholdTaxi(p))))this.done='success';
   else if(this.tick>=this.deadline)this.done=rules27&&!this.unfinished().length?'success':'incomplete';
  }
 }
}
function replay(week,log){
 if(!Array.isArray(log)||log.length>360)return null;
 const sim=new Sim(week);for(const row of log){
  if(!Array.isArray(row)||row.length!==3||!Number.isInteger(row[0])||row[0]<sim.tick||row[0]>=sim.deadline||!Number.isInteger(row[1])||!(typeof row[2]==='string'&&(/^(lineup|take|around|slow|normal|fast|land[A-J]?)$/.test(row[2])||departureDispatch&&/^dep[A-J]$/.test(row[2])||approvalRules&&row[2]==='cancelTake')))return null;
  while(sim.tick<row[0]&&!sim.done)sim.advance();
  if(!sim.command(row[1],row[2]))return null;
 }
 while(!sim.done)sim.advance();return sim;
}
function configureRules(revision){rules27=revision>=27;thresholdRules=revision>=2;clearanceRules=revision>=3;terminalRules=revision>=4;smoothApproach=revision>=5;trafficRules=revision>=6;cargoDockRules=revision>=7;junctionRules=revision>=8;finalExpansion=revision>=9;finalGates=revision>=10;timingTraffic=revision>=11;splitShifts=revision>=12;sectorTraffic=revision>=13;departureDispatch=revision>=14;approvalRules=revision>=15;changiTaxi=revision>=16;changiSketch=revision>=17;changiFlow=revision>=18;changiGates=revision>=19;complexFlow=revision>=20;complexFlow21=revision>=21;finalTaxi=revision>=22;changiTaxi23=revision>=23;changiCurve24=revision>=24;resourceTaxi25=revision>=25;tuning26=revision>=26;SPEEDS=tuning26?[.65,1,1.4]:[.48,1,1.75];SPEED_RESPONSE=tuning26?.70:1.8;loop3=complexFlow21?loop21:loop20;end3=complexFlow21?ends21:ends20;docks3=complexFlow21?docks21:docks20;}
function nickname(v){
 if(typeof v!=='string')return null;
 const s=v.normalize('NFKC').trim();if(!/^(?:[가-힣A-Za-z0-9]){2,10}$/.test(s)||/^[0-9]+$/.test(s))return null;
 if(/시발|씨발|ㅅㅂ|병신|새끼|좆|개새|꺼져|fuck|shit|bitch|asshole|admin|관리자/i.test(s))return null;return s;
}


export {finalNet,finalDeparture,finalArrival,finalExit,path,metric,finalMetric,fchart,FINAL_STANDS,Sim,configureStage,configureRules,weekKey,nickname,replay,FPS,STAGE,AIR,WIDTH,HEIGHT,SPEEDS,RUNWAYS,CROSSING,canOperate,runwaySeconds,departureStart,schedule,gateService};
