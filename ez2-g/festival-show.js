"use strict";
// Stage-only clocks and drawing. Nothing here touches chart time, input or scoring.
const G12Festival = (() => {
  const colors = ["#ff73c8", "#ffc668", "#a6ff8f", "#68e9ff", "#ba9cff", "#fff1bb"];
  const clamp = n => Math.max(0, Math.min(1, n));
  const beatFrac = n => n - Math.floor(n);
  const times = new WeakMap();
  function mirror(w, h, sky, age, reduced) {
    const target = 1.5 * Math.min(36, w*.06, h*.073);
    const r = Math.max(0, Math.min(target, (sky-15)*.46));
    const t = reduced ? 1 : clamp(age/1.6), down = t*t*(3-2*t);
    return {x:w*.5, y:-r+(sky-7)*down, r, target, down};
  }
  function climax(song) {
    if(times.has(song)) return times.get(song);
    const duration=song.seconds, interval=60/song.bpm;
    let start, end;
    const lines=song.lyrics||[];
    for(let i=0;i<lines.length;i++) if(/^(chorus|final chorus|후렴|마지막 후렴)$/i.test(lines[i].section||"")){
      start=lines[i].t;
      end=lines.slice(i+1).find(l=>l.section && !/^(chorus|final chorus|후렴|마지막 후렴)$/i.test(l.section))?.t || duration;
    }
    const max=Math.max(0,Math.min(duration-1.45,(end??duration)-1));
    const min=Math.min(start??0,max);
    const ideal=Math.max(min,Math.min(max,start===undefined?duration*.78:start+4*interval));
    const grid=song.beatMarkers||[];
    let time, delta=Infinity;
    for(const [mark, downbeat] of grid){
      if(mark<min||mark>max) continue;
      const d=Math.abs(mark-ideal)+(downbeat?0:interval*.28);
      if(d<delta){time=mark;delta=d;}
    }
    if(time===undefined) {
      const anchor=song.offset||0;
      const snap=anchor+Math.round((ideal-anchor)/interval)*interval;
      time=snap>=min&&snap<=max?snap:ideal;
    }
    times.set(song,time);return time;
  }
  function burst(state,time,at,reduced) {
    const age=time-at;
    if(reduced||age<0||state.done)return 0;
    if(age>=1.08){state.done=true;return 0;}
    return clamp(age/.12)*clamp((1.08-age)/.62);
  }
  function spots(w,sky,side,beat,reduced) {
    const cells=[], phase=beatFrac(beat), step=reduced?0:((Math.floor(beat)%4)+4)%4;
    const r=Math.min(8,w*.014,sky*.091);
    for(let j=0;j<6;j++){
      const column=j%3, row=j>=3?1:0, inBeat=((column+row+step)%3===0);
      cells.push({x:w*(.5+side*(.405-column*.049)),y:sky*(.43+row*.22)+column*r*.23,r,
        color:colors[(j+(step===3?2:0)+(side===1?3:0))%6],
        intensity:reduced?.32:.28+(inBeat?.63:.34)*Math.exp(-4.8*phase)});
    }
    return cells;
  }
  function ray(c,x,y,tx,ty,width,color,alpha) {
    c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.moveTo(x-1,y);c.lineTo(x+1,y);
    c.lineTo(tx+width,ty);c.lineTo(tx-width,ty);c.closePath();c.fill();
  }
  function banks(c,w,h,sky,beat,reduced,above) {
    c.save();
    const flick=reduced?0:Math.sin(beat*Math.PI/4);
    for(const s of [-1,1]){
      const cells=spots(w,sky,s,beat,reduced);
      if(above){
        const lo=Math.min(...cells.map(p=>p.x))-cells[0].r*1.65;
        const hi=Math.max(...cells.map(p=>p.x))+cells[0].r*1.65;
        c.fillStyle="#211735"; c.globalAlpha=.94;
        c.fillRect(lo,sky*.43-cells[0].r*1.4,hi-lo,sky*.22+cells[0].r*3.4);
        c.strokeStyle="#8072ad";c.lineWidth=1;
        c.strokeRect(lo,sky*.43-cells[0].r*1.4,hi-lo,sky*.22+cells[0].r*3.4);
      }
      for(const [j,p] of cells.entries()){
        const ty=above?sky+.17*h:h*.48;
        const tx=w*(.5+s*(.32+.13*(j%3)/3+.045*flick*(j%2?1:-1)));
        ray(c,p.x,above?p.y:p.y-sky,tx,ty,p.r*(above?1.45:2.65),p.color,p.intensity*(above?.25:.16));
        if(!above)continue;
        c.globalAlpha=.2+.43*p.intensity;c.fillStyle=p.color;
        c.beginPath();c.arc(p.x,p.y,p.r*1.42,0,Math.PI*2);c.fill();
        c.globalAlpha=.72+.28*p.intensity;
        c.beginPath();c.arc(p.x,p.y,p.r,0,Math.PI*2);c.fill();
        c.fillStyle="#fffdeb";c.globalAlpha=.52+.48*p.intensity;
        c.beginPath();c.arc(p.x,p.y,p.r*.44,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }
  function sphere(c,b,beat,strength,reduced) {
    const {x,y,r,down}=b;
    if(r<1||down<.015)return;
    const rotation=reduced?0:beat*Math.PI/8;
    c.save();c.globalAlpha=strength;
    if(y>r){
      c.strokeStyle="#c5dcff";c.beginPath();c.moveTo(x,0);c.lineTo(x,y-r);c.stroke();
    }
    const globe=c.createRadialGradient(x-r*.35,y-r*.35,0,x,y,r*1.1);
    globe.addColorStop(0,"#ffffff");globe.addColorStop(.45,"#a7c4f1");globe.addColorStop(1,"#312351");
    c.fillStyle=globe;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.clip();
    for(let v=-3;v<=3;v++)for(let u=0;u<12;u++){
      const lat=v*.24,lon=u*Math.PI/6+rotation,depth=Math.cos(lon);
      if(depth<=0)continue;
      const tw=r*.42*depth*Math.cos(lat),th=r*.23*Math.cos(lat);
      const cx=x+r*Math.sin(lon)*Math.cos(lat),cy=y+r*Math.sin(lat);
      c.globalAlpha=strength*(.42+.58*depth);
      c.fillStyle=(u+v+12)%4===0?colors[(u+v+18)%6]:"#eef7ff";
      c.fillRect(cx-tw*.5,cy-th*.5,tw,th);
    }
    c.restore();
  }
  function reflect(c,b,w,h,sky,beat,kick,strength,reduced,above) {
    if(b.down<.06)return;
    c.save();c.globalCompositeOperation="lighter";
    const pulse=reduced?.22:Math.exp(-6*beatFrac(beat))*(.7+.3*kick);
    const y=above?b.y:b.y-sky;
    const swing=reduced?0:beat*Math.PI/8;
    for(let j=0;j<5;j++){
      const ink=colors[j], phase=j*Math.PI*.4+swing;
      for(const s of [-1,1]){
        const x=w*(.5+s*(.42+.054*Math.sin(phase)));
        ray(c,b.x,y,x,(above?sky:0)+h*(.17+.29*(.5+.5*Math.cos(phase+s))),2+b.r*.17,ink,strength*(.12+.10*pulse));
      }
      const x=w*(j%2?.94:.06), bottom=(above?sky:0)+h*.88;
      ray(c,x,bottom,b.x,y+2,2,ink,strength*(.13+.11*pulse));
    }
    c.restore();
  }
  function flame(c,w,h,time,at,strength) {
    if(!strength)return;
    const age=time-at;
    c.save();
    for(const s of [-1,1]){
      c.save();c.beginPath();
      c.moveTo(s<0?0:w,0);c.lineTo(w*(s<0?.255:.745),0);
      c.lineTo(s<0?0:w,h);c.closePath();c.clip();
      for(let k=0;k<3;k++){
        const x=w*(s<0?.017+k*.027:.983-k*.027),base=h*(.76-k*.046);
        const tall=h*(.32+k*.062)*strength*(.82+.18*Math.sin(age*19+k));
        const span=w*(.018+k*.006);
        if(tall<1)continue;
        const fill=c.createLinearGradient(x,base,x,base-tall);
        fill.addColorStop(0,"#fff3a8");fill.addColorStop(.24,"#ffd44f");
        fill.addColorStop(.57,"#ff7726da");fill.addColorStop(1,"#fc287b35");
        c.fillStyle=fill;c.globalAlpha=Math.min(1,strength+.18);
        c.beginPath();c.moveTo(x-span,base);
        c.bezierCurveTo(x-span*1.24,base-tall*.25,x-s*span*.74,base-tall*.38,x-s*span*.59,base-tall*.59);
        c.quadraticCurveTo(x-s*span*.03,base-tall*.5,x+s*span*.11,base-tall*.76);
        c.quadraticCurveTo(x+s*span*.55,base-tall*.87,x+s*span*.35,base-tall);
        c.bezierCurveTo(x+s*span*1.02,base-tall*.83,x+s*span*.27,base-tall*.65,x+s*span*.72,base-tall*.56);
        c.bezierCurveTo(x+span,base-tall*.44,x+span*1.15,base-tall*.16,x+span,base);
        c.closePath();c.fill();
        c.fillStyle="#fff3a0";c.globalAlpha=.66*strength;
        c.beginPath();c.moveTo(x-span*.48,base);
        c.quadraticCurveTo(x-span*.39,base-tall*.27,x+s*span*.16,base-tall*.59);
        c.quadraticCurveTo(x+span*.51,base-tall*.21,x+span*.58,base);
        c.closePath();c.fill();
        for(let j=0;j<5;j++){
          const u=(age*1.6+j*.173+k*.12)%1;
          c.globalAlpha=strength*(1-u);c.fillStyle=j%2?"#ffd687":"#ff9a48";
          c.fillRect(x+span*Math.sin(k+j*2+age*9),base-tall*(.32+.87*u),2+2*(1-u),3+5*(1-u));
        }
      }
      c.restore();
    }
    c.restore();
  }
  return {mirror,climax,burst,spots,banks,sphere,reflect,flame};
})();
if(typeof module!=="undefined")module.exports=G12Festival;
