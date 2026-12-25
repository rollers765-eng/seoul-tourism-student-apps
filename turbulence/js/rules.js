/* 난기류 서비스 규칙. 화면(DOM, Three.js)을 전혀 쓰지 않는다.
   쟁반 좌표: 가로 -1~1(오른쪽 +), 세로 -0.65~0.65(내 쪽 +). 기울기 tx/tz 도 단위, +면 그쪽이 내려간다. */
(function (root) {
  'use strict';
  const DT = 1 / 60, MAX_TILT = 18, HALF_X = 1, HALF_Z = .65, RADIUS = .14;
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
      if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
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
    const jolt = force.jolt || 0;
    const slide = 1 + jolt * Math.hypot(tray.tx, tray.tz) / 9;
    const ax = PULL * Math.sin(tray.tx * RAD) * slide + force.x;
    const az = PULL * Math.sin(tray.tz * RAD) * slide + force.z;
    const push = Math.hypot(ax, az);
    const on = tray.items.filter(item => item.state === 'on');
    for (const item of on) {
      const trait = venue.items[item.kind];
      const grip = (.25 + .35 * (1 - trait.slip)) * (1 - jolt);
      const speed = Math.hypot(item.vx, item.vz);
      if (speed < .02 && push <= grip) { item.vx = 0; item.vz = 0; }
      else {
        // 멈춘 잔은 정지 한계를 넘은 만큼만 움직이기 시작하고, 움직이는 잔은 속도의 반대로 마찰을 받는다.
        const dirX = speed > .02 ? item.vx / speed : ax / (push || 1), dirZ = speed > .02 ? item.vz / speed : az / (push || 1);
        const drag = Math.min(grip * .7, speed / DT + push);
        item.vx += (ax - dirX * drag - item.vx * 1.2) * DT;
        item.vz += (az - dirZ * drag - item.vz * 1.2) * DT;
      }
      item.x += item.vx * DT; item.z += item.vz * DT;
      moveSlosh(item, trait, ax, az, events);
      item.strain = push > 3.6 - 1.4 * trait.topple ? item.strain + DT : 0;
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

  const Rules = {DT, MAX_TILT, HALF_X, HALF_Z, RADIUS, createTray, loadTray, stepTray};
  root.Rules = Rules;
  if (typeof module === 'object') module.exports = Rules;
})(globalThis);
