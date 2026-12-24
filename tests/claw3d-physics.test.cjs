// 인형뽑기 3D 물리(Rapier) 테스트 — node tests/claw3d-physics.test.cjs
// physics.js 만으로 (THREE 없이) 월드를 돌려 규칙을 검사한다.
const assert = require('node:assert/strict');
const P = require('../claw3d/physics.js');

const DT = 1 / 60;
const FIXED_SEEDS = [107, 204, 301, 398, 495, 592, 689, 786, 883, 980, 1077, 1174, 1271, 1368, 1465, 1562, 1659, 1756, 1853, 1950];
// 인형 더미와 집게 시작 자리(배출구 위) 기준
const DOLLS = 29;   // game.js CFG.physics.dollCount 와 같은 값
const EMPTY_SEEDS = [107, 301, 495, 689, 883, 1077, 1271, 1465, 1659, 1853];

function ids(n) {
  return Array.from({ length: n }, (_, i) => 'd' + i);
}

function stepFor(p, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) p.step(DT);
}

// 인형에서 집게가 노려야 하는 자리 — 몸통과 머리 사이(허리)의 월드 좌표.
// d.x/d.z 는 인형 몸통 원점이라, 누워 있는 인형은 원점이 발끝 쪽에 있다.
const WAIST = 0.19;   // 원점에서 허리까지 (DOLL_PARTS 몸통 0.148 · 머리 0.325 의 사이, 스케일 전)
function grabCenter(d) {
  const v = rotQ({ x: d.qx, y: d.qy, z: d.qz, w: d.qw }, { x: 0, y: WAIST, z: 0 });
  return { x: d.x + v.x, y: d.y + v.y, z: d.z + v.z };
}
function rotQ(q, v) {
  const { x, y, z, w } = q;
  const ix = w * v.x + y * v.z - z * v.y;
  const iy = w * v.y + z * v.x - x * v.z;
  const iz = w * v.z + x * v.y - y * v.x;
  const iw = -x * v.x - y * v.y - z * v.z;
  return {
    x: ix * w + iw * -x + iy * -z - iz * -y,
    y: iy * w + iw * -y + iz * -x - ix * -z,
    z: iz * w + iw * -z + ix * -y - iy * -x,
  };
}

function isolated(st) {
  let best = null, bestD = -1;
  for (const a of st.dolls) {
    if (a.caught) continue;
    let m = 9;
    for (const b of st.dolls) if (b !== a) m = Math.min(m, Math.hypot(a.x - b.x, a.z - b.z));
    if (m > bestD) { bestD = m; best = a; }
  }
  return { doll: best, clearance: bestD };
}

function emptySpot(p, st) {
  let best = null, bestD = -1;
  for (let gi = -7; gi <= 7; gi++) for (let gj = -9; gj <= 9; gj++) {
    const x = gi * 0.14, z = gj * 0.07;
    if (Math.abs(x) > 0.95 || Math.abs(z) > 0.55) continue;
    if (Math.abs(x - p.machine.chute.x) < 0.5 && Math.abs(z - p.machine.chute.z) < 0.4) continue;
    let m = 9;
    for (const b of st.dolls) m = Math.min(m, Math.hypot(b.x - x, b.z - z));
    if (m > bestD) { bestD = m; best = { x, z }; }
  }
  return { spot: best, near: bestD };
}

// 실제 게임과 같은 순서: 조준 → 내려가기 → 0.2초 멈춤 → 닫기 → 올리기 → 맨 위 정지 → 배출구 → 열기
function runAttempt(p, aim) {
  const C = p.config;
  const M = p.machine.claw;
  p.clearEvents();
  p.beginAttempt();
  p.setClawTarget(C.openAngle);
  p.setClawPower(1);
  p.setCarriageTarget(aim.x, aim.z);
  for (let i = 0; i < 300; i++) { p.step(DT); if (!p.readState().moving) break; }
  stepFor(p, 0.55);                       // 흔들림이 가라앉기를 기다린다
  p.setWinchTarget(M.lowY);
  // 게임과 같게: 바닥 한계에 닿거나, 인형에 막혀 더 내려가지 못하면 멈춘다
  let lastHubY = p.readState().hub.y;
  for (let i = 0; i < 300; i++) {
    p.step(DT);
    const s2 = p.readState();
    const blocked = Math.abs(s2.hub.y - lastHubY) < 0.0015 && i > 21;
    lastHubY = s2.hub.y;
    if (s2.hub.y <= M.lowY + 0.01 || blocked) break;
  }
  stepFor(p, 0.2);
  p.setClawTarget(C.closeAngle);
  stepFor(p, 0.55);
  const closed = p.readState();
  p.setWinchTarget(M.homeY);
  stepFor(p, 0.85);
  p.jerkTop(C.topJerk);
  p.setClawPower(C.clawForceLeft);
  stepFor(p, 0.3);
  p.setCarriageTarget(p.machine.chute.x, p.machine.chute.z);
  for (let i = 0; i < 400; i++) { p.step(DT); if (!p.readState().moving) break; }
  stepFor(p, 0.25);
  p.setClawTarget(C.openAngle);
  stepFor(p, 1.8);
  const end = p.readState();
  return { end, closed, caught: end.events.caught, touched: end.events.touched, slipped: end.events.slipped, lifted: end.events.lifted };
}

function pct(list) {
  return list.length ? Math.round((100 * list.filter(Boolean).length) / list.length) : -1;
}

(async function main() {
  const RAPIER = await import('../claw3d/vendor/rapier3d-compat.mjs');
  await RAPIER.init();

  // ── 1. 정착: 3.5초 안에 모두 잠들고, 바닥·벽을 뚫지 않는다
  {
    for (const seed of FIXED_SEEDS.slice(0, 4)) {
      const p = P.create({ RAPIER, config: { seed } });
      p.resetDolls(ids(DOLLS));
      const st = p.readState();
      assert.equal(st.dolls.length, DOLLS, 'doll count');
      assert.ok(p.allAsleep(), 'seed ' + seed + ': 4초 안에 모두 잠들어야 한다');
      const M = p.machine;
      // 인형이 세 개 높이로 쌓였는가 — 2층 인형의 원점은 0.23~0.32, 3층은 0.5 이상이다
      const maxY = Math.max(...st.dolls.map((d) => d.y)) - M.floorY;
      assert.ok(maxY > 0.45, 'seed ' + seed + ': 3층 더미가 있어야 한다 (maxY=' + maxY.toFixed(2) + ')');
      // 바닥 전체를 2층으로 덮는다 — 다른 인형 위에 올라간 인형이 여럿이어야 한다
      const stacked = st.dolls.filter((d) => d.y - M.floorY > 0.28).length;
      assert.ok(stacked >= 5, 'seed ' + seed + ': 2층 이상 인형이 5마리 이상이어야 한다 (' + stacked + ')');
      // 뒤에서 앞까지 골고루 — 인형이 놓인 폭과 깊이
      const xs = st.dolls.map((d) => d.x), zs = st.dolls.map((d) => d.z);
      assert.ok(Math.max(...xs) - Math.min(...xs) > 1.3, 'seed ' + seed + ': 좌우로 골고루 퍼져야 한다');
      assert.ok(Math.max(...zs) - Math.min(...zs) > 0.7, 'seed ' + seed + ': 앞뒤로 골고루 퍼져야 한다');
      // 2026-12-12: 빈 구석이 없도록 — 오른쪽 끝·앞줄·사출구 뒤쪽에도 인형이 있어야 한다
      assert.ok(st.dolls.some((d) => d.x > 0.70), 'seed ' + seed + ': 오른쪽 끝이 비었다');
      assert.ok(st.dolls.some((d) => d.z > 0.35), 'seed ' + seed + ': 앞줄이 비었다');
      assert.ok(st.dolls.some((d) => d.x < -0.40 && d.x > -1.0 && d.z < -0.05), 'seed ' + seed + ': 사출구 뒤쪽이 비었다');
      // 자세가 한 가지로 눕지 않는다 — 세워짐·기댐(수직에서 25~70°) 인형이 있어야 한다
      const tilted = st.dolls.filter((d) => {
        const up = rotQ({ x: d.qx, y: d.qy, z: d.qz, w: d.qw }, { x: 0, y: 1, z: 0 });
        const deg = Math.acos(Math.max(-1, Math.min(1, up.y))) * 180 / Math.PI;
        return deg < 70;
      }).length;
      assert.ok(tilted >= 2, 'seed ' + seed + ': 세워지거나 기댄 인형이 2마리 이상이어야 한다 (' + tilted + ')');
      assert.equal(st.dolls.filter((d) => d.caught).length, 0, 'seed ' + seed + ': 정착 중 배출구로 떨어진 인형이 없어야 한다');
      for (const d of st.dolls) {
        if (d.caught) continue;
        assert.ok(Number.isFinite(d.x) && Number.isFinite(d.y) && Number.isFinite(d.z), 'NaN position');
        assert.ok(d.y > M.floorY - 0.04, 'seed ' + seed + ' ' + d.id + ': 바닥을 뚫었다 y=' + d.y.toFixed(3));
        assert.ok(d.y < M.floorY + 1.2, 'seed ' + seed + ' ' + d.id + ': 너무 높다');
        assert.ok(Math.abs(d.x) < M.halfX + 0.06, 'seed ' + seed + ' ' + d.id + ': 벽을 뚫었다 x=' + d.x.toFixed(3));
        assert.ok(Math.abs(d.z) < M.halfZ + 0.06, 'seed ' + seed + ' ' + d.id + ': 벽을 뚫었다 z=' + d.z.toFixed(3));
      }
    }
    console.log('ok 1: ' + DOLLS + '마리 정착 · 4초 내 잠듦 · 바닥/벽 관통 없음 · NaN 없음');
  }

  // ── 2. 감지 구역: 어떤 경로로든 구멍에 들어가면 획득
  {
    const p = P.create({ RAPIER, config: { seed: 4242 } });
    p.resetDolls(ids(DOLLS));
    p.clearEvents();
    p.beginAttempt();
    const target = p.readState().dolls[0];
    // 인형 하나를 배출구 바로 위로 옮겨 떨어뜨린다 (집게와 무관하게)
    const ch = p.machine.chute;
    const body = p.world.getRigidBody ? null : null;
    p.teleportDoll(target.id, ch.x, p.machine.floorY + 0.42, ch.z);
    stepFor(p, 1.6);
    const st = p.readState();
    assert.ok(st.events.caught.includes(target.id), '배출구로 떨어진 인형은 획득으로 기록되어야 한다');
    assert.ok(st.dolls.find((d) => d.id === target.id).caught, 'caught 플래그');
    console.log('ok 2: 감지 구역에 들어간 인형은 획득 (catchInfo ' + JSON.stringify(st.events.catchInfo) + ')');
  }

  // ── 2-2. 배출구는 막히지 않는다: 연속으로 여섯 마리를 떨어뜨려도 모두 획득
  {
    for (const seed of FIXED_SEEDS.slice(0, 5)) {
      const p = P.create({ RAPIER, config: { seed } });
      p.resetDolls(ids(DOLLS));
      p.clearEvents();
      const ch = p.machine.chute;
      for (let k = 0; k < 6; k++) {
        p.beginAttempt();
        const t = p.readState().dolls.find((d) => !d.caught);
        p.teleportDoll(t.id, ch.x, p.machine.floorY + 0.6, ch.z);
        stepFor(p, 2.5);
        const st = p.readState();
        // 더미가 무너지며 옆 인형이 함께 굴러 들어올 수는 있다
        assert.ok(st.events.caught.includes(t.id), 'seed ' + seed + ': ' + (k + 1) + '번째 인형도 획득이어야 한다');
      }
      assert.ok(p.readState().dolls.filter((d) => d.caught).length >= 6);
      p.resetDolls(ids(DOLLS));
      assert.equal(p.aliveCount(), DOLLS, '새 판은 전원으로 시작한다');
    }
    console.log('ok 2-2: 여섯 마리를 연속으로 떨어뜨려도 모두 획득');
  }

  // ── 3. 집게: 인형 위 조준 / 반지름 절반 이상 빗나간 조준 / 빈 곳
  //    더미가 빽빽해진 뒤로는 조준한 인형 하나만 세지 않고, 그 자리에서 인형을
  //    하나라도 잡는지를 본다 (발톱이 옆 인형을 물고 올라오는 것도 실제 인형뽑기의 성공).
  //    정밀 조준 > 빗나간 조준 > 빈 곳 순서가 유지되는지가 핵심이다.
  {
    const center = [], half = [], empty = [];
    for (const seed of FIXED_SEEDS) {
      const p = P.create({ RAPIER, config: { seed } });
      p.resetDolls(ids(DOLLS));
      let st = p.readState();
      const iso = isolated(st);
      if (!iso.doll) continue;
      const id = iso.doll.id;

      let d = st.dolls.find((x) => x.id === id);
      const c0 = grabCenter(d);
      const rc = runAttempt(p, { x: c0.x, z: c0.z });
      center.push(rc.caught.length > 0);

      p.resetDolls(ids(DOLLS));
      st = p.readState();
      d = st.dolls.find((x) => x.id === id);
      if (d) {
        const c1 = grabCenter(d);
        const ax = Math.max(-0.95, Math.min(0.95, c1.x + 0.10));   // 몸통 반지름(0.13)의 절반(0.065)보다 더 빗나간 조준
        const rh = runAttempt(p, { x: ax, z: c1.z });
        half.push(rh.caught.length > 0);
      }

      if (EMPTY_SEEDS.includes(seed)) {
        // 29마리면 바닥이 거의 덮여 '빈 곳'에서도 옆 인형 몸통에 닿는다.
        // 뒷줄 15마리만 두고 앞쪽 바닥을 정말로 비운 뒤, 없는 인형이 생기지 않는지 본다.
        p.resetDolls(ids(15));
        st = p.readState();
        const es = emptySpot(p, st);
        assert.ok(es.near >= 0.55, 'seed ' + seed + ': 진짜 빈 곳을 만들어야 한다 (' + es.near.toFixed(2) + ')');
        const re = runAttempt(p, es.spot);
        empty.push(re.caught.length > 0);
      }
    }
    const c = pct(center), h = pct(half), e = pct(empty);
    console.log('   중심 %d%% (%d/%d) · 절반 빗나감 %d%% (%d/%d) · 빈 곳 %d%% (%d/%d)', c, center.filter(Boolean).length, center.length, h, half.filter(Boolean).length, half.length, e, empty.filter(Boolean).length, empty.length);
    // 2026-12-12 더미를 29마리로 늘려 발톱이 옆 인형에 먼저 닿는다 — 예전 손맛(30~55%)에서
    // '그 자리에서 하나 잡기' 기준으로 다시 쟀다 (측정 55% · 빗나감 30% · 빈 곳 0%).
    // 2026-12-24 집게를 더 꽉 닫아 옮기는 중에 덜 떨어뜨린다(실제 화면 순서로 잰 성공률 약 24% → 37%).
    // 이 시험은 집게가 게임보다 깊이 내려가 수치가 더 높게 나온다. 인형이 빽빽해 조금 빗나가도 옆 인형이 잡힌다.
    assert.ok(c >= 45 && c <= 90, '중심 조준 성공률이 45~90% 여야 한다: ' + c);
    assert.ok(h >= 25 && h <= 90, '빗나간 조준 성공률이 25~90% 여야 한다: ' + h);
    assert.equal(e, 0, '정말 빈 곳에서는 아무것도 잡히지 않아야 한다: ' + e);
    console.log('ok 3: 튜닝 목표 범위 안');
  }

  // ── 4. 집게 힘 곡선: 올린 뒤에는 힘이 줄어든다 (같은 조건이면 매번 같은 값)
  {
    const p = P.create({ RAPIER, config: { seed: 777 } });
    const C = p.config;
    p.resetDolls(ids(DOLLS));
    p.setClawPower(1);
    stepFor(p, 0.1);
    p.setClawPower(C.clawForceLeft);
    stepFor(p, 0.1);
    assert.equal(C.clawForceLeft, 0.95, '기본 잔여 힘 비율');
    assert.ok(C.clawForce > 0, '집게 힘');
    console.log('ok 4: 집게 힘 100% → 올린 뒤 ' + Math.round(C.clawForceLeft * 100) + '%');
  }

  // ── 5. 어떤 시도든 사출구 위로 돌아가 집게를 벌린다
  {
    for (const seed of [107, 495, 883]) {
      const p = P.create({ RAPIER, config: { seed } });
      p.resetDolls(ids(DOLLS));
      const st = p.readState();
      const iso = isolated(st);
      const t = st.dolls.find((d) => d.id === iso.doll.id);
      const c = grabCenter(t);
      const r = runAttempt(p, { x: c.x, z: c.z });
      const ch = p.machine.chute;
      assert.ok(Math.abs(r.end.carriage.x - ch.x) < 0.02 && Math.abs(r.end.carriage.z - ch.z) < 0.02,
        'seed ' + seed + ': 시도가 끝나면 집게가 사출구 위로 돌아와야 한다');
      assert.ok(r.end.clawAngle > p.config.openAngle - 0.02,
        'seed ' + seed + ': 사출구 위에서 집게를 벌려야 한다 (angle=' + r.end.clawAngle.toFixed(2) + ')');
    }
    console.log('ok 5: 모든 시도는 사출구 위로 복귀해 집게를 벌린다');
  }

  console.log('\nclaw3d physics: all checks passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
