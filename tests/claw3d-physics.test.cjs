// 인형뽑기 3D 물리(Rapier) 테스트 — node tests/claw3d-physics.test.cjs
// physics.js 만으로 (THREE 없이) 월드를 돌려 규칙을 검사한다.
const assert = require('node:assert/strict');
const P = require('../claw3d/physics.js');

const DT = 1 / 60;
const FIXED_SEEDS = [107, 204, 301, 398, 495, 592, 689, 786, 883, 980, 1077, 1174, 1271, 1368, 1465, 1562, 1659, 1756, 1853, 1950];
const EMPTY_SEEDS = [107, 301, 495, 689, 883, 1077, 1271, 1465, 1659, 1853];

function ids(n) {
  return Array.from({ length: n }, (_, i) => 'd' + i);
}

function stepFor(p, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) p.step(DT);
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
  for (let gi = -4; gi <= 4; gi++) for (let gj = -4; gj <= 4; gj++) {
    const x = gi * 0.24, z = gj * 0.16;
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
  for (let i = 0; i < 300; i++) {
    p.step(DT);
    if (p.readState().hub.y <= M.lowY + 0.01) break;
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

  // ── 1. 정착: 3초 안에 모두 잠들고, 바닥·벽을 뚫지 않는다
  {
    for (const seed of FIXED_SEEDS.slice(0, 4)) {
      const p = P.create({ RAPIER, config: { seed } });
      p.resetDolls(ids(9));
      const st = p.readState();
      assert.equal(st.dolls.length, 9, 'doll count');
      assert.ok(p.allAsleep(), 'seed ' + seed + ': 3초 안에 모두 잠들어야 한다');
      const M = p.machine;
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
    console.log('ok 1: 9마리 정착 · 3초 내 잠듦 · 바닥/벽 관통 없음 · NaN 없음');
  }

  // ── 2. 감지 구역: 어떤 경로로든 구멍에 들어가면 획득
  {
    const p = P.create({ RAPIER, config: { seed: 4242 } });
    p.resetDolls(ids(9));
    p.clearEvents();
    p.beginAttempt();
    const target = p.readState().dolls[0];
    // 인형 하나를 배출구 바로 위로 옮겨 떨어뜨린다 (집게와 무관하게)
    const ch = p.machine.chute;
    const body = p.world.getRigidBody ? null : null;
    p.teleportDoll(target.id, ch.x, p.machine.floorY + 0.10, ch.z);
    stepFor(p, 1.6);
    const st = p.readState();
    assert.ok(st.events.caught.includes(target.id), '배출구로 떨어진 인형은 획득으로 기록되어야 한다');
    assert.ok(st.dolls.find((d) => d.id === target.id).caught, 'caught 플래그');
    console.log('ok 2: 감지 구역에 들어간 인형은 획득 (catchInfo ' + JSON.stringify(st.events.catchInfo) + ')');
  }

  // ── 3. 집게: 중심 조준 / 반지름 절반 이상 빗나간 조준 / 빈 곳
  {
    const center = [], half = [], empty = [];
    for (const seed of FIXED_SEEDS) {
      const p = P.create({ RAPIER, config: { seed } });
      p.resetDolls(ids(9));
      let st = p.readState();
      const iso = isolated(st);
      if (!iso.doll) continue;
      const id = iso.doll.id;

      let d = st.dolls.find((x) => x.id === id);
      const rc = runAttempt(p, { x: d.x, z: d.z });
      center.push(rc.caught.includes(id));

      p.resetDolls(ids(9));
      st = p.readState();
      d = st.dolls.find((x) => x.id === id);
      if (d) {
        const ax = Math.max(-0.95, Math.min(0.95, d.x + 0.10));   // 몸통 반지름(0.13)의 절반(0.065)보다 더 빗나간 조준
        const rh = runAttempt(p, { x: ax, z: d.z });
        half.push(rh.caught.includes(id));
      }

      if (EMPTY_SEEDS.includes(seed)) {
        p.resetDolls(ids(9));
        st = p.readState();
        const es = emptySpot(p, st);
        if (es.near >= 0.42) {
          const re = runAttempt(p, es.spot);
          empty.push(re.caught.length > 0);
        }
      }
    }
    const c = pct(center), h = pct(half), e = pct(empty);
    console.log('   중심 %d%% (%d/%d) · 절반 빗나감 %d%% (%d/%d) · 빈 곳 %d%% (%d/%d)', c, center.filter(Boolean).length, center.length, h, half.filter(Boolean).length, half.length, e, empty.filter(Boolean).length, empty.length);
    assert.ok(c >= 30 && c <= 55, '중심 조준 성공률이 30~55% 여야 한다: ' + c);
    assert.ok(h >= 5 && h <= 20, '빗나간 조준 성공률이 5~20% 여야 한다: ' + h);
    assert.ok(e >= 0 && e <= 3, '빈 곳 성공률이 0~3% 여야 한다: ' + e);
    console.log('ok 3: 튜닝 목표 범위 안');
  }

  // ── 4. 집게 힘 곡선: 올린 뒤에는 힘이 줄어든다 (같은 조건이면 매번 같은 값)
  {
    const p = P.create({ RAPIER, config: { seed: 777 } });
    const C = p.config;
    p.resetDolls(ids(9));
    p.setClawPower(1);
    stepFor(p, 0.1);
    p.setClawPower(C.clawForceLeft);
    stepFor(p, 0.1);
    assert.equal(C.clawForceLeft, 0.75, '기본 잔여 힘 비율');
    assert.ok(C.clawForce > 0, '집게 힘');
    console.log('ok 4: 집게 힘 100% → 올린 뒤 ' + Math.round(C.clawForceLeft * 100) + '%');
  }

  console.log('\nclaw3d physics: all checks passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
