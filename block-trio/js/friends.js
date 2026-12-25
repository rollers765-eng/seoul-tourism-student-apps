/* 게임 2 「서광 친구들」 규칙. step()은 초당 60번 부른다. */
(function (BT) {
  'use strict';
  const W = 7, H = 12, TOP = 3, ROWS = H + TOP, MID = 3, LOCK = 500, RESETS = 15, POP = 300, CHAIN = [1, 2, 4, 8, 16];
  const NEAR = [[0, -1], [-1, 0], [1, 0], [0, 1]];
  // 난이도 값: 첫 속도(ms), 단계마다 빨라지는 비율, 가장 빠른 속도, 한 단계의 인형 수, 클리어 인형 수
  const T = BT.FRIENDS_TUNE = {start: 750, rate: .92, floor: 100, step: 30, clear: 350};
  BT.Friends = rand => {
    let uid = 0, fall = 0, lock = 0, resets = 0, lowest = 0, wait = 0, since = 0, fresh = null;
    const g = {W, H, TOP, grid: Array.from({length: ROWS}, () => Array(W).fill(null)), trio: null, next: [], score: 0, popped: 0, chain: 0, phase: 'fall', popping: [],
      cleared: false, over: false, events: [],
      get level() { return 1 + Math.floor(g.popped / T.step); }, get kinds() { return g.level >= 6 ? 6 : g.level >= 3 ? 5 : 4; }};
    const say = (type, data) => g.events.push(Object.assign({type}, data));
    const pick = () => Math.floor(rand() * g.kinds), doll = (k, type = 'doll') => ({id: ++uid, k, type});
    const draw = () => { let k; do k = [pick(), pick(), pick()]; while (k[0] === k[1] && k[1] === k[2]); return k; };
    const at = (x, y) => x >= 0 && x < W && y >= 0 && y < ROWS ? g.grid[y][x] : null;
    const free = (x, y) => { if (x < 0 || x >= W || y >= ROWS) return false; for (let i = 0; i < 3; i++) if (y - i >= 0 && g.grid[y - i][x]) return false; return true; };
    const end = () => { g.over = true; g.trio = null; g.phase = 'over'; say('over'); };
    function take() {
      const kinds = g.next.shift(); g.next.push(draw());
      g.phase = 'fall'; g.chain = 0; fall = lock = resets = 0; lowest = TOP;
      if (!free(MID, TOP)) return end();
      g.trio = {cells: kinds.map(k => doll(k)), x: MID, y: TOP};
    }
    // 가로세로로 이어진 같은 인형 무리 가운데 3개 이상인 것
    function groups() {
      const seen = new Set(), out = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < W; x++) {
        const c = g.grid[y][x]; if (!c || c.type !== 'doll' || seen.has(c.id)) continue;
        const list = [], todo = [[x, y]]; seen.add(c.id);
        while (todo.length) { const [a, b] = todo.pop(); list.push([a, b]); for (const [dx, dy] of NEAR) { const n = at(a + dx, b + dy); if (n && n.type === 'doll' && n.k === c.k && !seen.has(n.id)) { seen.add(n.id); todo.push([a + dx, b + dy]); } } }
        if (list.length >= 3) out.push(list);
      }
      return out;
    }
    function look() {
      const cells = new Map(), golds = [], add = (x, y) => cells.set(y * W + x, [x, y]);
      for (const list of groups()) { list.forEach(c => add(...c)); if (list.length >= 6) golds.push(list.slice().sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]); }
      // 황금 교표: 방금 놓은 묶음이 위, 왼쪽, 오른쪽에 닿으면 그 종류를 모두 터뜨린다.
      let lucky = false;
      if (fresh) for (let y = 0; y < ROWS; y++) for (let x = 0; x < W; x++) {
        if (!g.grid[y][x] || g.grid[y][x].type !== 'gold') continue;
        const hit = [[0, -1], [-1, 0], [1, 0]].map(([dx, dy]) => at(x + dx, y + dy)).find(c => c && fresh.has(c.id)); if (!hit) continue;
        lucky = true; add(x, y); g.grid.forEach((r, b) => r.forEach((c, a) => { if (c && c.type === 'doll' && c.k === hit.k) add(a, b); }));
      }
      fresh = null;
      if (!cells.size) return finish();
      g.chain++; g.popping = [...cells.values()]; g.phase = 'pop'; wait = POP; g.golds = golds;
      const dolls = g.popping.filter(([x, y]) => g.grid[y][x].type === 'doll').length;
      const gained = dolls * 10 * CHAIN[Math.min(g.chain, 5) - 1] * Math.min(g.level, 10), before = g.level;
      g.score += gained; g.popped += dolls;
      say('pop', {cells: g.popping.map(([x, y]) => ({x, y, k: g.grid[y][x].k, id: g.grid[y][x].id})), chain: g.chain, gained, lucky});
      if (g.level > before) say('level', {level: g.level});
      if (!g.cleared && g.popped >= T.clear) { g.cleared = true; say('clear'); }
    }
    function remove() {
      const gone = g.popping.map(([x, y]) => [x, y, g.grid[y][x]]);
      for (const [x, y, c] of gone) if (c.type === 'doll') for (const [dx, dy] of NEAR) { const n = at(x + dx, y + dy); if (n && n.type === 'sleep') { n.type = 'doll'; n.k = pick(); say('wake', {x: x + dx, y: y + dy}); } }
      for (const [x, y] of gone) g.grid[y][x] = null;
      for (const [x, y] of g.golds) { g.grid[y][x] = doll(-1, 'gold'); say('gold', {x, y}); }
      g.popping = [];
      for (let x = 0; x < W; x++) { let to = ROWS - 1; for (let y = ROWS - 1; y >= 0; y--) { const c = g.grid[y][x]; if (c) { g.grid[y][x] = null; g.grid[to--][x] = c; } } }
      look();
    }
    const spilled = () => g.grid.slice(0, TOP).some(r => r.some(Boolean));
    function finish() {
      if (spilled()) return end();
      if (g.level >= 4 && ++since >= 10) { since = 0; g.grid.shift(); g.grid.push(Array.from({length: W}, () => doll(-1, 'sleep'))); say('rise'); if (spilled()) return end(); }
      take();
    }
    function settle() {
      const t = g.trio; g.trio = null; fresh = new Set(t.cells.map(c => c.id));
      t.cells.forEach((c, i) => { const y = t.y - 2 + i; if (y >= 0) g.grid[y][t.x] = c; });
      say('lock', {x: t.x, y: t.y}); look();
    }
    const live = () => !g.over && g.phase === 'fall' && g.trio, grounded = () => !free(g.trio.x, g.trio.y + 1);
    const touched = () => { if (lock > 0 && resets < RESETS) { lock = 0; resets++; } };
    function down() { g.trio.y++; fall = 0; if (g.trio.y > lowest) { lowest = g.trio.y; lock = resets = 0; } }
    g.fallMs = () => Math.max(T.floor, T.start * Math.pow(T.rate, g.level - 1));
    g.untilRise = () => g.level >= 4 ? 10 - since : null;
    g.move = dx => { if (!live() || !free(g.trio.x + dx, g.trio.y)) return false; g.trio.x += dx; touched(); say('move'); return true; };
    g.rotate = () => { if (!live()) return false; g.trio.cells.unshift(g.trio.cells.pop()); touched(); say('turn'); return true; };
    g.soft = () => { if (!live() || grounded()) return false; down(); return true; };
    g.ghostY = () => { let y = g.trio.y; while (free(g.trio.x, y + 1)) y++; return y; };
    g.drop = () => { if (!live()) return false; const y = g.ghostY(); say('drop', {n: y - g.trio.y}); g.trio.y = y; settle(); return true; };
    g.step = () => {
      if (g.over) return;
      if (g.phase === 'pop') { wait -= BT.STEP; if (wait <= .01) remove(); return; }
      if (grounded()) { fall = 0; lock += BT.STEP; if (lock >= LOCK - .01) settle(); return; }
      fall += BT.STEP; if (fall >= g.fallMs()) down();
    };
    g.next.push(draw(), draw()); take();
    return g;
  };
})(typeof window === 'object' ? window.BT : globalThis.BT);
