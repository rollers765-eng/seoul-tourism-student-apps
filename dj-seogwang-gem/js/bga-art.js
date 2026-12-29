/* bga-art.js — 13번 DJ서광비트Gem 곡마다의 배경 장면 엔진 (2026-12-25, 클로드 듀엣)
 *
 * 그림은 모두 이 파일과 js/bga-art-songs.js의 도형으로 직접 그린 것이다. 남의 그림, 캐릭터, 로고는 쓰지 않는다.
 *
 * 가볍게 하는 방법
 *  - 그림 조각은 처음 한 번만 따로 된 캔버스에 그려 두고(spr, plate), 매 장면은 그 조각을 옮겨 붙이기만 한다.
 *  - 다음 장면의 조각은 미리 한 번에 하나씩 만들어 두어(warm) 장면이 바뀔 때 멈칫하지 않는다.
 *  - 단계(lv)가 오르면 조각 수와 그리는 횟수를 줄인다. 3단계는 그림을 세워 둔다.
 * 좌표: 짧은 변을 100으로 본다. 세로 화면은 W=100, 가로 화면은 H=100.
 * 움직임은 모두 노래 시각에서 계산한다. 밝기를 박자마다 번쩍이지 않고 자리와 크기만 움직인다.
 */
(function (root) {
  'use strict';
  var TAU = Math.PI * 2, BACK = '#070512';
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function out(v) { v = 1 - clamp(v, 0, 1); return 1 - v * v * v; }
  function back(v) { v = clamp(v, 0, 1) - 1; return 1 + 2.7 * v * v * v + 1.7 * v * v; }
  function fract(v) { return v - Math.floor(v); }
  function rnd(i) { return fract(Math.sin(i * 71.73 + 2) * 43758.54); }
  function mix(a, b, p) { return a + (b - a) * p; }

  /* 그림 밝기: 색을 조각에 칠할 때 한 번만 올린다(매 장면 드는 값 없음). 어두운 색만 오르고, 이미 밝은 색은 그대로라 노트보다 튀지 않는다. 2026-12-29 휴대폰에서 배경이 잘 보이게 */
  var LIFT = 1.45, lifted = {};
  function lift(f) {
    if (typeof f !== 'string') return f;
    var s = lifted[f]; if (s) return s;
    var up = function (v) { v = clamp(v, 0, 255) / 255; return Math.round(255 * mix(1 - Math.pow(1 - v, LIFT), v, smooth((v - 0.3) / 0.4))); }, n, m;
    if (/^#[0-9a-f]{6}$/i.test(f)) { n = parseInt(f.slice(1), 16); s = 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map(up).join(',') + ')'; }
    else if (/^#[0-9a-f]{3}$/i.test(f)) s = 'rgb(' + f.slice(1).split('').map(function (h) { return up(parseInt(h + h, 16)); }).join(',') + ')';
    else if ((m = /^rgba?\(([^)]+)\)$/.exec(f))) { n = m[1].split(','); s = (n.length > 3 ? 'rgba(' : 'rgb(') + n.slice(0, 3).map(function (v) { return up(+v); }).concat(n.slice(3)).join(',') + ')'; }
    else s = f;
    return (lifted[f] = s);
  }

  /* 조각 안에서 쓰는 붓 */
  function pen(c) {
    var P = {
      c: c,
      fill: function (f) { c.fillStyle = lift(f); c.fill(); return P; },
      rect: function (x, y, w, h, f) { c.fillStyle = lift(f); c.fillRect(x, y, w, h); return P; },
      rr: function (x, y, w, h, r, f) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fillStyle = lift(f); c.fill(); return P; },
      oval: function (x, y, a, b, f, r) { c.beginPath(); c.ellipse(x, y, a, b, r || 0, 0, TAU); c.fillStyle = lift(f); c.fill(); return P; },
      ring: function (x, y, a, b, n, f) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.strokeStyle = lift(f); c.lineWidth = n; c.stroke(); return P; },
      line: function (n, f) { c.beginPath(); for (var i = 2; i < arguments.length; i += 2) c.lineTo(arguments[i], arguments[i + 1]); c.strokeStyle = lift(f); c.lineWidth = n; c.stroke(); return P; },
      poly: function (f) { c.beginPath(); for (var i = 1; i < arguments.length; i += 2) c.lineTo(arguments[i], arguments[i + 1]); c.closePath(); c.fillStyle = lift(f); c.fill(); return P; },
      path: function (f, d) { if (root.Path2D) { c.fillStyle = lift(f); c.fill(new root.Path2D(d)); } return P; },
      curve: function (n, f, d) { if (root.Path2D) { c.strokeStyle = lift(f); c.lineWidth = n; c.stroke(new root.Path2D(d)); } return P; },
      grad: function (x0, y0, x1, y1) { var g = c.createLinearGradient(x0, y0, x1, y1), n = arguments.length - 4; for (var i = 0; i < n; i++) g.addColorStop(n < 2 ? 0 : i / (n - 1), lift(arguments[4 + i])); return g; },
      glow: function (x, y, r, rgb, a) { rgb = lift('rgb(' + rgb + ')').slice(4, -1); var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(0.45, 'rgba(' + rgb + ',' + a * 0.35 + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); return P; },
      at: function (x, y, k, r, f) { c.save(); c.translate(x, y); if (r) c.rotate(r); if (k !== 1) c.scale(k, k); f(P); c.restore(); return P; }
    };
    c.lineCap = 'round'; c.lineJoin = 'round';
    return P;
  }

  function create(opts) {
    opts = opts || {};
    var makeCanvas = opts.makeCanvas || function () { return document.createElement('canvas'); };
    var cache = {}, size = '', ctx = null, W = 100, H = 100, u = 1, budget = Infinity, missed = false, dry = false, made = 0, shadeKey = '', shadeArt = null;
    var EMPTY = { w: 0, h: 0, c: null };

    /* 조각: 가로 w, 세로 h(단위), 가운데가 (0,0). keep은 장면 이름(장면이 끝나면 지운다) */
    function spr(key, w, h, draw) {
      var s = cache[key]; if (s) return s;
      if (budget <= 0) { missed = true; return EMPTY; }
      budget--; made++;
      var c = makeCanvas(), cw = Math.max(1, Math.ceil(w * u) + 2), ch = Math.max(1, Math.ceil(h * u) + 2), x;
      c.width = cw; c.height = ch; x = c.getContext('2d');
      if (x) { x.setTransform(u, 0, 0, u, cw / 2, ch / 2); draw(pen(x), w, h); }
      return (cache[key] = { c: c, w: cw / u, h: ch / u });
    }
    /* x, y에 붙인다. k 크기, r 돌림, a 진하기, sx·sy 늘임, kx 기울임, ox·oy 돌리는 중심(조각 가운데에서 잰 자리) */
    function put(s, x, y, k, r, a, sx, sy, kx, ox, oy) {
      if (dry || !s.c) return;
      if (a != null) { if (a <= 0.01) return; ctx.globalAlpha = a > 1 ? 1 : a; }
      k = k == null ? 1 : k; sx = k * (sx == null ? 1 : sx); sy = k * (sy == null ? 1 : sy);
      var cs = r ? Math.cos(r) : 1, sn = r ? Math.sin(r) : 0, q = kx || 0;
      ctx.setTransform(u * cs * sx, u * sn * sx, u * (cs * q - sn) * sy, u * (sn * q + cs) * sy, u * x, u * y);
      ctx.drawImage(s.c, -s.w / 2 - (ox || 0), -s.h / 2 - (oy || 0), s.w, s.h);
      if (a != null) ctx.globalAlpha = 1;
    }
    /* 화면 전체 바탕. 하늘과 멀리 있는 움직이지 않는 것까지 한 장에 */
    function plate(key, draw) {
      var s = spr(key, W, H, function (p) { p.c.translate(-W / 2, -H / 2); draw(p, W, H); });
      if (dry || !s.c) return; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(s.c, 0, 0, Math.round(W * u), Math.round(H * u), 0, 0, Math.round(W * u), Math.round(H * u));
    }
    /* 옆으로 이어지는 띠. 폭 w짜리 그림을 scroll만큼 밀며 되풀이해 깐다. y는 띠의 바닥 */
    function strip(key, w, h, y, scroll, draw, a) {
      var s = spr(key, w, h, function (p) { p.c.translate(-w / 2, h / 2); draw(p, w, h); }), x = -fract(scroll / w) * w;
      if (dry || !s.c) return;
      if (a != null) ctx.globalAlpha = a;
      for (; x < W; x += w) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(s.c, Math.round(x * u - 1), Math.round((y - h) * u - 1)); }
      ctx.globalAlpha = 1;
    }
    /* 낱낱이 그려야 하는 가벼운 도형(선 몇 개)에만 쓴다 */
    function live(draw) { if (dry) return; ctx.save(); ctx.setTransform(u, 0, 0, u, 0, 0); draw(pen(ctx)); ctx.restore(); }

    /* 노트 길은 어둡고 고르게, 위아래 끝은 바닥색으로 사라지게. CSS mask 대신 한 장을 덮어 합성 부담을 던다 */
    function shade() {
      var key = W + 'x' + H; if (shadeKey !== key) { shadeKey = key; shadeArt = null; }
      if (!shadeArt) { delete cache.shade; var b = budget; budget = 1; shadeArt = spr('shade', W, H, function (p) {
        var c = p.c, g; c.translate(-W / 2, -H / 2);
        if (W < H) p.rect(0, 0, W, H, p.grad(0, 0, 0, H, 'rgba(10,8,26,.10)', 'rgba(10,8,26,.06)', 'rgba(10,8,26,.06)', 'rgba(10,8,26,.12)', 'rgba(10,8,26,.24)'));
        else { g = c.createLinearGradient(0, 0, W, 0); [[0, 0.1], [0.24, 0.16], [0.36, 0.4], [0.64, 0.4], [0.76, 0.16], [1, 0.1]].forEach(function (q) { g.addColorStop(q[0], 'rgba(10,8,26,' + q[1] + ')'); }); p.rect(0, 0, W, H, g); }
        g = c.createLinearGradient(0, 0, 0, H); (W < H ? [[0, 1], [0.05, 0.72], [0.14, 0], [0.75, 0], [0.86, 0.74], [0.915, 1], [1, 1]] : [[0, 0.9], [0.06, 0.6], [0.2, 0], [0.86, 0], [1, 0.7]]).forEach(function (q) { g.addColorStop(q[0], 'rgba(7,5,18,' + q[1] + ')'); });
        p.rect(0, 0, W, H, g);
      }); budget = b; }
      if (!shadeArt.c) return; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(shadeArt.c, 0, 0);
    }

    var g = { spr: spr, put: put, plate: plate, strip: strip, live: live, W: 100, H: 100, lv: 0, tall: true };
    function fit(w, h, lv) {
      var id = w + 'x' + h;
      if (id !== size) { size = id; cache = {}; shadeArt = null; }
      var s = Math.min(w, h); u = s / 100; W = g.W = w / u; H = g.H = h / u; g.lv = lv; g.tall = W < H;
      g.s = g.tall ? 1 : 0.86; g.L = g.tall ? 27 : W * 0.15; g.R = g.tall ? 73 : W * 0.85;
      g.y = g.tall ? H * 0.765 : H * 0.86; /* 발이 닿는 땅 */
    }
    /* 장면이 쓰는 박자 값. b는 느끼는 박(빠른 곡은 두 박을 하나로), 크기와 자리만 이 값으로 움직인다 */
    function moment(scene, cut, t, still) {
      if (still) t = cut.start + Math.min(3, (cut.end - cut.start) * 0.5);
      var bpm = scene.bpm, fold = bpm > 150 ? 2 : 1, b = t * bpm / 60 / fold;
      var m = { t: t, b: b, age: Math.max(0, t - cut.start), p: clamp((t - cut.start) / (cut.end - cut.start), 0, 1), still: still, id: cut.id, sec: 60 * fold / bpm,
        hop: function (n, o) { return Math.abs(Math.sin(Math.PI * (b / (n || 1) + (o || 0)))); },
        sway: function (n, o) { return Math.sin(Math.PI * (b / (n || 1) + (o || 0))); },
        /* 박마다 한 칸씩 딱 넘어가는 값: 정수 + 앞 0.45박 동안 튀며 도착 */
        step: function (n, o) { var v = b / (n || 1) + (o || 0), i = Math.floor(v); return i - 1 + back((v - i) / 0.45); },
        phase: function (n, o) { return fract(b / (n || 1) + (o || 0)); }, index: function (n, o) { return Math.floor(b / (n || 1) + (o || 0)); } };
      return m;
    }
    function painter(scene) { return (root.GEM_BGA_SONGS || {})[scene.theme]; }
    function scenePaint(scene, cut, t, still) { painter(scene).paint(g, moment(scene, cut, t, still), cut, scene); }

    var LOOKS = [0.02, 0.2, 0.42, 0.64, 0.86, 0.97]; /* 미리 만들 때 들여다보는 때(장면 길이의 몫) */
    /* 장면 바꾸기: 새 장면이 모양을 따라 번져 들어온다. 화면이 밝아지지 않는다 */
    var WIPE = 0.75;
    function wipe(kind, p, w, h) {
      var e = smooth(p), c = ctx, d; c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath();
      if (kind === 'slash') { d = (w + h * 0.5) * e; c.moveTo(0, 0); c.lineTo(d, 0); c.lineTo(d - h * 0.5, h); c.lineTo(0, h); c.closePath(); }
      else if (kind === 'gate') { d = w * 0.5 * e; c.rect(w / 2 - d, 0, d * 2, h); }
      else if (kind === 'wind') { d = (w * 1.4) * e; c.moveTo(0, 0); c.lineTo(d - w * 0.2, 0); c.bezierCurveTo(d + w * 0.1, h * 0.3, d - w * 0.5, h * 0.6, d - w * 0.1, h); c.lineTo(0, h); c.closePath(); }
      else { d = Math.hypot(w, h) * 0.56 * e; c.ellipse(w / 2, h * 0.5, d, d, 0, 0, TAU); }
      c.clip();
    }
    function frame(target, w, h, scene, cut, prev, t, still, lv) {
      ctx = target; budget = Infinity; dry = false; fit(w, h, lv || 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      var p = still || !prev ? 1 : (t - cut.start) / WIPE;
      if (p < 1) { scenePaint(scene, prev, t, still); ctx.save(); wipe(painter(scene).wipe, p, w, h); scenePaint(scene, cut, t, still); ctx.restore(); }
      else scenePaint(scene, cut, t, still);
      shade(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    /* 이 엔진을 쓰지 않는 장면(먼저 인사해, 첫차보다 빠른 발걸음)에도 같은 막을 덮는다. dim은 더 어둡게 할 만큼 */
    function veil(target, w, h, dim) { ctx = target; budget = Infinity; dry = false; fit(w, h, 0); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; if (dim) { ctx.fillStyle = 'rgba(10,8,26,' + dim + ')'; ctx.fillRect(0, 0, w, h); } shade(); }
    /* 미리 만들기: n개까지만 만들고, 이 장면의 조각이 다 있으면 true */
    function warm(w, h, scene, cut, n, lv) {
      if (!w || !h) return false;
      fit(w, h, lv || 0); dry = g.warming = true; budget = n; missed = false;
      try { for (var i = 0; i < LOOKS.length && !missed; i++) scenePaint(scene, cut, mix(cut.start, cut.end, LOOKS[i]), false); } finally { dry = g.warming = false; budget = Infinity; }
      return !missed;
    }
    /* 지난 장면의 큰 바탕은 지워 기억 공간을 아낀다. 바탕 이름은 'plate:장면' 꼴 */
    function forget(cutId) { delete cache['plate:' + cutId]; }
    return { has: function (scene) { return !!scene && !!painter(scene); }, frame: frame, veil: veil, warm: warm, forget: forget, clear: function () { cache = {}; size = ''; shadeArt = null; }, state: function () { return { sprites: Object.keys(cache).length, made: made }; } };
  }

  var api = { create: create, WIPE: 0.75, BACK: BACK, tool: { TAU: TAU, clamp: clamp, smooth: smooth, out: out, back: back, fract: fract, rnd: rnd, mix: mix } };
  root.GEM_BGA_ART = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
