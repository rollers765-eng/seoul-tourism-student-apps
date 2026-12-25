/* showtime.js — 13번 DJ서광비트Gem 무대 쇼 (2026-12-24, 클로드 듀엣)
 *
 * FEVER가 켜졌을 때와 곡의 하이라이트(후렴) 구간에 노트 뒤쪽 무대를 꾸민다. 판정·점수·입력과는 무관하다.
 *  조명   spot(무빙라이트) · curtain(빛 기둥) · rays(회전 광선)
 *  레이저 fan(부채꼴) · cross(위아래 교차) · tunnel(빛 터널)
 *  입자   fountain(불꽃분수) · confetti(꽃가루) · fireworks(하늘 불꽃) · petals(꽃잎)
 *  조명·레이저·입자를 하나씩 골라 섞고, 마디 묶음이 바뀌거나 FEVER가 새로 켜질 때마다 다른 조합으로 넘어간다.
 *  FEVER 단계가 오르는 순간에는 따로 '여는 연출'(대포·불기둥·파문·불꽃·별비)이 돌아가며 나온다.
 *
 * 지키는 것
 *  - 노트 뒤 캔버스에만 그린다. 기어 자리, 특히 판정선 쪽은 한 번 더 옅게 한다.
 *  - 빛의 세기는 1초에 2.5번을 넘게 오르내리지 않고, 화면 전체를 번쩍이지 않는다(광과민 배려). 새빨간 넓은 빛은 쓰지 않는다.
 *  - 「움직임 줄이기」에서는 입자·레이저 없이 고정된 은은한 조명만 남긴다.
 *  - 프레임이 계속 늦어지면 입자 수와 빛줄기 수, 그리는 횟수를 줄인다.
 */
(function (root) {
  'use strict';

  /* 하이라이트 구간(음원 기준 초). 실제 음원에서 두 번 되풀이되는 후렴을 서로 맞대어 찾은 자리.
     first-train-a의 첫 구간만은 되풀이가 뚜렷하지 않아 화음 흐름으로 어림한 값이다. */
  var HIGHLIGHTS = {
    // Uploaded master: sustained high-energy segments, not inferred lyric cues.
    'chef-rap': [[42,63],[90,119]],
    // Energy peaks of the uploaded master; lyric alignment is not inferred.
    'dream-checkpoint': [[56,80],[152,185]],
    'first-greeting-b': [[36.4, 62], [88.7, 112.5]],
    'first-train-a': [[44.5, 74.6], [91.7, 121]],
    'first-travel': [[40.5, 63], [107.2, 129.7]],
    'one-kind-word-b': [[42, 56.2], [97.9, 122]],
    'smokefree-a': [[41, 65], [90.9, 117]],
    'today-cup-smile': [[47, 80], [99.7, 132.5]]
  };

  var LIGHTS = ['spot', 'curtain', 'rays'];
  var LASERS = ['fan', 'cross', 'tunnel'];
  var SPARKS = ['fountain', 'confetti', 'fireworks', 'petals'];
  var OPENERS = ['cannon', 'pillars', 'ripple', 'burst', 'starfall'];
  var PALETTES = [
    ['#38e8ff', '#b36bff', '#ff7de3'],
    ['#ffd166', '#ff9a5c', '#ff7de3'],
    ['#6df2a5', '#38e8ff', '#fff0a6'],
    ['#8fb4ff', '#c58bff', '#7dfff0'],
    ['#ffb86b', '#ffe98a', '#8ff4ff']
  ];
  /* 곡마다 배경 그림, 가사 색과 어울리는 조명 색(PALETTES 번호). 없는 곡은 다섯 가지를 차례로 쓴다. */
  var SONG_PALETTES = { 'first-greeting-b': [2, 4, 0], 'first-train-a': [1, 4, 3], 'one-kind-word-b': [3, 0, 1], 'smokefree-a': [2, 3, 0], 'today-cup-smile': [4, 1, 2], 'first-travel': [0, 4, 3], 'chef-rap': [1, 4, 0], 'dream-checkpoint': [3, 0, 1] };
  var PAPER = ['#ffd35a', '#49eeff', '#ff8de1', '#b98cff', '#8ff7b8', '#ffffff', '#ffb36b'];
  var MAX_PULSE_HZ = 2.5;
  var TAU = Math.PI * 2;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function hash(n) { var x = Math.sin(n * 91.345 + 7.13) * 43758.5453; return x - Math.floor(x); }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
  }

  /* 빛이 박자에 맞춰 숨 쉬는 정도(0~1). 빠른 곡은 두 박·네 박에 한 번으로 늦춰 1초 2.5번을 넘지 않는다. */
  function pulseStride(bpm) {
    var stride = 1; while (bpm / 60 / stride > MAX_PULSE_HZ) stride *= 2; return stride;
  }
  function pulseAt(t, bpm) {
    var stride = pulseStride(bpm), p = (t * bpm / 60 / stride) % 1; if (p < 0) p += 1;
    return 0.5 + 0.5 * Math.cos(p * TAU);
  }

  /* 하이라이트 세기(0~1): 들어올 때 0.6초, 나갈 때 1.2초에 걸쳐 바뀐다. */
  function highlightAt(songId, t) {
    var list = HIGHLIGHTS[songId], v = 0;
    if (!list) return 0;
    for (var i = 0; i < list.length; i++) {
      var a = list[i][0], b = list[i][1];
      if (t >= a && t < b + 1.2) v = Math.max(v, Math.min(smooth((t - a) / 0.6 + 0.25), 1 - smooth((t - b) / 1.2)));
    }
    return v;
  }

  /* 몇 번째 조합인지 → 조명·레이저·입자. 세 묶음의 길이가 달라 36번이 지나야 같은 조합이 돌아온다. */
  function program(songSeed, index, songId) {
    var n = songSeed + index, own = SONG_PALETTES[songId];
    return {
      light: LIGHTS[n % LIGHTS.length],
      laser: LASERS[(n + Math.floor(n / 3)) % LASERS.length],
      spark: SPARKS[n % SPARKS.length],
      palette: PALETTES[own ? own[index % own.length] : (n * 2 + 1) % PALETTES.length]
    };
  }
  function seedOf(id) { var h = 0; String(id || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 9973; }); return h; }

  function create(canvas, opts) {
    opts = opts || {};
    var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    var makeCanvas = opts.makeCanvas || function () { return document.createElement('canvas'); };
    var gearRect = opts.gearRect || function () { return null; };
    var song = null, clock = null, seed = 0, fever = 1, on = true, still = false, frozen = false;
    var parts = [], events = [], shift = 0, lastPhrase = -1, prog = null, prevProg = null, progAt = 0;
    var level = 0, lastWall = null, lastDraw = -1, W = 0, H = 0, dpr = 1, gear = null, dirty = true;
    var slow = 0, low = false, emit = 0, wasHigh = false, glowCache = {}, openerNo = 0, songT = 0;

    function glow(color) {
      if (glowCache[color]) return glowCache[color];
      var c = makeCanvas(); c.width = c.height = 64;
      var g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.2, rgba(color, 0.75)); r.addColorStop(0.55, rgba(color, 0.2)); r.addColorStop(1, rgba(color, 0));
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      return (glowCache[color] = c);
    }
    function measure() {
      var box = canvas.getBoundingClientRect();
      dpr = Math.min(low ? 0.75 : 1, 1280 / Math.max(1, box.width, box.height));
      W = Math.max(1, Math.round(box.width * dpr)); H = Math.max(1, Math.round(box.height * dpr));
      if (canvas.width !== W) canvas.width = W;
      if (canvas.height !== H) canvas.height = H;
      var r = gearRect();
      gear = r && r.width ? { x: (r.left - box.left) * dpr, y: (r.top - box.top) * dpr, w: r.width * dpr, h: r.height * dpr } : null;
      dirty = false;
    }
    function unit() { return Math.min(H, W * 1.9) / 700; }

    /* ---------------- 입자 ---------------- */
    function cap() { return low ? 80 : 280; }
    function add(p) { if (parts.length >= cap()) parts.shift(); p.age = 0; parts.push(p); }
    function rnd() { return Math.random(); }
    function paper(x, y, vx, vy, life) {
      var u = unit();
      add({ kind: 'paper', x: x, y: y, vx: vx * u, vy: vy * u, g: 260 * u, drag: 1.5, life: life, w: (5 + rnd() * 5) * u, h: (8 + rnd() * 6) * u,
        rot: rnd() * TAU, vr: (rnd() - 0.5) * 7, flip: rnd() * TAU, vf: 4 + rnd() * 5, sway: rnd() * TAU, color: PAPER[Math.floor(rnd() * PAPER.length)] });
    }
    function petal(x, y) {
      var u = unit();
      add({ kind: 'petal', x: x, y: y, vx: (rnd() - 0.3) * 60 * u, vy: (40 + rnd() * 40) * u, g: 14 * u, drag: 0.3, life: 5 + rnd() * 2, w: (6 + rnd() * 5) * u, h: (4 + rnd() * 3) * u,
        rot: rnd() * TAU, vr: (rnd() - 0.5) * 3, flip: rnd() * TAU, vf: 1.5 + rnd() * 2, sway: rnd() * TAU, color: ['#ffc2e6', '#ffe3f3', '#ffd9a8', '#d9c6ff'][Math.floor(rnd() * 4)] });
    }
    function spark(x, y, vx, vy, life, color, g) {
      var u = unit();
      add({ kind: 'spark', x: x, y: y, vx: vx * u, vy: vy * u, g: (g == null ? 620 : g) * u, drag: 0.5, life: life, w: (2.2 + rnd() * 2.2) * u, color: color });
    }
    function firework(x, y, colors, n) {
      for (var i = 0; i < n; i++) {
        var a = i / n * TAU + rnd() * 0.2, s = 150 + (i % 3) * 55 + rnd() * 30;
        spark(x, y, Math.cos(a) * s, Math.sin(a) * s, 0.9 + rnd() * 0.5, colors[i % colors.length], 130);
      }
      events.push({ kind: 'bloom', x: x, y: y, t: 0, life: 0.7, color: colors[0] });
    }

    /* FEVER 단계가 오를 때의 여는 연출. 다섯 가지가 차례로 돌고 단계가 높을수록 양이 는다. */
    function open(kind, lv, pal) {
      if (still || !W) return;
      var k = (low ? 0.4 : 1) * (0.7 + lv * 0.14), i;
      if (kind === 'cannon') for (i = 0; i < 46 * k; i++) { var left = i % 2 === 0; paper(left ? 0 : W, H * 0.74, (left ? 1 : -1) * (120 + rnd() * 420), -(380 + rnd() * 460), 2.6 + rnd()); }
      else if (kind === 'pillars') { events.push({ kind: 'pillars', t: 0, life: 1.5, color: pal[1] }); }
      else if (kind === 'ripple') { for (i = 0; i < 3; i++) events.push({ kind: 'ripple', t: -i * 0.22, life: 1.1, color: pal[i] }); for (i = 0; i < 18 * k; i++) paper(W * rnd(), -8, (rnd() - 0.5) * 90, 60 + rnd() * 90, 3.2); }
      else if (kind === 'burst') { firework(W * 0.24, H * 0.24, [pal[0], '#ffffff', pal[2]], Math.round(26 * k)); events.push({ kind: 'later', t: 0, life: 0.45, run: function () { firework(W * 0.76, H * 0.2, [pal[1], '#fff3b0', pal[0]], Math.round(26 * k)); } }); }
      else for (i = 0; i < 34 * k; i++) spark(W * rnd(), -10 - rnd() * H * 0.25, -40 - rnd() * 60, 240 + rnd() * 260, 1.6 + rnd() * 0.6, i % 3 ? '#fff3b0' : pal[0], 60);
    }

    function fountainBase() { return gear ? { x: gear.x, w: gear.w, y: gear.y + gear.h * 0.93 } : { x: 0, w: W, y: H * 0.86 }; }
    function feed(kind, dt, power, pal) {
      emit += dt * (low ? 0.4 : 1);
      var u = 1;
      if (kind === 'fountain') {
        while (emit > 0.0075) {
          emit -= 0.0075 / (0.6 + power);
          /* 기어 아래쪽 양 끝에서 솟는다. 세기가 높으면 안쪽에 낮은 분수 둘을 더한다 */
          var inner = power > 0.75 && rnd() < 0.34, lf = rnd() < 0.5, x = inner ? 0.3 : 0.08, f = fountainBase();
          spark(f.x + f.w * (lf ? x : 1 - x), f.y, (lf ? 1 : -1) * (inner ? -30 : 50) + (rnd() - 0.5) * 130, -(inner ? 430 + rnd() * 190 : 620 + rnd() * 330) * (0.8 + power * 0.25), 1 + rnd() * 0.45,
            rnd() < 0.5 ? '#ffe7a0' : rnd() < 0.45 ? '#ffb45c' : rnd() < 0.5 ? '#ffffff' : pal[0]);
        }
      } else if (kind === 'confetti') {
        while (emit > 0.04) { emit -= 0.04 / (0.5 + power); paper(W * rnd(), -12, (rnd() - 0.5) * 120, 50 + rnd() * 110, 3.8); }
      } else if (kind === 'petals') {
        while (emit > 0.06) { emit -= 0.06 / (0.5 + power); petal(W * (rnd() * 1.1 - 0.1), -10); }
      } else {
        /* 하늘 불꽃은 한 번에 하나, 0.6초보다 자주 터지지 않는다 */
        while (emit > 1.3) { emit -= Math.max(0.6, 1.3 / (0.6 + power)); firework(W * (0.14 + rnd() * 0.72), H * (0.12 + rnd() * 0.24), [pal[Math.floor(rnd() * 3)], '#ffffff', pal[Math.floor(rnd() * 3)]], low ? 12 : 22); }
      }
      return u;
    }

    /* 분수 물줄기의 속빛: 알갱이 사이를 채우는 금빛 원뿔 */
    function jets(k, t) {
      var f = fountainBase(), n = k > 0.75 ? 4 : 2, at = [0.08, 0.92, 0.3, 0.7];
      for (var i = 0; i < n; i++) {
        var x = f.x + f.w * at[i], tall = f.w * (i < 2 ? 1.15 : 0.7) * (0.9 + 0.1 * Math.sin(t * 5 + i * 2));
        cone(x, f.y, -Math.PI / 2 + (i % 2 ? -0.07 : 0.07), tall, 5 * unit(), f.w * 0.06, '#ffb84d', k * 0.6);
        cone(x, f.y, -Math.PI / 2 + (i % 2 ? -0.07 : 0.07), tall * 0.7, 2.5 * unit(), f.w * 0.022, '#fff3c4', k * 0.7);
        var r = 34 * unit(); ctx.globalAlpha = k * 0.9; ctx.drawImage(glow('#ffc863'), x - r, f.y - r, 2 * r, 2 * r); ctx.globalAlpha = 1;
      }
    }

    function stepParts(dt) {
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i]; p.age += dt;
        if (p.age >= p.life || p.y > H + 30) { parts.splice(i, 1); continue; }
        var d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy = p.vy * d + p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind !== 'spark') { p.rot += p.vr * dt; p.flip += p.vf * dt; p.x += Math.sin(p.sway + p.age * 2.2) * 22 * unit() * dt; }
      }
    }
    function drawParts() {
      var i, p, a;
      ctx.globalCompositeOperation = 'source-over';
      for (i = 0; i < parts.length; i++) {
        p = parts[i]; if (p.kind === 'spark') continue;
        a = Math.min(1, (p.life - p.age) / 0.6);
        var f = Math.cos(p.flip), c = Math.cos(p.rot), s = Math.sin(p.rot);
        ctx.setTransform(c, s, -s * f, c * f, p.x, p.y);
        ctx.globalAlpha = a * (0.72 + 0.28 * Math.abs(f)); ctx.fillStyle = p.color;
        if (p.kind === 'paper') ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        else { ctx.beginPath(); ctx.ellipse(0, 0, p.w, p.h, 0, 0, TAU); ctx.fill(); }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (i = 0; i < parts.length; i++) {
        p = parts[i]; if (p.kind !== 'spark') continue;
        a = 1 - p.age / p.life;
        ctx.globalAlpha = a; ctx.strokeStyle = p.color; ctx.lineWidth = p.w * (0.5 + a * 0.5);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    /* ---------------- 조명 ---------------- */
    function cone(x, y, ang, len, w0, w1, color, a) {
      var dx = Math.cos(ang), dy = Math.sin(ang), g = ctx.createLinearGradient(x, y, x + dx * len, y + dy * len);
      g.addColorStop(0, rgba(color, a)); g.addColorStop(0.35, rgba(color, a * 0.45)); g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(x - dy * w0, y + dx * w0); ctx.lineTo(x + dy * w0, y - dx * w0);
      ctx.lineTo(x + dx * len + dy * w1, y + dy * len - dx * w1); ctx.lineTo(x + dx * len - dy * w1, y + dy * len + dx * w1);
      ctx.closePath(); ctx.fill();
    }
    function lights(kind, t, beat, pulse, k, pal) {
      var i, n, a;
      if (kind === 'spot') {
        n = low ? 3 : 6;
        for (i = 0; i < n; i++) {
          var x = W * (i + 0.5) / n, ang = Math.PI / 2 + Math.sin(beat * Math.PI / 8 + i * 1.1) * 0.5 * (i % 2 ? 1 : -1);
          a = k * (0.62 + 0.14 * pulse);
          cone(x, -6, ang, H * 0.95, 3, W * 0.1, pal[i % 3], a);
          ctx.globalAlpha = k * 0.8; ctx.drawImage(glow(pal[i % 3]), x - 16 * unit(), -14 * unit(), 32 * unit(), 32 * unit()); ctx.globalAlpha = 1;
        }
      } else if (kind === 'curtain') {
        n = low ? 6 : 12;
        for (i = 0; i < n; i++) {
          var h = H * (0.32 + 0.4 * (0.5 + 0.5 * Math.sin(beat * Math.PI / 4 + i * 0.75))) + H * 0.12, cw = W / n, cx = cw * i;
          var g = ctx.createLinearGradient(0, H, 0, H - h);
          g.addColorStop(0, rgba(pal[i % 3], k * (0.3 + 0.07 * pulse))); g.addColorStop(0.5, rgba(pal[i % 3], k * 0.2)); g.addColorStop(1, rgba(pal[i % 3], 0));
          ctx.fillStyle = g; /* 넓이가 다른 세 겹을 겹쳐 가장자리가 부드러운 기둥으로 */
          for (var q = 0; q < 3; q++) { var qw = cw * [0.86, 0.5, 0.16][q]; ctx.fillRect(cx + (cw - qw) / 2, H - h, qw, h); }
        }
      } else {
        n = low ? 6 : 10;
        for (i = 0; i < n; i++) cone(W / 2, H * 0.36, beat * 0.09 + i / n * TAU, Math.max(W, H) * 0.75, 2, W * 0.09, pal[i % 3], k * (0.44 + 0.12 * pulse));
        ctx.globalAlpha = k * (0.35 + 0.12 * pulse); ctx.drawImage(glow(pal[0]), W / 2 - W * 0.3, H * 0.36 - W * 0.3, W * 0.6, W * 0.6); ctx.globalAlpha = 1;
      }
    }

    /* ---------------- 레이저: 넓고 옅은 빛 위에 가늘고 밝은 선 ---------------- */
    function beam(x0, y0, x1, y1, color, a) {
      var u = unit();
      ctx.strokeStyle = rgba(color, a * 0.3); ctx.lineWidth = 11 * u; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = rgba(color, a * 0.75); ctx.lineWidth = 4 * u; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + clamp(a * 0.55, 0, 1).toFixed(3) + ')'; ctx.lineWidth = 1.2 * u; /* 심지를 하얗게 태우지 않고 색을 남긴다 */ ctx.stroke();
    }
    function lasers(kind, t, beat, pulse, k, pal) {
      var i, n, L = Math.hypot(W, H), a = k * (0.8 + 0.2 * pulse), u = unit();
      if (kind === 'fan') {
        n = low ? 4 : 8;
        for (var s = 0; s < 2; s++) {
          var ox = s ? W + 4 : -4, oy = H * 0.93, open = 0.35 + 0.3 * Math.sin(beat * Math.PI / 8 + s * 0.6);
          for (i = 0; i < n; i++) {
            var ang = -(0.5 + (i / (n - 1) - 0.5) * open * 2 + 0.5) + 0.06 * Math.sin(beat * Math.PI / 4 + i);
            beam(ox, oy, ox + (s ? -1 : 1) * Math.cos(ang) * L, oy + Math.sin(ang) * L, pal[(i + s) % 3], a * 0.8);
          }
          ctx.globalAlpha = k; ctx.drawImage(glow(pal[s]), ox - 30 * u, oy - 30 * u, 60 * u, 60 * u); ctx.globalAlpha = 1;
        }
      } else if (kind === 'cross') {
        n = low ? 3 : 5;
        for (i = 0; i < n; i++) {
          var f = (i + 0.5) / n, sw = Math.sin(beat * Math.PI / 8 + i * 0.5) * 0.3;
          beam(W * f, -4, W * (f + sw + 0.18), H, pal[i % 3], a * 0.75);
          beam(W * (1 - f), -4, W * (1 - f - sw - 0.18), H, pal[(i + 1) % 3], a * 0.75);
        }
      } else {
        n = low ? 5 : 8;
        var vx = W * (0.5 + 0.06 * Math.sin(beat * Math.PI / 16)), vy = H * 0.34, run = (beat / 4) % 1;
        for (i = 0; i < n; i++) {
          var z = (i + run) / n, r = z * z * 1.15, fade = Math.min(1, z * 2.2) * (1 - smooth((z - 0.8) / 0.2));
          ctx.strokeStyle = rgba(pal[i % 3], a * fade); ctx.lineWidth = (1.6 + z * 5) * u;
          var rw = W * r, rh = H * 0.62 * r;
          ctx.beginPath(); ctx.moveTo(vx - rw, vy - rh); ctx.lineTo(vx + rw, vy - rh); ctx.lineTo(vx + rw, vy + rh); ctx.lineTo(vx - rw, vy + rh); ctx.closePath(); ctx.stroke();
        }
        for (i = 0; i < 4; i++) beam(vx, vy, i % 2 ? W * 1.1 : -W * 0.1, i < 2 ? -H * 0.15 : H * 0.95, pal[i % 3], a * 0.45);
      }
    }

    function drawEvents(dt, k) {
      for (var i = events.length - 1; i >= 0; i--) {
        var e = events[i]; e.t += dt;
        if (e.t >= e.life) { events.splice(i, 1); if (e.run) e.run(); continue; }
        if (e.t < 0 || e.run) continue;
        var p = e.t / e.life, a = 1 - p;
        if (e.kind === 'ripple') {
          ctx.strokeStyle = rgba(e.color, a * 0.8); ctx.lineWidth = (2 + 10 * a) * unit();
          ctx.beginPath(); ctx.ellipse(W / 2, H * 0.62, W * 0.95 * smooth(p) + 4, W * 0.5 * smooth(p) + 2, 0, 0, TAU); ctx.stroke();
        } else if (e.kind === 'bloom') {
          var r = (60 + 90 * p) * unit();
          ctx.globalAlpha = a * a * 0.7; ctx.drawImage(glow(e.color), e.x - r, e.y - r, 2 * r, 2 * r); ctx.globalAlpha = 1;
        } else if (e.kind === 'pillars') {
          var up = smooth(p * 3) * (1 - smooth((p - 0.55) / 0.45));
          for (var j = 0; j < 4; j++) {
            var x = W * [0.05, 0.27, 0.73, 0.95][j], g = ctx.createLinearGradient(0, H, 0, H - H * 0.7 * up);
            g.addColorStop(0, rgba('#fff3b0', 0.75 * up)); g.addColorStop(0.3, rgba('#ffb45c', 0.5 * up)); g.addColorStop(1, rgba(e.color, 0));
            ctx.fillStyle = g; ctx.fillRect(x - W * 0.022, H - H * 0.7 * up, W * 0.044, H * 0.7 * up);
            if (!low && up > 0.5) spark(x, H * (1 - 0.6 * up), (Math.random() - 0.5) * 160, -120 - Math.random() * 200, 0.7, '#ffe7a0');
          }
        }
      }
    }

    /* 기어 자리의 빛을 덜어 노트와 가사가 묻히지 않게 한다. 위쪽은 조금, 판정선 쪽은 많이. 기어 밖은 그대로 화려하다. */
    function protectNotes() {
      if (!gear) return;
      var g = ctx.createLinearGradient(0, gear.y, 0, gear.y + gear.h);
      g.addColorStop(0, 'rgba(0,0,0,.32)'); g.addColorStop(0.5, 'rgba(0,0,0,.38)'); g.addColorStop(0.85, 'rgba(0,0,0,.48)'); g.addColorStop(1, 'rgba(0,0,0,.5)');
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g; ctx.fillRect(gear.x, gear.y, gear.w, gear.h);
      ctx.globalCompositeOperation = 'source-over';
    }

    function pickProgram(t) {
      var bar = song.bpm / 60 / 4 * t, phrase = Math.floor(bar / 4);
      if (phrase === lastPhrase && prog) return;
      lastPhrase = phrase; prevProg = prog; prog = program(seed, phrase + shift, song.id); progAt = t;
    }
    function hide() { if (canvas && !canvas.hidden) canvas.hidden = true; }

    function drawStill(k) {
      ctx.clearRect(0, 0, W, H);
      var pal = program(seed, fever, song.id).palette;
      for (var i = 0; i < 2; i++) {
        var g = ctx.createLinearGradient(i ? W : 0, 0, i ? W * 0.55 : W * 0.45, 0);
        g.addColorStop(0, rgba(pal[i], 0.34 * k)); g.addColorStop(1, rgba(pal[i], 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      protectNotes();
    }

    /* wall: 화면 시계(초). 매 프레임 불러도 되고, 보여 줄 것이 없으면 바로 돌아간다. */
    function tick(wall) {
      if (!song || !ctx || !on || frozen) { if (!frozen) hide(); lastWall = wall; return false; }
      var dt = lastWall == null ? 1 / 30 : clamp(wall - lastWall, 0, 0.1);
      var t = Math.max(0, clock()); songT = t;
      var high = highlightAt(song.id, t);
      var goal = clamp((fever > 1 ? 0.42 + (fever - 2) * 0.14 : 0) + high * 0.5, 0, 1);
      if (fever > 1 && high > 0.5) goal = Math.max(goal, 0.9);
      if (still) {
        lastWall = wall;
        var key = goal > 0 ? 1 : 0;
        if (!key) { hide(); lastDraw = -1; return false; }
        if (dirty || canvas.hidden || lastDraw !== fever) { canvas.hidden = false; measure(); drawStill(1); lastDraw = fever; }
        return true;
      }
      if (dt < (low ? 1 / 22 : 1 / 45)) return !canvas.hidden; /* 다음 프레임에 몰아서 */
      /* 세기는 천천히(0.4초 안팎) 따라가게 해 갑자기 밝아지지 않는다 */
      level += (goal - level) * (1 - Math.exp(-dt / (goal > level ? 0.22 : 0.45)));
      if (level < 0.01 && !parts.length && !events.length) { hide(); lastWall = wall; wasHigh = high > 0.5; return false; }
      lastWall = wall;
      if (canvas.hidden) { canvas.hidden = false; dirty = true; }
      if (dirty) measure();
      if (dt > 0.05) { if (++slow > 18 && !low) { low = true; dirty = true; parts.splice(0, Math.max(0, parts.length - cap())); } } else if (slow > 0) slow -= 0.5;

      pickProgram(t);
      if (high > 0.5 && !wasHigh) { shift++; lastPhrase = -1; pickProgram(t); open(OPENERS[(seed + openerNo++) % OPENERS.length], 4, prog.palette); }
      wasHigh = high > 0.5;

      var beat = t * song.bpm / 60, pulse = pulseAt(t, song.bpm), mixIn = smooth((t - progAt) / 0.8);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      /* 뒤 배경을 살짝 어둡게 눌러 공연장처럼 빛이 도드라지게 */
      ctx.fillStyle = 'rgba(8,4,26,' + (0.58 * level).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      if (prevProg && mixIn < 1) {
        lights(prevProg.light, t, beat, pulse, level * (1 - mixIn), prevProg.palette);
        if (level > 0.5) lasers(prevProg.laser, t, beat, pulse, level * (1 - mixIn), prevProg.palette);
      }
      lights(prog.light, t, beat, pulse, level * mixIn, prog.palette);
      if (level > 0.5) lasers(prog.laser, t, beat, pulse, smooth((level - 0.45) / 0.3) * level * mixIn, prog.palette);
      if (prog.spark === 'fountain') jets(level * mixIn, t);
      if (goal > 0) feed(prog.spark, dt, level, prog.palette);
      if (goal > 0.85 && !low) { /* 하이라이트와 FEVER가 겹치면 꽃가루를 한 겹 더 */
        if (prog.spark !== 'confetti' && Math.random() < dt * 9) paper(W * Math.random(), -12, (Math.random() - 0.5) * 120, 60 + Math.random() * 100, 3.6);
      }
      stepParts(dt); drawEvents(dt, level); drawParts();
      protectNotes();
      return true;
    }

    function clear() { parts = []; events = []; level = 0; emit = 0; lastPhrase = -1; prog = prevProg = null; wasHigh = false; shift = 0; openerNo = 0; lastWall = null; lastDraw = -1; }
    return {
      start: function (s, getTime) { clear(); song = s; clock = getTime; seed = seedOf(s.id); fever = 1; slow = 0; low = false; frozen = false; dirty = true; },
      stop: function () { song = null; clock = null; fever = 1; frozen = false; clear(); hide(); if (ctx && W) ctx.clearRect(0, 0, W, H); },
      pause: function () { frozen = true; },
      resume: function () { frozen = false; lastWall = null; },
      resize: function () { dirty = true; },
      configure: function (o) { on = o.on !== false; still = !!o.reduced; dirty = true; lastDraw = -1; if (still) { parts = []; events = []; } if (!on) hide(); },
      fever: function (lv) {
        var n = clamp(Math.round(Number(lv) || 1), 1, 5), up = n > fever; fever = n;
        if (!up || !song || !on || still || frozen) return;
        shift++; lastPhrase = -1; pickProgram(Math.max(0, clock()));
        if (dirty) { canvas.hidden = false; measure(); }
        open(OPENERS[(seed + openerNo++) % OPENERS.length], n, prog.palette);
      },
      tick: function (wall) { try { return tick(wall); } catch (e) { song = null; hide(); if (root.console) root.console.warn('무대 쇼 표시 중단', e); return false; } },
      setLow: function (v) { if (v && !low) { low = true; dirty = true; } },
      state: function () { return { active: !!song && !canvas.hidden, level: level, fever: fever, parts: parts.length, low: low, program: prog, time: songT }; }
    };
  }

  var api = { create: create, program: program, highlightAt: highlightAt, pulseAt: pulseAt, pulseStride: pulseStride, seedOf: seedOf, HIGHLIGHTS: HIGHLIGHTS, OPENERS: OPENERS, MAX_PULSE_HZ: MAX_PULSE_HZ };
  root.GEM_SHOW = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
