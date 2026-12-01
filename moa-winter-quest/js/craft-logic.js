// 눈싸움 규칙. 대각선 전장: 파란 팀은 왼쪽 위, 빨간 팀(우리)은 오른쪽 아래.
(function (root) {
  'use strict';
  const W = 400;
  const H = 560;
  const DIR = (() => { const d = Math.hypot(W, H); return { x: -W / d, y: -H / d }; })(); // 왼쪽 위로
  const CHARGE_SECONDS = 1.1;
  const MAX_DT = 0.05;
  const HIT_RADIUS = 24;
  const ALLY_HP = 3;
  const ENEMY_HP = 2;
  const MARGIN = 0.07; // 가운데 빈 띠

  // 0보다 크면 우리 쪽, 작으면 상대 쪽
  const side = (x, y) => x / W + y / H - 1;

  // 점을 전장 안, 원하는 쪽(sign)으로 밀어 넣는다.
  function keep(x, y, sign) {
    let px = Math.max(22, Math.min(W - 22, x));
    let py = Math.max(40, Math.min(H - 22, y));
    const need = MARGIN - side(px, py) * sign;
    if (need > 0) {
      px = Math.max(22, Math.min(W - 22, px + sign * (need * W) / 2));
      py = Math.max(40, Math.min(H - 22, py + sign * (need * H) / 2));
      // 한쪽이 벽에 닿으면 남은 만큼을 다른 쪽으로 옮긴다
      let rest = MARGIN - side(px, py) * sign;
      if (rest > 0) py = Math.max(40, Math.min(H - 22, py + sign * rest * H));
      rest = MARGIN - side(px, py) * sign;
      if (rest > 0) px = Math.max(22, Math.min(W - 22, px + sign * rest * W));
    }
    return { x: px, y: py };
  }

  function levelSetup(level) {
    const table = [3, 4, 5, 6, 8, 6];
    const count = level <= 6 ? table[level - 1] : Math.min(9, 6 + ((level - 6) % 4));
    // interval: 상대 한 명이 던지는 간격(초)
    return { count, near: level === 6, interval: Math.max(2.6, 5 - level * 0.35), speed: Math.min(55, 20 + level * 5) };
  }

  const between = (rng, a, b) => a + rng() * (b - a);
  // 상대 쪽 임의의 자리
  const roam = (rng, near) => keep(between(rng, 26, W * (near ? 0.85 : 0.72)), between(rng, near ? H * 0.28 : 45, near ? H * 0.62 : H * 0.52), -1);

  const ENEMY_SPOTS = [[0.16, 0.2], [0.42, 0.13], [0.14, 0.42], [0.62, 0.1], [0.36, 0.3], [0.12, 0.6], [0.28, 0.48], [0.5, 0.24], [0.76, 0.08]];

  function newBattle(level, rng, bonusHp) {
    const setup = levelSetup(level);
    const hp = ALLY_HP + (bonusHp || 0);
    const allies = [[0.52, 0.8], [0.7, 0.68], [0.86, 0.55]].map(([x, y], i) => ({ id: i, x: x * W, y: y * H, hp, max: hp, charging: false, charge: 0, stun: 0 }));
    const enemies = [];
    for (let i = 0; i < setup.count; i++) {
      const [sx, sy] = ENEMY_SPOTS[i];
      const shift = setup.near ? 0.12 : 0;
      const p = keep((sx + shift) * W, (sy + shift) * H, -1);
      enemies.push({ id: i, x: p.x, y: p.y, hp: ENEMY_HP, speed: setup.speed, tx: p.x, ty: p.y, cooldown: 1.5 + rng() * setup.interval + i * 0.35, stun: 0 });
    }
    // face: 담장이 볼록하게 나온 방향(상대를 향한다)
    const toThem = Math.atan2(DIR.y, DIR.x);
    const walls = [{ x: W * 0.34, y: H * 0.34, r: 24, face: toThem + Math.PI }, { x: W * 0.66, y: H * 0.68, r: 24, face: toThem }];
    const snowman = { x: W / 2, y: H / 2, r: 26, hp: 3 };
    return { level, interval: setup.interval, near: setup.near, allies, enemies, walls, snowman, balls: [], status: 'play' };
  }

  const standing = (list) => list.filter((u) => u.hp > 0);

  function grab(battle, x, y) {
    if (battle.status !== 'play') return null;
    const near = standing(battle.allies)
      .filter((a) => a.stun <= 0 && Math.hypot(a.x - x, a.y - y) <= 38)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (!near) return null;
    near.charging = true;
    near.charge = 0;
    return near;
  }

  function drag(battle, ally, x, y) {
    if (!ally.charging) return;
    const p = keep(x, y, 1);
    ally.x = p.x;
    ally.y = p.y;
  }

  function cancel(battle, ally) {
    ally.charging = false;
    ally.charge = 0;
  }

  const range = (charge) => 90 + 420 * charge;

  // 떨어지는 구간이 눈사람을 지나가는가
  function headsFor(target, ball) {
    if (!target || target.hp <= 0) return false;
    for (let k = 0.65; k <= 1.0001; k += 0.05) {
      if (Math.hypot(ball.x0 + (ball.x1 - ball.x0) * k - target.x, ball.y0 + (ball.y1 - ball.y0) * k - target.y) <= target.r) return true;
    }
    return false;
  }

  function release(battle, ally) {
    if (!ally.charging || ally.hp <= 0 || battle.status !== 'play') return false;
    const d = range(ally.charge);
    const ball = { from: 'ally', x0: ally.x, y0: ally.y, x1: ally.x + DIR.x * d, y1: ally.y + DIR.y * d, x: ally.x, y: ally.y, t: 0, time: 0.3 + d / 800 };
    ball.atSnowman = headsFor(battle.snowman, ball);
    battle.balls.push(ball);
    cancel(battle, ally);
    return true;
  }

  function step(battle, dt, rng) {
    const events = [];
    if (battle.status !== 'play') return events;
    const t = Math.min(Math.max(dt, 0), MAX_DT);

    battle.allies.forEach((a) => {
      a.stun = Math.max(0, a.stun - t);
      if (a.charging) a.charge = Math.min(1, a.charge + t / CHARGE_SECONDS);
    });

    standing(battle.enemies).forEach((e) => {
      if (e.stun > 0) { e.stun -= t; return; }
      const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy);
      if (d < 3) {
        const p = roam(rng, battle.near);
        e.tx = p.x;
        e.ty = p.y;
      } else {
        const move = Math.min(d, e.speed * t);
        e.x += (dx / d) * move;
        e.y += (dy / d) * move;
      }
      e.cooldown -= t;
      const targets = standing(battle.allies);
      if (e.cooldown <= 0 && targets.length) {
        const aim = targets[Math.floor(rng() * targets.length)];
        // 조금 빗나가게 겨눠서 피할 틈을 준다
        const x1 = aim.x + between(rng, -20, 20), y1 = aim.y + between(rng, -20, 20);
        battle.balls.push({ from: 'enemy', x0: e.x, y0: e.y, x1, y1, x: e.x, y: e.y, t: 0, time: Math.max(0.5, Math.hypot(x1 - e.x, y1 - e.y) / 210) });
        e.cooldown = battle.interval * between(rng, 0.8, 1.6);
        events.push('enemy-throw');
      }
    });

    battle.balls = battle.balls.filter((ball) => {
      ball.t += t;
      const k = Math.min(1, ball.t / ball.time);
      ball.x = ball.x0 + (ball.x1 - ball.x0) * k;
      ball.y = ball.y0 + (ball.y1 - ball.y0) * k;
      // 눈덩이는 떨어지는 구간에서만 담장에 막히거나 사람을 맞힌다
      if (k >= 0.65) {
        if (battle.walls.some((w) => Math.hypot(w.x - ball.x, w.y - ball.y) <= w.r)) { events.push('wall'); return false; }
        const man = battle.snowman;
        if (ball.from === 'ally' && man && man.hp > 0 && Math.hypot(man.x - ball.x, man.y - ball.y) <= man.r) {
          man.hp--;
          events.push('snowman-hit');
          if (!man.hp) events.push('snowman-down');
          return false;
        }
        const list = ball.from === 'ally' ? battle.enemies : battle.allies;
        const struck = standing(list).find((u) => Math.hypot(u.x - ball.x, u.y - ball.y) <= HIT_RADIUS);
        if (struck) {
          struck.hp--;
          struck.stun = 0.7;
          if (ball.from === 'ally') {
            events.push('hit');
            if (!struck.hp) events.push('down');
          } else {
            cancel(battle, struck);
            events.push('hurt');
          }
          return false;
        }
      }
      if (k >= 1) { events.push('miss'); return false; }
      return true;
    });

    if (!standing(battle.enemies).length) battle.status = 'won';
    else if (!standing(battle.allies).length) battle.status = 'lost';
    if (battle.status !== 'play') {
      battle.allies.forEach((a) => cancel(battle, a));
      events.push(battle.status);
    }
    return events;
  }

  const api = { W, H, DIR, side, levelSetup, newBattle, grab, drag, cancel, release, range, step };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaCraftRules = api;
})(this);
