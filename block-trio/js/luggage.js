/* 게임 1 「수하물 블록」 규칙. step()은 초당 60번 부른다. */
(function (BT) {
  'use strict';
  const W = 9, H = 16, TOP = 2, ROWS = H + TOP, LINE = [0, 100, 300, 500, 800], LOCK = 500, RESETS = 15;
  const SHAPES = {
    I: [4, [[0, 1], [1, 1], [2, 1], [3, 1]]], O: [2, [[0, 0], [1, 0], [0, 1], [1, 1]]], T: [3, [[1, 1], [0, 1], [2, 1], [1, 0]]],
    S: [3, [[1, 1], [0, 1], [1, 0], [2, 0]]], Z: [3, [[1, 1], [2, 1], [1, 0], [0, 0]]], L: [3, [[1, 1], [0, 1], [2, 1], [2, 0]]], J: [3, [[1, 1], [2, 1], [0, 1], [0, 0]]],
  };
  const KICKS = [[0, 0], [1, 0], [-1, 0], [2, 0], [-2, 0], [0, -1]];
  BT.LUGGAGE = SHAPES;
  // 난이도 값: 첫 속도(ms), 편마다 빨라지는 비율, 가장 빠른 속도, 클리어 줄 수
  const T = BT.LUGGAGE_TUNE = {start: 900, rate: .88, floor: 80, clear: 50};
  BT.Luggage = rand => {
    let bag = [], count = 0, uid = 0, combo = 0, fall = 0, lock = 0, resets = 0, lowest = 0, swapped = false;
    const g = {W, H, TOP, grid: Array.from({length: ROWS}, () => Array(W).fill(null)), piece: null, next: [], held: null, heldGold: false,
      score: 0, lines: 0, flight: 1, cleared: false, over: false, events: []};
    const say = (type, data) => g.events.push(Object.assign({type}, data));
    const draw = () => { if (!bag.length) bag = BT.shuffle(Object.keys(SHAPES), rand); return {k: bag.pop(), gold: ++count % 12 === 0}; };
    const fits = (p, dx = 0, dy = 0, cells = p.cells) => cells.every(([x, y]) => { x += p.x + dx; y += p.y + dy; return x >= 0 && x < W && y < ROWS && (y < 0 || !g.grid[y][x]); });
    function spawn(item) {
      const [n, cells] = SHAPES[item.k], low = Math.max(...cells.map(c => c[1]));
      const p = {k: item.k, n, cells: cells.map(c => c.slice()), x: Math.floor((W - n) / 2), y: TOP - low, id: ++uid, gold: item.gold};
      for (let up = 0; up < 3 && !fits(p); up++) p.y--;
      g.piece = p; fall = lock = resets = 0; lowest = p.y;
      if (!fits(p)) { g.over = true; say('over'); }
    }
    function take() { const item = g.next.shift(); g.next.push(draw()); spawn(item); }
    const grounded = () => !fits(g.piece, 0, 1);
    const touched = () => { if (lock > 0 && resets < RESETS) { lock = 0; resets++; } };
    function down() { g.piece.y++; fall = 0; if (g.piece.y > lowest) { lowest = g.piece.y; lock = resets = 0; } }
    function settle() {
      const p = g.piece; let hidden = true;
      p.cells.forEach(([x, y], i) => { const cy = y + p.y; if (cy >= TOP) hidden = false; if (cy >= 0) g.grid[cy][x + p.x] = {k: p.k, id: p.id, gold: p.gold && i === 0}; });
      say('lock', {cells: p.cells.map(([x, y]) => [x + p.x, y + p.y]), k: p.k, gold: p.gold});
      const full = []; g.grid.forEach((r, y) => { if (r.every(Boolean)) full.push(y); });
      if (full.length) {
        const gold = full.filter(y => g.grid[y].some(c => c.gold)).length, n = full.length;
        combo++;
        const gained = LINE[n] * (1 + gold / n) * Math.min(g.flight, 10) + (combo > 1 ? 50 * combo : 0);
        g.score += gained;
        const rows = full.map(y => ({y, cells: g.grid[y]}));
        for (const y of full) { g.grid.splice(y, 1); g.grid.unshift(Array(W).fill(null)); }
        g.lines += n; say('lines', {rows, n, gold, combo, gained});
        const f = 1 + Math.floor(g.lines / 10); if (f > g.flight) { g.flight = f; say('flight', {flight: f}); }
        if (!g.cleared && g.lines >= T.clear) { g.cleared = true; say('clear'); }
      } else combo = 0;
      if (hidden && !full.length) { g.over = true; say('over'); return; }
      swapped = false; take();
    }
    const live = () => !g.over && g.piece;
    g.fallMs = () => Math.max(T.floor, T.start * Math.pow(T.rate, g.flight - 1));
    g.move = dx => { if (!live() || !fits(g.piece, dx)) return false; g.piece.x += dx; touched(); say('move'); return true; };
    g.rotate = () => {
      if (!live()) return false; const p = g.piece, cells = p.cells.map(([x, y]) => [p.n - 1 - y, x]);
      if (p.k === 'O') { say('turn'); return true; }
      for (const [dx, dy] of KICKS) if (fits(p, dx, dy, cells)) { p.cells = cells; p.x += dx; p.y += dy; touched(); say('turn'); return true; }
      return false;
    };
    g.soft = () => { if (!live() || grounded()) return false; down(); g.score += 1; return true; };
    g.ghostY = () => { let d = 0; while (fits(g.piece, 0, d + 1)) d++; return g.piece.y + d; };
    g.drop = () => { if (!live()) return false; const y = g.ghostY(), n = y - g.piece.y; g.score += n * 2; g.piece.y = y; say('drop', {n}); settle(); return true; };
    g.hold = () => {
      if (!live() || swapped) return false; const was = g.held && {k: g.held, gold: g.heldGold};
      g.held = g.piece.k; g.heldGold = g.piece.gold; swapped = true; say('hold'); if (was) spawn(was); else take(); return true;
    };
    g.canHold = () => !swapped;
    g.step = () => {
      if (!live()) return;
      if (grounded()) { fall = 0; lock += BT.STEP; if (lock >= LOCK - .01) settle(); return; }
      fall += BT.STEP; if (fall >= g.fallMs()) down();
    };
    for (let i = 0; i < 3; i++) g.next.push(draw()); take();
    return g;
  };
})(typeof window === 'object' ? window.BT : globalThis.BT);
