// 눈싸움 그리기와 손가락·마우스 조작. 작은 빨간 모아 팀 대 파란 모아 팀.
(function (root) {
  'use strict';
  const R = root.MoaCraftRules;
  const W = R.W;
  const H = R.H;
  const RED = { cloth: '#e2343f', dark: '#a91f2b' };
  const BLUE = { cloth: '#2f74e0', dark: '#1d4a9c' };

  // opts: { canvas, level, bonus, onEvent(name, battle), onEnd(battle) }
  function start(opts) {
    const cv = opts.canvas;
    const g = cv.getContext('2d');
    const ratio = Math.min(2, root.devicePixelRatio || 1);
    cv.width = W * ratio;
    cv.height = H * ratio;
    g.scale(ratio, ratio);
    const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const battle = R.newBattle(opts.level, Math.random, opts.bonus);
    let frame = 0, last = null, time = 0, ended = false, held = null, banner = 2.4;
    let shout = '', shoutColor = '#1d3b66', shoutTime = 0;
    const cry = (text, color) => { shout = text; shoutColor = color; shoutTime = 1.4; };
    const bits = [];
    const marks = [];
    const flakes = Array.from({ length: calm ? 14 : 55 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 1.6, v: 14 + Math.random() * 30 }));

    const circle = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    const oval = (x, y, rx, ry, color, angle) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, angle || 0, 0, Math.PI * 2); g.fill(); };
    const words = (text, x, y, size, color) => {
      g.font = `900 ${size}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.strokeStyle = '#fff'; g.strokeText(text, x, y);
      g.fillStyle = color; g.fillText(text, x, y);
    };

    function field() {
      const snow = g.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, H * 0.72);
      snow.addColorStop(0, '#ffffff');
      snow.addColorStop(0.7, '#f4f8fc');
      snow.addColorStop(1, '#cfdceb');
      g.fillStyle = snow;
      g.fillRect(0, 0, W, H);
      marks.forEach((m) => oval(m.x, m.y, 5, 3, 'rgba(140,170,205,.25)'));
    }

    // C 모양 눈 담장: 볼록한 쪽이 상대를 향하고, 우리 편 쪽이 열린다
    function wall(w) {
      oval(w.x + 9, w.y + 10, w.r * 1.25, w.r * 0.55, 'rgba(110,135,170,.22)', 0.2);
      const lumps = [-105, -70, -35, 0, 35, 70, 105].map((deg) => {
        const angle = w.face + (deg * Math.PI) / 180;
        return [Math.cos(angle) * 20, Math.sin(angle) * 15, 12 - Math.abs(deg) / 45];
      }).sort((p, q) => p[1] - q[1]);
      lumps.forEach(([x, y, r]) => {
        circle(w.x + x, w.y + y + 3, r, '#b9d2ea');
        circle(w.x + x, w.y + y - 1, r - 1, '#e8f2fc');
        circle(w.x + x - 2, w.y + y - 4, r * 0.55, '#ffffff');
      });
    }

    // 가운데 눈사람: 세 번 맞히면 무너진다
    function snowman(m) {
      if (m.hp <= 0) {
        oval(m.x, m.y + 14, 30, 10, '#dbe9f7');
        circle(m.x - 12, m.y + 10, 9, '#f4f9ff');
        circle(m.x + 10, m.y + 12, 11, '#eef6ff');
        g.fillStyle = '#39406b';
        g.fillRect(m.x + 16, m.y + 8, 16, 9);
        return;
      }
      const wobble = m.shake > 0 ? Math.sin(time * 40) * 4 * m.shake : 0;
      const x = m.x + wobble;
      oval(m.x + 6, m.y + 22, 22, 7, 'rgba(110,135,170,.28)');
      circle(m.x, m.y + 8, 18, '#cfe2f6');
      circle(m.x - 2, m.y + 6, 16, '#ffffff');
      circle(x, m.y - 15, 13, '#cfe2f6');
      circle(x - 1, m.y - 16, 12, '#ffffff');
      circle(x - 5, m.y - 18, 2, '#222a3a');
      circle(x + 4, m.y - 18, 2, '#222a3a');
      g.fillStyle = '#f58b2e';
      g.beginPath(); g.moveTo(x, m.y - 15); g.lineTo(x + 13, m.y - 11); g.lineTo(x, m.y - 10); g.fill();
      g.fillStyle = '#e8504f';
      g.fillRect(x - 12, m.y - 5, 24, 5);
      g.fillStyle = '#39406b';
      g.fillRect(x - 9, m.y - 38, 18, 12);
      g.fillRect(x - 13, m.y - 28, 26, 4);
      for (let i = 0; i < 3; i++) circle(m.x - 9 + i * 9, m.y + 33, 3, i < m.hp ? '#3d8bff' : '#c8d6e8');
    }

    function mitten(x, y, team) {
      circle(x, y, 4.4, team.cloth);
      circle(x, y + 3.4, 2.4, '#fff3e6');
    }

    // 작은 모아. face: 'front'(파란 팀) 또는 'back'(우리 팀)
    function moa(x, y, team, face, walk, throwing) {
      const hop = Math.abs(Math.sin(walk)) * 2;
      oval(x + 6, y + 11, 13, 5, 'rgba(110,135,170,.28)');
      oval(x - 5, y + 10, 4.5, 3, '#4a5f8f');
      oval(x + 5, y + 10, 4.5, 3, '#4a5f8f');
      const by = y - hop;
      oval(x, by + 1, 10.5, 11, '#9ad8a8');
      oval(x - 3, by - 1, 5.5, 6, '#c2ecc9');
      // 머리
      circle(x, by - 12, 10, '#a8e0b4');
      if (face === 'front') {
        circle(x - 1, by - 11, 1.8, '#222a3a');
        circle(x + 6, by - 11, 1.8, '#222a3a');
        oval(x - 4, by - 8, 2.4, 1.6, '#ff9d9d');
        oval(x + 8.5, by - 8, 2, 1.5, '#ff9d9d');
        oval(x + 2.5, by - 7.2, 2.2, 1.6, '#8e3340');
      } else {
        circle(x - 7, by - 11, 1.4, '#222a3a');
        oval(x - 8, by - 8, 2, 1.4, '#ff9d9d');
      }
      // 털모자
      g.fillStyle = team.cloth;
      g.beginPath();
      g.ellipse(x, by - 15, 11, 10, 0, Math.PI, 0);
      g.fill();
      g.fillStyle = '#fff6ea';
      g.fillRect(x - 11.5, by - 17, 23, 4.5);
      circle(x - 2, by - 26, 3.8, '#fff');
      oval(x + 5, by - 27, 4, 2, '#74c886', -0.7);
      // 목도리와 장갑
      g.fillStyle = team.dark;
      g.fillRect(x - 8, by - 4, 16, 3.5);
      mitten(x - 11, by + 2 - (throwing ? 9 : 0), team);
      mitten(x + 11, by + 2, team);
    }

    // 쓰러진 모아: 눈 위에 눕고 모자와 장갑이 날아간다.
    function fallen(x, y, team) {
      oval(x + 3, y + 8, 18, 6, 'rgba(110,135,170,.2)');
      oval(x + 3, y + 3, 12, 7.5, '#9ad8a8');
      circle(x - 10, y + 1, 8.5, '#a8e0b4');
      g.strokeStyle = '#222a3a';
      g.lineWidth = 1.4;
      [-13, -7].forEach((dx) => {
        g.beginPath(); g.moveTo(x + dx - 2, y - 1); g.lineTo(x + dx + 2, y + 3); g.moveTo(x + dx + 2, y - 1); g.lineTo(x + dx - 2, y + 3); g.stroke();
      });
      oval(x - 2, y + 5, 9, 4.5, '#eef6ff');
      oval(x - 25, y + 6, 8, 4.5, team.cloth);
      circle(x - 31, y + 4, 3, '#fff');
      mitten(x + 19, y - 4, team);
      mitten(x + 24, y + 6, team);
      words('✦', x - 8, y - 13 + Math.sin(time * 6) * 2, 11, '#f0a020');
    }

    function unit(u, team, face) {
      if (u.hp <= 0) return fallen(u.x, u.y, team);
      const shake = u.stun > 0 ? Math.sin(time * 50) * 3 : 0;
      if (u.charging) {
        // 선택 고리
        g.strokeStyle = '#2a7fa8'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(u.x, u.y + 10, 23, 10, 0, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#2a7fa8';
        [[-28, 10], [28, 10], [0, 24]].forEach(([dx, dy]) => g.fillRect(u.x + dx - 2, u.y + dy - 2, 4, 4));
      }
      const walking = face === 'front' ? time * 9 + u.id : 0;
      moa(u.x + shake, u.y, team, face, walking, u.charging || u.cooldownShow);
      if (face === 'back') {
        for (let i = 0; i < u.max; i++) circle(u.x - (u.max - 1) * 4 + i * 8, u.y + 19, 2.6, i < u.hp ? '#ff4d66' : '#c8d6e8');
      } else if (u.hp === 1) circle(u.x, u.y + 18, 2.6, '#ff4d66');
      if (u.charging) {
        // 세로 힘 게이지
        const gx = u.x + 24, top = u.y - 30, n = 10;
        for (let i = 0; i < n; i++) {
          const on = i < Math.round(u.charge * n);
          g.fillStyle = on ? (i > 7 ? '#e8504f' : i > 4 ? '#f0a020' : '#2fae55') : 'rgba(120,150,190,.28)';
          g.fillRect(gx, top + (n - 1 - i) * 4.2, 8, 3);
        }
      }
    }

    function aim() {
      if (!held || !held.charging) return;
      const d = R.range(held.charge);
      const x = held.x + R.DIR.x * d, y = held.y + R.DIR.y * d;
      g.strokeStyle = 'rgba(226,52,63,.55)'; g.lineWidth = 2; g.setLineDash([4, 5]);
      g.beginPath(); g.ellipse(x, y, 17, 9, 0, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }

    const height = (b) => Math.sin(Math.PI * Math.min(1, b.t / b.time)) * 34 + 12 * (1 - Math.min(1, b.t / b.time));

    function balls() {
      battle.balls.forEach((b) => {
        oval(b.x + 4, b.y + 9, 4, 2.2, 'rgba(90,115,150,.45)');
        const y = b.y - height(b);
        circle(b.x, y, 4.6, '#fff');
        g.strokeStyle = '#7d93b3'; g.lineWidth = 1.2;
        g.beginPath(); g.arc(b.x, y, 4.6, 0, Math.PI * 2); g.stroke();
      });
    }

    const burst = (x, y, n) => {
      for (let i = 0; i < (calm ? 4 : n); i++) bits.push({ x, y, vx: (Math.random() - 0.5) * 130, vy: -Math.random() * 110, r: 1.5 + Math.random() * 3, life: 0.5 });
    };

    function weather(dt) {
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.life -= dt;
        if (b.life <= 0) { bits.splice(i, 1); continue; }
        b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt;
        g.globalAlpha = Math.min(1, b.life * 2.4);
        circle(b.x, b.y, b.r, '#bcd4ee');
      }
      flakes.forEach((f) => {
        f.y += f.v * dt; f.x += Math.sin(time + f.y * 0.02) * 8 * dt;
        if (f.y > H) { f.y = -4; f.x = Math.random() * W; }
        g.globalAlpha = 0.75;
        circle(f.x, f.y, f.r, '#b9cfe8');
      });
      g.globalAlpha = 1;
    }

    function draw(dt) {
      field();
      // 아래쪽에 있는 것이 위에 그려지도록
      const things = battle.walls.map((w) => ({ y: w.y, paint: () => wall(w) }))
        .concat({ y: battle.snowman.y, paint: () => snowman(battle.snowman) })
        .concat(battle.enemies.map((e) => ({ y: e.y, paint: () => unit(e, BLUE, 'front') })))
        .concat(battle.allies.map((a) => ({ y: a.y, paint: () => unit(a, RED, 'back') })));
      things.sort((a, b) => a.y - b.y).forEach((t) => t.paint());
      aim();
      balls();
      weather(dt);
      if (shoutTime > 0) {
        shoutTime -= dt;
        words(shout, battle.snowman.x, battle.snowman.y - 58 - (1.4 - shoutTime) * 10, 24, shoutColor);
      }
      battle.snowman.shake = Math.max(0, (battle.snowman.shake || 0) - dt * 2);
      if (banner > 0) {
        banner -= dt;
        words(`레벨 ${battle.level}`, W * 0.7, H * 0.16, 28, '#1d3b66');
        words('끌어서 피하고', W * 0.7, H * 0.23, 15, '#b5231a');
        words('꾹 눌렀다 놓기!', W * 0.7, H * 0.27, 15, '#b5231a');
      }
    }

    function tick(now) {
      const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;
      const before = battle.balls.slice();
      const events = R.step(battle, dt, Math.random);
      before.forEach((b) => {
        if (battle.balls.indexOf(b) !== -1) return;
        burst(b.x, b.y, 12);
        marks.push({ x: b.x, y: b.y + 5 });
        if (marks.length > 50) marks.shift();
      });
      if (held && !held.charging) held = null;
      events.forEach((e) => {
        if (e === 'snowman-hit') battle.snowman.shake = 1;
        if (e === 'snowman-down') cry('분개완료~', '#1c7a4c');
        opts.onEvent(e, battle);
      });
      draw(dt);
      if (battle.status !== 'play' && !ended) {
        ended = true;
        setTimeout(() => { if (frame) opts.onEnd(battle); }, 1100);
      }
      frame = requestAnimationFrame(tick);
    }

    const point = (e) => {
      const rect = cv.getBoundingClientRect();
      return [((e.clientX - rect.left) * W) / rect.width, ((e.clientY - rect.top) * H) / rect.height];
    };
    cv.addEventListener('pointerdown', (e) => {
      if (held) return;
      const p = point(e);
      held = R.grab(battle, p[0], p[1]);
      if (!held) return;
      e.preventDefault();
      held.pointer = e.pointerId;
      held.dx = held.x - p[0];
      held.dy = held.y - p[1];
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 지원하지 않는 브라우저 */ }
      opts.onEvent('grab', battle);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!held || held.pointer !== e.pointerId) return;
      const p = point(e);
      R.drag(battle, held, p[0] + held.dx, p[1] + held.dy);
    });
    cv.addEventListener('pointerup', (e) => {
      if (!held || held.pointer !== e.pointerId) return;
      if (R.release(battle, held)) {
        opts.onEvent('throw', battle);
        if (battle.balls[battle.balls.length - 1].atSnowman) {
          cry('분개하기!', '#b5231a');
          opts.onEvent('aim-snowman', battle);
        }
      }
      held = null;
    });
    cv.addEventListener('pointercancel', () => {
      if (held) R.cancel(battle, held);
      held = null;
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    frame = requestAnimationFrame(tick);

    return {
      battle,
      stop() { cancelAnimationFrame(frame); frame = 0; },
    };
  }

  root.MoaCraft = { start };
})(this);
