/* lyrics.js — 13번 DJ서광비트Gem 움직이는 가사(타이포그래피) (2026-12-24 처음, 2026-12-25 판 짜기 새로, 클로드 듀엣)
 *
 * bga.js가 지금 부를 줄을 알려 주면, js/lyric-type.js가 짠 판을 노트 뒤쪽 캔버스에 그린다.
 *  - 낱말은 노래에서 나오는 때에 나타나고, 머무는 동안 박자에 맞춰 살짝 뛰며 두 색이 글자를 따라 천천히 흐른다.
 *  - 노트가 먼저다. 글자는 밝기 상한이 있고(lyric-type.js의 LUM), 노트가 많이 떠 있을수록 옅어지고, 아래로 갈수록 옅어지며,
 *    노트와 롱노트 둘레에서는 부드럽게 비켜 난다(shy).
 *  - 글꼴은 곡을 시작할 때 그 곡 것 두 개만 받는다(곡마다 10~52KB). 못 받으면 기기 글꼴로 같은 판을 짠다.
 *  - 움직임 줄이기: 제자리에서 가만히 바뀐다. 느린 기기: 색 흐름을 끄고 그리는 횟수를 줄인다. 번쩍이는 효과는 없다.
 *  - 화면 크기는 처음과 크기가 바뀔 때만 읽는다. 매 프레임 읽지 않는다.
 */
(function (root) {
  'use strict';
  var TYPE = root.GEM_LYRIC_TYPE || (typeof require === 'function' ? require('./lyric-type.js') : null);
  var TAU = Math.PI * 2, FONT_V = 'type1225';
  var SHY = { least: 0.55, from: 2, full: 8, calm: 0.72 }; /* 위쪽에 뜬 노트가 from개면 그대로, full개면 least까지 옅어진다. 속이 어두운 촘촘한 구간 노트가 있으면 calm을 한 번 더 곱한다 */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function outCubic(p) { p = 1 - clamp(p, 0, 1); return 1 - p * p * p; }
  function outBack(p) { p = clamp(p, 0, 1) - 1; return 1 + 2.4 * p * p * p + 1.4 * p * p; }
  function outBounce(p) {
    p = clamp(p, 0, 1);
    if (p < 0.55) return p * p / 0.3025;
    if (p < 0.82) { p = (p - 0.685) / 0.135; return 1 - 0.14 * (1 - p * p); }
    p = (p - 0.91) / 0.09; return 1 - 0.04 * (1 - p * p);
  }
  function rand(i, k) { var x = Math.sin((i + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }

  var DUR = { rise: 0.38, slide: 0.36, type: 0.12, flip: 0.34, track: 0.5, swing: 0.6, wave: 0.42, spread: 0.46, drop: 0.5, gather: 0.5, spin: 0.46, burst: 0.4, stamp: 0.26 };
  var OUT = 0.38;
  /* 나타나는 동안의 글자 모습 */
  function enterPose(kind, g, age, W, o) {
    var p = clamp(age / DUR[kind], 0, 1), e = outCubic(p), q = 1 - e, b = outBack(p), s = g.s;
    o.a = clamp(p * 3, 0, 1);
    if (kind === 'rise') o.y += q * s * 1.1;
    else if (kind === 'slide') { o.x += (g.word % 2 ? 1 : -1) * q * W * 0.32; o.kx = (g.word % 2 ? 1 : -1) * q * 0.35; }
    else if (kind === 'type') { o.k *= 1.35 - 0.35 * e; }
    else if (kind === 'flip') { o.sx *= Math.max(0.04, Math.abs(Math.cos((1 - e) * Math.PI / 2 * (g.word % 2 ? 1 : 3)))); }
    else if (kind === 'track') { o.x += (g.x - W / 2) * q * 0.7; o.k *= 1 + q * 0.25; }
    else if (kind === 'swing') { var w = Math.cos(p * Math.PI * 2.5) * (1 - p) * 0.9; o.r += w; o.x -= Math.sin(w) * s * 0.5; o.y += (1 - Math.cos(w)) * s * -0.5; }
    else if (kind === 'wave') { o.y -= Math.sin(p * Math.PI) * s * 0.55 - q * s * 0.3; o.r += q * -0.3; }
    else if (kind === 'spread') { o.x += (g.wx - g.x) * (1 - b); o.k *= 0.35 + 0.65 * b; }
    else if (kind === 'drop') { o.y -= (1 - outBounce(p)) * s * 2.6; o.r += q * rand(g.i, 1) * 0.6; }
    else if (kind === 'gather') { o.x += rand(g.i, 2) * q * W * 0.4; o.y += rand(g.i, 3) * q * s * 2.6; o.r += rand(g.i, 4) * q * 2.4; o.k *= 1 + q * 0.5; }
    else if (kind === 'spin') { var th = q * Math.PI * 1.3, R = q * s * 2.2; o.x += Math.cos(th + g.i) * R; o.y += Math.sin(th + g.i) * R; o.r += q * 3; o.k *= 0.3 + 0.7 * e; }
    else if (kind === 'burst') { o.x += (W / 2 - g.x) * (1 - b) * 0.85; o.k *= Math.max(0.05, 0.15 + 0.85 * b); o.r += q * rand(g.i, 5) * 1.2; }
    else if (kind === 'stamp') { o.k *= 1 + q * 1.5; o.r += q * (g.word % 2 ? 0.22 : -0.22); }
  }
  /* 사라지는 동안의 글자 모습. p 0→1 */
  function leavePose(kind, g, p, W, n, o) {
    var e = p * p, s = g.s;
    if (kind === 'wipe') p = clamp((p * 1.6 - 0.6 * g.i / Math.max(1, n - 1)), 0, 1);
    o.a *= 1 - p;
    if (kind === 'scatter') { o.x += rand(g.i, 6) * outCubic(p) * W * 0.3; o.y += (rand(g.i, 7) * 1.8 - 0.4) * outCubic(p) * s; o.r += rand(g.i, 8) * p * 2.6; o.k *= 1 - 0.3 * p; }
    else if (kind === 'gather') { o.x += (W / 2 - g.x) * e; o.k *= 1 - 0.75 * e; }
    else if (kind === 'spread') { o.x += (g.x - W / 2) * outCubic(p) * 0.55; o.k *= 1 + 0.25 * p; }
    else if (kind === 'wind') { o.x += e * W * (0.35 + 0.15 * rand(g.i, 9)); o.y -= e * s * (0.8 + 0.8 * rand(g.i, 6)); o.r += e * 1.4; }
    else if (kind === 'float') { o.y -= outCubic(p) * s * (1.1 + 0.5 * rand(g.i, 7)); o.r += Math.sin(p * 5 + g.i) * 0.16; }
    else if (kind === 'fall') { o.y += e * s * 1.6; o.r += rand(g.i, 8) * e * 1.2; }
    else if (kind === 'wipe') { o.sx *= Math.max(0.05, 1 - p); }
  }
  /* 박자에 맞춘 작은 뜀(0~1). 1초에 두 번 반을 넘지 않게 빠른 곡은 두 박·네 박마다. */
  function pulseAt(t, bpm) {
    var stride = 1; bpm = Number(bpm) || 120; while (bpm / 60 / stride > 2.5) stride *= 2;
    var p = (t * bpm / 60 / stride) % 1; if (p < 0) p += 1; p = Math.max(0, 1 - p * 2.4); return p * p;
  }
  /* 한 글자의 지금 모습. at: 줄이 사라지기 시작한 때(없으면 null) */
  function pose(g, style, t, at, W, n, bpm, lively) {
    var o = { x: g.x, y: g.y, k: 1, sx: 1, kx: g.kx || 0, r: g.rot, a: 1, mix: 0 };
    if (t < g.t || (at != null && at < g.t)) { o.a = 0; return o; }
    var age = t - g.t, beat = t * (Number(bpm) || 120) / 60;
    if (age < DUR[style.enter]) enterPose(style.enter, g, age, W, o);
    o.k *= 1 + pulseAt(t, bpm) * (g.echo ? 0 : g.key ? 0.05 : 0.025);
    if (style.layout === 'wave' || style.layout === 'aside') o.y += Math.sin(beat * Math.PI / 2 - g.i * 0.55) * g.s * 0.07;
    if (g.tip) { var b = clamp((age - 0.35) / 0.5, 0, 1); o.r += g.tip * (1 - outBack(b)); o.y += (1 - outCubic(b)) * g.s * 0.12; } /* 넘어졌다가 일어선다 */
    if (g.smoke && age > 0.5) { o.y -= Math.sin(age * 1.6 + g.i) * g.s * 0.05; o.a *= 0.82 + 0.18 * Math.cos(age * 1.3 + g.i); }
    if (g.cut) o.cut = g.cut * outCubic((age - 0.18) / 0.2); /* 칼이 지나간 뒤에 어긋난다 */
    if (lively && !g.echo) o.mix = 0.5 + 0.5 * Math.sin(beat * Math.PI / 4 - g.i * 0.45);
    if (at != null) leavePose(style.leave, g, clamp((t - at) / OUT, 0, 1), W, n, o);
    return o;
  }
  /* 줄 전체의 느린 움직임. since: 줄이 시작된 뒤 지난 초 */
  function drift(move, since, W) {
    var u = clamp(since / 4, 0, 1);
    return move === 'grow' ? { k: 0.985 + 0.03 * u, x: 0, r: 0 } : move === 'sway' ? { k: 1, x: 0, r: Math.sin(since * 1.1) * 0.012 } : { k: 1, x: W * 0.012 * (1 - 2 * u), r: 0 };
  }
  /* 아래로 갈수록 옅게: 기어 높이의 35%까지 그대로, 판정선 쪽으로 가며 옅어져 50%에서 사라진다 */
  function depth(y, H) { return clamp(1 - (y / H - 0.35) / 0.15, 0, 1); }
  function shyness(count, calm) { return (1 - (1 - SHY.least) * clamp((count - SHY.from) / (SHY.full - SHY.from), 0, 1)) * (calm ? SHY.calm : 1); }

  function create(canvas, doc, opts) {
    doc = doc || root.document; opts = opts || {};
    var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null, W = 0, H = 0, ratio = 1, dirty = true;
    var cur = null, leaving = [], plans = null, planFor = null, songId = '', colors = TYPE.colorsOf(''), sprites = {}, count = 0, lastT = null, lastWall = null, slow = 0, low = false, still = false, skip = false, quiet = 1, drawn = false;
    var adv = {}, met = {}, loaded = {}, puff = null;

    function family(f) { return (loaded[songId] ? '"GemType ' + songId + ' ' + f + '",' : '') + '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif'; }
    function font(px, f) { return (loaded[songId] ? '400 ' : f === 'big' ? '900 ' : '700 ') + px + 'px ' + family(f); }
    /* 글꼴마다 글자가 네모 안에 앉는 자리와 크기가 달라, '한'의 실제 높이로 맞춘다 */
    function metric(f) {
      if (met[f]) return met[f]; ctx.font = font(100, f); ctx.textBaseline = 'alphabetic'; var m = ctx.measureText('한'), u = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent;
      return (met[f] = u > 20 ? { k: 82 / (u + d), c: (u - d) / 200 } : { k: 1, c: 0.36 });
    }
    function measure(c, f) { var id = f + c; if (adv[id] == null) { var k = metric(f).k; ctx.font = font(100, f); adv[id] = ctx.measureText(c).width * k / 100; } return adv[id]; }
    function forget() { adv = {}; met = {}; sprites = {}; count = 0; if (cur) cur.stale = true; }

    /* 곡의 글꼴 두 개를 받는다. 다 온 뒤에 지금 줄부터 새 글꼴로 다시 짠다. */
    function prepare(id) {
      if (!TYPE.BOOK[id] || loaded[id] != null || !root.FontFace || !doc.fonts) return;
      loaded[id] = false;
      Promise.all(['big', 'small'].map(function (f) { return new root.FontFace('GemType ' + id + ' ' + f, 'url(fonts/' + id + '-' + f + '.woff2?v=' + FONT_V + ')').load(); }))
        .then(function (fs) { fs.forEach(function (x) { doc.fonts.add(x); }); loaded[id] = true; if (id === songId) forget(); })
        .catch(function () { delete loaded[id]; });
    }
    function resize() {
      dirty = false;
      var b = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: 0, height: 0 }, r = Math.min(2, root.devicePixelRatio || 1);
      if (!b.width || !b.height) { dirty = true; return false; }
      var gearH = b.height / TYPE.SHARE;
      if (b.width !== W || gearH !== H || r !== ratio) { W = b.width; H = gearH; ratio = r; canvas.width = Math.round(W * r); canvas.height = Math.round(b.height * r); sprites = {}; count = 0; return true; }
      return false;
    }
    /* 글자 그림은 한 번 만들어 두고 다시 쓴다. 모양: fill 면, line 외곽선, soft 번진 연기, flame 위로 사그라짐, tile 테두리 칸, key 채운 칸 */
    function sprite(g, color) {
      var px = Math.max(6, Math.round(g.s)), id = g.f + g.ch + px + g.m + color; if (sprites[id]) return sprites[id];
      if (count > 260) { sprites = {}; count = 0; }
      var mt = metric(g.f), side = Math.max(measure(g.ch, g.f) * px, g.box || 0, px * 0.5), m = px * (g.m === 'soft' ? 0.6 : 0.34) + 2, w = side + m * 2, h = Math.max(px * 1.1, g.box || 0) + m * 2, c = doc.createElement('canvas'), x;
      c.width = Math.max(1, Math.ceil(w * ratio)); c.height = Math.max(1, Math.ceil(h * ratio)); x = c.getContext('2d');
      x.setTransform(ratio, 0, 0, ratio, 0, 0); x.font = font(px * mt.k, g.f); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = x.strokeStyle = color; x.lineJoin = 'round';
      var cx = w / 2, by = h / 2 + mt.c * px * mt.k;
      if (g.m === 'line') {
        x.lineWidth = clamp(px * 0.036, 1.3, 3.4) * 2; x.strokeText(g.ch, cx, by);
        x.globalCompositeOperation = 'destination-out'; x.fillText(g.ch, cx, by); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 0.16; x.fillText(g.ch, cx, by);
      } else if (g.m === 'soft') {
        x.shadowColor = color; x.shadowBlur = px * 0.22 * ratio; x.shadowOffsetX = w * 3 * ratio; x.fillText(g.ch, cx - w * 3, by); x.shadowColor = 'transparent'; x.shadowOffsetX = 0; x.globalAlpha = 0.5; x.fillText(g.ch, cx, by);
      } else if (g.m === 'flame') {
        var fg = x.createLinearGradient(0, h / 2 + px * 0.45, 0, h / 2 - px * 0.45); fg.addColorStop(0, color); fg.addColorStop(0.45, color); fg.addColorStop(1, 'rgba(' + parseInt(color.slice(1, 3), 16) + ',' + parseInt(color.slice(3, 5), 16) + ',' + parseInt(color.slice(5, 7), 16) + ',.3)'); x.fillStyle = fg; x.fillText(g.ch, cx, by);
        x.globalAlpha = 0.75; x.lineWidth = clamp(px * 0.02, 1, 2); x.strokeText(g.ch, cx, by);
      } else if (g.box) {
        var b = g.box, r = b * 0.14, bx = w / 2 - b / 2, y0 = h / 2 - b / 2; x.beginPath(); x.moveTo(bx + r, y0); x.arcTo(bx + b, y0, bx + b, y0 + b, r); x.arcTo(bx + b, y0 + b, bx, y0 + b, r); x.arcTo(bx, y0 + b, bx, y0, r); x.arcTo(bx, y0, bx + b, y0, r); x.closePath();
        if (g.m === 'key') { x.globalAlpha = 0.92; x.fill(); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out'; x.fillText(g.ch, cx, by); if (songId === 'first-travel') x.fillRect(bx, h / 2 - 0.6, b, 1.2); x.globalCompositeOperation = 'source-over'; }
        else { x.globalAlpha = 0.14; x.fill(); x.globalAlpha = 0.8; x.lineWidth = 1.3; x.stroke(); x.globalAlpha = 1; x.fillText(g.ch, cx, by); if (songId === 'first-travel') { x.globalCompositeOperation = 'destination-out'; x.fillRect(bx, h / 2 - 0.6, b, 1.2); x.globalCompositeOperation = 'source-over'; } }
      } else if (g.m === 'hole') { x.lineWidth = px * 0.42; x.strokeText(g.ch, cx, by); x.fillText(g.ch, cx, by); }
      else x.fillText(g.ch, cx, by);
      count++; return (sprites[id] = { c: c, w: w, h: h });
    }
    function stamp(S, cut) { /* cut: 가로로 잘라 위아래를 어긋나게 */
      if (!cut) { ctx.drawImage(S.c, -S.w / 2, -S.h / 2, S.w, S.h); return; }
      var d = S.w * cut * 0.5, ch = S.c.height, half = Math.floor(ch * 0.5), hh = S.h * half / ch;
      ctx.drawImage(S.c, 0, 0, S.c.width, half, -S.w / 2 + d, -S.h / 2 - 0.8, S.w, hh); ctx.drawImage(S.c, 0, half, S.c.width, ch - half, -S.w / 2 - d, -S.h / 2 + hh + 0.8, S.w, S.h - hh);
    }
    function drawMarks(L, t, bpm, base) {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = colors.line;
      L.marks.forEach(function (m, mi) {
        var p = still ? 1 : outCubic((t - m.t) / m.d); if (t < m.t && !still || p <= 0 || (L.at != null && L.at < m.t)) return;
        var a = m.a * (L.at == null ? 1 : 1 - clamp((t - L.at) / OUT, 0, 1)), n = m.p.length, end = p * (n - 1), i, my = 0, dx = 0, dy = 0, cx = 0, cy = 0, k = 1, age = t - m.t;
        for (i = 0; i < n; i++) { cx += m.p[i][0] / n; cy += m.p[i][1] / n; } my = cy;
        if (!still) { if (m.kind === 'beat') k = 1 + 0.1 * pulseAt(t, bpm); else if (m.kind === 'steam') { dy = -((age * 5) % 14) * 0.5; dx = Math.sin(age * 1.4 + mi) * 2; } else if (m.kind === 'lick') { dx = Math.sin(age * 5 + mi * 2) * 1.6; k = 1 + 0.05 * Math.sin(age * 4 + mi); } else if (m.kind === 'openL') dx = 9 * (1 - p); else if (m.kind === 'openR') dx = -9 * (1 - p); }
        ctx.globalAlpha = a * base * depth(my, H); ctx.lineWidth = m.w; ctx.setLineDash(m.dash || []);
        ctx.beginPath(); for (i = 0; i <= Math.floor(end); i++) { var X = cx + (m.p[i][0] - cx) * k + dx, Y = cy + (m.p[i][1] - cy) * k + dy; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
        if (end < n - 1) { i = Math.floor(end); var f = end - i, q0 = m.p[i], q1 = m.p[i + 1]; ctx.lineTo(cx + (q0[0] + (q1[0] - q0[0]) * f - cx) * k + dx, cy + (q0[1] + (q1[1] - q0[1]) * f - cy) * k + dy); }
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }
    function drawLine(L, t, bpm) {
      var n = L.glyphs.length, lively = !low && !still, base = quiet * (L.line.ad ? 0.85 : 1), D = still ? { k: 1, x: 0, r: 0 } : drift(L.style.move, t - L.line.start, W), cx = W / 2, cy = H * 0.24;
      var dc = Math.cos(D.r) * D.k * ratio, ds = Math.sin(D.r) * D.k * ratio, tx = (cx + D.x) * ratio - cx * dc + cy * ds, ty = cy * ratio - cx * ds - cy * dc;
      ctx.setTransform(dc, ds, -ds, dc, tx, ty); drawMarks(L, t, bpm, base);
      var poses = L.glyphs.map(function (g) { return still ? { x: g.x, y: g.y, k: 1, sx: 1, kx: g.kx, r: g.rot, a: L.at == null ? 1 : 0, mix: 0, cut: g.cut } : pose(g, L.style, t, L.at, W, n, bpm, lively); }), carved = false;
      function seat(o) { var c = Math.cos(o.r) * o.k, sn = Math.sin(o.r) * o.k; ctx.setTransform(dc, ds, -ds, dc, tx, ty); ctx.transform(c * o.sx, sn * o.sx, -sn + o.kx * c, c + o.kx * sn, o.x, o.y); }
      for (var i = 0; i < n; i++) {
        var g = L.glyphs[i], o = poses[i];
        if (g.over && !carved) { /* 큰 외곽선 위에 겹친 글자는 먼저 둘레를 파내 읽히게 */
          carved = true; ctx.globalCompositeOperation = 'destination-out';
          L.glyphs.forEach(function (z, q) { if (!z.over || poses[q].a <= 0.01) return; seat(poses[q]); ctx.globalAlpha = poses[q].a * 0.9; stamp(sprite({ ch: z.ch, f: z.f, s: z.s, m: 'hole' }, '#000000')); });
          ctx.globalCompositeOperation = 'source-over';
        }
        if (o.a <= 0.01) continue;
        var A = sprite(g, colors[g.tone]); seat(o);
        var al = o.a * base * depth(o.y, H); ctx.globalAlpha = al;
        stamp(A, o.cut);
        if (o.mix > 0.02 && g.tone === 'main') { ctx.globalAlpha = al * o.mix; stamp(sprite(g, colors.mix), o.cut); }
      }
    }
    /* 노트가 지나는 자리의 글자를 부드럽게 지운다. 노트 둘레는 늘 가사가 없을 때와 같은 배경이 된다. */
    function makePuff() {
      var c = doc.createElement('canvas'), n = 48, x; c.width = c.height = n; x = c.getContext('2d');
      for (var i = 0; i < 12; i++) { x.globalAlpha = 0.2; x.fillStyle = '#000'; var q = i * 1.35, r = 9 - i * 0.4; x.beginPath(); x.moveTo(q + r, q); x.arcTo(n - q, q, n - q, n - q, r); x.arcTo(n - q, n - q, q, n - q, r); x.arcTo(q, n - q, q, q, r); x.arcTo(q, q, n - q, q, r); x.closePath(); x.fill(); }
      return c;
    }
    function makeWay(rects) {
      if (!puff) puff = makePuff();
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-out';
      for (var i = 0; i < rects.length; i++) {
        var r = rects[i], p = 13, c = 16, x = r[0] - p, y = r[1] - p, w = r[2] + p * 2, h = r[3] + p * 2, u = [0, c, 48 - c, 48], ux = [x, x + c, x + w - c, x + w], uy = [y, y + Math.min(c, h / 2), y + h - Math.min(c, h / 2), y + h];
        for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) { var dw = ux[a + 1] - ux[a], dh = uy[b + 1] - uy[b]; if (dw > 0 && dh > 0) ctx.drawImage(puff, u[a], u[b], u[a + 1] - u[a], u[b + 1] - u[b], ux[a], uy[b], dw, dh); }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    function clear() { cur = null; leaving = []; lastT = lastWall = null; slow = 0; low = false; quiet = 1; drawn = false; if (canvas) { canvas.hidden = true; if (ctx && W) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); } } }

    /* 매 프레임 부른다. line: 지금 부를 줄(없으면 null), song: {id, lyrics, bpm} */
    function show(line, now, reduced, song) {
      if (!ctx) return;
      if (lastT != null && (now < lastT - 0.05 || now > lastT + 1.5)) { cur = null; leaving = []; } /* 처음부터 다시 등 시간이 뛴 경우 */
      var frozen = lastT === now, dt = lastT == null ? 0 : clamp(now - lastT, 0, 0.1); lastT = now;
      if (still !== !!reduced) { still = !!reduced; cur = null; leaving = []; }
      if (!line && !cur && !leaving.length) { if (!canvas.hidden) canvas.hidden = true; return; }
      if (canvas.hidden) { canvas.hidden = false; dirty = true; }
      var fresh = dirty && resize();
      if (!W) return;
      if (song && planFor !== song.lyrics) { planFor = song.lyrics; if (songId !== (song.id || '')) { songId = song.id || ''; colors = TYPE.colorsOf(songId); forget(); } plans = TYPE.plan(song.lyrics, songId); prepare(songId); }
      if (cur && cur.line !== line) { if (!still) { cur.at = now; leaving.push(cur); if (leaving.length > 2) leaving.shift(); } cur = null; }
      if (line && (!cur || fresh || cur.stale)) {
        var i = planFor ? planFor.indexOf(line) : -1, st = i >= 0 ? plans[i] : TYPE.plan([line], songId)[0], made = TYPE.arrange(line, st, songId, W, H, measure);
        cur = { line: line, style: st, glyphs: made.glyphs, marks: made.marks, at: null };
      }
      var wall = root.performance && root.performance.now ? root.performance.now() : null;
      if (wall != null && lastWall != null && !frozen) { var d = wall - lastWall; if (d > 50 && d < 500) { if (++slow > 24) low = true; } else if (slow > 0) slow -= 0.5; }
      lastWall = wall;
      if (frozen && drawn && !fresh) return; /* 멈춘 동안에는 다시 그리지 않는다 */
      if (low) { skip = !skip; if (skip) return; }
      leaving = leaving.filter(function (L) { return now - L.at < OUT; });
      var rects = opts.notes ? opts.notes(H * TYPE.SHARE) || [] : [];
      quiet += (shyness(rects.length, rects.some(function (r) { return r[4]; })) - quiet) * (1 - Math.exp(-dt / 0.45));
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, canvas.width, canvas.height);
      var bpm = song && song.bpm;
      leaving.forEach(function (L) { drawLine(L, now, bpm); });
      if (cur) drawLine(cur, now, bpm);
      if (rects.length) makeWay(rects);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; drawn = true;
    }
    return { show: show, clear: clear, prepare: prepare, resize: function () { dirty = true; }, setLow: function (v) { if (v) low = true; }, state: function () { return { text: cur ? cur.line.text : '', style: cur ? cur.style.enter : '', layout: cur ? cur.style.layout : '', low: low, quiet: quiet, fonts: !!loaded[songId] }; } };
  }
  var api = { create: create, plan: TYPE.plan, arrange: TYPE.arrange, pose: pose, pulseAt: pulseAt, depth: depth, shyness: shyness, timesOf: TYPE.timesOf, keyWords: TYPE.keyWords, DUR: DUR, OUT: OUT, SHY: SHY };
  root.GEM_LYRIC_STAGE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
