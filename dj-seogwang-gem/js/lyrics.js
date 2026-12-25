/* lyrics.js — 13번 DJ서광비트Gem 움직이는 가사(타이포그래피) (2026-12-24, 클로드 듀엣)
 *
 * bga.js가 지금 부를 줄을 알려 주면 노트 뒤쪽 캔버스에 글자 하나하나를 그린다.
 *  - 한 줄은 [자리잡기 × 나타나기 × 사라지기 × 색] 묶음 하나로 움직인다. 절·후렴·랩·브리지마다 어울리는 묶음을 돌려 쓰고,
 *    바로 앞줄과 같은 나타나기·사라지기는 고르지 않는다.
 *  - 중요한 낱말(js/lyrics-data.js에서 정함)은 크게 보인다. 괄호 속 추임새(ad)는 작게.
 *  - 낱말은 노래에서 나오는 때에 나타나고, 머무는 동안 박자에 맞춰 살짝 뛰며 색이 글자를 따라 흐른다.
 *  - 기어 위쪽(높이의 8~35%)에만 그려 판정선 근처에는 오지 않는다. 노트는 늘 이 위에 그려진다.
 *  - 움직임 줄이기: 제자리에서 가만히 바뀐다. 느린 기기: 색 흐름을 끄고 그리는 횟수를 줄인다. 번쩍이는 효과는 없다.
 */
(function (root) {
  'use strict';
  var LEAD = 0.12; /* 소리보다 살짝 먼저 떠야 같이 들린다 */
  var TAU = Math.PI * 2, TOP = 0.08, BOTTOM = 0.35, SHARE = 0.42; /* SHARE: 가사 캔버스 높이 ÷ 기어 높이(showtime.css와 같은 값) */

  /* 구간마다 쓰는 묶음: [자리, 나타나기, 사라지기] */
  var POOLS = {
    intro: [['center', 'wave', 'float'], ['arc', 'spread', 'spread'], ['stairs', 'drop', 'wind']],
    verse: [['center', 'rise', 'wind'], ['sides', 'slide', 'wipe'], ['stairs', 'type', 'float'], ['stack', 'flip', 'gather'], ['tilt', 'track', 'spread'], ['arc', 'swing', 'fall']],
    pre: [['stairs', 'slide', 'wind'], ['tilt', 'gather', 'spread'], ['sides', 'track', 'float'], ['stack', 'spin', 'gather'], ['center', 'type', 'scatter']],
    chorus: [['stack', 'burst', 'scatter'], ['tilt', 'stamp', 'wind'], ['arc', 'spin', 'gather'], ['stack', 'drop', 'fall'], ['sides', 'spread', 'scatter'], ['stairs', 'flip', 'spread'], ['center', 'gather', 'float'], ['tilt', 'burst', 'fall']],
    rap: [['sides', 'stamp', 'wipe'], ['stairs', 'type', 'scatter'], ['stack', 'stamp', 'gather'], ['tilt', 'slide', 'wind'], ['stairs', 'flip', 'fall']],
    break: [['stack', 'stamp', 'scatter'], ['sides', 'burst', 'spread'], ['tilt', 'drop', 'fall']],
    bridge: [['arc', 'swing', 'float'], ['center', 'track', 'spread'], ['stack', 'wave', 'wind'], ['stairs', 'rise', 'gather']],
    outro: [['arc', 'wave', 'float'], ['stack', 'spread', 'scatter'], ['center', 'track', 'spread'], ['tilt', 'burst', 'gather']]
  };
  /* 글자색 짝. 두 색 사이를 물결처럼 오간다. 모두 밝은 색이라 어두운 배경에서 읽힌다. */
  var COLORS = {
    verse: [['#ffffff', '#a9dcff'], ['#fff3d6', '#ffc9a8'], ['#e6fff2', '#8ff0c8']],
    pre: [['#e8fbff', '#7fe3ff'], ['#fdf0ff', '#d9a8ff'], ['#f4ffd8', '#c6f27a']],
    chorus: [['#fff2b8', '#ff9fdc'], ['#ffffff', '#ffc94f'], ['#ffd9f4', '#8fe4ff'], ['#d8fff0', '#ffe36e']],
    rap: [['#ffffff', '#62ecff'], ['#f3ffb0', '#7dffb0'], ['#ffe0d0', '#ff9a7a']]
  };
  COLORS.intro = COLORS.outro = COLORS.bridge = COLORS.pre; COLORS.break = COLORS.rap;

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

  /* 곡 한 곡의 줄마다 묶음을 정한다. 같은 곡은 늘 같은 순서라 익숙해질 수 있고, 연달아 같은 움직임은 없다. */
  function plan(lines, seed) {
    var used = {}, prev = null, out = [];
    (lines || []).forEach(function (l, i) {
      var s = POOLS[l.section] ? l.section : 'verse', pool = POOLS[s], cols = COLORS[s], n = used[s] || 0, pick = null, k, c;
      for (k = 0; k < pool.length; k++) {
        c = pool[(n + k + (seed || 0)) % pool.length];
        if (!prev || (c[1] !== prev.enter && c[2] !== prev.leave && c[0] !== prev.layout)) { pick = c; break; }
      }
      if (!pick) for (k = 0; k < pool.length; k++) { c = pool[(n + k + (seed || 0)) % pool.length]; if (c[1] !== prev.enter && c[2] !== prev.leave) { pick = c; break; } }
      if (!pick) { pick = pool[n % pool.length]; k = 0; }
      used[s] = n + k + 1;
      var color = cols[(n + (seed || 0)) % cols.length];
      prev = { layout: l.ad ? 'ad' : pick[0], enter: pick[1], leave: pick[2], color: color, index: i };
      out.push(prev);
    });
    return out;
  }

  /* 낱말마다 나타나는 때. words가 없으면 줄 길이의 앞 70%에 글자 수만큼 나눈다. */
  function timesOf(line) {
    var words = String(line.text).split(' ').filter(Boolean), at = line.words, total = words.join('').length || 1, seen = 0, span = Math.max(0.2, (line.end - line.start) * 0.7);
    return words.map(function (w, i) {
      var t = at && at.length === words.length ? at[i] : line.start + span * seen / total;
      seen += w.length; return t - LEAD;
    });
  }
  /* 크게 보일 낱말들. 정해 두지 않은 줄은 가장 긴 낱말 하나. */
  function keyWords(line, words) {
    var i, best = -1, len = 1, n;
    if (line.ad) return [];
    if (line.keys && line.keys.length) return line.keys;
    for (i = 0; i < words.length; i++) { n = words[i].replace(/[^0-9A-Za-z가-힣]/g, '').length; if (n > len) { len = n; best = i; } }
    return words.length > 1 && best >= 0 ? [best] : [];
  }

  /* 글자 자리 정하기. measure(글자, 크기) → 폭. 돌려주는 좌표는 글자 가운데. */
  function arrange(line, style, W, H, measure) {
    var words = String(line.text).split(' ').filter(Boolean), at = timesOf(line), keys = keyWords(line, words), lay = style.layout;
    var base = clamp(W * 0.088, 22, 38) * (line.ad ? 0.68 : 1), pad = 8, room = W - pad * 2, y0 = H * TOP, y1 = H * BOTTOM;
    var items = words.map(function (w, i) {
      var big = keys.indexOf(i) >= 0, s = base * (big ? (lay === 'stack' ? 1.75 : 1.3) : lay === 'stack' ? 0.88 : 1), chars = w.split(''), cw = chars.map(function (c) { return measure(c, s); }), sum = cw.reduce(function (a, b) { return a + b; }, 0);
      if (big && lay === 'stack') { var grow = clamp(room * 0.72 / keys.length / sum, 1, 1.4); s *= grow; sum *= grow; cw = cw.map(function (v) { return v * grow; }); } /* 짧은 낱말은 더 크게 */
      if (sum > room) { var f = room / sum; s *= f; cw = cw.map(function (v) { return v * f; }); sum = room; }
      return { i: i, key: big, s: s, chars: chars, cw: cw, w: sum, t: at[i] };
    });
    /* 줄 나누기: stack은 큰 낱말을 혼자 한 줄에, stairs는 두 낱말쯤씩 */
    var rows = [], row = null, limit = lay === 'stairs' ? room * 0.66 : lay === 'sides' ? room * 0.8 : lay === 'arc' ? room * 0.92 : room;
    items.forEach(function (it) {
      var gap = it.s * 0.24, alone = lay === 'stack' && row && row.key !== it.key;
      if (!row || alone || row.w + gap + it.w > limit) { row = { items: [], w: 0, h: 0, key: it.key }; rows.push(row); gap = 0; }
      it.x = row.w + gap; row.w += gap + it.w; row.h = Math.max(row.h, it.s * 1.16); row.items.push(it);
    });
    var tall = rows.reduce(function (a, r) { return a + r.h; }, 0), shrink = Math.min(1, (y1 - y0) / tall), y = y0 + ((y1 - y0) - tall * shrink) * (line.ad ? 0.8 : 0.42), glyphs = [];
    rows.forEach(function (r, ri) {
      var w = r.w * shrink, free = room - w, x = pad + free / 2;
      if (lay === 'stairs') x = pad + free * (rows.length > 1 ? 0.08 + 0.84 * ri / (rows.length - 1) : 0.5);
      if (lay === 'sides') x = pad + free * (rows.length > 1 ? (ri % 2 ? 0.94 : 0.06) : 0.5);
      r.items.forEach(function (it) {
        var gx = x + it.x * shrink, s = it.s * shrink;
        it.chars.forEach(function (ch, ci) {
          var cw = it.cw[ci] * shrink;
          glyphs.push({ ch: ch, s: s, x: gx + cw / 2, y: y + r.h * shrink / 2 + (r.h * shrink - s * 1.16) * 0.3, rot: 0, t: it.t + Math.min(0.03, 0.16 / it.chars.length) * ci, word: it.i, key: it.key, wx: x + (it.x + it.w / 2) * shrink, ci: ci, cn: it.chars.length });
          gx += cw;
        });
      });
      y += r.h * shrink;
    });
    glyphs.forEach(function (g, i) {
      g.i = i;
      if (lay === 'arc') { var u = (g.x - W / 2) / (W / 2); g.y += u * u * base * 0.75 - base * 0.2; g.rot = u * 0.2; }
      if (lay === 'tilt') { var a = -0.075, dx = g.x - W / 2, dy = g.y - (y0 + y1) / 2; g.x = W / 2 + dx * Math.cos(a) - dy * Math.sin(a); g.y = (y0 + y1) / 2 + dx * Math.sin(a) + dy * Math.cos(a); g.rot = a; }
    });
    return glyphs;
  }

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
    var o = { x: g.x, y: g.y, k: 1, sx: 1, kx: 0, r: g.rot, a: 1, mix: 0 };
    if (t < g.t && at == null) { o.a = 0; return o; }
    if (at != null && at < g.t) { o.a = 0; return o; }
    var age = t - g.t;
    if (age < DUR[style.enter]) enterPose(style.enter, g, age, W, o);
    var beat = t * (Number(bpm) || 120) / 60;
    o.k *= 1 + pulseAt(t, bpm) * (g.key ? 0.085 : 0.035);
    if (style.enter === 'wave' || style.enter === 'swing') o.y += Math.sin(beat * Math.PI / 2 - g.i * 0.55) * g.s * 0.07;
    if (lively) o.mix = 0.5 + 0.5 * Math.sin(beat * Math.PI / 2 - g.i * 0.5);
    if (at != null) leavePose(style.leave, g, clamp((t - at) / OUT, 0, 1), W, n, o);
    return o;
  }

  function create(canvas, doc) {
    doc = doc || root.document;
    var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null, W = 0, H = 0, ratio = 1;
    var cur = null, leaving = [], plans = null, planFor = null, sprites = {}, count = 0, lastT = null, lastWall = null, slow = 0, low = false, still = false, skip = false;

    function font(s) { return '900 ' + s + 'px "Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif'; }
    function measureText(c, s) { ctx.font = font(100); return ctx.measureText(c).width * s / 100; }
    function resize() {
      var b = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: 0, height: 0 }, r = Math.min(2, root.devicePixelRatio || 1);
      if (!b.width || !b.height) return false;
      var gearH = b.height / SHARE;
      if (b.width !== W || gearH !== H || r !== ratio) { W = b.width; H = gearH; ratio = r; canvas.width = Math.round(W * r); canvas.height = Math.round(b.height * r); sprites = {}; count = 0; return true; }
      return false;
    }
    /* 글자 그림은 한 번 만들어 두고 다시 쓴다(그림자 계산이 비싸서) */
    function sprite(ch, s, color) {
      var px = Math.round(s), id = ch + px + color; if (sprites[id]) return sprites[id];
      if (count > 260) { sprites = {}; count = 0; }
      var c = doc.createElement('canvas'), m = px * 0.66, w = measureText(ch, px) + m * 2, h = px * 1.3 + m * 2, x;
      c.width = Math.max(1, Math.ceil(w * ratio)); c.height = Math.max(1, Math.ceil(h * ratio)); x = c.getContext('2d');
      x.setTransform(ratio, 0, 0, ratio, 0, 0); x.font = font(px); x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = color; x.shadowBlur = px * 0.5 * ratio; x.fillStyle = color; x.fillText(ch, w / 2, h / 2);
      x.shadowColor = 'rgba(5,2,16,.98)'; x.shadowBlur = px * 0.14 * ratio; x.shadowOffsetY = px * 0.05 * ratio; x.fillText(ch, w / 2, h / 2);
      x.shadowColor = 'transparent'; x.shadowOffsetY = 0; x.lineJoin = 'round'; x.lineWidth = Math.max(2.6, px * 0.13); x.strokeStyle = 'rgba(6,3,20,.95)'; x.strokeText(ch, w / 2, h / 2); x.fillText(ch, w / 2, h / 2);
      count++; return (sprites[id] = { c: c, w: w, h: h });
    }
    function drawLine(L, t, bpm) {
      var n = L.glyphs.length, lively = !low && !still;
      for (var i = 0; i < n; i++) {
        var g = L.glyphs[i], o;
        if (still) o = { x: g.x, y: g.y, k: 1, sx: 1, kx: 0, r: g.rot, a: L.at == null ? 1 : 0, mix: 0 };
        else o = pose(g, L.style, t, L.at, W, n, bpm, lively);
        if (o.a <= 0.01) continue;
        var A = sprite(g.ch, g.s, L.style.color[0]), c = Math.cos(o.r) * o.k * ratio, sn = Math.sin(o.r) * o.k * ratio;
        ctx.setTransform(c * o.sx, sn * o.sx, -sn + o.kx * ratio, c, o.x * ratio, o.y * ratio);
        ctx.globalAlpha = o.a * (L.line.ad ? 0.9 : 1); ctx.drawImage(A.c, -A.w / 2, -A.h / 2, A.w, A.h);
        if (o.mix > 0.02) { var B = sprite(g.ch, g.s, L.style.color[1]); ctx.globalAlpha *= o.mix; ctx.drawImage(B.c, -B.w / 2, -B.h / 2, B.w, B.h); }
      }
    }
    function clear() { cur = null; leaving = []; lastT = lastWall = null; slow = 0; low = false; if (canvas) { canvas.hidden = true; if (ctx && W) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); } } }

    /* 매 프레임 부른다. line: 지금 부를 줄(없으면 null), song: {lyrics, bpm, seed} */
    function show(line, now, reduced, song) {
      if (!ctx) return;
      if (lastT != null && (now < lastT - 0.05 || now > lastT + 1.5)) { cur = null; leaving = []; } /* 처음부터 다시 등 시간이 뛴 경우 */
      var frozen = lastT === now; lastT = now;
      if (still !== !!reduced) { still = !!reduced; cur = null; leaving = []; }
      if (!line && !cur && !leaving.length) { if (!canvas.hidden) canvas.hidden = true; return; }
      if (canvas.hidden) canvas.hidden = false;
      var fresh = resize();
      if (!W) return;
      if (song && planFor !== song.lyrics) { planFor = song.lyrics; plans = plan(song.lyrics, song.seed); }
      if (cur && cur.line !== line) { if (!still) { cur.at = now; leaving.push(cur); if (leaving.length > 2) leaving.shift(); } cur = null; }
      if (line && (!cur || fresh)) {
        var i = planFor ? planFor.indexOf(line) : -1, st = i >= 0 ? plans[i] : plan([line])[0];
        if (still) st = { layout: line.ad ? 'ad' : 'center', enter: 'type', leave: 'wipe', color: ['#ffffff', '#ffffff'] };
        cur = { line: line, style: st, glyphs: arrange(line, st, W, H, measureText), at: null };
      }
      var wall = root.performance && root.performance.now ? root.performance.now() : null;
      if (wall != null && lastWall != null && !frozen) { var d = wall - lastWall; if (d > 50 && d < 500) { if (++slow > 24) low = true; } else if (slow > 0) slow -= 0.5; }
      lastWall = wall;
      if (low) { skip = !skip; if (skip) return; }
      leaving = leaving.filter(function (L) { return now - L.at < OUT; });
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, canvas.width, canvas.height);
      var bpm = song && song.bpm;
      leaving.forEach(function (L) { drawLine(L, now, bpm); });
      if (cur) drawLine(cur, now, bpm);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    }
    return { show: show, clear: clear, setLow: function (v) { if (v) low = true; }, state: function () { return { text: cur ? cur.line.text : '', style: cur ? cur.style.enter : '', layout: cur ? cur.style.layout : '', low: low }; } };
  }
  var api = { create: create, plan: plan, arrange: arrange, pose: pose, pulseAt: pulseAt, timesOf: timesOf, keyWords: keyWords, POOLS: POOLS, COLORS: COLORS, DUR: DUR, LEAD: LEAD, TOP: TOP, BOTTOM: BOTTOM, OUT: OUT };
  root.GEM_LYRIC_STAGE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
