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
  // Stage-only extra cues. Chorus transitions are musical anchors, not score events.
  // Preserve the original climax, leave at least 8 seconds between jets and cap at five.
  const schedules = new WeakMap();
  const isChorus = s => /^(?:final\s+)?chorus\b|^(?:마지막\s+)?후렴/i.test(String(s||"").trim());
  function snapCue(song,ideal,min,max) {
    if(max<min)return undefined;
    const step=60/song.bpm;
    let match, distance=Infinity;
    for(const [mark,pos] of song.beatMarkers||[]){
      if(mark<min||mark>max)continue;
      const delta=Math.abs(mark-ideal)+(pos===1||pos===true?0:step*.6);
      if(delta<distance){match=mark;distance=delta;}
    }
    if(match!==undefined)return match;
    const anchor=song.offset||0, snapped=anchor+Math.round((ideal-anchor)/step)*step;
    return snapped>=min&&snapped<=max?snapped:undefined;
  }
  function flameSchedule(song) {
    if(schedules.has(song))return schedules.get(song);
    const end=song.seconds-1.45, step=60/song.bpm, cues=[];
    function add(at,scale){
      if(!Number.isFinite(at)||at<0||at>end||cues.length>=5||
          cues.some(c=>Math.abs(at-c.at)<8))return;
      cues.push({at,scale});
    }
    add(climax(song),1);
    const lines=song.lyrics||[];
    const spans=[];
    for(let i=0;i<lines.length;i++){
      if(!isChorus(lines[i].section)||!Number.isFinite(lines[i].t))continue;
      const next=lines.slice(i+1).find(l=>l.section&&!isChorus(l.section)&&Number.isFinite(l.t));
      spans.push([lines[i].t,Math.min(end,(next?.t??song.seconds)-1.08)]);
    }
    for(const [start,stop] of spans){
      for(const ideal of [start+step*4,start+step*20])
        if(ideal<=stop)add(snapCue(song,ideal,start,stop),.78);
    }
    // Instrumental or unmarked tracks: use widely spaced beat markers as fallback.
    // For short/untagged choruses, fill only up to three cues rather than strobing.
    for(const fraction of [.30,.54,.66,.82]){
      if(cues.length>=3)break;
      add(snapCue(song,song.seconds*fraction,Math.max(0,song.seconds*.18),end),.70);
    }
    const ordered=Object.freeze(cues.sort((a,b)=>a.at-b.at).map(Object.freeze));
    schedules.set(song,ordered);return ordered;
  }
  function flameCue(song,time,reduced) {
    if(reduced||!Number.isFinite(time)||time<0)return null;
    for(const cue of flameSchedule(song)){
      const age=time-cue.at;
      if(age>=0&&age<1.08)
        return {at:cue.at,strength:cue.scale*clamp(age/.12)*clamp((1.08-age)/.62)};
    }
    return null;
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
  // Original 3D hot-gas volume, integrated through 31 depth slices and baked
  // to a 40-frame atlas. Never raymarch or decode a video on the play thread.
  let atlas;
  if(typeof Image!=="undefined"){
    atlas=new Image();
    atlas.decoding="async";
    atlas.fetchPriority="low";
    atlas.src="pyro-v1.webp";
    atlas.decode?.().catch(()=>{}); // Embers and light still work if offline.
  }
  function jetPose(w,h,age,strength,side,rear){
    const start=rear?.055:0;
    const u=Math.max(0,age-start);
    const rise=1-(1-clamp(u/.235))**2;
    const span=Math.min(w*.176,h*.30)*(rear?.66:1);
    const scale=rise*(.75+.25*strength)*(.96+.04*Math.sin(19*u+side));
    return {
      x:w*(rear?.09:.040), y:h*(rear?.53:.72),
      lean:w*(rear?.049:w>h*1.45?.037:.087)*scale, tall:h*(rear?.485:.68)*scale,
      span, radius:span*.105,
      frame:Math.min(39,Math.floor(u*30)+(side>0?5:0)+(rear?2:0))
    };
  }
  function glow(c,x,y,rx,ry,center,edge){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const light=c.createRadialGradient(0,0,0,0,0,1);
    light.addColorStop(0,center);light.addColorStop(.43,edge);light.addColorStop(1,"#ff540000");
    c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore();
  }
  function emitter(c,r){
    const metal=c.createLinearGradient(-r,0,r,0);
    for(const [pos,tint] of [[0,"#170e2a"],[.18,"#8e728a"],[.35,"#fff0c8"],[.52,"#7a5060"],[.8,"#36253e"],[1,"#ffb251"]])
      metal.addColorStop(pos,tint);
    c.fillStyle=metal;c.fillRect(-r,0,2*r,r*1.15);
    c.fillStyle="#180f24";c.fillRect(-r,.75*r,2*r,r*.24);
    c.fillStyle="#ff9326";c.beginPath();c.ellipse(0,0,r,.42*r,0,0,Math.PI*2);c.fill();
    c.fillStyle="#ffffe0";c.beginPath();c.ellipse(0,0,r*.82,.27*r,0,0,Math.PI*2);c.fill();
  }
  function flame(c,w,h,time,at,strength) {
    if(!strength||!w||!h)return;
    const age=time-at;
    const ready=atlas?.complete&&atlas.naturalWidth===896&&atlas.naturalHeight===1600;
    for(const side of [-1,1]){
      c.save();
      if(side===1){c.translate(w,0);c.scale(-1,1);}
      // On shallow landscape boards the rear bank fills the wider wings.
      for(const rear of w>h*1.45?[true,false]:[false]){
        const {x,y,lean,tall,span,radius,frame}=jetPose(w,h,age,strength,side,rear);
        if(tall<1)continue;
        const alpha=strength*(rear?.85:1);
        c.save();c.translate(x,y);
        c.globalAlpha=alpha;
        emitter(c,radius);
        glow(c,0,0,span*.47,radius*2.5,"#fff8aa","#ff6b1090");
        c.transform(1,0,-lean/tall,1,0,0);
        // Counterlight against the lasers, fading from the fixture upwards.
        glow(c,0,-tall*.44,span*.61,tall*.64,"#490921ec","#640c0cac");
        if(ready){
          c.drawImage(atlas,(frame%8)*112,Math.floor(frame/8)*320,112,320,
            -span*.5,-tall,span,tall+1);
        }else{
          glow(c,0,-tall*.26,span*.26,tall*.55,"#ffffdf","#ff9a21");
        }
        c.globalCompositeOperation="lighter";
        c.globalAlpha=alpha*.55;
        glow(c,0,-tall*.15,span*.41,tall*.24,"#ffe877","#ff5e0f88");
        // Depth-varied sparks coast above the retreating core.
        c.lineCap="round";
        for(let j=0;j<21;j++){
          const p=beatFrac(age*(1.1+.12*(j%5))+j*.618+side*.23);
          const z=.4+.6*beatFrac(j*.77);
          const d=span*(.12+.32*p)*Math.sin(41*j+side+p),dy=-p*tall;
          c.globalAlpha=alpha*clamp((1-p)*4)*z;
          c.strokeStyle=j%3?"#ff982e":"#fff1a9";c.lineWidth=z*1.8;
          c.beginPath();c.moveTo(d,dy);c.lineTo(d*.96,dy+z*tall*.036);c.stroke();
        }
        c.restore();
      }
      c.restore();
    }
  }
  function wheelContact(zone,t,pressed){
    return !!zone&&t>=zone.start&&t<zone.end&&pressed.has(0);
  }
  // Draw after the opaque spin ribbon. Long-lived contact, not a one-shot
  // scratch flash. Confine the hot footprint to the turntable's own lane.
  function wheelLight(c,width,h,pulse,reduced){
    const p=reduced?0:clamp(pulse);
    const depth=Math.min(width*.84,h*.24);
    c.save();
    c.translate(width*.5,h);
    const pool=c.createLinearGradient(0,0,0,-depth);
    pool.addColorStop(0,"#fffede");pool.addColorStop(.09,"#fff528");
    pool.addColorStop(.31,"#ffb600db");pool.addColorStop(1,"#ff9c0000");
    c.fillStyle=pool;c.fillRect(2-width*.5,-depth,width-4,depth);
    c.globalCompositeOperation="lighter";
    glow(c,0,-3,width*.54,depth*(.6+.25*p),"#ffffc5","#ffd11cbb");
    c.fillStyle="#fffa95";c.fillRect(1-width*.5,-4,width-2,4);
    if(p>0){
      c.globalAlpha=p;c.lineWidth=1.5;c.strokeStyle="#fff8a4";
      c.beginPath();
      for(let j=-3;j<=3;j++){
        c.moveTo(j*width*.10,-3);
        c.lineTo(j*width*.145,-depth*(.6+.26*Math.cos(j*7.93))*(1.2-.65*p));
      }
      c.stroke();
    }
    c.restore();
  }
  return {mirror,climax,burst,flameSchedule,flameCue,spots,banks,sphere,reflect,flame,jetPose,wheelContact,wheelLight};
})();
if(typeof module!=="undefined")module.exports=G12Festival;
