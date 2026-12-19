"use strict";
const impactStrength = { PERFECT:1, VERY_GOOD:.72, GOOD:.48, COOL:.28 };
function impactColor(lane){
  return lane===0 ? "#ffac41" : lane===6 ? "#ff809d" : lane%2 ? "#ff3884" : "#22cfff";
}
// Halo/ring gradients repeat at the same place for every hit on a lane; keep
// them across frames (cleared when the board size changes).
const _impactRads=new Map(), _impactRings=new Map();
let _impactDims="";
// A single light envelope per lane, under incoming notes and above the floor.
function drawImpacts(g,hits,t,edge,w,h,reduced,poly,grad,gradStatic){
  const dims=w+"x"+h+":"+g.canvas.width+"x"+g.canvas.height;
  if(dims!==_impactDims){_impactDims=dims;_impactRads.clear();_impactRings.clear();}
  const small=w<550 || navigator.maxTouchPoints>0;
  for(const [lane,hit] of hits){
    const age=t-hit.at, intensity=impactStrength[hit.grade];
    const exact=hit.grade==="PERFECT";
    const duration=hit.release ? .15 : .17+.13*intensity+(exact?.06:0);
    if(!intensity || age>=duration){hits.delete(lane);continue;}
    if(age<0)continue;
    const u=age/duration, open=1-Math.exp(-u*13);
    const a=edge(lane),b=edge(lane+1),x=(a+b)*.5,y=h-5;
    const r=Math.min(62,(b-a)*.49), ink=impactColor(lane);
    const power=intensity*(1-u)**1.55;
    g.save();
    if(reduced || hit.release){
      g.globalAlpha=.36*intensity;
      g.fillStyle=ink;g.fillRect(a+4,h-9,b-a-8,7);
      g.restore();continue;
    }
    const reach=Math.min(h*.23,128)*(.48+.52*intensity)*(.49+.51*open);
    const fan=r*(.57+.64*open);
    g.globalCompositeOperation="lighter";
    g.globalAlpha=power*.64;
    poly(grad(y-reach,y,ink+"00",ink),x-fan*.21,y,x-fan*1.3,y-reach,x+fan*1.3,y-reach,x+fan*.21,y);
    const hkey=lane+"|"+r.toFixed(1)+"|"+ink;
    let halo=_impactRads.get(hkey);
    if(!halo){halo=g.createRadialGradient(x,y,0,x,y,r*1.36);
      halo.addColorStop(0,"#ffffff");halo.addColorStop(.34,ink);halo.addColorStop(1,ink+"00");
      _impactRads.set(hkey,halo);}
    g.globalAlpha=power*.84;
    g.fillStyle=halo;g.fillRect(x-r*1.4,y-r*1.4,r*2.8,r*1.65);
    g.save();
    g.translate(x,y-4);g.scale(1,.28);
    g.globalAlpha=power;
    g.fillStyle=(gradStatic||grad)(-r,r,ink+"00",ink);
    g.beginPath();g.ellipse(0,0,fan*1.18,r*.86,0,0,Math.PI*2);g.fill();
    g.strokeStyle=ink;g.lineWidth=3;g.stroke();
    g.restore();
    const rays=small?3:4;
    for(let j=-rays;j<=rays;j++){
      const d=j/rays,dx=fan*d*1.13;
      const dy=reach*(1-.58*Math.abs(d))*(j%2 ? .77 : 1);
      const base=x+d*r*.19;
      g.globalAlpha=power*(j%2 ? .94 : .74);
      poly(j%2?"#fff2cc":ink,base-r*.085,y,x+dx,y-dy,base+r*.085,y);
      if(intensity>.65){
        const q=.56+u*.94,sx=x+dx*q,sy=y-dy*q;
        g.fillStyle=j%2?ink:"#ffffff";g.fillRect(sx-1,sy,2,4);
      }
    }
    if(exact){
      // A crisp four-point glint, local to the strike and drawn behind notes.
      const n=small?4:7;
      for(let j=0;j<n;j++){
        const d=(j/(n-1))*2-1;
        const sx=x+d*r*(.53+1.17*open),sy=y-reach*(.22+.53*((j*3)%7)/6)-u*28;
        const q=(j%2?3:5)*(1-.45*u);
        g.globalAlpha=Math.min(1,power*(j%2?1.01:1.45));
        poly(j%2?"#fff5a1":"#ffffff",sx,sy-2*q,sx+.27*q,sy-.31*q,
          sx+q,sy,sx+.27*q,sy+.31*q,sx,sy+2*q,sx-.27*q,sy+.31*q,sx-q,sy,sx-.27*q,sy-.31*q);
      }
    }
    g.globalAlpha=Math.min(1,power*1.8);
    g.fillStyle="#fff";
    g.beginPath();g.ellipse(x,y-2,r*(.44+.2*open),Math.min(13,r*.36),0,0,Math.PI*2);g.fill();
    g.restore();
  }
}

// Soft light follows the lane as long as the physical key is held.
// This layer is independent of the success burst and cannot hide incoming notes.
function drawKeyBeams(pressed,edge,h,reduced,strip,grad){
  for(const lane of pressed.keys()){
    const a=edge(lane),b=edge(lane+1),center=(a+b)*.5,width=b-a;
    const ink=impactColor(lane);
    const far=reduced?.36:.98;
    strip(a+width*.075,b-width*.075,0,far,grad(0,h,ink+"00",ink+(reduced?"27":"45")));
    strip(center-width*.045,center+width*.045,0,far,grad(0,h,ink+"00",ink+(reduced?"46":"92")));
  }
}
