/* 게임마다 하나씩 있는 배경 그림. 첫 화면 카드, 준비 화면, 게임 뒤쪽에서 함께 쓴다. */
(function (BT) {
  'use strict';
  const TAU = Math.PI * 2;
  const oval = (c, x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(.1, a), Math.max(.1, b), r, 0, TAU); c.fill(); };
  const poly = (c, pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
  const fade = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, col]) => g.addColorStop(p, col)); return g; };
  const box = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };

  // 서광항공 비행기. 가운데가 (0, 0), 길이가 s.
  function plane(c, x, y, s, turn = 0) {
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(s / 100, s / 100);
    poly(c, [[-46, -3], [-55, -27], [-42, -27], [-27, -5]], '#e8623f'); oval(c, -45, -18, 3.4, 3.4, '#ffd978');
    poly(c, [[-6, 0], [-22, -17], [-14, -17], [14, -1]], '#b9cadb');
    c.fillStyle = '#f7fbff'; c.beginPath(); c.moveTo(-52, -5); c.quadraticCurveTo(-30, -11, 20, -10); c.quadraticCurveTo(46, -9, 51, 2); c.quadraticCurveTo(46, 9, 18, 9); c.quadraticCurveTo(-28, 9, -52, -5); c.fill();
    c.fillStyle = '#c6d6e6'; c.beginPath(); c.moveTo(-40, 1); c.quadraticCurveTo(0, 5, 50, 3); c.quadraticCurveTo(45, 9, 18, 9); c.quadraticCurveTo(-24, 9, -40, 1); c.fill();
    for (let i = 0; i < 9; i++) oval(c, -24 + i * 6.4, -3.6, 1.5, 1.9, '#3a648f'); poly(c, [[38, -6], [44, -4], [46, -1], [38, -1]], '#274b72');
    poly(c, [[-4, 3], [-24, 26], [-13, 26], [20, 4]], '#dfe9f3'); poly(c, [[-24, 26], [-13, 26], [-10, 23], [-21, 23]], '#e8623f'); oval(c, 1, 13, 7, 3.6, '#8da3ba'); oval(c, 7, 13, 2, 3.4, '#4d647c'); c.restore();
  }
  const cloud = (c, x, y, s, col) => { for (const [a, b, r] of [[-1, .12, .5], [-.35, -.18, .68], [.4, -.05, .56], [1, .16, .42]]) oval(c, x + a * s, y + b * s, r * s, r * s * .72, col); box(c, x - s * 1.4, y + s * .08, s * 2.8, s * .42, s * .2, col); };

  function apron(c, w, h) { // 수하물 블록: 해 질 녘 계류장
    const y = h * .7, u = Math.min(w, h * 1.3) / 100;
    c.fillStyle = fade(c, 0, 0, 0, y, [[0, '#173a70'], [.5, '#3f7db8'], [.84, '#f3b28a'], [1, '#ffd9a0']]); c.fillRect(0, 0, w, h);
    oval(c, w * .3, y - 5 * u, 13 * u, 13 * u, '#fff0bd66'); oval(c, w * .3, y - 5 * u, 8.5 * u, 8.5 * u, '#fff3cf');
    cloud(c, w * .14, h * .2, 7 * u, '#ffffff38'); cloud(c, w * .84, h * .13, 9 * u, '#ffffff30'); cloud(c, w * .56, h * .42, 6 * u, '#ffe2cc55');
    poly(c, [[0, y], [0, y - 8 * u], [w * .12, y - 11 * u], [w * .26, y - 6 * u], [w * .45, y - 9 * u], [w * .66, y - 5 * u], [w, y - 9 * u], [w, y]], '#5a6f9a');
    const tx = w * .1; c.fillStyle = '#2c4670'; c.fillRect(tx - 2 * u, y - 25 * u, 4 * u, 25 * u); poly(c, [[tx - 6 * u, y - 33 * u], [tx + 6 * u, y - 33 * u], [tx + 4 * u, y - 25 * u], [tx - 4 * u, y - 25 * u]], '#ffe6a6'); box(c, tx - 7 * u, y - 35 * u, 14 * u, 2.6 * u, u, '#2c4670'); c.fillRect(tx - .4 * u, y - 41 * u, .8 * u, 7 * u);
    c.fillStyle = fade(c, 0, y, 0, h, [[0, '#4b5f80'], [1, '#1c2f4c']]); c.fillRect(0, y, w, h - y);
    poly(c, [[w * .47, y], [w * .5, y], [w * .36, h], [w * .24, h]], '#ffd04d99'); for (let i = 0; i < 9; i++) { oval(c, (i + .5) * w / 9, y + 2 * u, u, .7 * u, '#fff2b0'); oval(c, (i + .5) * w / 9, y + 2 * u, 2.8 * u, 1.7 * u, '#ffe48a44'); }
  }
  function booth(c, w, h) { // 서광 친구들: 축제날 인형뽑기 방
    const u = Math.min(w, h * 1.3) / 100;
    c.fillStyle = fade(c, 0, 0, 0, h, [[0, '#4a2470'], [.6, '#8b3f97'], [1, '#3a1a5c']]); c.fillRect(0, 0, w, h);
    for (let x = 0, i = 0; x < w; x += 10 * u, i++) if (i % 2) { c.fillStyle = '#ffffff0b'; c.fillRect(x, 0, 10 * u, h); }
    for (const [x, col] of [[.2, '#ff9cd038'], [.78, '#8fd8ff30']]) poly(c, [[w * x - 3 * u, 0], [w * x + 3 * u, 0], [w * x + 27 * u, h], [w * x - 27 * u, h]], col);
    const flags = ['#ffd34f', '#5fd6ab', '#ff9cc4', '#58a8ee', '#ff9455'], n = Math.max(6, Math.round(w / (10 * u))), sag = t => 5 * u + Math.sin(t * Math.PI) * 9 * u; c.strokeStyle = '#ffe9b8'; c.lineWidth = .7 * u; c.beginPath(); for (let i = 0; i <= 24; i++) { const t = i / 24; i ? c.lineTo(t * w, sag(t)) : c.moveTo(0, sag(0)); } c.stroke();
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = t * w, y = sag(t); poly(c, [[x - 3.4 * u, y], [x + 3.4 * u, y], [x, y + 7.5 * u]], flags[i % 5]); }
    for (let i = 0; i < 26; i++) { const x = (i * 61.8 % 100) / 100 * w, y = h * (.25 + (i * 37 % 60) / 100); oval(c, x, y, (.5 + i % 3 * .35) * u, (.5 + i % 3 * .35) * u, '#fff3c466'); }
    const y = h * .84; c.fillStyle = fade(c, 0, y, 0, h, [[0, '#7fd6c0'], [.12, '#2f8a7c'], [1, '#1a5b54']]); c.fillRect(0, y, w, h - y); c.fillStyle = '#ffd978'; c.fillRect(0, y - 1.4 * u, w, 1.8 * u); for (let i = 0; i < 12; i++) oval(c, (i + .5) * w / 12, y + 5 * u, 1.3 * u, 1.3 * u, i % 2 ? '#fff6cf' : '#ffb84d');
  }
  function cafe(c, w, h) { // 과일 퐁당: 아침 볕이 드는 실습 카페
    const u = Math.min(w, h * 1.3) / 100, floor = h * .8;
    c.fillStyle = fade(c, 0, 0, 0, h, [[0, '#9ed8cf'], [1, '#dcf0dc']]); c.fillRect(0, 0, w, h);
    const ww = Math.min(w * .5, 62 * u), wx = w * .5 - ww / 2, wy = h * .2, wh = h * .42; box(c, wx - 2 * u, wy - 2 * u, ww + 4 * u, wh + 4 * u, 3 * u, '#fffaf0'); c.save(); c.beginPath(); c.rect(wx, wy, ww, wh); c.clip(); c.fillStyle = fade(c, 0, wy, 0, wy + wh, [[0, '#bfe9ff'], [1, '#fff4cf']]); c.fillRect(wx, wy, ww, wh); cloud(c, wx + ww * .3, wy + wh * .28, 6 * u, '#ffffffcc'); oval(c, wx + ww * .16, wy + wh, 17 * u, 12 * u, '#9fd08c'); oval(c, wx + ww * .74, wy + wh, 22 * u, 15 * u, '#86c07a'); c.restore(); c.fillStyle = '#fffaf0'; c.fillRect(w * .5 - .8 * u, wy, 1.6 * u, wh); c.fillRect(wx, wy + wh * .5, ww, 1.5 * u);
    poly(c, [[wx, wy], [wx + ww, wy], [wx + ww * 1.2, h], [wx - ww * .1, h]], '#fff6cc30');
    for (const s of [0, 1]) { const x = s ? w - 21 * u : 3 * u, y = h * .43; if (w > 80 * u) { box(c, x, y, 18 * u, 2 * u, u, '#b57445'); ['#f28c6a', '#ffd166', '#7fbf8e'].forEach((col, i) => { box(c, x + (2 + i * 5.4) * u, y - 7 * u, 4 * u, 7 * u, 1.2 * u, col); box(c, x + (2 + i * 5.4) * u, y - 8.4 * u, 4 * u, 2 * u, .7 * u, '#fff6e2'); }); } }
    const n = Math.max(6, Math.round(w / (9 * u))) | 1, sw = w / n, ah = 11 * u; for (let i = 0; i < n; i++) { const col = i % 2 ? '#fff8ea' : '#ef7a66'; c.fillStyle = col; c.fillRect(i * sw, 0, sw + 1, ah); oval(c, (i + .5) * sw, ah, sw / 2, 2.6 * u, col); } c.fillStyle = '#00000014'; c.fillRect(0, 0, w, 2.4 * u);
    c.fillStyle = fade(c, 0, floor, 0, h, [[0, '#d99a63'], [1, '#b06f42']]); c.fillRect(0, floor, w, h - floor); c.fillStyle = '#f3c08c'; c.fillRect(0, floor, w, 1.6 * u); c.fillStyle = '#8a512c22'; for (let i = 1; i < 4; i++) c.fillRect(0, floor + i * (h - floor) / 4, w, .6 * u);
  }
  const PAINT = {luggage: apron, friends: booth, fruit: cafe};

  // 평면 과일. 카드와 결과 화면에서 쓴다.
  const PEEL = [['#8fa2f0', '#35408f'], ['#ff6f7c', '#b80f2c'], ['#ff7b76', '#d3202f'], ['#c57ada', '#6b2585'], ['#ffc766', '#ee7d0a'], ['#ff7a70', '#bd1c26'], ['#eceb9a', '#a9ba3f'], ['#ffe76b', '#f0a800'], ['#cfe6a8', '#7fae5a'], ['#6fd673', '#1f7c33']];
  function fruit(c, level, x, y, r) {
    const [p, q] = PEEL[level - 1]; c.save(); c.translate(x, y); c.scale(r / 50, r / 50); const g = c.createRadialGradient(-16, -18, 4, 0, 0, 52); g.addColorStop(0, p); g.addColorStop(1, q); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 50, 0, TAU); c.fill(); c.save(); c.clip();
    if (level === 10) { c.fillStyle = '#11522ab0'; for (let i = -2; i < 3; i++) { c.beginPath(); for (let t = -50; t <= 50; t += 10) { const e = Math.sqrt(2500 - t * t) / 50; c.lineTo(i * 21 * e - 4 + (t / 10 & 1) * 4, t); } for (let t = 50; t >= -50; t -= 10) { const e = Math.sqrt(2500 - t * t) / 50; c.lineTo(i * 21 * e + 4 + (t / 10 & 1) * 4, t); } c.fill(); } }
    if (level === 8) { c.strokeStyle = '#fff7da'; c.lineWidth = 5; for (const i of [-34, -14, 14, 34]) { c.beginPath(); c.ellipse(0, 0, Math.abs(i), 50, 0, i < 0 ? Math.PI / 2 : -Math.PI / 2, i < 0 ? Math.PI * 1.5 : Math.PI / 2); c.stroke(); } }
    if (level === 9) { c.strokeStyle = '#fbfbdcb0'; c.lineWidth = 2; for (let i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * 13 - 30, -50); c.quadraticCurveTo(i * 13 + 14, 0, i * 13 - 10, 50); c.moveTo(-50, i * 12 + 12); c.quadraticCurveTo(0, i * 12 - 12, 50, i * 12 + 8); c.stroke(); } }
    if (level === 3) for (let i = 0; i < 16; i++) oval(c, -36 + i % 5 * 18 + (i / 5 & 1) * 9, -18 + (i / 5 | 0) * 18, 2.2, 3.4, '#ffe08a');
    c.restore(); oval(c, -19, -24, 11, 6, '#ffffff8c', -.6);
    if (level === 3) for (let i = 0; i < 5; i++) oval(c, Math.cos(i * TAU / 5) * 11, -44 + Math.sin(i * TAU / 5) * 4, 13, 5, '#4f9a37', i * TAU / 5);
    else if (level !== 1 && level !== 5 && level !== 8) { c.strokeStyle = level === 2 || level > 8 ? '#4f9a37' : '#6b4524'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -46); c.quadraticCurveTo(3, -60, 14, -66); c.stroke(); if (level === 6 || level === 2) oval(c, 22, -58, 13, 6, '#58a63e', .3); } else oval(c, 0, -44, 6, 4, level === 1 ? '#2b356f' : '#4f9a37');
    c.restore();
  }
  // 앞쪽에 놓는 주인공들. (x, y)는 아래 가운데, s는 전체 폭.
  function hero(c, name, x, y, s, best) {
    c.save(); c.translate(x, y); c.scale(s / 200, s / 200);
    if (name === 'luggage') { plane(c, 8, -128, 132, -.13); const put = (k, a, b, S) => { c.save(); c.translate(a, b); BT.bag(c, k, BT.LUGGAGE[k][1].map(([p, q], i) => ({x: p, y: q, gold: k === 'T' && !i})), S); c.restore(); }; oval(c, 0, -2, 98, 7, '#0a1c3850'); put('J', -92, -78, 38); put('O', 20, -78, 38); put('T', -20, -116, 38); }
    if (name === 'friends') { oval(c, 0, -4, 96, 8, '#20083a55'); for (const [k, a, b, z] of [[4, -48, -142, 82], [2, 34, -144, 82], [1, -98, -78, 84], [0, -36, -84, 90], [3, 30, -78, 84]]) { c.save(); c.translate(a - (k === 3 ? 0 : 0), b); c.scale(z / 100, z / 100); BT.friendFace(c, k, k % 2 ? '' : 'joy'); c.restore(); } }
    if (name === 'fruit') { const top = best || 10; oval(c, 0, -3, 94, 8, '#5b32184a'); fruit(c, top, -28, -62, 60); fruit(c, 5, 62, -36, 34); fruit(c, 3, 44, -92, 25); fruit(c, 1, 88, -80, 13); fruit(c, 2, -86, -18, 16); }
    c.restore();
  }
  BT.plane = plane;
  BT.scene = {
    names: Object.keys(PAINT), hero,
    // 화면 크기에 맞춰 캔버스를 다시 칠한다. front가 있으면 주인공도 함께 그린다.
    paint(canvas, name, front) {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (w < 2 || h < 2) return false; const d = Math.min(2, window.devicePixelRatio || 1), c = canvas.getContext('2d'); canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); c.setTransform(d, 0, 0, d, 0, 0); PAINT[name](c, w, h); if (front) front(c, w, h); return true;
    },
  };
})(window.BT);
