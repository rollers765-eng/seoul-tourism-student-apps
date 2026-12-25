/* 둥근 그릇 안의 원들만 다루는 가벼운 물리. 한 번(1/60초)을 잘게 나눠 위치를 바로잡고 거기서 속도를 얻는다.
   물체: {x, y, r, vx, vy, a(각도), w(각속도), im(1/무게), level}. level이 같은 것끼리 닿으면 touching에 적는다. 길이는 그릇 단위, 시간은 초. */
(function (BT) {
  'use strict';
  const SUB = 10, G = 1500, MU = .35, BOUNCE = .18, SLOW = 45, EASE = .5;
  BT.circles = ({W, H, corner: C}) => {
    const w = {bodies: [], gx: 0, touching: []};
    const h = 1 / 60 / SUB, who = [], num = new Float64Array(4 * 4096); // 닿은 자리: 물체 둘, 그리고 방향 둘과 다가오던 속도와 세기
    let hits = 0;
    // 두 물체(또는 벽)가 겹친 만큼 떼어 놓고, 닿은 자리와 세기를 적어 둔다.
    function solve(a, b, nx, ny, depth) {
      const ib = b ? b.im : 0, sum = a.im + ib; if (!sum) return;
      const dx = a.x - a.px - (b ? b.x - b.px : 0), dy = a.y - a.py - (b ? b.y - b.py : 0), near = dx * nx + dy * ny;
      const push = Math.min(depth, EASE + Math.max(0, near)) / sum;
      a.x -= nx * push * a.im; a.y -= ny * push * a.im; if (b) { b.x += nx * push * ib; b.y += ny * push * ib; }
      if (hits >= 4096) return;
      const i = hits++ * 4; who[i / 2] = a; who[i / 2 + 1] = b; num[i] = nx; num[i + 1] = ny; num[i + 2] = a.vx * nx + a.vy * ny - (b ? b.vx * nx + b.vy * ny : 0); num[i + 3] = push / h;
    }
    // 닿은 자리의 미끄러짐을 마찰 한도까지 줄인다. 원판의 관성은 mr²/2라서 회전 몫이 2배 더해진다.
    function grip(a, b, nx, ny, force) {
      const ib = b ? b.im : 0, sum = a.im + ib, tx = -ny, ty = nx; if (!sum) return;
      const slip = a.vx * tx + a.vy * ty + a.w * a.r - (b ? b.vx * tx + b.vy * ty - b.w * b.r : 0), f = Math.max(-MU * force, Math.min(MU * force, slip / (3 * sum)));
      a.vx -= tx * f * a.im; a.vy -= ty * f * a.im; a.w -= 2 * f * a.im / a.r;
      if (b) { b.vx += tx * f * ib; b.vy += ty * f * ib; b.w -= 2 * f * ib / b.r; }
    }
    function walls(a) {
      if (!a.im) return;
      if (a.r < C && a.y > H - C && (a.x < C || a.x > W - C)) { const cx = a.x < C ? C : W - C, dx = a.x - cx, dy = a.y - (H - C), d = Math.hypot(dx, dy), over = d - (C - a.r); if (over > 0 && d > 0) { solve(a, null, dx / d, dy / d, over); return; } }
      if (a.x < a.r) solve(a, null, -1, 0, a.r - a.x);
      if (a.x > W - a.r) solve(a, null, 1, 0, a.x - W + a.r);
      if (a.y > H - a.r) solve(a, null, 0, 1, a.y - H + a.r);
    }
    w.step = () => {
      const list = w.bodies, pairs = []; w.touching = [];
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], reach = a.r + b.r + 6 + (Math.abs(a.vx - b.vx) + Math.abs(a.vy - b.vy)) / 60, dx = a.x - b.x, dy = a.y - b.y; if (dx * dx + dy * dy < reach * reach) pairs.push(a, b); }
      for (let s = 0; s < SUB; s++) {
        for (const a of list) { a.px = a.x; a.py = a.y; a.pa = a.a; if (!a.im) { a.vx = a.vy = a.w = 0; continue; } a.vx += w.gx * G * h; a.vy += G * h; a.x += a.vx * h; a.y += a.vy * h; a.a += a.w * h; }
        hits = 0;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < pairs.length; i += 2) { const a = pairs[i], b = pairs[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), over = a.r + b.r - d; if (over > 0) solve(a, b, d ? dx / d : 1, d ? dy / d : 0, over); }
          for (const a of list) walls(a);
        }
        for (const a of list) if (a.im) { a.vx = (a.x - a.px) / h * .9997; a.vy = (a.y - a.py) / h * .9997; a.w = (a.a - a.pa) / h * .995; if (Math.abs(a.w) < 1e-5) a.w = 0; if (Math.abs(a.vx) < 1e-7) a.vx = 0; }
        for (let i = 0; i < hits; i++) { // 부딪힌 만큼만 튕기고, 겹침을 푸느라 생긴 속도는 버린다.
          const a = who[i * 2], b = who[i * 2 + 1], nx = num[i * 4], ny = num[i * 4 + 1], before = num[i * 4 + 2], out = Math.max(before > SLOW ? BOUNCE * before : 0, -before, 8);
          if (b && a.level === b.level) w.touching.push(a, b);
          grip(a, b, nx, ny, num[i * 4 + 3]);
          const now = a.vx * nx + a.vy * ny - (b ? b.vx * nx + b.vy * ny : 0), sum = a.im + (b ? b.im : 0); if (!sum || (now >= -out && before <= SLOW)) continue; const j = (now + out) / sum;
          a.vx -= nx * j * a.im; a.vy -= ny * j * a.im; if (b) { b.vx += nx * j * b.im; b.vy += ny * j * b.im; }
        }
      }
      for (let i = 0; i < pairs.length; i += 2) { const a = pairs[i], b = pairs[i + 1]; if (a.level === b.level && Math.hypot(a.x - b.x, a.y - b.y) <= a.r + b.r + 1.2) w.touching.push(a, b); }
      for (const a of list) { const v = Math.hypot(a.vx, a.vy); if (v > 1500) { a.vx *= 1500 / v; a.vy *= 1500 / v; } }
    };
    return w;
  };
})(typeof window === 'object' ? window.BT : globalThis.BT);
