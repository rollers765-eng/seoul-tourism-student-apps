// 정답 축하: 폭죽처럼 터지는 꽃가루. 화면 위에 잠깐 그리고 사라진다.
(function (root) {
  'use strict';
  const COLORS = ['#ff5d6c', '#ffcf3f', '#4cc96f', '#4aa3ff', '#b67cff', '#ff9f43'];
  const GRAVITY = 700;

  function spawn(count, x, y, rng) {
    return Array.from({ length: count }, (_, i) => {
      const angle = rng() * Math.PI * 2;
      const speed = 120 + rng() * 260;
      return {
        x, y,
        vx: Math.cos(i * 2.4 + angle) * speed,
        vy: Math.sin(i * 2.4 + angle) * speed - 160,
        size: 5 + rng() * 6,
        turn: rng() * Math.PI,
        color: COLORS[i % COLORS.length],
        life: 0.9 + rng() * 0.7,
      };
    });
  }

  // 움직임을 줄인 기기에서는 이미 흩어진 모습으로 놓고 사라지게만 한다.
  const settle = (bits, rng) => bits.map((b) => Object.assign({}, b, {
    x: b.x + (rng() - 0.5) * 260, y: b.y + (rng() - 0.5) * 220, still: true,
  }));

  function advance(bits, dt) {
    return bits.map((b) => {
      if (b.still) return Object.assign({}, b, { life: b.life - dt });
      const vx = b.vx * (1 - dt * 1.6);
      const vy = b.vy * (1 - dt * 1.6) + GRAVITY * dt;
      return Object.assign({}, b, { vx, vy, x: b.x + vx * dt, y: b.y + vy * dt, turn: b.turn + dt * 9, life: b.life - dt });
    }).filter((b) => b.life > 0);
  }

  let canvas = null;
  let bits = [];
  let last = null;

  function frame(now) {
    const g = canvas.getContext('2d');
    bits = advance(bits, last === null ? 0.016 : Math.min((now - last) / 1000, 0.05));
    last = now;
    g.clearRect(0, 0, canvas.width, canvas.height);
    bits.forEach((b) => {
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.turn);
      g.globalAlpha = Math.min(1, b.life * 2);
      g.fillStyle = b.color;
      g.fillRect(-b.size / 2, -b.size / 3, b.size, (b.size * 2) / 3 * Math.abs(Math.cos(b.turn * 1.7)) + 1);
      g.restore();
    });
    if (bits.length) return root.requestAnimationFrame(frame);
    canvas.remove();
    canvas = null;
  }

  // big이면 세 곳에서, 아니면 가운데에서 작게 터진다.
  function burst(big) {
    const doc = root.document;
    if (!doc) return;
    const calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const w = root.innerWidth, h = root.innerHeight;
    if (!canvas) {
      canvas = doc.createElement('canvas');
      canvas.className = 'confetti';
      canvas.width = w;
      canvas.height = h;
      canvas.setAttribute('aria-hidden', 'true');
      doc.body.appendChild(canvas);
      last = null;
      root.requestAnimationFrame(frame);
    }
    const spots = big === false ? [[0.5, 0.45, 30]] : [[0.5, 0.35, 60], [0.3, 0.5, 40], [0.7, 0.5, 40]];
    spots.forEach(([x, y, n]) => {
      const made = spawn(n, w * x, h * y, Math.random);
      bits = bits.concat(calm ? settle(made, Math.random) : made);
    });
  }

  const api = { spawn, settle, advance, burst };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaConfetti = api;
})(this);
