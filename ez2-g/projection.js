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
// Lane borders follow the real pad borders, whose ratios differ between
// portrait and landscape. Without a measured layout the landscape ratio is used.
let _laneEdges = null;
function setLaneEdges(bounds, area) {
  const next = area && area.width > 0 && bounds.length === 7
    ? [0, ...bounds.slice(1).map(([left], i) => (left + bounds[i][1]) / 2 - area.left), area.width] : null;
  _laneEdges = next && next.every((x, i) => !i || x > next[i - 1]) ? next : null;
}
// Pre-rendered judgment words, combo numbers and hold labels. Canvas text is
// stroked and filled once per unique string/size instead of every frame.
const _textSprites = new Map();
const _labelSprites = new Map();
// Wing sprites are packed per tier and capped; note faces use a normalized gradient
// cache so the trapezoid, shine and band keep their original on-screen size.
const _wingSprites = new Map();
const _wingUpRamps = new Map();
const _noteGrads = new WeakMap();
const NOTE_GRAD_MAX = 32;
const WING_CACHE_MAX = 4;
const WING_MAX_PX = 1500000;
let _measureCtx = null;
let _wingSizeKey = "";
let _wingCtx = null;
function clearWingCache() {
  for (const s of _wingSprites.values()) { s.cv.width = 0; s.cv.height = 0; }
  _wingSprites.clear();
  _wingUpRamps.clear();
}
function getWingSprite(w, h, pxScale, ink, row, scale) {
  let sp = _wingSprites.get(ink);
  if (sp) return sp;
  const tiers = [];
  let maxRight = 0;
  for (let i = 0; i < 5; i++) {
    const z = 1 - i * 0.205;
    const y = row(z) + h * 0.035;
    const x = w * 0.5 * (1 - scale(z));
    const r = Math.max(2.5, w * 0.014 * scale(z));
    const reach = h * (0.15 + 0.16 * scale(z));
    const yTop = Math.max(0, Math.floor(y - r - 1));
    const yBot = Math.min(h, Math.ceil(y + reach + 1));
    const boxH = Math.max(0, yBot - yTop);
    const right = Math.max(x * 0.875 + r, x * 0.875 + r * 2 - x * 0.35);
    if (right > maxRight) maxRight = right;
    tiers.push({ i, z, y, x, r, reach, yTop, yBot, boxH, sy: 0, shPx: 0, packY: 0 });
  }
  const PAD = 2;
  const sprW = Math.max(1, Math.ceil(maxRight + 2));
  const sumH = Math.max(1, tiers.reduce((acc, t) => acc + (t.boxH > 0 ? t.boxH + PAD : 0), 0));
  const rawPx = sprW * sumH * pxScale * pxScale;
  const s = rawPx > WING_MAX_PX
    ? Math.max(0.5, pxScale * Math.sqrt(WING_MAX_PX / rawPx))
    : pxScale;
  const cw = Math.max(1, Math.ceil(sprW * s));
  const padPx = Math.ceil(PAD * s);
  let curPy = 0;
  for (const t of tiers) {
    if (t.boxH <= 0) continue;
    t.sy = curPy;
    t.shPx = Math.max(1, Math.ceil(t.boxH * s));
    t.packY = t.sy / s;
    curPy += t.shPx + padPx;
  }
  const ch = Math.max(1, curPy);
  const cv = document.createElement("canvas");
  cv.width = cw;
  cv.height = ch;
  const c = cv.getContext("2d");
  c.setTransform(s, 0, 0, s, 0, 0);
  for (const t of tiers) {
    if (t.boxH <= 0) continue;
    const ly = t.y - t.yTop + t.packY;
    c.save();
    c.beginPath();
    c.rect(0, t.packY, sprW, t.shPx / s);
    c.clip();
    const downRamp = c.createLinearGradient(0, ly, 0, ly + t.reach);
    downRamp.addColorStop(0, ink + "5a");
    downRamp.addColorStop(1, ink + "00");
    for (let j = 0; j < 4; j++) {
      const lamp = t.x * (j + 0.5) / 4;
      c.fillStyle = downRamp;
      c.beginPath();
      c.moveTo(lamp - t.r, ly);
      c.lineTo(lamp + t.r, ly);
      c.lineTo(lamp + t.r * 2 - t.x * 0.35, ly + t.reach);
      c.lineTo(lamp - t.r * 2 - t.x * 0.35, ly + t.reach);
      c.closePath();
      c.fill();
      c.fillStyle = ink;
      c.beginPath();
      c.ellipse(lamp, ly, t.r, t.r * 0.68, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#fff";
      c.fillRect(lamp - t.r * 0.55, ly - t.r * 0.25, t.r * 1.1, t.r * 0.48);
    }
    c.restore();
  }
  if (_wingSprites.size >= WING_CACHE_MAX) {
    const oldKey = _wingSprites.keys().next().value;
    const old = _wingSprites.get(oldKey);
    if (old) {
      old.cv.width = 0;
      old.cv.height = 0;
    }
    _wingSprites.delete(oldKey);
  }
  sp = { cv, cw, s, tiers };
  _wingSprites.set(ink, sp);
  return sp;
}
function getWingUpRamps(g, ink, tiers) {
  let arr = _wingUpRamps.get(ink);
  if (!arr) {
    if (_wingUpRamps.size >= WING_CACHE_MAX) {
      _wingUpRamps.delete(_wingUpRamps.keys().next().value);
    }
    arr = tiers.map((t) => {
      const gr = g.createLinearGradient(0, t.y, 0, t.y - t.reach);
      gr.addColorStop(0, ink + "73");
      gr.addColorStop(1, ink + "00");
      return gr;
    });
    _wingUpRamps.set(ink, arr);
  }
  return arr;
}
function noteFaceGrad(ctx, color) {
  let map = _noteGrads.get(ctx);
  if (!map) {
    map = new Map();
    _noteGrads.set(ctx, map);
  }
  let gr = map.get(color);
  if (!gr) {
    if (map.size >= NOTE_GRAD_MAX) map.clear();
    gr = ctx.createLinearGradient(0, 0, 0, 1);
    gr.addColorStop(0, color);
    gr.addColorStop(1, "#fff");
    map.set(color, gr);
  }
  return gr;
}
function labelSprite(text, fontPx, scale) {
  const qFontPx = Math.max(0.5, Math.round(fontPx * 2) / 2);
  const key = text + "|" + qFontPx.toFixed(1) + "|" + scale.toFixed(2);
  let sp = _labelSprites.get(key);
  if (sp) return sp;
  if (!_measureCtx) { const c = document.createElement("canvas"); _measureCtx = c.getContext("2d"); }
  const font = "900 " + qFontPx + "px Noto Sans CJK KR, sans-serif";
  _measureCtx.font = font;
  const w0 = Math.ceil(_measureCtx.measureText(text).width) + 4, h0 = Math.ceil(qFontPx * 1.3) + 2;
  const cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.ceil(w0 * scale)); cv.height = Math.max(1, Math.ceil(h0 * scale));
  const c = cv.getContext("2d");
  c.setTransform(scale, 0, 0, scale, 0, 0);
  c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#452145";
  c.fillText(text, w0 / 2, h0 / 2);
  sp = { cv, w: w0, h: h0 };
  if (_labelSprites.size >= 60) _labelSprites.delete(_labelSprites.keys().next().value);
  _labelSprites.set(key, sp);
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
  // Keep a bounded working set even during long streaks.
  if (_textSprites.size >= 128) _textSprites.delete(_textSprites.keys().next().value);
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
  const edge = i => i === 0 ? 0 : i === lanes ? w : _laneEdges ? _laneEdges[i] : (i + .55) * cell;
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
  const scene = stageCue(song, musicTime, reduced);
  const comboState=run.stats(), holding=holds!==0;
  const holdPop=holding?Math.max(0,...holdPulses):0;
  const lookNow = comboLook(comboState.combo);
  const energy = scene.level * (1 + lookNow.tier*.13);
  const beat = reduced ? .35 : pulse**3;
  g.fillStyle = grad(0,h,scene.sky,"#05081a");
  g.fillRect(0,0,w,h);
  const quietWings = typeof sceneryWings === "function" && sceneryWings(g,w,h,song,musicTime,reduced,scene);
  if (!quietWings) {
    const sizeKey = `${w}x${h}|${pxScale.toFixed(2)}|${row(1).toFixed(1)}|${scale(1).toFixed(3)}`;
    if (_wingSizeKey !== sizeKey || _wingCtx !== g) {
      clearWingCache();
      _wingSizeKey = sizeKey;
      _wingCtx = g;
    }
    for (const sign of [-1,1]) {
      const rim = sign < 0 ? 0 : w;
      const ink = sign < 0 ? scene.left : scene.right;
      const X = (d,z) => px(rim + sign*d*w,z);
      const wing = getWingSprite(w, h, pxScale, ink, row, scale);
      const upRamps = getWingUpRamps(g, ink, wing.tiers);
      const alpha = Math.min(1, energy * (0.55 + 0.34 * beat) + 0.08);
      g.save();
      g.translate(sign<0 ? 0 : w,0);
      g.scale(-sign,1);
      for (let i=0;i<5;i++) {
        const t = wing.tiers[i];
        g.fillStyle="#060c21"; g.fillRect(0,t.y,t.x,t.r*1.7);
        g.fillStyle="#526089"; g.fillRect(0,t.y,t.x,1);
        g.globalAlpha=alpha;
        if (t.y > 0 && t.y - t.reach < h) {
          const shift = w * 0.08 * (reduced ? 0 : Math.sin(musicTime * 0.95 + i * 0.6));
          const topY = t.y - t.reach;
          g.fillStyle = upRamps[i];
          g.beginPath();
          for (let j=0;j<4;j++) {
            const lamp = t.x * (j + 0.5) / 4;
            g.moveTo(lamp - t.r * 0.45, t.y);
            g.lineTo(lamp + t.r * 0.45, t.y);
            g.lineTo(lamp + shift + t.r * 4, topY);
            g.lineTo(lamp + shift - t.r * 4, topY);
            g.closePath();
          }
          g.fill();
        }
        if (t.boxH > 0) {
          g.drawImage(wing.cv, 0, t.sy, wing.cw, t.shPx, 0, t.yTop, wing.cw / wing.s, t.shPx / wing.s);
        }
        g.globalAlpha = 1;
      }
      g.restore();
      for (let j=0;j<3;j++)
        strip(rim+sign*w*(.055+.08*j),rim+sign*w*(.058+.08*j),0,1,ink+"54");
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
      // All 25 label candidates see the same projected notes at this hit.
      const projected=[];
      const samples=[[0,100],[.09,9],[.18,2],[.29,.48]];
      for(let i=run.first;i<end;i++){
        const n=run.notes[i];
        if(n.state==="done")continue;
        const z=(n.time-t)/travel;
        projected.push({
          left:px(edge(n.lane),z),right:px(edge(n.lane+1),z),
          tail:row(z+(n.duration||0)/travel)-size,
          heads:samples.map(([dt])=>row(z-dt/travel))
        });
      }
      for(const dx of [0,-.1,.1,-.17,.17])for(const dy of [.43,.36,.5,.29,.57]){
        const x=w*(.5+dx),y=h*dy;
        let cost=Math.abs(dy-.43)*6+Math.abs(dx)*6;
        for(const {left,right,tail,heads} of projected){
          if(cost>=best)break; // Remaining penalties are nonnegative.
          for(const [half,top,bottom] of blocks){
            if(left>x+half||right<x-half||tail>y+unit*bottom)continue;
            for(let j=0;j<samples.length;j++){
              if(heads[j]>y+unit*top){cost+=samples[j][1];break}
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
      inset = height * 0.16,
      noteW = r - x;
    g.fillStyle = "#020411a0";
    g.fillRect(x + 2, y - rise * 0.5, noteW, rise * 1.3);
    g.fillStyle = side;
    g.fillRect(x, y - rise, noteW, rise);
    if (back > 0) {
      g.save();
      g.translate(x, y - height);
      g.scale(1, back);
      g.fillStyle = noteFaceGrad(g, color);
      g.beginPath();
      g.moveTo(0, 1);
      g.lineTo(inset, 0);
      g.lineTo(noteW - inset, 0);
      g.lineTo(noteW, 1);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.fillStyle = "#ffffffd6";
    g.fillRect(x, y - rise - 1, noteW, 2 * k);
    if (l > 0 && l < 6 && !n.duration) {
      g.fillStyle = l % 2 ? "#e12768" : "#1545ce";
      g.fillRect(x + noteW * 0.19, y - height * 0.81, noteW * 0.62, height * 0.24);
    }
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
