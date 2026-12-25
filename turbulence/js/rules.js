/* 난기류 서비스 규칙. 화면(DOM, Three.js)을 전혀 쓰지 않는다.
   쟁반 좌표: 가로 -1~1(오른쪽 +), 세로 -0.65~0.65(내 쪽 +). 기울기 tx/tz 도 단위, +면 그쪽이 내려간다. */
(function (root) {
  'use strict';
  const DT = 1 / 60, MAX_TILT = 18, HALF_X = 1, HALF_Z = .65, RADIUS = .165;
  const RAD = Math.PI / 180, PULL = 3 / Math.sin(MAX_TILT * RAD);
  const SPOTS = {
    0: [], 1: [[0, 0]], 2: [[-.35, 0], [.35, 0]],
    3: [[-.45, .12], [0, -.2], [.45, .12]],
    4: [[-.42, -.22], [.42, -.22], [-.42, .24], [.42, .24]],
  };

  function loadTray(tray, kinds) {
    tray.items = kinds.map((kind, i) => ({
      id: tray.nextId++, kind, x: SPOTS[kinds.length][i][0], z: SPOTS[kinds.length][i][1],
      vx: 0, vz: 0, slosh: {x: 0, z: 0, vx: 0, vz: 0}, fill: 1, strain: 0, state: 'on',
    }));
    return tray;
  }
  function createTray(kinds) { return loadTray({tx: 0, tz: 0, nextId: 1, items: []}, kinds); }

  function tiltTray(tray, input, venue) {
    let x = input.active ? input.x : 0, z = input.active ? input.z : 0;
    const length = Math.hypot(x, z);
    if (length > 1) { x /= length; z /= length; }
    let load = 0;
    for (const item of tray.items) if (item.state === 'on') load += venue.items[item.kind].weight;
    // 무거울수록 손을 조금 늦게 따라온다. 손을 떼면 0.4초 안에 수평.
    const follow = input.active ? 12 / (1 + load * .15) : 11;
    const k = 1 - Math.exp(-follow * DT);
    tray.tx += (x * MAX_TILT - tray.tx) * k;
    tray.tz += (z * MAX_TILT - tray.tz) * k;
  }

  function moveSlosh(item, trait, ax, az, events) {
    const s = item.slosh, w = 9, damp = 2 * .16 * w;
    s.vx += (-w * w * (s.x - ax * .2 * trait.slosh) - damp * s.vx) * DT;
    s.vz += (-w * w * (s.z - az * .2 * trait.slosh) - damp * s.vz) * DT;
    s.x += s.vx * DT; s.z += s.vz * DT;
    const over = Math.hypot(s.x, s.z) - .7;
    if (over > 0 && item.fill > 0) {
      const amount = Math.min(item.fill, over * 3 * DT);
      item.fill -= amount;
      events.push({type: 'overflow', id: item.id, amount});
    }
  }

  function separate(items, venue) {
    for (let pass = 0; pass < 6; pass++) for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
      const p = items[a], q = items[b];
      let dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d >= RADIUS * 2) continue;
      if (!d) { dx = d = 1e-9; dz = 0; }
      const nx = dx / d, nz = dz / d, gap = RADIUS * 2 - Math.min(d, RADIUS * 2);
      const mp = 1 + venue.items[p.kind].weight * 2, mq = 1 + venue.items[q.kind].weight * 2, sum = mp + mq;
      p.x -= nx * gap * mq / sum; p.z -= nz * gap * mq / sum;
      q.x += nx * gap * mp / sum; q.z += nz * gap * mp / sum;
      const closing = (q.vx - p.vx) * nx + (q.vz - p.vz) * nz;
      if (closing < 0) {
        const j = -1.2 * closing / sum;
        p.vx -= nx * j * mq; p.vz -= nz * j * mq;
        q.vx += nx * j * mp; q.vz += nz * j * mp;
      }
    }
  }

  function stepTray(tray, input, force, venue) {
    const events = [];
    tiltTray(tray, input, venue);
    const jolt = force.jolt || 0, glide = force.glide || 0, loose = 1 - Math.max(jolt, glide);
    const slide = 1 + jolt * Math.hypot(tray.tx, tray.tz) / 9;
    const ax = PULL * Math.sin(tray.tx * RAD) * slide + force.x;
    const az = PULL * Math.sin(tray.tz * RAD) * slide + force.z;
    const push = Math.hypot(ax, az);
    // 덜컹임은 접시를 띄워 미끄러뜨릴 뿐, 넘어뜨리는 것은 기울기다.
    const heave = Math.hypot(ax - force.x * jolt, az - force.z * jolt);
    const on = tray.items.filter(item => item.state === 'on');
    for (const item of on) {
      const trait = venue.items[item.kind];
      const grip = (.3 + .35 * (1 - trait.slip)) * loose;
      const speed = Math.hypot(item.vx, item.vz);
      if (speed < .02 && push <= grip) { item.vx = 0; item.vz = 0; }
      else {
        // 멈춘 잔은 정지 한계를 넘은 만큼만 움직이기 시작하고, 움직이는 잔은 속도의 반대로 마찰을 받는다.
        const dirX = speed > .02 ? item.vx / speed : ax / (push || 1), dirZ = speed > .02 ? item.vz / speed : az / (push || 1);
        const drag = Math.min(grip * .7, speed / DT + push);
        item.vx += (ax - dirX * drag - item.vx * 1.5 * (1 - glide)) * DT;
        item.vz += (az - dirZ * drag - item.vz * 1.5 * (1 - glide)) * DT;
      }
      item.x += item.vx * DT; item.z += item.vz * DT;
      moveSlosh(item, trait, ax, az, events);
      item.strain = heave > 3.6 - 1.4 * trait.topple ? item.strain + DT : 0;
    }
    separate(on, venue);
    for (const item of on) {
      if (Math.abs(item.x) > HALF_X || Math.abs(item.z) > HALF_Z || item.strain > .15) {
        item.state = 'fallen';
        events.push({type: 'spill', id: item.id, kind: item.kind});
      }
    }
    return events;
  }

  /* ── 한 판 ── */
  const ROUND = 75, PRACTICE = 10, WALK = 2, WAIT = 6, URGENT = 4, SETTLE = 1, STILL = .15, MOP = 4, WARN = 1.5, DARK = 4;
  const PHASES = [
    {from: 0, cups: 2, urgent: 0, times: 1},
    {from: 20, cups: 3, urgent: .25, times: 1},
    {from: 50, cups: 4, urgent: .25, times: 2},
  ];
  const AIM = {left: [-1, 0], right: [1, 0], front: [0, -1], back: [0, 1]};

  function mulberry(round) {
    let a = round.rng = (round.rng + 0x6D2B79F5) | 0;
    a = Math.imul(a ^ a >>> 15, a | 1);
    a ^= a + Math.imul(a ^ a >>> 7, a | 61);
    return ((a ^ a >>> 14) >>> 0) / 4294967296;
  }
  const pick = (round, list) => list[Math.floor(mulberry(round) * list.length)];
  const alive = tray => tray.items.filter(item => item.state === 'on');

  function points(fill, streak, phase) {
    return Math.round((100 + Math.round(50 * fill)) * Math.min(3, 1 + .25 * streak) * PHASES[phase].times);
  }

  // 단체 주문이 들어오면 다음 손님 셋은 모두 급하다.
  const rushed = round => round.rush > 0 && round.rush-- > 0;

  function chooseGuest(round) {
    const {guests} = round.venue, rare = guests.filter(g => g.rare), common = guests.filter(g => !g.rare && g.id !== round.lastGuest);
    const roll = mulberry(round), slot = Math.floor(roll / .05);
    const guest = slot < rare.length ? rare[slot] : pick(round, common);
    round.lastGuest = guest.id;
    const left = alive(round.tray), group = rushed(round);
    return {id: guest.id, kind: left.length ? pick(round, left).kind : null,
      urgent: mulberry(round) < PHASES[round.phase].urgent || group};
  }
  function walk(round) { round.walker = {no: (round.walker ? round.walker.no : 0) + 1, mode: 'walk', left: WALK, settled: 0, guest: chooseGuest(round)}; }

  function fillTray(round) {
    const kinds = Object.keys(round.venue.items), first = Math.floor(mulberry(round) * kinds.length);
    // 메뉴가 골고루 섞이도록 돌아가며 올린다.
    loadTray(round.tray, Array.from({length: PHASES[round.phase].cups}, (_, i) => kinds[(first + i) % kinds.length]));
  }

  function createRound({venue, seed, practice = false}) {
    const round = {venue, practice, rng: seed | 0, n: 0, t: 0, phase: 0, score: 0, streak: 0, bestStreak: 0, delivered: 0,
      spilled: 0, tray: createTray([]), walker: null, cue: null, sway: null, force: {x: 0, z: 0, jolt: 0, glide: 0},
      nextCue: practice ? 4 : 2, specialAt: practice ? Infinity : 0, refillIn: 0, mop: 0, rush: 0, dark: 0, run: {dir: '', left: 0}, lastGuest: '', met: [], done: false};
    if (!practice) round.specialAt = 35 + mulberry(round) * 10;
    fillTray(round);
    walk(round);
    return round;
  }

  function announce(round, dir, power, last, shape, events, {special = null, turns = 0, back = 1, jolt = 0} = {}) {
    const [x, z] = AIM[dir];
    round.cue = {dir, left: WARN, special, next: {x: x * power, z: z * power, at: 0, last, shape, turns, back, jolt, special}};
    events.push({type: 'cue', dir, special});
  }
  function weather(round, events) {
    if (round.cue) {
      round.cue.left -= DT;
      if (round.cue.left <= 1e-9) {
        round.sway = round.cue.next; round.sway.at = round.t; round.cue = null;
      }
    }
    round.dark = Math.max(0, round.dark - DT);
    if (!round.cue && round.t >= round.specialAt) {
      const name = round.venue.special;
      round.specialAt = Infinity;
      events.push({type: 'special', name});
      if (name === 'dive') {
        announce(round, 'front', 2, 1.2, 'swell', events, {special: name});
        round.nextCue = round.t + WARN + 3;
      } else if (name === 'rush') round.rush = 3;
      else if (name === 'dark') round.dark = DARK;
    } else if (!round.cue && round.t >= round.nextCue) {
      const {phase} = round, {sway} = round.venue;
      const dirs = phase ? sway.dirs : sway.dirs.slice(0, 2);
      const last = sway.last[0] + mulberry(round) * (sway.last[1] - sway.last[0]);
      if (!round.run.left) round.run = {dir: pick(round, dirs), left: sway.streak || 1};
      round.run.left--;
      announce(round, round.run.dir, sway.power[phase], last, sway.shape, events, {turns: sway.turns[phase], back: sway.back, jolt: sway.jolt});
      round.nextCue = round.t + sway.gap[phase];
    }
    const s = round.sway, f = round.force;
    f.x = f.z = f.jolt = 0;
    // 밀린 뒤 잠깐(tail초)에 걸쳐 바닥이 다시 잡힌다. 그동안 기울여 받아 내야 한다.
    const slick = round.venue.sway.glide || 0;
    f.glide = s && !s.special ? slick : Math.max(0, f.glide - slick * DT / (round.venue.sway.tail || 1));
    if (s) {
      const u = (round.t - s.at) / s.last;
      if (u >= 1) round.sway = s.turns ? {...s, x: -s.x * s.back, z: -s.z * s.back, at: round.t, turns: s.turns - 1} : null;
      else {
        const k = s.shape === 'swell' ? Math.min(1, 1.35 * Math.sin(Math.PI * u)) : 1;
        f.x = s.x * k; f.z = s.z * k; f.jolt = s.jolt;
      }
    }
  }

  function serve(round, events) {
    const w = round.walker;
    const left = alive(round.tray);
    if (!left.some(item => item.kind === w.guest.kind)) {
      w.guest.kind = left.length ? pick(round, left).kind : null;
      w.settled = 0;
    }
    w.left -= DT;
    round.mop = Math.max(0, round.mop - DT);
    if (w.mode === 'walk') {
      if (w.left > 1e-9) return;
      w.mode = 'serve'; w.left = w.guest.urgent ? URGENT : WAIT; w.settled = 0;
      return;
    }
    // 같은 메뉴가 둘이면 더 얌전한 잔을 건넨다.
    const speed = item => Math.hypot(item.vx, item.vz);
    const cup = left.filter(item => item.kind === w.guest.kind).sort((a, b) => speed(a) - speed(b))[0];
    // 잠깐 움직이면 조금만 줄어든다. 쏟은 것을 닦는 동안에는 건네지 못한다.
    if (round.mop > 0) w.settled = 0;
    else w.settled = cup && speed(cup) < STILL ? w.settled + DT : Math.max(0, w.settled - DT * 1.5);
    if (w.settled >= SETTLE - 1e-9) {
      const gained = round.practice ? 0 : points(cup.fill, round.streak, round.phase);
      cup.state = 'served';
      if (!round.practice) {
        round.score += gained; round.streak++; round.delivered++;
        round.bestStreak = Math.max(round.bestStreak, round.streak);
        if (!round.met.includes(w.guest.id)) round.met.push(w.guest.id);
      }
      events.push({type: 'deliver', guest: w.guest.id, kind: cup.kind, id: cup.id, points: gained});
      walk(round);
    } else if (w.left <= 1e-9) {
      round.streak = 0;
      events.push({type: 'pass', guest: w.guest.id});
      walk(round);
    }
  }

  function step(round, input) {
    if (round.done) return [];
    const events = [];
    round.t = ++round.n / 60;
    const limit = round.practice ? PRACTICE : ROUND;
    if (!round.practice && round.phase < 2 && round.t >= PHASES[round.phase + 1].from) {
      round.phase++;
      events.push({type: 'phase', phase: round.phase});
    }
    weather(round, events);
    for (const e of stepTray(round.tray, input, round.force, round.venue)) {
      events.push(e);
      if (e.type === 'spill') { round.streak = 0; round.mop = MOP; if (!round.practice) round.spilled++; }
    }
    if (!alive(round.tray).length) {
      round.refillIn = round.refillIn || .9;
      round.refillIn -= DT;
      if (round.refillIn <= 1e-9) { round.refillIn = 0; fillTray(round); events.push({type: 'refill'}); }
    }
    serve(round, events);
    if (round.t >= limit) { round.done = true; events.push({type: 'end'}); }
    return events;
  }

  const Rules = {createRound, step, points, ROUND, PRACTICE, WARN, DT, MAX_TILT, HALF_X, HALF_Z, RADIUS, createTray, loadTray, stepTray};
  root.Rules = Rules;
  if (typeof module === 'object') module.exports = Rules;
})(globalThis);
