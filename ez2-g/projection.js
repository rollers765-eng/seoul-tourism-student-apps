"use strict";
// Only the renderer knows about perspective. z=0 is the pad edge and z=1 is the far end.
// Camera projection x=fX/(f+z), y=Y/(1+z/f), with a vertical shift to fill the canvas.
function beatFrame(song, time, lookAhead = 0) {
  const grid = song.beatMarkers;
  const interval = 60 / song.bpm;
  if (!grid?.length) {
    const phase = (time - song.offset) / interval;
    const marks = [];
    for (let i = Math.ceil(phase); i <= phase + lookAhead / interval; i++)
      marks.push([(i - phase) * interval, i % 4 === 0]);
    return { phase, marks };
  }
  let lo = 0, hi = grid.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (grid[mid][0] < time) lo = mid + 1;
    else hi = mid;
  }
  const next = grid[lo]?.[0];
  const previous = grid[lo - 1]?.[0];
  const phase = next === undefined ? (time - previous) / interval :
    previous === undefined ? (time - next) / interval : (time - previous) / (next - previous);
  const marks = [];
  for (let i = lo; i < grid.length && grid[i][0] <= time + lookAhead; i++)
    marks.push([grid[i][0] - time, grid[i][1] === 1]);
  return { phase, marks, beat: lo-1+phase };
}
// Follow the measured audio grid; low musical frequencies boost true kick accents.
function drumRimPulse(song,time,beat,bass,reduced){
  if(reduced||time<0)return reduced?.24:0;
  const f=beat.phase-Math.floor(beat.phase);
  return Math.min(1,Math.exp(-9*f)*(.58+.42*bass)+.16*bass);
}
// Section times come from the approved song, independently of input calibration.
function stageCue(song,t,reduced) {
  let cue;
  for (const line of song.lyrics || []) {
    if (line.t > t) break;
    if (line.section) cue = line;
  }
  const section = cue?.section || "Intro";
  const chorus = /^(chorus|final chorus|후렴|마지막 후렴)$/i.test(section);
  const outro = section==="Outro" || section==="아웃트로";
  const rise = section==="Pre-Chorus";
  const level = reduced ? .72 : chorus ? 1 : outro ? Math.max(.08,1-(t-cue.t)/12)
    : rise ? .52+Math.min(.43,(t-cue.t)*.08) : section==="Intro" ? Math.min(.85,Math.max(.04,t/3)) : .44;
  const sweep = !chorus||reduced ? 0 : Math.min(.68,(t-cue.t)*.44);
  const id=song.baseId||song.id;
  const palette = id==="bell" ? ["#71ffbc","#86aaff"] : id==="gate" ? ["#ff9aba","#a5cdff"]
    : chorus ? ["#ffc263","#62ffef"] : outro ? ["#ffa18d","#f8a1dc"] : ["#bc93ff","#69cfff"];
  return {chorus,level,sweep,left:palette[0],right:palette[1],sky:chorus?"#632656":outro?"#48203c":"#171740"};
}
const comboLooks = [
  { tier: 0, tint: "#64dce8", perfect: "#fff18f", sparks: 0, life: .32 },
  { tier: 1, tint: "#68f6e3", perfect: "#fff18f", sparks: 5, life: .36 },
  { tier: 2, tint: "#b9a2ff", perfect: "#eadcff", sparks: 8, life: .39 },
  { tier: 3, tint: "#ffb844", perfect: "#ffef9c", sparks: 11, life: .43 },
  { tier: 4, tint: "#ffa4ff", perfect: "#fff1b3", sparks: 14, life: .46 },
];
function comboLook(combo) {
  return comboLooks[combo >= 100 ? 4 : combo >= 50 ? 3 : combo >= 25 ? 2 : combo >= 10 ? 1 : 0];
}
// Static gradients (same endpoints/colors every frame at a given board size) are
// created once per resize instead of thousands of times per second.
const _staticGrads = new Map();
let _gradDims = "";
let _cueSong = null, _cueIndex = -2, _cueResult = null;
function stageCueCached(song, t, reduced) {
  const lines = song.lyrics || [];
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].t > t) break;
    if (lines[i].section) idx = i;
  }
  if (song === _cueSong && idx === _cueIndex && _cueResult && reduced === _cueResult.reduced) return _cueResult;
  const r = stageCue(song, t, reduced);
  _cueSong = song; _cueIndex = idx; _cueResult = Object.assign(r, { reduced });
  return r;
}
// Pre-rendered judgment words, combo numbers and hold labels. Canvas text is
// stroked and filled once per unique string/size instead of every frame.
const _textSprites = new Map();
const _labelSprites = new Map();
const _wingSprites = new Map();
const _noteSprites = new Map();
function labelSprite(text, fontPx, scale) {
  const key = text + "|" + fontPx.toFixed(1) + "|" + scale.toFixed(2);
  let sp = _labelSprites.get(key);
  if (sp) return sp;
  if (!_measureCtx) { const c = document.createElement("canvas"); _measureCtx = c.getContext("2d"); }
  const font = "900 " + fontPx + "px Noto Sans CJK KR, sans-serif";
  _measureCtx.font = font;
  const w0 = Math.ceil(_measureCtx.measureText(text).width) + 4, h0 = Math.ceil(fontPx * 1.3) + 2;
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w0 * scale)); cv.height = Math.max(1, Math.ceil(h0 * scale));
  const c = cv.getContext("2d");
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#452145";
  c.fillText(text, w0 / 2, h0 / 2);
  sp = { cv, w: w0, h: h0 };
  if (_labelSprites.size > 60) _labelSprites.clear();
  _labelSprites.set(key, sp);
  return sp;
}
let _measureCtx = null;
function noteSprite(color, band, scale) {
  const key = color + "|" + (band || "") + "|" + scale.toFixed(2);
  let sp = _noteSprites.get(key);
  if (sp) return sp;
  // Face shape: bottom edge 96 wide, top inset by 22 (matches inset/back ≈ .232).
  const W = 96, H = 68, inset = 22;
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(W * scale)); cv.height = Math.max(1, Math.ceil(H * scale));
  const c = cv.getContext("2d");
  c.setTransform(scale, 0, 0, scale, 0, 0);
  const fill = c.createLinearGradient(0, 0, 0, H);
  fill.addColorStop(0, color); fill.addColorStop(1, "#fff");
  c.fillStyle = fill;
  c.beginPath(); c.moveTo(0, H); c.lineTo(inset, 0); c.lineTo(W - inset, 0); c.lineTo(W, H); c.closePath(); c.fill();
  c.fillStyle = "#ffffffd6"; c.fillRect(0, H - 2.5, W, 3);
  if (band) { c.fillStyle = band; c.fillRect(W * .19, H * .275, W * .62, H * .24); }
  sp = { cv, w: W, h: H };
  if (_noteSprites.size > 40) _noteSprites.clear();
  _noteSprites.set(key, sp);
  return sp;
}
function textSprite(text, unit, size, ink, maxWidth, scale) {
  const fontSize = unit * size, lw = Math.max(3, unit * .17);
  const key = text + "|" + fontSize.toFixed(1) + "|" + lw.toFixed(1) + "|" + ink + "|" + maxWidth.toFixed(1) + "|" + scale.toFixed(2);
  let sp = _textSprites.get(key);
  if (sp) return sp;
  if (!_measureCtx) { const c = document.createElement("canvas"); _measureCtx = c.getContext("2d"); }
  const font = "italic 1000 " + fontSize + "px Arial, sans-serif";
  _measureCtx.font = font;
  const natural = _measureCtx.measureText(text).width;
  const squeeze = natural > maxWidth ? maxWidth / natural : 1;
  const drawW = natural * squeeze;
  const pad = lw / 2 + 2;
  const cssW = Math.ceil(drawW + pad * 2), cssH = Math.ceil(fontSize * 1.28 + pad * 2);
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(cssW * scale)); cv.height = Math.max(1, Math.ceil(cssH * scale));
  const c = cv.getContext("2d");
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.font = font; c.textAlign = "center"; c.textBaseline = "middle";
  c.lineJoin = "round"; c.strokeStyle = "#100d2e"; c.lineWidth = lw;
  c.translate(cssW / 2, cssH / 2); c.scale(squeeze, 1);
  c.strokeText(text, 0, 0); c.fillStyle = ink; c.fillText(text, 0, 0);
  sp = { cv, w: cssW, h: cssH };
  if (_textSprites.size > 900) _textSprites.clear();
  _textSprites.set(key, sp);
  return sp;
}
function paint(t, run, song, w, h, g, pressed, speed, hits, reduced, musicTime=t, bass=0, holds=0, holdPulses=[], wheelPulse=0) {
  if (!h || !w) return;
  const travel = 3.3 / speed,
    focal = w < 550 ? .91 : .82,
    horizon = focal / (1 + focal);
  const scale = (z) => focal / (focal + Math.max(0, z));
  // Leave a visible full block at entry. At z=0 the bottom is still exactly h.
  const size = Math.max(14,Math.min(22,h*.044, w*.048));
  const thickness = k => size*(.58+.42*k);
  const entry = thickness(horizon)+1;
  const row = z => entry+(h-entry)*(scale(z)-horizon)/(1-horizon);
  const px = (x, z) => w * 0.5 + (x - w * 0.5) * scale(z);
  const lanes = 7; // Same physical deck for every chart; only some charts have pedal notes.
  const cell = w / 7.75;
  const edge = i => i === 0 ? 0 : i === lanes ? w : (i + .55) * cell;
  const { phase, marks } = beatFrame(song, t, travel),
    pulse = reduced ? .5 : 1 - (phase - Math.floor(phase));
  const dims = w + "x" + h + ":" + g.canvas.width + "x" + g.canvas.height;
  if (dims !== _gradDims) { _gradDims = dims; _staticGrads.clear(); _textSprites.clear(); }
  const pxScale = Math.max(1, Math.min(2, Math.abs(g.getTransform().a) || 1));

  function poly(color, ...a) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
    g.closePath();
    g.fill();
  }
  function strip(a, b, near, far, color) {
    poly(
      color,
      px(a, near),
      row(near),
      px(a, far),
      row(far),
      px(b, far),
      row(far),
      px(b, near),
      row(near),
    );
  }
  // Add a strip to the current path without filling (used for batching).
  function stripPath(a, b, near, far) {
    g.moveTo(px(a, near), row(near));
    g.lineTo(px(a, far), row(far));
    g.lineTo(px(b, far), row(far));
    g.lineTo(px(b, near), row(near));
    g.closePath();
  }
  function grad(y1, y2, a, b) {
    const key = y1.toFixed(1) + "|" + y2.toFixed(1) + "|" + a + "|" + b;
    let v = _staticGrads.get(key);
    if (!v) {
      v = g.createLinearGradient(0, y1, 0, y2);
      v.addColorStop(0, a);
      v.addColorStop(1, b);
      _staticGrads.set(key, v);
    }
    return v;
  }
  function gradNow(y1, y2, a, b) {
    const v = g.createLinearGradient(0, y1, 0, y2);
    v.addColorStop(0, a);
    v.addColorStop(1, b);
    return v;
  }
  g.clearRect(0, 0, w, h);
  // The two wings share the lane projection. Draw far hardware first.
  const scene = stageCueCached(song, musicTime, reduced);
  const comboState=run.stats(), holding=holds!==0;
  const holdPop=holding?Math.max(0,...holdPulses):0;
  const lookNow = comboLook(comboState.combo);
  const energy = scene.level * (1 + lookNow.tier*.13);
  const beat = reduced ? .35 : pulse**3;
  g.fillStyle = grad(0,h,scene.sky,"#05081a");
  g.fillRect(0,0,w,h);
  const quietWings = typeof sceneryWings === "function" && sceneryWings(g,w,h,song,musicTime,reduced,scene);
  if (!quietWings) for (const sign of [-1,1]) {
    const rim = sign < 0 ? 0 : w;
    const ink = sign < 0 ? scene.left : scene.right;
    const X = (d,z) => px(rim + sign*d*w,z);
    // The glowing lamp rig is baked once per board size and palette; each frame
    // blends two sprites with the beat-scaled alpha instead of 40+ fills.
    const wingKey = w + "x" + h + "|" + pxScale.toFixed(2) + "|" + ink;
    let wing = _wingSprites.get(wingKey);
    if (!wing) {
      if (_wingSprites.size > 12) _wingSprites.clear();
      const xMax = w*.5*(1-scale(1));
      const rMax = Math.max(2.5, w*.014*scale(1));
      const sprW = Math.ceil(xMax + w*.08 + rMax*4 + 6);
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.ceil(sprW*pxScale)); cv.height = Math.max(1, Math.ceil(h*pxScale));
      const b = cv.getContext("2d");
      b.setTransform(pxScale,0,0,pxScale,0,0);
      for (let i=0;i<5;i++) {
        const z=1-i*.205;
        const y=row(z)+h*.035, x=w*.5*(1-scale(z));
        const r=Math.max(2.5,w*.014*scale(z));
        const reach=h*(.15+.16*scale(z));
        const upRamp=b.createLinearGradient(0,y,0,y-reach);
        upRamp.addColorStop(0,ink+"73");upRamp.addColorStop(1,ink+"00");
        const downRamp=b.createLinearGradient(0,y,0,y+reach);
        downRamp.addColorStop(0,ink+"5a");downRamp.addColorStop(1,ink+"00");
        b.fillStyle=upRamp; b.beginPath();
        for (let j=0;j<4;j++) {
          const lamp=x*(j+.5)/4;
          b.moveTo(lamp-r*.45,y);b.lineTo(lamp+r*.45,y);
          b.lineTo(lamp+r*4,y-reach);b.lineTo(lamp-r*4,y-reach);b.closePath();
        }
        b.fill();
        b.fillStyle=downRamp; b.beginPath();
        for (let j=0;j<4;j++) {
          const lamp=x*(j+.5)/4;
          b.moveTo(lamp-r,y);b.lineTo(lamp+r,y);
          b.lineTo(lamp+r*2-x*.35,y+reach);b.lineTo(lamp-r*2-x*.35,y+reach);b.closePath();
        }
        b.fill();
        b.fillStyle=ink; b.beginPath();
        for (let j=0;j<4;j++) { const lamp=x*(j+.5)/4; b.moveTo(lamp+r,y);b.ellipse(lamp,y,r,r*.68,0,0,Math.PI*2); }
        b.fill();
        b.fillStyle="#fff"; b.beginPath();
        for (let j=0;j<4;j++) { const lamp=x*(j+.5)/4; b.rect(lamp-r*.55,y-r*.25,r*1.1,r*.48); }
        b.fill();
      }
      wing = { cv, w: sprW, h };
      _wingSprites.set(wingKey, wing);
    }
    g.save();
    g.translate(sign<0 ? 0 : w,0);
    g.scale(-sign,1);
    // Static tier bars (opaque, unaffected by the lamp alpha).
    for (let i=0;i<5;i++) {
      const z=1-i*.205;
      const y=row(z)+h*.035, x=w*.5*(1-scale(z));
      const r=Math.max(2.5,w*.014*scale(z));
      g.fillStyle="#060c21"; g.fillRect(0,y,x,r*1.7);
      g.fillStyle="#526089"; g.fillRect(0,y,x,1);
    }
    g.globalAlpha=Math.min(1,energy*(.55+.34*beat)+.08);
    g.drawImage(wing.cv,0,0,wing.w,wing.h);
    g.globalAlpha=1;
    g.restore();
    if(scene.chorus){
      g.save();
      for(let j=0;j<3;j++){
        const z=.96-((scene.sweep+j*.3)%1)*.88;
        const y=row(z), x=X(.042,z);
        g.strokeStyle=ink;
        g.globalAlpha=.24+.46*(1-j/3);
        g.lineWidth=2+scale(z)*4;
        g.beginPath();g.ellipse(x,y,w*.36*scale(z),h*.22*scale(z),0,0,Math.PI*2);g.stroke();
        g.strokeStyle="#fff";g.lineWidth=1;g.stroke();
      }
      g.restore();
    }
  }

  const musicBeat = beatFrame(song,musicTime);
  const rimDrum=drumRimPulse(song,musicTime,musicBeat,bass,reduced);
  const show=lighting.draw(g,w,h,run,musicTime,musicBeat.beat ?? musicBeat.phase,scene,reduced,song,rimDrum);
  const {heat,gold}=show;
  g.fillStyle="#100f2c";
  g.fillRect(px(0,1),0,w*horizon,entry+1);
  // Reflectors down both sides of the stage.
  for (let i = 0; i <= lanes; i++) {
    const x = edge(i);
    if (i < lanes) {
      const tint = i === 0 ? "#59283b" : i === 6 ? "#482337" : i % 2 ? "#222144" : "#0f354d";
      strip(x, edge(i + 1), 0, 1, grad(0, h, "#100f2c", tint));
    }
  }
  // Lane separators: two colours, each drawn as one batched path.
  for (const sep of ["#ffa96799", "#b9d7fe55"]) {
    g.fillStyle = sep; g.beginPath();
    for (let i = 0; i <= lanes; i++) {
      if ((i === 1 ? "#ffa96799" : "#b9d7fe55") !== sep) continue;
      const x = edge(i); stripPath(x - 1.2, x + 1.2, 0, 1);
    }
    g.fill();
  }
  for (const x of [0, w]) {
    const side = x === 0 ? -1 : 1;
    const ink=side<0 ? scene.left : scene.right;
    strip(x,x+side*22,0,1,grad(0,h,"#525885","#0c112a"));
    strip(x-3,x+3,0,1,ink);
    g.globalAlpha=.11+.56*rimDrum;
    strip(x-1.3,x+1.3,0,1,"#fff9eb");
    strip(x,x-side*(7+5*rimDrum),0,1,ink);
    g.globalAlpha=1;
    if(heat){
      g.save();
      g.globalAlpha=heat;
      strip(x-side*2,x+side*5,0,1,gold);
      strip(x+side*5,x+side*20,0,1,gold+"50");
      strip(x,x+side*1.5,0,1,"#fff7cd");
      g.restore();
    }
    strip(x,x-side*20,0,1,grad(0,h,ink+"04",ink+"33"));
    strip(x+side*8,x+side*10,0,1,"#fff8");
    strip(x + side * 13, x + side * 16, 0, 1, "#b7a4fd80");
    strip(x + side * 21, x + side * 54, 0, 1, "#c0a7ff0f");
    g.fillStyle = lookNow.tier ? lookNow.tint : ink+"aa";
    g.beginPath();
    for (let j = 0; j < 14; j++) {
      const z = (j + pulse) / 14;
      stripPath(x + side * 24, x + side * 49, z, z + 0.016);
    }
    g.fill();
  }
  for (const [dt, downbeat] of marks) {
    const z = dt / travel;
    g.fillStyle = downbeat ? "#fff6ce70" : "#d5e5ff33";
    g.fillRect(px(0, z), row(z), w * scale(z), downbeat ? 2 : 1);
  }
  for (let i = 0; i < lanes; i++) {
    const color = i === 0 ? "#ffb95d" : i === 6 ? "#ff9eab" : i % 2 ? "#ffb3ce" : "#54c5ff";
    const sustaining=(holds&(1<<i))!==0;
    if(sustaining) {
      // Keep colored light on both exposed sides, even under the opaque hold tail.
      const flash=reduced?0:holdPulses[i]||0;
      const left=edge(i)+1,right=edge(i+1)-1,mid=(left+right)*.5,span=right-left;
      const reach=.67+flash*.17;
      const glow=gradNow(row(reach),h,color+"00",color+"e8");
      const rail=gradNow(row(reach),h,color+"00","#fff9eb");
      strip(left,right,0,reach,glow);
      strip(left,left+span*(.08+.05*flash),0,reach,rail);
      strip(right-span*(.08+.05*flash),right,0,reach,rail);
      strip(mid-span*.18,mid+span*.18,0,reach*.83,rail);
      if(flash>.05){
        g.globalAlpha=.9*flash;
        const z=flash*.26;
        for(const x of [left+span*.05,right-span*.05])
          strip(x-2-flash*2,x+2+flash*2,z,z+.045+flash*.04,"#fffaf0");
        g.globalAlpha=1;
      }
    }
    g.globalAlpha=sustaining?1:.55+rimDrum*.24;
    g.strokeStyle=sustaining?"#fff9ce":color;
    g.lineWidth=sustaining?3.5:2;
    g.strokeRect(edge(i) + 4, h - size, edge(i + 1) - edge(i) - 8, size);
    g.globalAlpha = 1;
  }
  lighting.track(g,w,h,show);
  drawKeyBeams(pressed,edge,h,reduced,strip,grad);
  drawImpacts(g,hits,t,edge,w,h,reduced,poly,gradNow,grad);
  if(wheelPulse>.01){
    const left=edge(0)+2,right=edge(1)-2, reach=.55+.18*wheelPulse;
    g.globalAlpha=(reduced?.25:.55)*wheelPulse;
    strip(left,right,0,reach,grad(row(reach),h,"#ffd37200","#ffd372"));
    g.globalAlpha=1;
  }
  G12MobileChart.draw(g,run.wheelZone,t,travel,edge,px,row,reduced);
  if(G12Festival.wheelContact(run.wheelZone,t,pressed))
    G12Festival.wheelLight(g,edge(1),h,wheelPulse,reduced);
  let end = run.first;
  while (end < run.notes.length && run.notes[end].time - t <= travel) end++;
  // Reserve a short reading window, then keep the label still until the next hit.
  // Notes, chord links and hold tails always paint last.
  const judge=document.getElementById("judge");
  const opacity=holding?1:Number(judge.style.opacity);
  if(opacity>0){
    const unit=Math.min(36,w*.062,h*.066);
    const word=holding?"누르셔":document.getElementById("judge-word").textContent;
    const combo=holding?comboState.combo+" COMBO":document.getElementById("judge-combo").textContent;
    const hold=holding?"":document.getElementById("judge-hold").textContent;
    const timingText=holding?"":document.getElementById("judge-timing").textContent;
    const timingMs=holding?NaN:Number(judge.dataset.timing);
    const label=paint.label;
    if(!label||label.run!==run||label.at!==lastGrade||label.holding!==holding||label.h!==h||label.w!==w){
      let best=Infinity,center;
      const halfWord=unit*Math.min(3.2,.38*word.length+.22);
      const blocks=[[halfWord,combo?-1.22:-.67,combo?.08:.67]];
      if(combo)blocks.push([unit*1.25,-.1,1.7]);
      if(hold)blocks.push([unit*2,-1.85,-.6]);
      if(timingText)blocks.push([unit*1.7,combo?1.55:.45,combo?2.3:1.2]);
      for(const dx of [0,-.1,.1,-.17,.17])for(const dy of [.43,.36,.5,.29,.57]){
        const x=w*(.5+dx),y=h*dy;
        let cost=Math.abs(dy-.43)*6+Math.abs(dx)*6;
        for(let i=run.first;i<end;i++){
          const n=run.notes[i];
          if(n.state==="done")continue;
          const z=(n.time-t)/travel;
          const left=px(edge(n.lane),z),right=px(edge(n.lane+1),z);
          const tail=row(z+(n.duration||0)/travel)-size;
          for(const [half,top,bottom] of blocks){
            if(left>x+half||right<x-half||tail>y+unit*bottom)continue;
            for(const [dt,penalty] of [[0,100],[.09,9],[.18,2],[.29,.48]]){
              if(row(z-dt/travel)>y+unit*top){cost+=penalty;break}
            }
          }
        }
        if(cost<best){best=cost;center={x,y}}
      }
      paint.label={run,at:lastGrade,holding,h,w,...center};
    }
    const {x,y}=paint.label;
    const colors={PERFECT:"#fff3a2",VERY_GOOD:"#7affeb",GOOD:"#9bd3ff",COOL:"#d9c3ff",BAD:"#ffbc86",MISS:"#ff859c"};
    const pop=reduced?1:holding?1+.12*holdPop:1+.095*Math.max(0,1-(t-lastGrade)/.14);
    g.save();g.translate(x,y);g.scale(pop,pop);
    g.globalAlpha=opacity;
    function print(text,offset,size,ink){
      const sp=textSprite(text,unit,size,ink,unit*6,pxScale);
      g.drawImage(sp.cv,-sp.w/2,unit*offset-sp.h/2,sp.w,sp.h);
    }
    print(word,combo?-.53:0,1,holding?"#fff3a2":colors[judge.dataset.grade]||"#ffffff");
    if(combo){
      print(combo.split(" ")[0],.52,holding?1.48:1.22,holding&&holdPop>.4?"#fff5b8":"#80fffa");
      print("COMBO",1.36,.46,"#ffb0da");
    }
    if(hold)print(hold,combo?-1.39:-.92,.5,"#ffffff");
    if(timingText&&Number.isFinite(timingMs)){
      // Early/Late 오차 바: 가운데가 정박, 마커가 ±135ms 범위에서 좌(빠름)/우(느림)로 이동
      const barY=unit*(combo?1.78:.68),half=unit*1.55,ink=timingMs<0?"#7dd3fc":"#fda4af";
      g.fillStyle="rgba(10,16,38,.72)";
      g.fillRect(-half,barY-unit*.07,half*2,unit*.14);
      g.fillStyle="rgba(255,255,255,.85)";
      g.fillRect(-1,barY-unit*.13,2,unit*.26);
      const mx=Math.max(-1,Math.min(1,timingMs/135))*half;
      g.fillStyle=ink;
      g.beginPath();g.arc(mx,barY,unit*.13,0,Math.PI*2);g.fill();
      print(timingText,combo?2.12:1.02,.42,ink);
    }
    g.restore();
  }
  // Show exact simultaneous taps without covering the next note.
  if (song.pedal) for (let i = run.first+1; i < end; i++) {
    const a = run.notes[i-1], b = run.notes[i];
    if (a.time !== b.time || a.state === "done" || b.state === "done") continue;
    const z = Math.max(0,(b.time-t)/travel), y = row(z)-thickness(scale(z))*.5;
    const mid = l => px((edge(l)+edge(l+1))/2,z);
    const x1 = mid(a.lane), x2 = mid(b.lane);
    g.fillStyle = "#f2c2ff75";
    g.fillRect(Math.min(x1,x2),y,Math.abs(x2-x1),Math.max(1,2*scale(z)));
  }
  for (let i = end - 1; i >= run.first; i--) {
    const n = run.notes[i];
    if (n.state === "done") continue;
    const l = n.lane,
      held = n.state === "held",
      glowing = held && (holds & (1 << l)) !== 0,
      z = Math.max(0, (n.time - t) / travel),
      k = scale(z);
    const a = edge(l) + 4,
      b = edge(l + 1) - 4;
    const y = row(z),
      x = px(a, z),
      r = px(b, z),
      height = thickness(k);
    const color = !l
      ? "#ffac55"
      : l === 6 ? "#ff8c9f"
      : n.duration
        ? "#ffdc54"
        : l % 2
          ? "#fff5ee"
          : "#36c4ff";
    const side = !l
      ? "#cb4732"
      : l === 6 ? "#9a3063"
      : n.duration
        ? "#cb7130"
        : l % 2
          ? "#c72867"
          : "#103ec6";
    if (n.duration) {
      const remaining=(n.time + n.duration - t) / travel;
      const tail = Math.min(1, Math.max(z, remaining));
      strip(
        a + 3,
        b - 3,
        z,
        tail,
        gradNow(
          row(tail),
          y,
          glowing ? "#64ffde" : "#be5d29",
          glowing ? "#fff" : "#ffcf48",
        ),
      );
      strip(a + 8, b - 8, z, tail, glowing ? "#ffffffe0" : "#fff6");
      strip(a + 10, b - 10, z, tail, glowing ? "#33dad466" : "#ffa43499");
      g.fillStyle = glowing ? "#fff" : "#fffad6";
      if(remaining<=1)g.fillRect(
        px(a, tail),
        row(tail),
        (b - a) * scale(tail),
        Math.max(3,7 * scale(tail)),
      );
    }
    const rise = height * 0.31,
      back = height * 0.69,
      inset = height * 0.16;
    g.fillStyle = "#020411a0";
    g.fillRect(x+2,y-rise*.5,r-x, rise*1.3);
    g.fillStyle = side;
    g.fillRect(x, y - rise, r - x, rise);
    const band = l>0 && l<6 && !n.duration ? (l%2 ? "#e12768" : "#1545ce") : null;
    const face = noteSprite(color, band, pxScale);
    g.drawImage(face.cv, x, y - height, r - x, back);
    if(glowing){
      g.fillStyle=grad(h-36,h,"#ffffff00","#ffefae85");
      g.fillRect(a,h-36,b-a,36);
    }
    if (!l || l === 6 || n.duration) {
      const text = l === 6 ? "P" : l ? "누르셔" : "↔";
      const sp = labelSprite(text, Math.max(8, height * 0.62), pxScale);
      const maxW = r - x - 2;
      let dw = sp.w, dh = sp.h;
      if (dw > maxW) { dh = dh * maxW / dw; dw = maxW; }
      g.drawImage(sp.cv, (x + r) / 2 - dw / 2, y - height * .54 - dh / 2, dw, dh);
    }
  }
}
