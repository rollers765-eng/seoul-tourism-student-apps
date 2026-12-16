/* Campus Tower 2: cached scenery, resolution independent. All coordinates are cosmetic. */
(() => {
'use strict';
const W=320,H=300;
const palettes={
 normal:['#a2eff1','#367f9b','#1b415f','#ccfbff'],
 plum:['#ffabc9','#852750','#562b55','#ffd1da'],
 violet:['#b4b9ff','#5353a6','#323b78','#e1dcff'],
 gold:['#ffe28c','#ae5b16','#66360d','#fff7c6'],
 heal:['#9af4bf','#177858','#145146','#d6ffe3'],
 slow:['#99dbff','#2666af','#223b76','#e6f5ff'],
 danger:['#ffab98','#a53b53','#652038','#ffe2d5'],
};
function poly(c,points,color){
 c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
 c.closePath();c.fillStyle=color;c.fill();
}
function fill(c,x,y,w,h,r,color){
 if(w<=0||h<=0)return;
 c.fillStyle=color;c.beginPath();
 if(c.roundRect)c.roundRect(x,y,w,h,Math.max(0,Math.min(r,w/2,h/2)));
 else c.rect(x,y,w,h);
 c.fill();
}
function gradient(c,y1,y2,stops){
 const g=c.createLinearGradient(0,y1,0,y2);
 stops.forEach(([p,s])=>g.addColorStop(p,s));return g;
}
function background(scale){
 const src=document.createElement('canvas');src.width=W*scale;src.height=H*scale;
 const c=src.getContext('2d');c.scale(scale,scale);
 c.fillStyle=gradient(c,0,260,[[0,'#101f49'],[.44,'#244372'],[.72,'#756489'],[1,'#ffd1a4']]);
 c.fillRect(0,0,W,H);
 const bloom=c.createRadialGradient(259,123,9,259,123,112);
 bloom.addColorStop(0,'#ffbd897a');bloom.addColorStop(1,'#ffd3ad00');
 c.fillStyle=bloom;c.fillRect(0,0,W,235);
 c.fillStyle='#ffe8bb'; c.beginPath(); c.arc(259,99,17,0,Math.PI*2);c.fill();
 for(let i=0;i<34;i++){
   const x=(i*71+13)%W,y=(i*31+13)%90;
   c.fillStyle=i%5?'#d3f4ff67':'#effcffc9';c.beginPath();c.arc(x,y,i%5?.48:.82,0,Math.PI*2);c.fill();
 }
 for(const [x,y,len] of [[12,101,76],[171,78,38],[200,114,113],[35,133,91],[105,153,95]]){
   fill(c,x,y,len,1.4,.7,'#f9d5cb43');fill(c,x+8,y+3,len*.58,1,.5,'#ffebd22c');
 }
 poly(c,[[0,223],[0,181],[28,175],[53,153],[76,159],[111,132],[126,150],[152,162],[187,195],[226,213],[320,226],[320,255]],'#485575');
 poly(c,[[0,218],[49,194],[83,188],[121,175],[147,184],[181,168],[210,162],[241,147],[268,171],[304,166],[320,177],[320,267],[0,267]],'#394663');
 poly(c,[[0,238],[28,217],[65,218],[105,202],[143,218],[179,218],[218,201],[260,203],[291,191],[320,199],[320,273],[0,273]],'#283750');
 for(let i=0;i<17;i++){
   const w=10+i%4*2,x=i*20-4,y=217+(i*53%35);
   c.fillStyle=i%3===0?'#333953':'#2a344d';c.fillRect(x,y,w,275-y);
   if(i%3===0)c.fillRect(x+2,y-3,w-4,3);
   for(let j=0;j<8;j++)if((i+j)%3)fill(c,x+2+(j%3)*3,y+3+Math.floor(j/3)*4,1.25,1.55,.3,j%4?'#f6be7486':'#9ecee278');
 }
 function hall(x,y,w,h,wall,sign){
   poly(c,[[x-3,y],[x+4,y-5],[x+w-3,y-5],[x+w+4,y]],'#718397');
   fill(c,x,y,w,h,1,wall);c.fillStyle='#fbc29c45';c.fillRect(x,y+2,w,1);
   for(let j=0;j<2;j++)for(let k=0;k<Math.floor((w-2)/9);k++){
     fill(c,x+4+k*9,y+6+j*9,5,5,1,(j+k)%4?'#ffd496b7':'#79abc9a0');
     c.fillStyle='#323e5755';c.fillRect(x+6+k*9,y+6+j*9,.7,5);
   }
   fill(c,x+5,y+h-7,w-10,7,1,'#132738');
   c.font='600 5.5px "Noto Sans KR","Noto Sans CJK KR",system-ui,sans-serif';c.fillStyle='#dcefe8';c.textAlign='center';
   c.fillText(sign,x+w/2,y+h-2);
 }
 hall(15,244,60,31,'#704d59','믿음관');
 hall(238,247,65,28,'#4d6079','이루어짐');
 c.fillStyle=gradient(c,272,300,[[0,'#24344a'],[1,'#101d34']]);c.fillRect(0,276,W,24);
 c.fillStyle='#d8eacf32';c.fillRect(0,276,W,1);
 for(let x=-20;x<350;x+=22){c.strokeStyle='#9ebed029';c.beginPath();c.moveTo(160+(x-160)*.66,276);c.lineTo(x,300);c.stroke();}
 for(const y of [282,290,299]){c.fillStyle='#b8d7e317';c.fillRect(0,y,W,1);}
 for(const x of [8,29,85,225,293,311]){
   fill(c,x-2,274,4,2,1,'#eadeaf');c.fillStyle='#ffd78b55';c.beginPath();c.ellipse(x,277,5,2,0,0,6.284);c.fill();
 }
 return src;
}
const platformGradients=new WeakMap();
function faceGradient(c,lite,main,shadow){
 let map=platformGradients.get(c);
 if(!map){map=new Map();platformGradients.set(c,map);}
 const key=lite+main+shadow;
 if(!map.has(key)) map.set(key,gradient(c,1,18,[[0,lite],[.12,main],[1,shadow]]));
 return map.get(key);
}
function platform(c,x,y,w,n,active,blk){
 const [lite,main,shadow,shine]=palettes[({gold:'gold',heal:'heal',slow:'slow',danger:'danger'})[blk.kind] || (blk.land==='체육관'?'gold':blk.land==='믿음관'?'plum':['normal','violet','plum'][n%3])];
 const d=Math.min(4,w*.17), cap=Math.min(3,w*.12);
 c.save();
 if(active){c.shadowBlur=8;c.shadowColor=shine;}
 fill(c,x+1,y+4,w,15,2,'#051226b0');c.shadowBlur=0;
 poly(c,[[x+w,y+1],[x+w+d,y-2],[x+w+d,y+14],[x+w,y+18]],shadow);
 poly(c,[[x,y+1],[x+d,y-2],[x+w+d,y-2],[x+w,y+1]],lite);
 c.save(); c.translate(0,y);
 fill(c,x,1,w,17,cap,faceGradient(c,lite,main,shadow));
 c.restore();
 c.fillStyle=shine;c.globalAlpha*=active?.86:.56;c.fillRect(x+cap,y+1.1,Math.max(0,w-cap*2),.65);
 c.restore();
 if(w>=14){
   const special=({gold:'★',heal:'+',slow:'½',danger:'!'})[blk.kind];
   const label=w>=(special?67:44)?blk.name:null;
   if(special){
     fill(c,x+3,y+5,9,9,1.5,shine);
     c.font='900 7.5px system-ui,sans-serif';c.fillStyle=shadow;c.textAlign='center';c.textBaseline='middle';c.fillText(special,x+7.5,y+9.7);
   }
   const len=label?Math.max(0,Math.floor((w-57)/15)):special?0:Math.min(8,Math.floor((w-6)/9));
   for(let i=0;i<len;i++){
     const wx=x+4+i*8;
     fill(c,wx,y+5,4.5,7,1,i%3===1?'#c1e9f778':shine);
     c.fillStyle='#18385170';c.fillRect(wx+2,y+5,.65,7);
   }
   if(label){
     const bw=Math.min(w-(special?21:12),37);
     fill(c,x+w*.5-bw*.5,y+4.5,bw,9.5,2,'#14273bdc');
     c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff5df';c.font='750 6.4px "Noto Sans KR","Noto Sans CJK KR",system-ui,sans-serif';
     c.fillText(label,x+w*.5,y+9.6,bw-3);
   }
 }
 c.textAlign='left';c.textBaseline='alphabetic';
}
window.BT2Art={background,platform};
})();
