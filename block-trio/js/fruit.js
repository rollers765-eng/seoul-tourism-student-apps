/* 게임 3 「과일 퐁당」 규칙과 물리. y=0이 그릇 입구, y=500이 바닥이다. step()은 초당 60번 부른다. */
(function (BT) {
  'use strict';
  const W = 400, H = 500, CORNER = 56, SCALE = W / 200;
  BT.FRUITS = [['블루베리', 9], ['체리', 12], ['딸기', 15], ['자두', 18], ['귤', 22], ['사과', 26], ['배', 31], ['참외', 37], ['멜론', 44], ['수박', 52]].map(([name, d]) => ({name, r: d * SCALE}));
  const R = level => BT.FRUITS[level - 1].r;
  const REST = 30, GRACE = 60, LIMIT = 120, GROW = 6, REMERGE = 6, CHAIN = 60, SHAKE = 36;
  BT.BOWL = {W, H, CORNER};
  BT.Fruit = rand => {
    const world = BT.circles({W, H, corner: CORNER});
    let uid = 0, tick = 0, chain = 0, lastMerge = -999;
    const g = {W, H, fruits: world.bodies, aimX: W / 2, current: 1, next: 1, ready: 0, score: 0, shakes: 1, shaking: 0, danger: 0, cleared: false, over: false, events: []};
    const say = (type, data) => g.events.push(Object.assign({type}, data));
    const clampX = (x, level) => Math.max(R(level), Math.min(W - R(level), x));
    g.draw = () => { const v = rand(); return v < .35 ? 1 : v < .65 ? 2 : v < .85 ? 3 : 4; };
    g.add = (level, x, y, small) => {
      const r = R(level), f = {id: ++uid, level, full: r, r: small ? r * .72 : r, x, y, vx: 0, vy: 0, a: 0, w: 0, im: 1e3 / (r * r), born: tick, dropped: -999, above: 0, grow: small ? GROW : 0};
      world.bodies.push(f); return f;
    };
    const drop = f => { g.fruits.splice(g.fruits.indexOf(f), 1); };
    g.clearAll = () => { g.fruits.slice().forEach(drop); };
    g.aim = x => { if (!g.over) g.aimX = clampX(x, g.current); };
    g.release = () => {
      if (g.over || g.ready > 0) return false;
      const f = g.add(g.current, clampX(g.aimX + (rand() - .5) * .5, g.current), -R(g.current) - 26); f.dropped = tick; f.vy = 180; f.w = (rand() - .5) * 2;
      say('drop', {level: f.level}); g.current = g.next; g.next = g.draw(); g.aimX = clampX(g.aimX, g.current); g.ready = REST; return true;
    };
    g.shake = () => { if (g.over || g.shakes < 1 || g.shaking) return false; g.shakes--; g.shaking = SHAKE; say('shake'); return true; };
    function merge() {
      const pairs = [], ok = f => !f.grow && tick - f.born >= (f.merged ? REMERGE : 0);
      for (let i = 0; i < world.touching.length; i += 2) {
        const a = world.touching[i], b = world.touching[i + 1]; if (a.level !== b.level || !ok(a) || !ok(b)) continue;
        pairs.push([Math.hypot(a.x - b.x, a.y - b.y), a, b]);
      }
      pairs.sort((m, n) => m[0] - n[0]); const used = new Set();
      for (const [, a, b] of pairs) {
        if (used.has(a) || used.has(b)) continue; used.add(a); used.add(b);
        const vx = (a.vx + b.vx) / 2, vy = (a.vy + b.vy) / 2;
        let x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; const from = a.level; drop(a); drop(b);
        if (from === 10) { g.score += 1000; say('vanish', {x, y}); push(x, y, R(10), 300); continue; }
        const level = from + 1, r = R(level); x = clampX(x, level); y = Math.min(y, H - r);
        const f = g.add(level, x, y, true); f.merged = true; f.a = a.a; f.vx = vx; f.vy = vy;
        chain = tick - lastMerge <= CHAIN ? chain + 1 : 1; lastMerge = tick;
        const gained = Math.round(level * (level + 1) * 5 * Math.min(3, 1 + .5 * (chain - 1))); g.score += gained;
        say('merge', {x, y, level, chain, gained, from: [{x: a.x, y: a.y}, {x: b.x, y: b.y}]}); push(x, y, r, 60);
        if (level === 9 && g.shakes < 2) { g.shakes++; say('shakeUp'); }
        if (level === 10 && !g.cleared) { g.cleared = true; say('clear'); }
      }
    }
    // 새 과일 가까이에 있던 과일을 살짝 밀어낸다.
    function push(x, y, r, power) { for (const f of g.fruits) { const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy); if (d < 1 || !f.im || d > r + f.r + 14) continue; f.vx += dx / d * power; f.vy += dy / d * power; } }
    g.step = force => {
      if (g.over && !force) return; tick++;
      if (g.ready > 0) g.ready--;
      if (g.shaking) { g.shaking--; world.gx = g.shaking ? Math.sin((SHAKE - g.shaking) / SHAKE * Math.PI * 6) * 1.9 : 0; }
      for (const f of g.fruits) if (f.grow) { f.grow--; f.r = f.full * (1 - .28 * f.grow / GROW); }
      world.step();
      if (!g.noMerge) merge();
      let worst = 0;
      for (const f of g.fruits) { const over = f.y - f.r < 0 && tick - f.dropped > GRACE; f.above = over ? f.above + 1 : 0; worst = Math.max(worst, f.above); }
      g.danger = Math.min(1, worst / LIMIT);
      if (worst >= LIMIT && !force) { g.over = true; say('over'); }
    };
    g.current = g.draw(); g.next = g.draw(); return g;
  };
})(typeof window === 'object' ? window.BT : globalThis.BT);
