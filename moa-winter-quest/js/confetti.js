// 정답 축하: 위에서 쏟아지는 꽃가루와 양옆에서 터지는 폭죽. 화면 위에 잠깐 그리고 사라진다.
(function (root) {
  'use strict';
  const COLORS = ['#ff5d6c', '#ffcf3f', '#4cc96f', '#4aa3ff', '#b67cff', '#ff9f43'];
  const GRAVITY = 700;

  // 한 점에서 위로 흩어지는 꽃가루
  function spawn(count, x, y, rng) {
    return Array.from({ length: count }, (_, i) => {
      const angle = rng() * Math.PI * 2;
      const speed = 120 + rng() * 260;
      return {
        kind: 'burst', x, y,
        vx: Math.cos(i * 2.4 + angle) * speed,
        vy: Math.sin(i * 2.4 + angle) * speed - 160,
        size: 6 + rng() * 7,
        turn: rng() * Math.PI,
        color: COLORS[i % COLORS.length],
        life: 0.9 + rng() * 0.7,
        delay: 0,
      };
    });
  }

  // 화면 위에서 살랑살랑 쏟아지는 꽃가루
  function rain(count, width, height, rng) {
    return Array.from({ length: count }, (_, i) => {
      const vy = height * (0.28 + rng() * 0.22);
      return {
        kind: 'rain',
        x: rng() * width,
        y: -12 - rng() * height * 0.12,
        vx: (rng() - 0.5) * 50,
        vy,
        size: 7 + rng() * 8,
        turn: rng() * Math.PI * 2,
        color: COLORS[(i * 5) % COLORS.length],
        life: 2.2 + rng() * 0.9,
        delay: rng() * 0.6,
      };
    });
  }

  // 동그랗게 터지는 폭죽. 한 번에 두 가지 색.
  function firework(count, x, y, delay, rng) {
    const first = Math.floor(rng() * COLORS.length) % COLORS.length;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;
      const speed = (i % 2 ? 150 : 250) + rng() * 50;
      return {
        kind: 'spark', x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + rng() * 3,
        turn: 0,
        color: COLORS[(first + (i % 2) * 2) % COLORS.length],
        life: 0.75 + rng() * 0.45,
        delay,
      };
    });
  }

  // big: 한 칸이나 문제를 다 맞혔을 때, 아니면 작게.
  function party(big, width, height, rng) {
    const shots = big
      ? [[0.08, 0.34, 0], [0.92, 0.28, 0.12], [0.14, 0.6, 0.45], [0.86, 0.58, 0.6], [0.1, 0.18, 0.9], [0.9, 0.44, 1]]
      : [[0.1, 0.4, 0], [0.9, 0.4, 0.15]];
    let bits = rain(big ? 150 : 60, width, height, rng);
    shots.forEach(([x, y, delay]) => { bits = bits.concat(firework(big ? 34 : 24, width * x, height * y, delay, rng)); });
    if (big) bits = bits.concat(spawn(50, width / 2, height * 0.4, rng));
    return bits;
  }

  function advance(bits, dt) {
    return bits.map((b) => {
      if (b.delay > 0) return Object.assign({}, b, { delay: b.delay - dt });
      let { vx, vy } = b;
      let sway = 0;
      if (b.kind === 'rain') sway = Math.sin(b.turn) * 40;
      else {
        const drag = b.kind === 'spark' ? 2.4 : 1.6;
        vx *= 1 - dt * drag;
        vy = vy * (1 - dt * drag) + (b.kind === 'spark' ? GRAVITY * 0.28 : GRAVITY) * dt;
      }
      return Object.assign({}, b, { vx, vy, x: b.x + (vx + sway) * dt, y: b.y + vy * dt, turn: b.turn + dt * 8, life: b.life - dt });
    }).filter((b) => b.life > 0);
  }

  let canvas = null;
  let bits = [];
  let last = null;

  function draw(g, b) {
    if (b.delay > 0) return;
    g.save();
    g.globalAlpha = Math.max(0, Math.min(1, b.life * 2));
    g.fillStyle = b.color;
    if (b.kind === 'spark') {
      // 꼬리를 남기며 반짝이는 불꽃
      g.strokeStyle = b.color;
      g.lineWidth = b.size * 0.8;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(b.x - b.vx * 0.06, b.y - b.vy * 0.06);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(b.x, b.y, b.size * 0.45, 0, Math.PI * 2);
      g.fill();
    } else {
      g.translate(b.x, b.y);
      g.rotate(b.turn);
      g.fillRect(-b.size / 2, -b.size / 3, b.size, (b.size * 2) / 3 * Math.abs(Math.cos(b.turn * 1.7)) + 1.5);
    }
    g.restore();
  }

  function frame(now) {
    const g = canvas.getContext('2d');
    bits = advance(bits, last === null ? 0.016 : Math.min((now - last) / 1000, 0.05));
    last = now;
    g.clearRect(0, 0, canvas.width, canvas.height);
    bits.forEach((b) => draw(g, b));
    if (bits.length) return root.requestAnimationFrame(frame);
    canvas.remove();
    canvas = null;
  }

  // 아이들이 맞혔을 때의 축하라서 '움직임 줄이기'를 켠 기기에서도 보여 주되, 절반만 뿌린다.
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
    // 넓은 화면에서도 가운데 놀이 화면 둘레에서 터지게 한다.
    const wide = Math.min(w, 520);
    const made = party(big !== false, wide, h, Math.random).map((b) => Object.assign(b, { x: b.x + (w - wide) / 2 }));
    bits = bits.concat(calm ? made.filter((_, i) => i % 2 === 0) : made).slice(-900);
  }

  const api = { spawn, rain, firework, party, advance, burst };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaConfetti = api;
})(this);
