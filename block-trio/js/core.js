/* 세 게임이 함께 쓰는 난수, 손가락 조작, 고정 간격 시계. DOM을 쓰지 않는다. */
(function (root) {
  'use strict';
  const BT = {};
  BT.rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  BT.shuffle = (list, rand) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };

  /* 끌기(한 칸 너비마다 1칸), 탭, 천천히 내리기, 쓸어내리기를 가른다.
     방향은 처음 10px에서 정하고 손을 뗄 때까지 바꾸지 않는다. */
  const START = 10, TAP_MS = 300, FLICK_MS = 100, FLICK_SPEED = .8;
  BT.gesture = ({cell, onMove, onTap, onSoft, onDrop}) => {
    let s = null;
    const gesture = {
      setCell(v) { cell = v; },
      down(x, y, t) { s = {x, y, t, ax: x, ay: y, axis: '', dead: false, trail: [[y, t]]}; },
      move(x, y, t) {
        if (!s || s.dead) return;
        if (!s.axis) {
          const dx = Math.abs(x - s.x), dy = Math.abs(y - s.y);
          if (Math.max(dx, dy) < START) return;
          s.axis = dx >= dy ? 'x' : 'y';
        }
        if (s.axis === 'x') {
          while (x - s.ax >= cell) { s.ax += cell; onMove(1); }
          while (s.ax - x >= cell) { s.ax -= cell; onMove(-1); }
        } else {
          s.trail.push([y, t]); while (s.trail.length > 2 && t - s.trail[0][1] > FLICK_MS) s.trail.shift();
          while (!s.dead && y - s.ay >= cell) { s.ay += cell; onSoft(); }
        }
      },
      up(x, y, t) {
        if (!s) return;
        // 마지막 이동은 pointerup에서만 올 수도 있다.
        gesture.move(x, y, t);
        const g = s; s = null;
        if (g.dead) return;
        if (!g.axis) { if (t - g.t <= TAP_MS && Math.hypot(x - g.x, y - g.y) < START) onTap(); return; }
        if (g.axis === 'y') { const [y0, t0] = g.trail[0], ms = Math.max(1, t - t0); if (y - y0 > START * 2 && (y - y0) / ms >= FLICK_SPEED) onDrop(); }
      },
      cancel() { s = null; },
      // 블록이 굳었다: 아래로 끌던 손가락이 다음 블록까지 떨어뜨리지 않게 한다.
      locked() { if (s && s.axis === 'y') s.dead = true; },
    };
    return gesture;
  };

  /* 화면이 멈췄다 돌아와도 밀린 시간이 한꺼번에 흐르지 않는다. */
  // 휴식 안내는 플레이 구간만 누적한다. 5분 넘게 쉬면 새로 센다.
  BT.breakTimer = () => {
    let total = 0, last = null;
    return {
      tick(now, elapsed) {
        if (last !== null && now - last > 300000) total = 0;
        total += elapsed; last = now;
      },
      due: () => total >= 1800000,
    };
  };

  BT.STEP = 1000 / 60;
  BT.clock = step => { let left = 0; return {tick(ms) { left += Math.min(ms, 100); while (left >= BT.STEP - 1e-6) { left -= BT.STEP; step(); } }, reset() { left = 0; }}; };

  root.BT = BT;
})(typeof window === 'object' ? window : globalThis);
