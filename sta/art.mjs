import {AIR,FPS,GATES,EXITS} from './core.mjs';
const W=960,H=560;
const bg=document.createElement('canvas');bg.width=W*2;bg.height=H*2;
let g=bg.getContext('2d');g.scale(2,2);
const fill=(col,x,y,w,h,r=0)=>{g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();};
const dot=(col,x,y,r)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
const line=(col,width,pts)=>{g.strokeStyle=col;g.lineWidth=width;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();};
const label=(s,x,y,col='#22434d',size=16)=>{g.font='800 '+size+'px system-ui,sans-serif';g.fillStyle=col;g.fillText(s,x,y);};
const grass=g.createLinearGradient(0,0,W,H);grass.addColorStop(0,'#d3e7ad');grass.addColorStop(1,'#9bc994');fill(grass,0,0,W,H);for(let n=-4;n<18;n++)line('#ffffff18',22,[[n*76,0],[n*76+380,560]]);
fill('#c8deb1',135,185,738,279,35);fill('#80917f',170,218,702,109,15);fill('#596776',175,224,692,90,7);fill('#647381',178,231,685,76,3);
line('#eef1ed',2,[[177,231],[864,231]]);line('#eef1ed',2,[[177,307],[864,307]]);
for(let x=310;x<821;x+=48)fill('#eceddf',x,267,22,3,1);
for(let i=0;i<6;i++){fill('#eceddf',184,241+i*9,18,4,1);fill('#eceddf',839,241+i*9,18,4,1);}
label('09',210,262,'#fff4dc',21);label('27',803,292,'#fff4dc',21);
for(let x=180;x<=860;x+=32){dot('#31778c',x,217,2.2);dot('#31778c',x,321,2.2);}
g.lineJoin='round';g.lineCap='round';
line('#a1aaa1',30,[[225,315],[225,420],[745,420]]);line('#ebd288',2,[[225,316],[225,420],[745,420]]);
line('#a1aaa1',25,[[300,453],[830,453]]);line('#ebd288',1.4,[[300,453],[830,453]]);
for(const x of EXITS){line('#a1aaa1',24,[[x-15,315],[x,340],[x,453]]);line('#ebd288',1.3,[[x-15,315],[x,340],[x,453]]);}
for(const [i,x] of GATES.entries()){line('#a1aaa1',27,[[x,421],[x,509]]);line('#ffe9a4',1.5,[[x,422],[x,508]]);fill('#b9c8bb',x-32,475,64,62,9);label('G'+(i+1),x+12,493,'#455c63',12);}
for(let n=0;n<5;n++)fill('#f7d868',211+n*5,374,3,4,1);
label('대기선',246,383,'#384e53',14);
fill('#5e776744',184,539,552,21,12);fill('#839a97',177,526,568,25,8);fill('#fff4cf',175,514,568,25,8);
for(let x=191;x<727;x+=24)fill('#63a6b1',x,527,15,8,2);
label('· S E O G W A N G   A I R P O R T ·',342,523,'#355664',12);
function sakura(x,y,s){dot('#648d6450',x+5*s,y+8*s,17*s);fill('#825f51',x-2*s,y,4*s,20*s,2);[[0,-9,11],[-8,-2,9],[8,-2,9],[0,5,9]].forEach(([a,b,r],i)=>dot(['#f0aabc','#f5b9cd','#e991b1','#f3bbcc'][i],x+a*s,y+b*s,r*s));dot('#ffe1e4',x-4*s,y-10*s,4*s);}
for(const [x,y,s] of [[62,164,1.35],[91,157,1],[115,181,.8],[807,149,1.25],[845,156,1.1],[885,169,1.15],[75,475,1.1],[100,491,.8],[823,468,1.2],[865,479,1.25],[894,505,1]])sakura(x,y,s);
fill('#678d764c',675,151,98,36,18);fill('#e7d9b8',695,125,46,47,10);fill('#fff6db',694,122,46,37,8);fill('#6b9bad',683,98,69,35,8);fill('#b3e4e6',679,94,77,29,8);for(let i=0;i<4;i++)fill('#397785',684+i*17,103,13,12,3);line('#718d90',3,[[719,94],[719,80]]);dot('#f07a76',719,78,3);label('서광 타워',675,201,'#274f56',19);
label('SGA   ·   서광공항',44,52,'#25483f',25);label('RUNWAY 09 / 27',45,73,'#3a6250',11);
const capsule=(s,x,y,col)=>{g.font='750 14px system-ui,sans-serif';const w=g.measureText(s).width+15;fill(col,x-w/2,y,w,23,7);label(s,x-w/2+7,y+16,'#173544',14);};
export function render(canvas,sim,select,radio){
 g=canvas.getContext('2d');g.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
 g.drawImage(bg,0,0,W,H);
 if(sim?.risk){g.globalAlpha=.62+.29*Math.sin(sim.tick/4);g.strokeStyle=sim.risk===2?'#a84a28':'#ffda62';g.lineWidth=5;g.beginPath();g.roundRect(174,223,695,92,8);g.stroke();g.globalAlpha=1;}
 const p=sim?.air.find(a=>a.id===select);
 if(p&&['hold','approach','taxi','join','lined'].includes(p.state)){g.setLineDash([6,7]);line('#224d68',2,p.state==='approach'?[[p.x,p.y],[280,269]]:p.state==='lined'?[[p.x,p.y],[510,269]]:[[p.x,p.y],[p.x,Math.min(p.y,420)],[225,Math.min(p.y,420)],[225,310],[257,269],[480,269]]);g.setLineDash([]);}
 const arr=sim?.air??[{x:393,y:269,angle:0,type:2,id:-1,state:'climb'},{x:382,y:475,angle:-Math.PI/2,type:1,id:-2,state:'taxi'},{x:657,y:269,angle:0,type:0,id:-3,state:'land'}];
 for(const a of arr){
  const t=AIR[a.type],alt=a.alt||0,s=t.size/28*(1+Math.min(.16,alt/285)),screenY=a.y-alt*.73;
  g.save();g.globalAlpha=.48-Math.min(.28,alt*.003);g.fillStyle='#304839';g.beginPath();g.ellipse(a.x+3+alt*.34,a.y+5+alt*.16,t.size*.76+alt*.08,t.size*.28+alt*.05,a.angle,0,Math.PI*2);g.fill();g.restore();
  if(a.touchAt&&sim.tick-a.touchAt<22){
   const time=(sim.tick-a.touchAt)/22;
   for(let k=0;k<5;k++){g.globalAlpha=(1-time)*(.42+k*.06);dot('#f4f1e3',280-7-k*3-time*(11+k*3),269+(k%2?1:-1)*(5+time*6),2.6+time*(4+k*.3));}
   g.globalAlpha=1;
   if(time<.27){dot('#ffe3a0',280+7*time,263,2.7*(1-time));dot('#ffd183',280+11*time,275,2.2*(1-time));}
  }
  g.save();g.translate(a.x,screenY);
  if(a.id===select){dot('#d7f7ffb9',0,0,t.size+3);g.strokeStyle='#234f66';g.lineWidth=2.5;g.beginPath();g.arc(0,0,t.size+4,0,Math.PI*2);g.stroke();}
  if(['hold','lined'].includes(a.state)){const k=Math.max(0,1-(sim.tick-a.waitAt)/(FPS*t.wait));g.strokeStyle='#fff8da';g.lineWidth=4;g.beginPath();g.arc(0,0,24,0,Math.PI*2);g.stroke();g.strokeStyle=k<.3?'#a84029':'#28695a';g.beginPath();g.arc(0,0,24,-Math.PI/2,-Math.PI/2+Math.PI*2*k);g.stroke();}
  g.rotate(a.angle);g.scale(s,s);
  const wing=(col,y)=>{g.fillStyle=col;g.beginPath();g.moveTo(9,y);g.quadraticCurveTo(3,-9+y,-7,-22+y);g.quadraticCurveTo(-11,-25+y,-14,-22+y);g.lineTo(-12,y);g.lineTo(-14,22+y);g.quadraticCurveTo(-10,26+y,-7,22+y);g.quadraticCurveTo(4,8+y,9,y);g.fill();};
  wing('#16374348',4);fill('#16374348',-27,-3,57,15,8);wing(t.color,0);fill('#234451',-26,-6,54,12,7);fill('#fbfcf0',-26,-5,53,10,7);fill(t.color,-24,-6,9,12,3);fill('#2b8294',15,-4,8,8,3);fill('#aed6df',11,-3,4,5,2);if(a.type>0){fill('#648993',-4,-13,8,4,2);fill('#648993',-4,9,8,4,2);}
  g.restore();
  if(sim&&['hold','approach','taxi','join','lined'].includes(a.state))capsule((a.kind==='out'?'↑':'↓')+' S'+String(a.id).padStart(2,'0')+(a.state==='approach'?' · '+Math.ceil(sim.eta(a))+'초':''),Math.max(57,a.x),screenY-42,'#fff6dd');
  if(radio.has(a.id))capsule(radio.get(a.id).text,Math.min(800,Math.max(130,a.x)),screenY+31,'#def5ef');
 }
 if(sim?.crash){const [x,y]=sim.crash;dot('#d67540aa',x,y,22);dot('#ffd07b',x,y,11);}
}
