/* bga-art-cast.js — 13번 배경 장면에 함께 쓰는 인물과 소품 (2026-12-25, 클로드 듀엣)
 * 모두 도형으로 새로 그린 이름 없는 학생들이다. 조각(spr)으로 만들어 두고 팔, 머리, 몸을 따로 움직인다. */
(function (root) {
  'use strict';
  var T = (root.GEM_BGA_ART || (typeof require === 'function' ? require('./bga-art.js') : {})).tool, TAU = Math.PI * 2;

  var LOOK = {
    navy: { hair: '#232a55', shine: '#3f4c85', skin: '#eab992', top: '#34437c', trim: '#e9dcc0', leg: '#1e2346', tie: '#d9596f', style: 'short' },
    plum: { hair: '#4a2a4c', shine: '#7a4a6c', skin: '#efc3a0', top: '#3b4a80', trim: '#ecdfc6', leg: '#2a2148', tie: '#e07a8c', style: 'pony' },
    teal: { hair: '#2a2438', shine: '#4e4666', skin: '#d9a47c', top: '#1f7f80', trim: '#bff0dc', leg: '#1b2b4c', tie: '#8ff0c4', style: 'bob' },
    amber: { hair: '#5b3426', shine: '#8f5a3c', skin: '#e8b48c', top: '#c4743c', trim: '#fbe3b8', leg: '#3a2740', tie: '#ffd98a', style: 'short' },
    rose: { hair: '#2e2140', shine: '#56406e', skin: '#e3ae8b', top: '#a84c6c', trim: '#ffd9d2', leg: '#2d2347', tie: '#ffd98a', style: 'bun' }
  };
  function dress(look, more) { var o = {}, k; for (k in look) o[k] = look[k]; for (k in more) o[k] = more[k]; return o; }

  function hairFront(p, L) {
    p.path(L.hair, 'M-9.6 1 Q-11.5 -11 -1 -11.6 Q10.6 -12 9.8 0 Q9.4 3 8.2 4 L7.8 -1 Q4 -2.4 3 -5.6 Q-1.4 -1.6 -7.6 -1.6 L-8.2 4 Q-9.4 3 -9.6 1Z');
    p.path(L.shine, 'M-6.6 -6 Q-3 -10 3 -9.4 Q-2 -8.4 -5.4 -4.8Z');
  }
  function drawHead(p, L) {
    if (L.style === 'bob') p.path(L.hair, 'M-10 -4 Q-13 9 -9 10.5 L9 10.5 Q13 9 10 -4Z');
    if (L.style === 'pony') p.path(L.hair, 'M7 -7 Q16 -7 13.5 4 Q13 9 10.4 10 Q12 2 7 -1Z');
    if (L.style === 'bun') p.oval(0, -12.4, 4.6, 4, L.hair);
    p.oval(-8.6, 1.4, 1.8, 2.2, L.skin).oval(8.6, 1.4, 1.8, 2.2, L.skin);
    p.path(L.skin, 'M-8.6 -3 Q-9.6 6.6 -4 9 Q0 10.8 4 9 Q9.6 6.6 8.6 -3 Q0 -9 -8.6 -3Z');
    hairFront(p, L);
    if (L.eyes === 'open') p.oval(-3.7, 2.3, 1.05, 1.6, '#2a2038').oval(3.7, 2.3, 1.05, 1.6, '#2a2038');
    else if (L.eyes === 'low') p.curve(1, '#3a2438', 'M-5.6 1.8 Q-3.8 3.6 -2 2.2 M2 2.2 Q3.8 3.6 5.6 1.8');
    else p.curve(1, '#3a2438', 'M-5.6 2.8 Q-3.8 0.6 -2 2.8 M2 2.8 Q3.8 0.6 5.6 2.8');
    p.oval(-5.6, 5, 1.7, 0.9, 'rgba(230,110,100,.45)').oval(5.6, 5, 1.7, 0.9, 'rgba(230,110,100,.45)');
    if (L.eyes === 'low') p.curve(0.9, '#8c3a48', 'M-1.6 6.6 Q0 5.8 1.6 6.6'); else p.path('#8c3a48', 'M-2.1 5 Q0 5.8 2.1 5 Q1.4 8 0 8 Q-1.4 8 -2.1 5Z');
    if (L.hat === 'toque') { p.path('#d8cdbd', 'M-9 -6 L-8.4 -13 Q-15 -16 -11 -22 Q-7 -26 -3 -23 Q1 -28 6 -23.4 Q12 -24 12 -18 Q12 -14 8.4 -12.8 L9 -6 Q0 -9 -9 -6Z'); p.curve(0.7, '#a99a93', 'M-4 -10 L-4.6 -17 M1 -10.6 L1 -18 M5 -10 L5.6 -16.6'); p.rr(-9.2, -9.4, 18.4, 4, 1.4, '#efe5d3'); }
    if (L.hat === 'cap') { p.path(L.tie, 'M-9.6 -4 Q-9 -13 0 -13 Q9 -13 9.6 -4 Q0 -7.6 -9.6 -4Z'); p.path(L.tie, 'M2 -6.4 Q12 -8 14 -3.6 Q8 -5 2 -4.6Z'); }
  }
  function drawBody(p, L) { /* 발바닥이 (0,20), 어깨가 (0,-14) */
    p.oval(0, 20, 10, 1.8, 'rgba(8,5,24,.4)');
    p.rr(-6.4, 2, 5.6, 17, 2, L.leg).rr(0.8, 2, 5.6, 17, 2, L.leg);
    p.rr(-7.6, 16.6, 7.2, 3.4, 1.7, L.shoe || L.trim).rr(0.4, 16.6, 7.2, 3.4, 1.7, L.shoe || L.trim);
    p.path(L.top, 'M-5 -15 Q-9.4 -14.6 -9.8 -10 L-8.6 4.6 Q0 6.4 8.6 4.6 L9.8 -10 Q9.4 -14.6 5 -15Z');
    p.path(L.trim, 'M-4 -15.2 L0 -8.6 L4 -15.2Z'); p.path(L.tie, 'M-1.4 -13 L1.4 -13 L2 -5.4 L0 -3.4 L-2 -5.4Z');
    if (L.apron) { p.path(L.apron, 'M-5.4 -9 L5.4 -9 L6 -4 Q9 -3.4 8.8 0 L8.4 12 Q0 14 -8.4 12 L-8.8 0 Q-9 -3.4 -6 -4Z'); p.line(0.9, L.apron, -5, -9, -4, -15).line(0.9, L.apron, 5, -9, 4, -15); p.rr(-4, 1, 8, 5, 1, 'rgba(20,12,34,.25)'); }
    p.rr(-2, -18.4, 4, 5, 1.6, L.skin);
  }
  function drawArm(p, L) { p.line(4.6, L.top, 0, 0, 0, 9.4); p.line(3.4, L.skin, 0, 11.4, 0, 14); p.oval(0, 14.6, 2.5, 2.6, L.skin); }

  /* 앞을 보는 사람. x, y는 발 자리. pose: bob 들썩임, lean 기울기, l·r 팔 각도(0이 아래, 3.1이 위), nod 머리 각도, prop(손에 든 조각) */
  function buddy(g, key, x, y, k, look, pose) {
    pose = pose || {};
    var body = g.spr(key + '.body', 24, 44, function (p) { drawBody(p, look); }), head = g.spr(key + '.head', 34, look.hat === 'toque' ? 56 : 32, function (p) { drawHead(p, look); }), arm = g.spr(key + '.arm', 8, 36, function (p) { drawArm(p, look); });
    var q = pose.lean || 0, up = (pose.bob || 0) * 2.2 * k, c = Math.cos(q), s = Math.sin(q);
    function at(px, py) { return [x + (c * px - s * py) * k, y - up + (s * px + c * py) * k]; }
    var A = at(-8.4, -32), B = at(8.4, -32), C = at(0, -20), D = at(0, -44);
    if (pose.behind) { g.put(arm, A[0], A[1], k, q + (pose.l || 0.12)); g.put(arm, B[0], B[1], k, q - (pose.r || 0.12)); }
    g.put(body, C[0], C[1], k, q);
    g.put(head, D[0], D[1], k, q + (pose.nod || 0));
    if (!pose.behind) { g.put(arm, A[0], A[1], k, q + (pose.l || 0.12)); g.put(arm, B[0], B[1], k, q - (pose.r || 0.12)); }
    if (pose.prop) { var a = q - (pose.r || 0.12); g.put(pose.prop, B[0] - Math.sin(a) * 15 * k, B[1] + Math.cos(a) * 15 * k, k * (pose.propK || 1), pose.propR || 0); }
  }

  /* 옆으로 달리거나 걷는 사람. 여덟 장을 만들어 두고 차례로 붙인다. phase 1이 두 걸음 */
  var FRAMES = 8;
  function drawRunner(p, L, f, run) {
    var a = f / FRAMES * TAU, lean = run ? 0.2 : 0.05, up = run ? Math.abs(Math.sin(a)) * 3.2 : Math.abs(Math.sin(a)) * 1, hx = -1, hy = 6 - up, sx = hx + Math.sin(lean) * 17, sy = hy - Math.cos(lean) * 17;
    function leg(ph, col, shoe) { var th = Math.sin(ph) * (run ? 0.95 : 0.46) + (run ? 0.12 : 0), kn = run ? 0.25 + Math.max(0, -Math.cos(ph - 0.5)) * 1.55 : 0.08 + Math.max(0, -Math.cos(ph - 0.4)) * 0.6, kx = hx + Math.sin(th) * 9.6, ky = hy + Math.cos(th) * 9.6, fx = kx + Math.sin(th - kn) * 9.4, fy = ky + Math.cos(th - kn) * 9.4, r = th - kn;
      p.line(5.4, col, hx, hy, kx, ky).line(4.4, col, kx, ky, fx, fy); p.at(fx, fy, 1, -r * 0.8, function (q) { q.path(shoe, 'M-2.6 -1.4 L1 -1.8 Q5.4 -0.6 5.6 1.8 L-2.8 1.8Z'); }); }
    function arm(ph, col, skin) { var th = Math.sin(ph) * (run ? 1.05 : 0.5) - lean * 0.4, el = run ? 1.5 : 0.35, ex = sx + Math.sin(th) * 7, ey = sy + 2 + Math.cos(th) * 7, wx = ex + Math.sin(th + el) * 6.6, wy = ey + Math.cos(th + el) * 6.6; p.line(4.2, col, sx, sy + 2, ex, ey, wx, wy).oval(wx, wy, 2.1, 2.1, skin); }
    leg(a + Math.PI, T_dark(L.leg), L.shoe || L.trim); arm(a, T_dark(L.top), L.skin);
    leg(a, L.leg, L.shoe || L.trim);
    if (L.bag) p.at((sx + hx) / 2 - 6.4, (sy + hy) / 2 - 1, 1, lean, function (q) { q.rr(-4.6, -7, 9, 13.6, 3, L.bag).rr(-4.8, -0.6, 6, 6, 2, 'rgba(255,240,210,.22)'); });
    p.at((sx + hx) / 2, (sy + hy) / 2, 1, lean, function (q) { q.path(L.top, 'M-4.4 -9.4 Q0 -11 4.4 -9.4 L5.2 9 Q0 10.4 -5 9Z'); q.rect(-4.9, 5.8, 10, 1.8, L.trim); });
    p.at(sx + 1.4, sy - 9.4, 0.86, lean * 0.4, function (q) {
      if (L.style === 'pony') q.path(L.hair, 'M-7 -5 Q-16 -6 -17 2 Q-14 0 -13 3 Q-10 -1 -6 1Z'); if (L.style === 'bun') q.oval(-7, -9, 4, 3.8, L.hair);
      q.path(L.skin, 'M-7 -5 L7 -6 Q9 0 9.4 1.2 L8.4 2.4 Q8.4 8.6 1.6 8.8 Q-5 9 -7 2Z');
      q.path(L.hair, 'M8.4 -4.8 Q8.4 -12 -0.4 -12 Q-10.6 -11.6 -10 -1 Q-9.8 ' + (L.style === 'bob' ? '9 -4 9' : '5 -6 6') + ' L-4 1 Q-1.4 -1 -1.6 -4.4 Q4 -2.8 8.4 -4.8Z'); q.path(L.shine, 'M-7 -5 Q-5 -10 1.4 -10 Q-3 -8.4 -5.4 -4Z');
      q.oval(5.4, 0.6, 0.9, 1.5, '#2a2038').curve(0.9, '#8c3a48', 'M4.4 5 Q6.4 6 7.6 4.6');
      if (L.hat === 'cap') { q.path(L.tie, 'M-9.8 -5 Q-9 -13.4 0 -13.4 Q8 -13 8.8 -5.4Z').path(L.tie, 'M7 -7 Q14 -7 15 -4 L7.6 -4.6Z'); }
    });
    if (L.scarf) p.path(L.scarf, 'M' + (sx - 4) + ' ' + (sy - 2) + ' Q' + (sx - 12) + ' ' + (sy - 4 + Math.sin(a) * 2) + ' ' + (sx - 18) + ' ' + (sy + Math.sin(a + 1) * 3) + ' Q' + (sx - 12) + ' ' + (sy + 1) + ' ' + (sx - 4) + ' ' + (sy + 2) + 'Z');
  }
  function T_dark(hex) { var n = parseInt(hex.slice(1), 16); return 'rgb(' + Math.round((n >> 16) * 0.68) + ',' + Math.round(((n >> 8) & 255) * 0.68) + ',' + Math.round((n & 255) * 0.72) + ')'; }
  function runner(g, key, x, y, k, look, phase, run, tilt) {
    var n = g.lv > 1 ? 4 : FRAMES, f = Math.floor(T.fract(phase) * n) * (FRAMES / n), i;
    var s = g.spr(key + (run ? '.run' : '.walk') + f, 46, 66, function (p) { drawRunner(p, look, f, run); });
    if (g.warming) for (i = 0; i < FRAMES; i++) (function (q) { g.spr(key + (run ? '.run' : '.walk') + q, 46, 66, function (p) { drawRunner(p, look, q, run); }); })(i);
    g.put(s, x, y - 25 * k, k, tilt || 0);
  }

  /* ---- 소품 ---- */
  function star(p, x, y, r, f) { p.poly(f, x, y - r, x + r * 0.2, y - r * 0.2, x + r * 0.72, y, x + r * 0.2, y + r * 0.2, x, y + r, x - r * 0.2, y + r * 0.2, x - r * 0.72, y, x - r * 0.2, y - r * 0.2); }
  function cloud(g, key, w, color, low) { return g.spr(key, w, w * 0.42, function (p) { var k = w / 30; p.at(0, w * 0.1, k, 0, function (q) { q.path(color, 'M-14 4 Q-15 -1 -9.6 -1.6 Q-8 -7.4 -2 -5.6 Q2 -10 7 -5 Q13.6 -5.4 14 4Z'); q.path(low, 'M-14 4 Q-13.8 1.4 -11 1.6 Q-5 3.6 2 1.4 Q9 0 14 3 L14 4Z'); }); }); }
  function skyline(p, w, h, seed, color, lamp, n) { /* 띠 안에 집들. 양 끝이 이어진다 */
    var bw = w / n, i, j, k, x, top; for (i = 0; i < n; i++) { x = i * bw; top = -h * (0.35 + 0.6 * T.rnd(i + seed)); p.rect(x, top, bw + 0.2, -top, color); if (i % 3 === 1) p.rect(x + bw * 0.2, top - h * 0.06, bw * 0.4, h * 0.07, color).rect(x + bw * 0.5, top - h * 0.16, 0.5, h * 0.16, color); if (i % 4 === 2) p.poly(color, x, top, x + bw / 2, top - h * 0.12, x + bw, top);
      for (j = 0; j < 7; j++) for (k = 0; k < 3; k++) if (T.rnd(i * 41 + j * 7 + k + seed) > 0.6 && top + 2 + j * 3.4 < -2) p.rect(x + bw * (0.14 + k * 0.28), top + 2 + j * 3.4, bw * 0.16, 1.6, lamp); }
  }
  function hills(p, w, h, a, color, n, ph) { var c = p.c, i, x; c.beginPath(); c.moveTo(0, 0); for (i = 0; i <= 48; i++) { x = i / 48; c.lineTo(x * w, -h * (0.55 + a * Math.sin(x * TAU * n + ph) + a * 0.45 * Math.sin(x * TAU * n * 2 + ph * 2.3))); } c.lineTo(w, 0); c.closePath(); p.fill(color); }
  function tree(p, x, y, k, trunk, dark, mid, lite) { p.at(x, y, k, 0, function (q) { q.path(trunk, 'M-1.6 0 L-1 -14 L-6 -20 L0 -16 L5 -21 L1.2 -13 L1.8 0Z'); [[-7, -21, 7], [6, -22, 7.4], [0, -28, 8.6], [-3, -20, 7]].forEach(function (b) { q.oval(b[0], b[1], b[2], b[2] * 0.86, dark); }); [[-5, -25, 5], [5, -26, 5.4], [0, -31, 5.6]].forEach(function (b) { q.oval(b[0], b[1], b[2], b[2] * 0.8, mid); }); q.oval(-2, -33, 3, 2, lite).oval(-7, -27, 2.2, 1.5, lite).oval(5, -29, 2.4, 1.5, lite); }); }
  function bubble(p, x, y, k, f) { p.at(x, y, k, 0, function (q) { q.path(f, 'M-9 0 C-9 -8.6 9 -8.6 9 0 C9 5.4 3 6.6 -1 6 L-6 9.4 L-5 5 Q-9 3.6 -9 0Z'); }); }
  function heart(p, x, y, k, f) { p.at(x, y, k, 0, function (q) { q.path(f, 'M0 5 C-10 -1.6 -4.4 -8 0 -3 C4.4 -8 10 -1.6 0 5Z'); }); }
  /* 떠다니는 작은 조각들: 노래 시각으로 자리를 정하고 박에 맞춰 살짝 뛴다. kinds: 조각 목록 */
  function drift(g, m, kinds, n, o) {
    var i, s, q, x, y; n = g.lv > 1 ? Math.ceil(n / 3) : g.lv ? Math.ceil(n / 2) : n;
    for (i = 0; i < n; i++) { s = kinds[i % kinds.length]; q = T.fract(T.rnd(i + 3) + m.t * (o.vy || 0) * (0.7 + 0.6 * T.rnd(i + 40))); x = T.fract(T.rnd(i + 77) + m.t * (o.vx || 0)) * (g.W + 10) - 5 + Math.sin(m.t * 0.8 + i) * (o.wob || 2); y = g.H * (o.top + q * (o.bottom - o.top));
      g.put(s, x, y - (o.hop || 0) * m.hop(1, i % 2 ? 0.5 : 0), (o.k || 1) * (0.7 + 0.6 * T.rnd(i + 9)), (o.spin || 0) * m.t * (i % 2 ? 1 : -1) + i, (o.a || 1) * Math.min(1, q * 8, (1 - q) * 8)); }
  }

  var api = { LOOK: LOOK, dress: dress, buddy: buddy, runner: runner, star: star, cloud: cloud, skyline: skyline, hills: hills, tree: tree, bubble: bubble, heart: heart, drift: drift, dark: T_dark };
  root.GEM_BGA_CAST = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
