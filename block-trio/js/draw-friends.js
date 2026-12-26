/* 「서광 친구들」 그림: 인형뽑기의 직업 동물 인형 여섯. 귀와 모자 모양으로도 구별된다. */
(function (BT) {
  'use strict';
  const CAST = [
    {fur: '#ff9cc4', light: '#ffd3e6', dark: '#c8527f', ear: 'bunny', hat: 'toque'}, {fur: '#ffd34f', light: '#fff0ae', dark: '#b7801d', ear: 'bear', hat: 'beret'},
    {fur: '#58a8ee', light: '#aed8ff', dark: '#2362a3', ear: 'penguin', hat: 'cap'}, {fur: '#5fd6ab', light: '#bff5de', dark: '#23805f', ear: 'puppy', hat: 'pill'},
    {fur: '#ab86ee', light: '#dccbff', dark: '#6440ab', ear: 'fox', hat: 'scarf'}, {fur: '#ff9455', light: '#ffcba8', dark: '#b4501b', ear: 'cat', hat: 'cherry'},
  ];
  const TAU = Math.PI * 2;
  function face(c, k, mood) { // 100x100 안에 그린다
    const d = CAST[k], dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }, oval = (x, y, a, b, r, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
    const tri = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = col; c.stroke(); c.fill(); };
    for (const s of [-1, 1]) {
      const x = 50 + s * 27;
      if (d.ear === 'bunny') { oval(50 + s * 23, 19, 9, 19, s * .22, d.dark); oval(50 + s * 23, 18, 8, 18, s * .22, d.fur); oval(50 + s * 23, 19, 4, 12, s * .22, '#ffe6f0'); }
      if (d.ear === 'bear') { dot(x + s * 5, 24, 14, d.dark); dot(x + s * 5, 23, 13, d.fur); dot(x + s * 5, 24, 7, d.light); }
      if (d.ear === 'puppy') { oval(50 + s * 41, 46, 11, 23, -s * .3, d.dark); }
      if (d.ear === 'fox') { tri([[50 + s * 13, 22], [50 + s * 40, 6], [50 + s * 43, 38]], d.fur); tri([[50 + s * 24, 22], [50 + s * 36, 14], [50 + s * 38, 32]], '#f3eaff'); }
      if (d.ear === 'cat') { tri([[50 + s * 12, 19], [50 + s * 35, 9], [50 + s * 41, 34]], d.fur); tri([[50 + s * 23, 20], [50 + s * 33, 15], [50 + s * 36, 27]], '#ffe2cf'); }
      if (d.ear === 'penguin') oval(50 + s * 44, 62, 7, 15, -s * .4, d.dark);
    }
    oval(50, 57, 43, 39, 0, d.dark); oval(50, 55, 43, 38, 0, d.fur); oval(42, 34, 24, 10, -.2, d.light);
    if (d.ear === 'penguin') { oval(37, 60, 17, 20, 0, '#f6fbff'); oval(63, 60, 17, 20, 0, '#f6fbff'); oval(50, 70, 24, 16, 0, '#f6fbff'); } else if (d.ear === 'fox') { oval(30, 72, 17, 14, .4, '#fbf7ff'); oval(70, 72, 17, 14, -.4, '#fbf7ff'); oval(50, 74, 14, 12, 0, '#fbf7ff'); } else oval(50, 70, 17, 13, 0, '#fffaf3');
    if (d.ear === 'puppy') oval(68, 52, 13, 15, .2, d.dark + '66');
    if (d.ear === 'cat') { c.strokeStyle = d.dark; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(50 + s * 27, 67); c.lineTo(50 + s * 41, 64); c.moveTo(50 + s * 27, 73); c.lineTo(50 + s * 40, 75); } c.stroke(); }
    for (const s of [-1, 1]) {
      if (mood === 'joy') { c.strokeStyle = '#2b1c30'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(50 + s * 18, 58, 7, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      else { oval(50 + s * 18, 56, 6, 7.5, 0, '#2b1c30'); dot(50 + s * 18 + 2, 53, 2.4, '#fff'); }
      oval(50 + s * 30, 67, 6, 4, 0, 'rgba(255,90,120,.42)');
    }
    if (d.ear === 'penguin') { c.fillStyle = '#ffa02e'; c.beginPath(); c.moveTo(42, 65); c.lineTo(58, 65); c.lineTo(50, 74); c.closePath(); c.fill(); }
    else { oval(50, 65, 5, 3.6, 0, '#5b2c35'); c.strokeStyle = '#5b2c35'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.arc(45.5, 70, 4.5, .2, Math.PI - .2); c.moveTo(59, 71); c.arc(54.5, 70, 4.5, .2, Math.PI - .2); c.stroke(); if (mood === 'joy') { oval(50, 76, 6, 5, 0, '#a83249'); } }
    if (d.hat === 'toque') { dot(40, 13, 10, '#fff'); dot(60, 13, 10, '#fff'); dot(50, 9, 11, '#fff'); c.fillStyle = '#fff'; c.fillRect(35, 13, 30, 14); c.fillStyle = '#e8639a'; c.fillRect(35, 24, 30, 4); }
    if (d.hat === 'beret') { oval(50, 21, 24, 9, -.1, '#8a4a20'); oval(50, 19, 24, 9, -.1, '#b56a35'); dot(52, 10, 3, '#8a4a20'); }
    if (d.hat === 'cap') { oval(50, 23, 24, 11, 0, '#173f70'); c.fillStyle = '#ffd34f'; c.fillRect(27, 25, 46, 5); oval(50, 32, 20, 4, 0, '#0d2747'); }
    if (d.hat === 'pill') { c.fillStyle = '#176a58'; c.beginPath(); c.ellipse(50, 24, 19, 6, 0, 0, TAU); c.fill(); c.fillRect(33, 12, 34, 12); oval(50, 12, 17, 5, 0, '#23957c'); dot(50, 18, 3.4, '#ffe07a'); }
    if (d.hat === 'scarf') { tri([[30, 90], [70, 90], [50, 96]], '#4c2a93'); tri([[62, 88], [80, 82], [78, 95]], '#ffd34f'); }
    if (d.hat === 'cherry') { oval(50, 20, 15, 8, 0, '#fff4e6'); dot(50, 11, 7, '#e23350'); dot(48, 9, 2, '#ffc3cd'); }
  }
  function gold(c) { c.fillStyle = '#8f5a00'; c.beginPath(); c.arc(50, 53, 42, 0, TAU); c.fill(); c.fillStyle = '#ffcb35'; c.beginPath(); c.arc(50, 50, 42, 0, TAU); c.fill(); c.strokeStyle = '#fff0b0'; c.lineWidth = 5; c.beginPath(); c.arc(50, 50, 33, 0, TAU); c.stroke(); c.fillStyle = '#a53126'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 11 : 25; c.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); } c.closePath(); c.fill(); c.fillStyle = '#ffffffaa'; c.beginPath(); c.ellipse(34, 25, 13, 6, -.6, 0, TAU); c.fill(); }
  function sleep(c) { c.fillStyle = '#59616f'; c.beginPath(); c.ellipse(50, 57, 43, 39, 0, 0, TAU); c.fill(); c.fillStyle = '#99a3b3'; c.beginPath(); c.ellipse(50, 54, 43, 38, 0, 0, TAU); c.fill(); c.strokeStyle = '#3b414d'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); for (const x of [32, 68]) { c.moveTo(x + 8, 54); c.arc(x, 54, 8, .15, Math.PI - .15); } c.stroke(); c.fillStyle = '#e9eef6'; c.font = '900 26px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('Zz', 52, 34); }
  BT.friendFace = face;
  BT.drawFriends = canvas => {
    const c = canvas.getContext('2d'), v = {cell: 34}; let W = 0, H = 0, dpr = 1, box, nextBox, tall, sprites = new Map(), pos = new Map(), bits = [], calm = false, shake = 0, joy = 0;
    v.calm = b => calm = b;
    v.resize = (w, h, d) => {
      W = w; H = h; dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); sprites = new Map(); tall = w > h * .9;
      const top = tall ? 8 : 66, S = v.cell = Math.floor(Math.min((h - top - 12) / 12, (w - (tall ? 210 : 18)) / 7)), bw = S * 7, bh = S * 12;
      box = {x: Math.round((w - bw) / 2), y: Math.round(top + (h - top - 8 - bh) / 2), w: bw, h: bh}; nextBox = tall ? [box.x + bw + 16, box.y, 78, 250] : [Math.min(w - 248, Math.max(72, box.x + bw - 244)), box.y - 60, 244, 52];
    };
    const sprite = (k, type, mood) => { const id = type === 'doll' ? k + (mood || '') : type; if (!sprites.has(id)) { const n = Math.ceil(v.cell * dpr * 1.04), s = document.createElement('canvas'); s.width = s.height = n; const x = s.getContext('2d'); x.scale(n / 100, n / 100); type === 'gold' ? gold(x) : type === 'sleep' ? sleep(x) : face(x, k, mood); sprites.set(id, s); } return sprites.get(id); };
    const put = (cell, x, y, size, mood) => c.drawImage(sprite(cell.k, cell.type, mood), x - size / 2, y - size / 2, size, size);
    v.event = e => {
      const at = p => [p.x + .5, p.y - 3 + .5];
      if (e.type === 'pop') {
        if (!calm) for (const p of e.cells) { const [x, y] = at(p), col = CAST[p.k] || {fur: '#ffd34f', light: '#fff'}; for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, s = 2 + Math.random() * 5; bits.push({x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, t: 1.25, color: i % 2 ? col.fur : col.light, s: .07 + Math.random() * .1, wait: 180}); } }
        const n = e.cells.length, x = e.cells.reduce((s, p) => s + p.x, 0) / n + .5, y = Math.max(.8, e.cells.reduce((s, p) => s + p.y, 0) / n - 3);
        bits.push({text: e.chain > 1 ? e.chain + '연쇄!' : '+' + e.gained, sub: e.chain > 1 ? '+' + e.gained : '', x: Math.max(1.6, Math.min(5.4, x)), y, vx: 0, vy: -1.6, t: 1.3, size: .55 + Math.min(4, e.chain) * .16}); joy = 1; if (e.chain > 1 && !calm) shake = Math.min(1, e.chain / 5);
      }
      if (e.type === 'rise' && calm) pos.clear();
    };
    v.draw = (g, dt) => {
      const S = v.cell; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      shake = Math.max(0, shake - dt / 300); joy = Math.max(0, joy - dt / 600); c.save(); c.translate(box.x + Math.sin(shake * 40) * shake * 4, box.y);
      const frame = (o, col) => { c.fillStyle = col; c.beginPath(); c.roundRect ? c.roundRect(-o, -o, box.w + o * 2, box.h + o * 2, 10 + o) : c.rect(-o, -o, box.w + o * 2, box.h + o * 2); c.fill(); }; frame(9, '#2f8a7c'); frame(6, '#7fd6c0'); frame(2, '#ffd978'); frame(0, '#33204f');
      c.save(); c.beginPath(); c.rect(0, 0, box.w, box.h); c.clip();
      for (let x = 0; x < 7; x++) if (x % 2) { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(x * S, 0, S, box.h); }
      if (!g.over) { c.fillStyle = 'rgba(255,120,150,.14)'; c.fillRect(3 * S, 0, S, S); }
      const t = g.trio; if (t) { const y = g.ghostY(); t.cells.forEach((d, i) => { c.globalAlpha = .43; put(d, (t.x + .5) * S, (y - 5 + i + .5) * S, S * .92); }); c.globalAlpha = 1; }
      const popping = new Set(g.popping.map(([x, y]) => y * 7 + x)), seen = new Set(), k = Math.min(1, dt / 1000 * 20);
      const glide = (d, x, y, fast) => { let p = pos.get(d.id); if (!p) pos.set(d.id, p = {x, y: y - (!calm && d.type === 'sleep' ? -1 : 0), v: 0}); p.x += (x - p.x) * Math.min(1, k * 1.9); if (Math.abs(p.x - x) < .02) p.x = x; if (fast) p.y += (y - p.y) * Math.min(1, k * 1.6); else if (p.y < y) { p.v += 70 * dt / 1000; p.y = Math.min(y, p.y + p.v * dt / 1000); if (p.y === y) { p.hit = 1; p.v = 0; } } else p.y += (y - p.y) * k; p.hit = Math.max(0, (p.hit || 0) - dt / 160); seen.add(d.id); return p; };
      g.grid.forEach((r, y) => r.forEach((d, x) => { if (!d) return; const p = glide(d, x, y), pop = popping.has(y * 7 + x), cx = (p.x + .5) * S, cy = (p.y - 3 + .5) * S; if (pop) { p.pop = Math.min(1, (p.pop || 0) + dt / 280); const z = p.pop < .55 ? 1 + p.pop * .35 : Math.max(0, 1.2 * (1 - (p.pop - .55) / .45)); c.save(); c.shadowColor = '#fff'; c.shadowBlur = 10; put(d, cx, cy, S * z, 'joy'); c.restore(); } else { const q = calm ? 0 : Math.sin(p.hit * Math.PI) * .1; c.save(); c.translate(cx, cy + S / 2); c.scale(1 + q, 1 - q); if (g.over) c.globalAlpha = .55; put(d, 0, -S / 2, S * .98); c.restore(); } }));
      if (t) t.cells.forEach((d, i) => { const p = glide(d, t.x, t.y - 2 + i, true); put(d, (p.x + .5) * S, (p.y - 3 + .5) * S, S * 1.02); });
      for (const id of pos.keys()) if (!seen.has(id)) pos.delete(id); c.restore();
      bits = bits.filter(b => (b.wait > 0 ? (b.wait -= dt, true) : (b.t -= dt / (b.text ? 700 : 420)) > 0));
      for (const b of bits) { if (b.wait > 0) continue; b.x += b.vx * dt / 1000; b.y += b.vy * dt / 1000; if (!b.text) b.vy += 20 * dt / 1000; c.globalAlpha = Math.max(0, Math.min(1, b.t * 1.5)); if (b.text) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = '#441a5c'; c.font = `900 ${S * b.size}px system-ui,sans-serif`; c.strokeText(b.text, b.x * S, b.y * S); c.fillStyle = '#ffe97d'; c.fillText(b.text, b.x * S, b.y * S); if (b.sub) { c.font = `800 ${S * .4}px system-ui,sans-serif`; c.strokeText(b.sub, b.x * S, (b.y + b.size * .8) * S); c.fillStyle = '#fff'; c.fillText(b.sub, b.x * S, (b.y + b.size * .8) * S); } } else { c.fillStyle = b.color; c.beginPath(); c.arc(b.x * S, b.y * S, b.s * S, 0, TAU); c.fill(); } }
      c.globalAlpha = 1; const left = g.untilRise(); if (left !== null && !g.over) { c.fillStyle = left <= 2 ? '#ffb3c4' : '#cdb9e6'; c.font = '800 12px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const label = tall ? '잠든 인형 ' + left + '번 뒤' : '잠든 인형\n' + left + '번 뒤';
        const x = tall ? -54 : nextBox[0] / 2 - box.x, y = tall ? 22 : -34;
        c.save(); c.translate(x, y); c.fillStyle = '#241337'; c.fillRect(tall ? -49 : -32, -20, tall ? 98 : 64, 40);
        c.fillStyle = left <= 2 ? '#ffb3c4' : '#fff0bf';
        label.split('\n').forEach((s, i) => c.fillText(s, 0, tall ? 0 : i * 16 - 8)); c.restore(); } c.restore();
      const [nx, ny, nw, nh] = nextBox; c.fillStyle = 'rgba(25,10,45,.74)'; c.beginPath(); c.roundRect ? c.roundRect(nx, ny, nw, nh, 12) : c.rect(nx, ny, nw, nh); c.fill(); c.fillStyle = '#e2cdf5'; c.font = '700 11px system-ui,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('다음', nx + 8, ny + 6);
      g.next.forEach((ks, n) => ks.forEach((kk, i) => { const d = {k: kk, type: 'doll'}; c.globalAlpha = n ? .6 : 1; if (tall) put(d, nx + nw / 2, ny + 42 + i * 36 + n * 114, n ? 29 : 34); else put(d, nx + 72 + i * 29 + n * 92, ny + nh / 2, n ? 24 : 30); })); c.globalAlpha = 1;
      if (!tall) { c.fillStyle = '#c9b2df'; c.font = '600 10px system-ui'; c.fillText('위 → 아래', nx + 8, ny + 27); }
    };
    v.reset = () => { pos.clear(); bits = []; shake = joy = 0; };
    v.dispose = () => {};
    return v;
  };
})(window.BT);
