/* 「수하물 블록」 그림: 이어진 칸을 가방 하나로 그린다. */
(function (BT) {
  'use strict';
  const LOOK = { // 몸통, 밝은 면, 어두운 면, 손잡이와 끈
    I: ['#e9785c', '#ffab8f', '#a9442f', '#5b2a22'], O: ['#5f8fd8', '#9fc1f5', '#315a9c', '#f4d58a'], T: ['#8a6fd1', '#bca8f2', '#573f9b', '#f2c6e4'], S: ['#4fb08a', '#93dbbd', '#2a7558', '#fff0c4'],
    Z: ['#d95f8c', '#f7a3c0', '#97345b', '#ffe3b0'], L: ['#c79a55', '#ecca8f', '#87622a', '#5a3b1c'], J: ['#4a7480', '#87b0bb', '#274853', '#ffcf7d'],
  };
  function rounded(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
  // 여행 스티커: 색을 몰라도 가방 종류를 알아보게 모양이 모두 다르다.
  function sticker(c, k, x, y, r) {
    const [, light, dark] = LOOK[k]; c.save(); c.translate(x, y); c.rotate(-.18); c.fillStyle = '#fffaf0'; c.beginPath(); if (k === 'O' || k === 'L') rounded(c, -r, -r * .8, r * 2, r * 1.6, r * .3); else c.arc(0, 0, r, 0, 7); c.fill(); c.fillStyle = dark; c.strokeStyle = dark; c.lineWidth = r * .24; c.lineCap = 'round'; c.beginPath();
    if (k === 'I') { c.ellipse(-r * .2, r * .32, r * .3, r * .22, -.3, 0, 7); c.fill(); c.beginPath(); c.moveTo(r * .06, r * .28); c.lineTo(r * .06, -r * .55); c.lineTo(r * .42, -r * .36); c.stroke(); }
    else if (k === 'O') { for (const t of [-.4, 0, .4]) { c.moveTo(-r * .6, t * r); c.lineTo(r * (t ? .6 : .2), t * r); } c.stroke(); }
    else if (k === 'T') { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.571, q = r * (i % 2 ? .32 : .74); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); }
    else if (k === 'S') { c.moveTo(-r * .62, r * .4); c.lineTo(-r * .1, -r * .5); c.lineTo(r * .18, 0); c.lineTo(r * .34, -r * .2); c.lineTo(r * .66, r * .4); c.fill(); }
    else if (k === 'Z') { c.moveTo(0, r * .6); c.bezierCurveTo(-r * 1.1, -r * .15, -r * .5, -r * .85, 0, -r * .25); c.bezierCurveTo(r * .5, -r * .85, r * 1.1, -r * .15, 0, r * .6); c.fill(); }
    else if (k === 'L') { c.fillStyle = light; c.fillRect(-r * .7, -r * .5, r * 1.4, r); c.fillStyle = dark; c.arc(-r * .2, 0, r * .28, 0, 7); c.fill(); }
    else { c.arc(0, 0, r * .62, 0, 7); c.moveTo(-r * .62, 0); c.lineTo(r * .62, 0); c.moveTo(0, -r * .62); c.lineTo(0, r * .62); c.stroke(); }
    c.restore();
  }
  // cells: [{x, y, gold, first}] 칸 단위. 같은 가방의 칸끼리는 틈 없이 잇는다.
  function bag(c, k, cells, S, alpha = 1) {
    const [body, light, dark, strap] = LOOK[k], has = new Set(cells.map(p => p.x + ',' + Math.round(p.y))), g = Math.max(1, S * .035), R = S * .24;
    c.save(); c.globalAlpha = alpha;
    const paint = (color, inset, shift) => {
      c.fillStyle = color;
      for (const p of cells) {
        const yy = Math.round(p.y), L = has.has(p.x - 1 + ',' + yy), Rt = has.has(p.x + 1 + ',' + yy), U = has.has(p.x + ',' + (yy - 1)), D = has.has(p.x + ',' + (yy + 1));
        const x0 = p.x * S + (L ? -.5 : inset), y0 = p.y * S + (U ? -.5 : inset) + shift, x1 = (p.x + 1) * S - (Rt ? -.5 : inset), y1 = (p.y + 1) * S - (D ? -.5 : inset) + (D ? shift : 0), q = Math.max(1, R - inset);
        c.beginPath(); if (c.roundRect) c.roundRect(x0, y0, x1 - x0, y1 - y0, [L || U ? 0 : q, Rt || U ? 0 : q, Rt || D ? 0 : q, L || D ? 0 : q]); else c.rect(x0, y0, x1 - x0, y1 - y0); c.fill();
      }
    };
    paint(dark, g, 0); paint(body, g + S * .03, -S * .05); paint(light, g + S * .1, -S * .07); paint(body, g + S * .15, -S * .03);
    for (const p of cells) { // 칸마다 가로 홈, 가방 느낌
      c.strokeStyle = dark; c.globalAlpha = alpha * .32; c.lineWidth = Math.max(1, S * .045); c.beginPath();
      for (const t of [.36, .62]) { c.moveTo((p.x + .22) * S, (p.y + t) * S); c.lineTo((p.x + .78) * S, (p.y + t) * S); } c.stroke();
    }
    c.globalAlpha = alpha;
    const scan = p => Math.round(p.y) * 20 + p.x, h = cells.reduce((a, b) => scan(b) < scan(a) ? b : a), last = cells.reduce((a, b) => scan(b) > scan(a) ? b : a), hx = (h.x + .5) * S, hy = (h.y + .46) * S;
    c.fillStyle = strap; rounded(c, hx - S * .2, hy - S * .13, S * .4, S * .26, S * .08); c.fill(); c.fillStyle = body; rounded(c, hx - S * .11, hy - S * .05, S * .22, S * .1, S * .05); c.fill();
    if (last !== h && !last.gold) sticker(c, k, (last.x + .5) * S, (last.y + .5) * S, S * .27);
    for (const p of cells) if (p.gold) {
      const x = (p.x + .5) * S, y = (p.y + .48) * S; c.save(); c.translate(x, y); c.rotate(-.25); c.fillStyle = '#7a4a00'; rounded(c, -S * .3, -S * .22, S * .62, S * .46, S * .1); c.fill(); c.fillStyle = '#ffd34d'; rounded(c, -S * .3, -S * .25, S * .6, S * .44, S * .1); c.fill();
      c.fillStyle = '#8a5200'; c.font = `900 ${S * .32}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('x2', 0, -S * .02); c.restore();
    }
    c.restore();
  }
  BT.bag = bag;
  BT.drawLuggage = canvas => {
    const c = canvas.getContext('2d'), v = {cell: 28}; let W = 0, H = 0, dpr = 1, box, side, bits = [], flashes = [], shift = [], shown = null, thud = 0, plane = null, calm = false;
    v.calm = b => calm = b;
    v.resize = (w, h, d) => {
      W = w; H = h; dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); const wide = w > h * .82;
      const top = wide ? 6 : 74, S = v.cell = Math.floor(Math.min((h - top - 10) / 16, (w - (wide ? 210 : 16)) / 9));
      const bw = S * 9, bh = S * 16; box = {x: Math.round((w - bw) / 2), y: Math.round(top + (h - top - 6 - bh) / 2), w: bw, h: bh};
      side = wide ? {hold: [box.x - 98, box.y + 4, 84, 84], next: [box.x + bw + 14, box.y + 4, 84, 210], tall: true} : {hold: [box.x, box.y - 70, 62, 62], next: [box.x + bw - 172, box.y - 70, 172, 62], tall: false};
    };
    v.onHold = (x, y) => { const [a, b, w, h] = side.hold; return x > a - 12 && x < a + w + 12 && y > b - 8 && y < b + h + 8; };
    v.event = e => {
      if (e.type === 'lock') { thud = calm ? 0 : 1; }
      if (e.type === 'lines') {
        for (const {y, cells} of e.rows) { flashes.push({y: y - 2, t: 1}); cells.forEach((p, x) => { for (let i = 0; !calm && i < 2; i++) bits.push({x: x + .5, y: y - 1.5, vx: (Math.random() - .5) * 9 + 5, vy: -Math.random() * 7 - 1, t: 1, color: LOOK[p.k][i ? 1 : 0], s: .12 + Math.random() * .14}); }); }
        const cut = e.rows.map(r => r.y), kept = []; for (let y = 0; y < 18; y++) if (!cut.includes(y)) kept.push(y); shift = Array(18).fill(0); kept.forEach((y, j) => { shift[cut.length + j] = calm ? 0 : y - cut.length - j; });
        bits.push({text: (e.gold ? '우선 수하물! ' : '') + '+' + Math.round(e.gained), x: 4.5, y: e.rows[0].y - 2, vx: 0, vy: -2.4, t: 1.2, big: e.n > 1});
      }
      if (!calm && e.type === 'flight') plane = {t: 0, n: e.flight};
    };
    const mini = (k, x, y, w, h, gold, dim) => { const [, cells] = BT.LUGGAGE[k], S = Math.min(w, h) / 4.3, xs = cells.map(p => p[0]), ys = cells.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2, cy = (Math.min(...ys) + Math.max(...ys) + 1) / 2; c.save(); c.translate(x + w / 2 - cx * S, y + h / 2 - cy * S); bag(c, k, cells.map(([a, b], i) => ({x: a, y: b, first: i === 0, gold: gold && i === 0})), S, dim ? .4 : 1); c.restore(); };
    const panel = ([x, y, w, h], label) => { c.fillStyle = 'rgba(10,28,52,.74)'; rounded(c, x, y, w, h, 12); c.fill(); c.fillStyle = '#bcd6ee'; c.font = '700 11px system-ui,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(label, x + 8, y + 5); };
    v.draw = (g, dt) => {
      const S = v.cell, k = Math.min(1, dt / 1000 * 22); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      thud = Math.max(0, thud - dt / 120); c.save(); c.translate(box.x, box.y + (calm ? 0 : Math.sin(thud * Math.PI) * 3));
      c.fillStyle = '#7f93a8'; rounded(c, -7, -7, box.w + 14, box.h + 14, 14); c.fill(); c.fillStyle = '#c4d0dc'; rounded(c, -7, -8, box.w + 14, box.h + 12, 14); c.fill(); c.fillStyle = '#14263d'; rounded(c, -2, -2, box.w + 4, box.h + 4, 8); c.fill();
      c.save(); rounded(c, 0, 0, box.w, box.h, 6); c.clip();
      for (let x = 0; x < 9; x++) { if (x % 2) { c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(x * S, 0, S, box.h); } }
      c.strokeStyle = 'rgba(160,190,220,.1)'; c.lineWidth = 1; c.beginPath(); for (let y = 1; y < 16; y++) { c.moveTo(0, y * S + .5); c.lineTo(box.w, y * S + .5); } c.stroke();
      if (plane && !calm) { plane.t += dt / 1500; const px = -S * 2 + plane.t * (box.w + S * 4); c.save(); c.globalAlpha = .55; BT.plane(c, px, S * 4 - plane.t * S * 2, S * 4.4, -.12); c.restore(); if (plane.t >= 1) plane = null; }
      for (let y = 0; y < 18; y++) if (shift[y]) { shift[y] *= 1 - k * .8; if (Math.abs(shift[y]) < .02) shift[y] = 0; }
      const bags = new Map(); g.grid.forEach((r, y) => r.forEach((p, x) => { if (!p) return; if (!bags.has(p.id)) bags.set(p.id, {k: p.k, cells: []}); bags.get(p.id).cells.push({x, y: y - 2 + (shift[y] || 0), gold: p.gold}); }));
      for (const b of bags.values()) bag(c, b.k, b.cells, S, g.over ? .55 : 1);
      if (g.piece && !g.over) {
        const p = g.piece; if (!shown || shown.id !== p.id) shown = {id: p.id, x: p.x, y: p.y}; shown.x += (p.x - shown.x) * Math.min(1, k * 1.8); shown.y += (p.y - shown.y) * Math.min(1, k * 1.4); if (Math.abs(p.x - shown.x) < .02) shown.x = p.x;
        const gy = g.ghostY(); if (gy > p.y) { c.fillStyle = LOOK[p.k][1]; c.strokeStyle = LOOK[p.k][1]; c.lineWidth = 2; for (const [x, y] of p.cells) { c.globalAlpha = .23; rounded(c, (x + p.x) * S + 2, (y + gy - 2) * S + 2, S - 4, S - 4, S * .2); c.fill(); c.globalAlpha = .9; c.stroke(); } c.globalAlpha = 1; }
        c.save(); c.translate((shown.x - p.x) * S, (shown.y - p.y) * S); bag(c, p.k, p.cells.map(([x, y], i) => ({x: x + p.x, y: y + p.y - 2, first: i === 0, gold: p.gold && i === 0})), S); c.restore();
      }
      flashes = flashes.filter(f => (f.t -= dt / 260) > 0); for (const f of flashes) { c.globalAlpha = f.t * .8; c.fillStyle = '#fff8dc'; c.fillRect(0, f.y * S, box.w, S); } c.globalAlpha = 1; c.restore();
      bits = bits.filter(b => (b.t -= dt / (b.text ? 750 : 420)) > 0);
      for (const b of bits) { b.x += b.vx * dt / 1000; b.y += b.vy * dt / 1000; if (!b.text) b.vy += 28 * dt / 1000; c.globalAlpha = Math.min(1, b.t * 1.6); if (b.text) { c.font = `900 ${S * (b.big ? .95 : .72)}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = '#13263d'; c.strokeText(b.text, b.x * S, b.y * S); c.fillStyle = '#ffe38a'; c.fillText(b.text, b.x * S, b.y * S); } else { c.fillStyle = b.color; c.fillRect((b.x - b.s) * S, (b.y - b.s) * S, b.s * 2 * S, b.s * 2 * S); } }
      c.globalAlpha = 1; c.restore();
      const [hx, hy, hw, hh] = side.hold; panel(side.hold, g.canHold() ? '보관대' : '사용 중'); if (g.held) mini(g.held, hx, hy + 10, hw, hh - 12, g.heldGold, !g.canHold()); else { c.fillStyle = '#7fa0c0'; c.font = '600 11px system-ui'; c.textAlign = 'center'; c.fillText('맡기기', hx + hw / 2, hy + hh / 2 + 2); }
      const [nx, ny, nw, nh] = side.next; panel(side.next, '다음'); g.next.forEach((n, i) => side.tall ? mini(n.k, nx, ny + 18 + i * 62, nw, 58, n.gold) : mini(n.k, nx + 4 + i * 56, ny + 12, 52, nh - 14, n.gold));
    };
    v.reset = () => { bits = []; flashes = []; shift = []; shown = plane = null; };
    v.dispose = () => {};
    return v;
  };
})(window.BT);
