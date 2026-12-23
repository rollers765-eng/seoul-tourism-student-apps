/* 왔다가게 인형뽑기 3D · 물리 (Rapier3D) — claw3d/physics.js
 *
 *  THREE.js 없이 도는 순수 물리 모듈. 기계 충돌체, 인형 강체, 집게(캐리지·케이블·
 *  허브·발톱 3개), 배출구 감지 구역을 만들고 고정 간격으로 step 한다.
 *  game.js 는 여기서 읽은 위치·회전을 메시에 복사만 한다.
 *
 *  브라우저: <script src="physics.js"> → window.ClawPhysics
 *  Node    : require('./physics.js')  → module.exports
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ClawPhysics = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ── 기계 치수 — buildMachine() 의 보이는 치수와 같다 ── */
  const MACHINE = {
    floorY: 0.98,
    halfX: 1.105,          // 유리 안쪽
    halfZ: 0.712,
    glassTop: 2.44,        // 천장 높이
    chute: { x: -0.74, z: 0.44, half: 0.225 },
    rim: 0.05,
    claw: {
      homeY: 2.04,         // 허브 중심의 최고 높이
      lowY: 1.50,          // 허브 중심의 최저 높이(고리가 인형 몸통 아래를 감싸는 높이)
      cable: 0.20,         // 윈치 앵커 ~ 허브 고리
      hubR: 0.072,
      yaw: [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3],
      scale: 1.72,         // buildCrane 의 hub.scale
      // 관절 피벗 — 허브 아래 둘레 세 곳(허브 중심 기준 로컬, scale 을 곱해 쓴다)
      pivot: { r: 0.085, y: -0.030 },
      // 발톱 하나의 중심선 — 피벗 기준 로컬 좌표. 한 구간 = 캡슐(원기둥+양끝 반구) 하나.
      // 위에서 아래로: 어깨 → 위팔(바깥으로 둥글게) → 팔꿈치 → 아래팔(안으로) → 고리 바닥 → 끝(위로 말림)
      // 2026-12-11 v4: 발톱 반지름을 직전(은색 v3)의 정확히 50% 로 줄였다 (슬림 금속 발톱).
      //   메쉬는 이 값을 그대로 읽어 콜라이더와 1:1 이다. 가늘어진 만큼 fingerDensity 를 올려
      //   질량·관성은 v3 과 비슷하게 유지했다(가벼우면 모터 스프링에서 잘게 떨린다).
      arm: [
        { a: [0.000, 0.000], b: [0.017, -0.065], r: 0.0114 },   // 어깨 관절
        { a: [0.017, -0.065], b: [0.023, -0.135], r: 0.01095 }, // 위팔(바깥 아치)
        { a: [0.023, -0.135], b: [0.007, -0.190], r: 0.01045 }, // 팔꿈치 ~ 아래팔(안쪽으로)
        { a: [0.007, -0.190], b: [-0.015, -0.228], r: 0.0100 },  // 아래팔 ~ 손목
        { a: [-0.015, -0.228], b: [-0.030, -0.242], r: 0.00905 },// 손목 ~ 고리 바닥(가장 낮음)
        { a: [-0.030, -0.242], b: [-0.043, -0.228], r: 0.0081 }, // 고리 끝(안쪽·위로 말림)
      ],
      tip: { x: -0.043, y: -0.228, r: 0.0081 },
      home: null,          // 시작·복귀 자리 — 아래에서 MACHINE.chute 로 채운다
    },
  };
  // 집게는 실제 인형뽑기처럼 배출구 위에서 시작하고, 한 번이 끝나면 늘 그 자리로 돌아온다
  MACHINE.claw.home = { x: MACHINE.chute.x, z: MACHINE.chute.z };

  /* ── 조절값 — CFG.physics 로 덮어쓴다 ── */
  const DEFAULTS = {
    gravity: -9.82,
    timeStep: 1 / 60,
    maxStepsPerFrame: 3,
    dollCount: 29,
    dollDensity: 28,
    dollFriction: 1.2,
    dollRestitution: 0.02,
    dollLinearDamping: 0.05,
    dollAngularDamping: 0.32,
    floorFriction: 0.85,
    fingerFriction: 1.9,
    fingerDensity: 360,     // 발톱 밀도 — 반지름 50% 로 줄어 부피가 1/4 이라 4배로 올려 질량을 유지
    clawForce: 2.6,         // 발톱 모터 최대 토크(N·m) = 집게 힘 (가늘어진 발톱이 인형을 놓치지 않게)
    clawForceLeft: 0.95,    // 다 올라간 뒤 남는 힘 비율
    motorStiffness: 130,    // 발톱 모터 스프링 강성 (가벼운 관절이 목표 각을 단단히 물게)
    motorDamping: 3.6,      // 발톱 모터 감쇠 (찰랑거리며 떨지 않게)
    clawCloseSpeed: 2.2,    // 목표 각이 움직이는 속도(rad/s)
    clawOpenSpeed: 3.2,
    closeAngle: 0.10,
    openAngle: 0.46,
    cableDamping: 4.2,      // 허브 흔들림 감쇠 (출발·정지 때 찰랑거림 억제)
    hubUpright: 0,          // 허브 수평 복원 토크 — 켜면 발톱이 인형을 밀어내 잡기 힘이 약해진다(끔)
    carriageAccel: 1.9,     // 천천히 부드럽게 출발·정지
    carriageSpeed: 0.45,
    descendSpeed: 0.5,
    liftSpeed: 0.55,
    topJerk: 0.18,          // 맨 위 정지 충격(멈출 때 흔들림 세기)
    guardHeight: 0.20,      // 배출구 아크릴 가림막 높이 (인형 한 층은 넘어오지 못한다)
    settleSeconds: 4.0,
    seed: 1,
  };

  /* ── 인형 충돌체 (보이는 모양 그대로, 눈에 안 보이는 복합체) ── */
  const DOLL_SCALE = 0.82;
  const DOLL_PARTS = [
    { r: 0.142, x: 0, y: 0.148, z: 0 },        // 몸통
    { r: 0.150, x: 0, y: 0.325, z: 0.03 },     // 머리
    { r: 0.058, x: 0.064, y: 0.052, z: 0.042 }, // 발
    { r: 0.058, x: -0.064, y: 0.052, z: 0.042 },
    { r: 0.050, x: 0.118, y: 0.16, z: 0.034 },  // 팔
    { r: 0.050, x: -0.118, y: 0.16, z: 0.034 },
    { r: 0.042, x: 0.12, y: 0.44, z: 0.006 },   // 귀
    { r: 0.042, x: -0.12, y: 0.44, z: 0.006 },
    { r: 0.050, x: 0, y: 0.11, z: -0.15 },      // 꼬리
    { r: 0.045, x: 0.13, y: 0.145, z: 0.105 },  // 소품
  ];
  const DOLL_HEIGHT = 0.475 * DOLL_SCALE;

  // 충돌 그룹: (membership << 16) | filter
  const G = {
    DOLL: 0x0001,
    FINGER: 0x0002,
    HUB: 0x0004,
    MACHINE: 0x0008,
    SENSOR: 0x0010,
  };
  const groups = (mem, filter) => ((mem << 16) | filter) >>> 0;

  function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function quatZ(a) {
    return { x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) };
  }
  function quatY(a) {
    return { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) };
  }
  function quatMul(a, b) {
    return {
      x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
      y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
      z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
      w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    };
  }
  function quatRotate(q, v) {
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

  function create(opts) {
    const R = opts.RAPIER;
    const config = Object.assign({}, DEFAULTS, opts.config || {});
    const M = Object.assign({}, MACHINE, { claw: Object.assign({}, MACHINE.claw, opts.config && opts.config.lowY ? { lowY: opts.config.lowY } : {}) });
    const claw = M.claw;

    const world = new R.World({ x: 0, y: config.gravity, z: 0 });
    world.timestep = config.timeStep;
    world.numSolverIterations = 8;
    const queue = new R.EventQueue(true);
    let rand = mulberry32(config.seed >>> 0);

    const STAT = {
      steps: 0, stepMs: 0, lastStepMs: 0, substeps: 0,
      caughtTotal: 0, spawned: 0,
    };

    const machineBodies = [];
    const dolls = [];        // { id, body, colliders:[], caught, sleeping }
    const colliderToDoll = new Map();
    const fingerBodies = [];
    const fingerJoints = [];
    const fingerHandles = new Set();   // 발톱·허브 콜라이더 → 접촉 추적
    let sensor = null;
    let carriage = null, winch = null, hub = null;

    /* ── 기계 ── */
    function staticBox(hx, hy, hz, x, y, z, friction) {
      const body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z));
      const c = world.createCollider(
        R.ColliderDesc.cuboid(hx, hy, hz).setFriction(friction == null ? config.floorFriction : friction)
          .setRestitution(0.02).setCollisionGroups(groups(G.MACHINE, 0xffff)),
        body
      );
      machineBodies.push(body);
      return { body, collider: c };
    }

    function buildMachine() {
      const fy = M.floorY;
      const th = 0.09;
      const cx = M.chute.x, cz = M.chute.z, hh = M.chute.half;
      const X0 = -M.halfX, X1 = M.halfX, Z0 = -M.halfZ, Z1 = M.halfZ;
      const yc = fy - th / 2;
      // 바닥 — 배출구 자리는 비운다
      staticBox((X1 - X0) / 2, th / 2, Math.max(0.02, (cz - hh - Z0) / 2), (X0 + X1) / 2, yc, (Z0 + cz - hh) / 2);
      staticBox((X1 - X0) / 2, th / 2, Math.max(0.02, (Z1 - cz - hh) / 2), (X0 + X1) / 2, yc, (Z1 + cz + hh) / 2);
      staticBox(Math.max(0.02, (cx - hh - X0) / 2), th / 2, hh, (X0 + cx - hh) / 2, yc, cz);
      staticBox(Math.max(0.02, (X1 - cx - hh) / 2), th / 2, hh, (X1 + cx + hh) / 2, yc, cz);
      // 배출구 테두리 + 투명 아크릴 가림막
      const gh = config.guardHeight;
      const rimW = 0.026;
      [[0, 0.25, 0.25, rimW], [0, -0.25, 0.25, rimW], [0.25, 0, rimW, 0.25], [-0.25, 0, rimW, 0.25]]
        .forEach(([ox, oz, hx2, hz2]) => staticBox(hx2, gh / 2, hz2, cx + ox, fy + gh / 2, cz + oz, 0.5));
      // 구멍 아래 통로 (떨어진 인형이 옆으로 새지 않게)
      [[0, 0.24, 0.26, 0.02], [0, -0.24, 0.26, 0.02], [0.24, 0, 0.02, 0.26], [-0.24, 0, 0.02, 0.26]]
        .forEach(([ox, oz, hx2, hz2]) => staticBox(hx2, 0.24, hz2, cx + ox, fy - 0.26, cz + oz));
      staticBox(0.235, 0.02, 0.235, cx, fy - 0.52, cz);
      // 유리벽 4면 + 천장
      const wallH = (M.glassTop - fy) / 2;
      staticBox(0.03, wallH, (Z1 - Z0) / 2 + 0.03, X1 + 0.03, fy + wallH, 0);
      staticBox(0.03, wallH, (Z1 - Z0) / 2 + 0.03, X0 - 0.03, fy + wallH, 0);
      staticBox((X1 - X0) / 2 + 0.06, wallH, 0.03, 0, fy + wallH, Z1 + 0.03);
      staticBox((X1 - X0) / 2 + 0.06, wallH, 0.03, 0, fy + wallH, Z0 - 0.03);
      staticBox((X1 - X0) / 2 + 0.06, 0.02, (Z1 - Z0) / 2 + 0.06, 0, M.glassTop + 0.02, 0);
      // 배출구 감지 구역 — 구멍 아래
      const sBody = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(cx, fy - 0.14, cz));
      sensor = world.createCollider(
        R.ColliderDesc.cuboid(0.20, 0.10, 0.20).setSensor(true)
          .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
          .setCollisionGroups(groups(G.SENSOR, G.DOLL)),
        sBody
      );
    }

    /* ── 집게 ── */
    function buildClaw() {
      const home = claw.home || { x: 0, z: 0 };
      const pvx = (claw.pivot ? claw.pivot.r : 0) * claw.scale;   // 피벗이 허브 중심에서 벌어진 거리
      const pvy = (claw.pivot ? claw.pivot.y : 0) * claw.scale;
      carriage = world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased().setTranslation(home.x, M.glassTop - 0.08, home.z)
      );
      world.createCollider(
        R.ColliderDesc.cuboid(0.09, 0.05, 0.08).setCollisionGroups(groups(G.MACHINE, G.MACHINE)),
        carriage
      );
      winch = world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased().setTranslation(home.x, claw.homeY + claw.cable, home.z)
      );

      hub = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(home.x, claw.homeY, home.z)
          .setLinearDamping(config.cableDamping)
          .setAngularDamping(config.cableDamping)
          .setCanSleep(false)
      );

      const hubCol = world.createCollider(
        R.ColliderDesc.ball(claw.hubR).setDensity(260).setFriction(0.6)
          .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
          .setCollisionGroups(groups(G.HUB, G.DOLL)),
        hub
      );
      // 허브도 발톱과 같은 접촉 추적에 넣는다 — 허브가 인형에 닿으면 '닿았다'로 세어
      // 하강을 멈추는 판단에 쓴다.
      fingerHandles.add(hubCol.handle);
      world.createImpulseJoint(
        R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: claw.cable, z: 0 }),
        winch, hub, true
      );

      for (let i = 0; i < 3; i++) {
        const yaw = claw.yaw[i];
        const q = quatY(yaw);
        // 발톱 몸통의 원점 = 피벗(허브 아래 둘레). 허브 중심에서 yaw 방향으로 r 만큼 벌린 자리.
        const hubT = hub.translation();
        const body = world.createRigidBody(
          R.RigidBodyDesc.dynamic()
            .setTranslation(hubT.x + pvx * Math.cos(yaw), hubT.y + pvy, hubT.z - pvx * Math.sin(yaw))
            .setRotation(q)
            .setLinearDamping(0.25)
            .setAngularDamping(0.5)
            .setCanSleep(false)
        );
        // 발톱은 인형과만 부딪힌다. 기계(유리벽·가림막)까지 상대로 넣으면, 윈치에 고정된
        // 허브가 벽에서 받은 힘을 풀지 못해 허브가 케이블 끝에서 30cm씩 떠오르는 현상이 생겼다.
        const fGroup = groups(G.FINGER, G.DOLL);
        // 보이는 발톱과 똑같은 캡슐(원기둥 + 양끝 반구)을 그대로 콜라이더로 쓴다
        for (const seg of claw.arm) {
          const ax = seg.a[0] * claw.scale, ay = seg.a[1] * claw.scale;
          const bx = seg.b[0] * claw.scale, by = seg.b[1] * claw.scale;
          const dx = bx - ax, dy = by - ay;
          const len = Math.hypot(dx, dy);
          const r = seg.r * claw.scale;
          const half = Math.max(0.004, len / 2);
          const ang = Math.atan2(-dx, dy);
          const segCol = world.createCollider(
            R.ColliderDesc.capsule(half, r)
              .setTranslation((ax + bx) / 2, (ay + by) / 2, 0)
              .setRotation(quatZ(ang))
              .setDensity(config.fingerDensity).setFriction(config.fingerFriction).setRestitution(0.02)
              .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
              .setCollisionGroups(fGroup),
            body
          );
          fingerHandles.add(segCol.handle);
        }
        // 관절: 발톱은 허브의 (yaw 만큼 돌아간) Z 축으로, 피벗 자리에서만 돈다
        const axisHub = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
        const jd = R.JointData.revoluteWithAxes(
          { x: pvx * Math.cos(yaw), y: pvy, z: -pvx * Math.sin(yaw) }, { x: 0, y: 0, z: 0 }, axisHub, { x: 0, y: 0, z: 1 }
        );
        const joint = world.createImpulseJoint(jd, hub, body, true);
        joint.configureMotorModel(R.MotorModel.ForceBased);
        joint.configureMotorPosition(config.openAngle, config.motorStiffness, config.motorDamping);
        joint.setMotorMaxForce(config.clawForce * config.clawForceLeft);
        fingerBodies.push(body);
        fingerJoints.push(joint);
      }
    }

    /* ── 인형 ── */
    function dollColliders(body) {
      const s = DOLL_SCALE;
      const cols = [];
      for (const p of DOLL_PARTS) {
        const c = world.createCollider(
          R.ColliderDesc.ball(p.r * s)
            .setTranslation(p.x * s, p.y * s, p.z * s)
            .setDensity(config.dollDensity)
            .setFriction(config.dollFriction)
            .setRestitution(config.dollRestitution)
            .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
            .setCollisionGroups(groups(G.DOLL, 0xffff)),
          body
        );
        cols.push(c.handle);
      }
      return cols;
    }

    function addDoll(id) {
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(0, 0.9, 0)
          .setLinearDamping(config.dollLinearDamping)
          .setAngularDamping(config.dollAngularDamping)
          .setCanSleep(true)
      );
      const handles = dollColliders(body);
      const d = { id, body, handles, caught: false, contact: 0, lifted: false };
      dolls.push(d);
      handles.forEach((h) => colliderToDoll.set(h, d));
      return d;
    }

    function resetDolls(ids) {
      rand = mulberry32(config.seed >>> 0);   // 같은 seed 면 같은 배치
      for (const d of dolls) {
        d.handles.forEach((h) => colliderToDoll.delete(h));
        world.removeRigidBody(d.body);
      }
      dolls.length = 0;
      (ids || []).forEach((id) => addDoll(id));
      rand = mulberry32(config.seed >>> 0);
      // 정착 중에 인형이 배출구로 굴러 들어가면 다시 흩뿌린다 (판 시작은 항상 전원)
      for (let attempt = 0; attempt < 4; attempt++) {
        spawnDolls();
        settle();
        if (!dolls.some((d) => d.caught)) break;
        dolls.forEach((d) => { if (d.caught) { d.caught = false; d.body.setEnabled(true); STAT.caughtTotal = Math.max(0, STAT.caughtTotal - 1); } });
      }
      clearEvents();
    }

    // ── 인형 더미 배치 ──
    // 기계 바닥 전체를 두 층으로 덮고, 뒤쪽은 세 층으로 수북하게 쌓는다.
    // 눕힌 인형을 층마다 90° 엇갈려(cross-stack) 얹어 서로를 받쳐 주게 하고,
    // 세워짐·기댐·옆으로 누움·엎드림·바로 누움 자세를 골고루 섞는다.
    // 뒤(3층) → 가운데(2층) → 앞(1층)으로 낮아지는 계단이라, 집게가 위층을
    // 건드리면 인형이 차근차근 흘러내려 사출구 쪽으로 끌어올 수 있다.
    const DOLL_MID = 0.195;       // 발끝(원점) → 몸통 중심 거리
    const LIE_HALF = 0.128;       // 눕힌 인형 중심 ~ 바닥(두께의 절반)
    const LAYER_STEP = 0.25;      // 눕힌 인형 한 층 두께
    const SIT_MID = 0.200;        // 선 자세의 중심 높이(원점 위)

    const qX = (a) => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) });
    const qZ = (a) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) });

    // pose: flat(바로 누움) · prone(엎드림) · side(옆으로 누움) · lean(기댐) · sit(세워짐)
    // a: flat/prone 은 비틀림(rad), side 는 좌우(±1), lean/sit 은 기울기(rad)
    function poseQuat(pose, heading, a) {
      const base = quatY(heading);
      const v = a || 0;
      if (pose === 'flat') return quatMul(base, quatMul(qZ(v * 0.5), qX(Math.PI / 2)));
      if (pose === 'prone') return quatMul(base, quatMul(qZ(v * 0.5), qX(-Math.PI / 2)));
      if (pose === 'side') return quatMul(base, quatMul(qZ((v < 0 ? -1 : 1) * Math.PI / 2), qX(0)));
      if (pose === 'lean') return quatMul(base, quatMul(qZ(v), qX(-0.10)));
      return quatMul(base, qZ(v));   // sit
    }

    // 몸통 중심을 (c) 에 두고 자세(q)로 놓는다 — 원점(발끝)은 자동으로 따라간다
    function placeAt(d, c, q, mid) {
      const off = quatRotate(q, { x: 0, y: mid == null ? DOLL_MID : mid, z: 0 });
      d.body.setTranslation({ x: c.x - off.x, y: c.y - off.y, z: c.z - off.z }, true);
      d.body.setRotation(q, true);
      d.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      d.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      d.body.wakeUp();
    }

    function jitter(v, amt) { return v + (rand() - 0.5) * amt; }

    // 자리 계획 — 뒤에서 앞으로 계단처럼 낮아지면서 기계 바닥을 빈 구석 없이 덮는다.
    //   x: 오른쪽 +, z: 앞쪽 +  (사출구는 x -0.99~-0.49 · z 0.19~0.69 라 비워 둔다)
    //   v5: 오른쪽 끝(+)·사출구 뒤 왼쪽(-)·앞줄(+z)까지 인형을 채워 어느 구석도 휑하지 않게.
    const PILE = Object.assign({
      // 뒤 벽 앞 3층 기둥 — 왼쪽 끝에서 오른쪽 끝까지 다섯 기둥
      backZ: -0.50, backX: [-0.86, -0.44, 0.00, 0.44, 0.86],
      // 가운데 2층 기둥 — 사출구 뒤쪽과 오른쪽 중간의 빈 곳을 메운다
      midZ: -0.18, midX: [-0.74, -0.26, 0.24, 0.72],
      // 앞쪽 1층 — 유리 앞쪽 바닥까지 이어지는 낮은 줄 (바닥 높이에 바로 놓아 굴러가지 않게)
      frontZ: 0.50, frontX: [-0.30, 0.18, 0.66, 0.98],
    }, (opts.config && opts.config.pile) || {});

    function pilePlan(n) {
      const cx = M.chute.x, cz = M.chute.z;
      const plan = [];
      const SLAB = Math.PI / 2;      // 통나무 긴 축을 x 로
      // 한 기둥 = 눕힌 인형을 90° 엇갈려 쌓는다: 1층은 x 축, 2·3층은 z 축으로 얹어
      // 위층이 아래층의 홈에 누워 서로를 붙잡는다 (통나무 더미의 결).
      const stack = (x, z, layers, tag) => {
        for (let k = 0; k < layers; k++) {
          plan.push({
            x, z, layer: k, kind: tag || 'stack',
            pose: k === 2 ? 'prone' : 'flat',
            heading: k % 2 ? 0.05 : SLAB,   // x축 ↔ z축으로 엇갈려 얹어 위층이 홈에 눕는다
            a: k === 0 ? 0.07 : -0.06,
            drop: 0.20 + k * 0.315,
          });
        }
      };
      // 1) 뒤 — 세 층 기둥 다섯 개 (왼쪽 끝 ~ 오른쪽 끝)
      (PILE.backX || []).forEach((x) => stack(x, PILE.backZ, 3, 'back'));
      // 2) 가운데 — 두 층 기둥으로 뒤 줄과 앞 줄 사이를 덮는다 (뒤보다 한 층 낮아 계단이 된다)
      (PILE.midX || []).forEach((x) => stack(x, PILE.midZ, 2, 'mid'));
      // 3) 사출구 가림막 옆 유혹 인형 — 두 층, 위 인형이 가림막 위로 걸침
      plan.push({ x: cx + 0.41, z: cz - 0.02, layer: 0, pose: 'flat', heading: SLAB - 0.05, a: 0.08, drop: 0.20, kind: 'tempt' });
      plan.push({ x: cx + 0.40, z: cz + 0.07, layer: 1, pose: 'lean', heading: Math.atan2(-0.40, -0.07), a: 0.34, drop: 0.37, kind: 'tempt' });
      // 4) 앞쪽 — 한 층짜리 낮은 줄 (사출구 자리는 비운다). 바닥 높이에 바로 놓아
      //    떨어뜨리지 않는다 — 앞줄 인형이 굴러 뒤로 몰리지 않고 그 자리에 남는다.
      (PILE.frontX || []).forEach((x, i) => {
        const sit = i % 2 === 1;
        plan.push({
          x, z: PILE.frontZ, layer: 0, kind: 'front',
          pose: sit ? 'sit' : 'flat',
          heading: sit ? 0.18 : SLAB + 0.12,
          a: sit ? 0.05 : 0.08,
        });
      });
      // 5) 남는 자리는 앞줄 뒤쪽에 세워짐·눕힘을 섞어 채운다 (인형이 모자랄 때만 쓰인다)
      if (plan.length < n) {
        [[-0.10, 0.32, 'sit'], [0.42, 0.34, 'flat']].forEach(([x, z, pose]) => {
          if (plan.length >= n) return;
          plan.push({ x, z, layer: 0, kind: 'fill', pose, heading: pose === 'sit' ? 0.24 : SLAB + 0.1, a: 0.06 });
        });
      }
      plan.length = Math.min(plan.length, n);
      return plan;
    }

    // 층별 몸통 중심 높이 — 눕힌 인형을 한 층씩 쌓는다
    function layerCenterY(layer) {
      return M.floorY + LIE_HALF + layer * LAYER_STEP;
    }

    function spawnDolls() {
      const plan = pilePlan(dolls.length);
      const cx = M.chute.x, cz = M.chute.z;
      dolls.forEach((d, i) => {
        const p = plan[i];
        if (!p) return;
        const q = poseQuat(p.pose, p.heading + (rand() - 0.5) * 0.10, p.a);
        const c = { x: jitter(p.x, 0.03), z: jitter(p.z, 0.03), y: 0 };
        if (p.drop != null) c.y = M.floorY + p.drop;
        else if (p.pose === 'sit' || p.pose === 'lean') c.y = M.floorY + SIT_MID + (p.layer || 0) * LAYER_STEP;
        else c.y = layerCenterY(p.layer || 0);
        if (p.kind === 'tempt' && p.layer === 1) {
          // 가림막 위로 6cm 걸치게 — '툭 밀면 넘어올 것 같은' 자세
          const dx = cx - c.x, dz = cz - c.z;
          const len = Math.hypot(dx, dz) || 1;
          c.x += (dx / len) * 0.06; c.z += (dz / len) * 0.06;
          c.y = M.floorY + LIE_HALF + 0.17;
        }
        placeAt(d, c, q, DOLL_MID);
      });
      STAT.spawned = dolls.length;
    }

    // 바닥에 안착해 모두 잠들 때까지 (최대 settleSeconds)
    function settle() {
      const maxSteps = Math.round(config.settleSeconds / config.timeStep);
      for (let i = 0; i < maxSteps; i++) {
        world.step(queue);
        queue.drainCollisionEvents(handleCollision);
        if (allAsleep()) return true;
      }
      // 3초 안에 미세하게 떨리기만 하는 인형은 잠재운다 (더미는 이미 멈춰 있다)
      dolls.forEach((d) => {
        if (d.caught || d.body.isSleeping()) return;
        const v = d.body.linvel();
        if (Math.hypot(v.x, v.y, v.z) < 1.0) d.body.sleep();
      });
      return allAsleep();
    }

    function allAsleep() {
      return dolls.every((d) => d.caught || d.body.isSleeping());
    }

    /* ── 집게 제어 ── */
    const homePos = claw.home || { x: 0, z: 0 };
    const drive = {
      x: homePos.x, z: homePos.z, vx: 0, vz: 0,
      targetX: homePos.x, targetZ: homePos.z,
      winchY: claw.homeY + claw.cable,
      targetWinchY: claw.homeY + claw.cable,
      angle: config.openAngle,
      targetAngle: config.openAngle,
      power: config.clawForceLeft,
      moving: false,
    };

    function setCarriageTarget(x, z) {
      drive.targetX = x;
      drive.targetZ = z;
    }

    function setWinchTarget(hubY) {
      drive.targetWinchY = hubY + claw.cable;
    }

    function setClawTarget(angle) { drive.targetAngle = angle; }

    // 맨 위에서 덜컥 멈출 때의 충격 — 허브를 살짝 흔들어 매달린 인형이 출렁이게 한다
    function jerkTop(strength) {
      if (!hub || !(strength > 0)) return;
      const a = rand() * Math.PI * 2;
      const k = 0.12 * strength;
      hub.applyImpulse({ x: Math.cos(a) * k, y: -k * 0.35, z: Math.sin(a) * k }, true);
    }

    function setClawPower(ratio) {
      drive.power = ratio;
      const f = config.clawForce * ratio;
      fingerJoints.forEach((j) => j.setMotorMaxForce(f));
    }

    function driveClaw(dt) {
      // 캐리지: 목표로 가속·감속
      const dx = drive.targetX - drive.x, dz = drive.targetZ - drive.z;
      const dist = Math.hypot(dx, dz);
      const maxV = config.carriageSpeed;
      let wantVx = 0, wantVz = 0;
      if (dist > 0.004) {
        const v = Math.min(maxV, Math.sqrt(2 * config.carriageAccel * Math.max(0, dist - 0.004)));
        wantVx = (dx / dist) * v;
        wantVz = (dz / dist) * v;
      }
      const acc = config.carriageAccel * dt;
      drive.vx += Math.max(-acc, Math.min(acc, wantVx - drive.vx));
      drive.vz += Math.max(-acc, Math.min(acc, wantVz - drive.vz));
      drive.x += drive.vx * dt;
      drive.z += drive.vz * dt;
      if (Math.abs(drive.x - drive.targetX) < 1e-3 && Math.abs(drive.vx) < 1e-3) drive.x = drive.targetX;
      if (Math.abs(drive.z - drive.targetZ) < 1e-3 && Math.abs(drive.vz) < 1e-3) drive.z = drive.targetZ;
      drive.moving = dist > 0.008 || Math.hypot(drive.vx, drive.vz) > 0.02;
      carriage.setNextKinematicTranslation({ x: drive.x, y: M.glassTop - 0.08, z: drive.z });

      // 윈치(케이블 끝): 올리고 내리는 속도
      const dw = drive.targetWinchY - drive.winchY;
      const speed = dw > 0 ? config.liftSpeed : config.descendSpeed;
      const stepV = speed * dt;
      if (Math.abs(dw) <= stepV) drive.winchY = drive.targetWinchY;
      else drive.winchY += Math.sign(dw) * stepV;
      winch.setNextKinematicTranslation({ x: drive.x, y: drive.winchY, z: drive.z });

      // 발톱 목표 각: 정해진 속도로 목표까지
      const da = drive.targetAngle - drive.angle;
      // 목표 각이 커지는 쪽(발톱을 벌릴 때)은 clawOpenSpeed, 닫을 때는 clawCloseSpeed
      const amax = (da > 0 ? config.clawOpenSpeed : config.clawCloseSpeed) * dt;
      if (Math.abs(da) <= amax) drive.angle = drive.targetAngle;
      else drive.angle += Math.sign(da) * amax;
      fingerJoints.forEach((j) => j.configureMotorPosition(drive.angle, config.motorStiffness, config.motorDamping));
    }

    /* ── 접촉·사건 ── */
    const attempt = {
      touched: new Set(), lifted: new Set(), slipped: new Set(),
      caught: [], catchInfo: [], contacts: new Map(), active: false,
    };

    function beginAttempt() {
      attempt.touched.clear();
      attempt.lifted.clear();
      attempt.slipped.clear();
      attempt.caught.length = 0;
      attempt.catchInfo.length = 0;
      attempt.contacts.clear();
      attempt.active = true;
      dolls.forEach((d) => { d.lifted = false; });
    }

    function handleCollision(h1, h2, started) {
      const d = colliderToDoll.get(h1) || colliderToDoll.get(h2);
      if (!d) return;
      const other = colliderToDoll.get(h1) ? h2 : h1;
      if (other === sensor.handle) {
        if (started && !d.caught) {
          d.caught = true;
          const t = d.body.translation();
          attempt.catchInfo.push({ id: d.id, x: +t.x.toFixed(2), y: +t.y.toFixed(2), z: +t.z.toFixed(2), step: STAT.steps });
          attempt.caught.push(d.id);
          STAT.caughtTotal++;
        }
        return;
      }
      if (fingerHandles.has(other)) {
        const n = (attempt.contacts.get(d) || 0) + (started ? 1 : -1);
        attempt.contacts.set(d, Math.max(0, n));
        if (started) attempt.touched.add(d.id);
      }
    }

    // 뽑힌 인형은 화면에서 사라지므로 물리에서도 뺀다.
    // 그대로 두면 구멍 바닥에 쌓여 세 번째 인형부터 감지 구역에 닿지 못한다.
    function removeCaughtBodies() {
      for (const d of dolls) {
        if (!d.caught || !d.body.isEnabled()) continue;
        d.body.setEnabled(false);
        attempt.contacts.delete(d);
      }
    }

    function updateAttemptTracking() {
      for (const d of dolls) {
        if (d.caught) continue;
        const c = attempt.contacts.get(d) || 0;
        const y = d.body.translation().y;
        if (c > 0 && y > M.floorY + 0.30) {
          d.lifted = true;
          attempt.lifted.add(d.id);
        }
        if (d.lifted && c === 0 && y < M.floorY + 0.55 && !attempt.slipped.has(d.id) && !attempt.caught.includes(d.id)) {
          attempt.slipped.add(d.id);
        }
      }
    }

    function clearEvents() {
      queue.drainCollisionEvents(() => {});
      attempt.touched.clear();
      attempt.lifted.clear();
      attempt.slipped.clear();
      attempt.caught.length = 0;
      attempt.catchInfo.length = 0;
      attempt.contacts.clear();
    }

    // 목표: yaw 만 남기고 roll/pitch 를 0 으로 (스프링·감쇠)
    function uprightHub(dt) {
      if (!hub || !(config.hubUpright > 0)) return;
      const q = hub.rotation();
      const yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
      const target = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
      const dq = quatMul(target, { x: -q.x, y: -q.y, z: -q.z, w: q.w });
      const sgn = dq.w < 0 ? -1 : 1;
      const ang = 2 * Math.acos(Math.min(1, Math.abs(dq.w)));
      if (ang < 1e-4) return;
      const sn = Math.sqrt(Math.max(1e-9, 1 - dq.w * dq.w));
      const ax = (dq.x * sgn) / sn, ay = (dq.y * sgn) / sn, az = (dq.z * sgn) / sn;
      const av = hub.angvel();
      const k = config.hubUpright;
      hub.addTorque({
        x: ax * ang * k - av.x * 1.2,
        y: (ay * ang * k - av.y * 1.2) * 0.15,
        z: az * ang * k - av.z * 1.2,
      }, true);
    }

    /* ── step ── */
    let acc = 0;

    function step(dt) {
      if (!(dt > 0)) return 0;
      acc += Math.min(dt, 0.25);
      let n = 0;
      const t0 = Date.now();
      while (acc >= config.timeStep && n < config.maxStepsPerFrame) {
        driveClaw(config.timeStep);
        // 집게 몸통이 발톱 반동으로 크게 기울지 않도록 약한 수평 복원 토크
        uprightHub(config.timeStep);
        world.step(queue);
        queue.drainCollisionEvents(handleCollision);
        removeCaughtBodies();
        updateAttemptTracking();
        acc -= config.timeStep;
        n++;
        STAT.steps++;
      }
      rescueBrokenDolls();
      STAT.substeps = n;
      STAT.lastStepMs = Date.now() - t0;
      return n * config.timeStep;   // 이번 프레임에 실제로 진행된 시뮬레이션 시간
    }

    // 안전망: 유리벽 모서리와 발톱 사이에 끼인 인형이 아주 드물게 해석 불능(NaN)이 된다.
    // 그대로 두면 그 인형이 사라지고 판 전체가 흔들리므로, 그 자리에서 안전한 높이로 되살린다.
    let brokenTotal = 0;
    function rescueBrokenDolls() {
      for (const d of dolls) {
        const t = d.body.translation();
        if (Number.isFinite(t.x) && Number.isFinite(t.y) && Number.isFinite(t.z)) continue;
        brokenTotal++;
        const x = clampNum(-M.halfX + 0.35, M.halfX - 0.35, Number.isFinite(t.x) ? t.x : 0);
        const z = clampNum(-M.halfZ + 0.30, M.halfZ - 0.30, Number.isFinite(t.z) ? t.z : 0);
        d.body.setTranslation({ x, y: M.floorY + 0.45, z }, true);
        d.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        d.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        d.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        d.body.wakeUp();
      }
    }
    function clampNum(a, b, v) { return Math.min(b, Math.max(a, v)); }

    /* ── 상태 읽기 ── */
    function fingerAngle(i) {
      const b = fingerBodies[i];
      const yaw = claw.yaw[i];
      // 허브 회전을 걲어내고, 발톱 로컬 x축이 yaw 평면에서 이룬 각을 읽는다.
      // 보이는 발톱은 pivot(회전.y=yaw) 아래 arm.rotation.z 에 이 값을 그대로 넣으므로
      // 메시와 콜라이더가 같은 각도로 돌아간다.
      const qh = hub.rotation();
      const qb = b.rotation();
      const v0 = quatRotate({ x: -qh.x, y: -qh.y, z: -qh.z, w: qh.w }, quatRotate(qb, { x: 1, y: 0, z: 0 }));
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      const x = c * v0.x - sn * v0.z;
      return Math.atan2(v0.y, x);
    }

    function readState() {
      const hubT = hub.translation();
      const hubQ = hub.rotation();
      return {
        hub: { x: hubT.x, y: hubT.y, z: hubT.z, qx: hubQ.x, qy: hubQ.y, qz: hubQ.z, qw: hubQ.w },
        carriage: { x: drive.x, z: drive.z },
        winchY: drive.winchY,
        fingers: [fingerAngle(0), fingerAngle(1), fingerAngle(2)],
        clawAngle: drive.angle,
        moving: drive.moving,
        dolls: dolls.map((d) => {
          const t = d.body.translation();
          const q = d.body.rotation();
          return {
            id: d.id, x: t.x, y: t.y, z: t.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w,
            caught: d.caught, asleep: d.body.isSleeping(),
            contact: attempt.contacts.get(d) || 0,
          };
        }),
        events: {
          touched: [...attempt.touched],
          lifted: [...attempt.lifted],
          slipped: [...attempt.slipped],
          caught: attempt.caught.slice(),
          catchInfo: attempt.catchInfo.slice(),
        },
        stats: { steps: STAT.steps, lastStepMs: STAT.lastStepMs, substeps: STAT.substeps, caughtTotal: STAT.caughtTotal, broken: brokenTotal },
        allAsleep: allAsleep(),
      };
    }

    function debugRender() {
      const buf = world.debugRender();
      return { vertices: buf.vertices, colors: buf.colors };
    }

    buildMachine();
    buildClaw();

    return {
      machine: M,
      config,
      world,
      createDoll: addDoll,
      resetDolls,
      spawnDolls,
      settle,
      allAsleep,
      step,
      readState,
      debugRender,
      beginAttempt,
      clearEvents,
      setCarriageTarget,
      setWinchTarget,
      setClawTarget,
      setClawPower,
      jerkTop,
      // 시험/디버그용: 인형을 특정 자리로 옮긴다
      teleportDoll(id, x, y, z) {
        const d = dolls.find((v) => v.id === id);
        if (!d) return false;
        d.body.setTranslation({ x, y, z }, true);
        // 세워 둔 자세로 옮긴다 — 눕힌 자세로 옮기면 사출구 구명 위에 걸칠 수 있어
        // 시험이 인형의 원래 자세에 따라 달라진다
        d.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        d.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        d.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        d.body.wakeUp();
        return true;
      },
      // 검수용: 발톱 콜라이더의 월드 좌표(구간 양끝) — 메쉬와 겹치는지 확인할 때 쓴다
      fingerWorld() {
        return fingerBodies.map((b) => {
          const t = b.translation(), q = b.rotation();
          return claw.arm.map((seg) => {
            const pa = quatRotate(q, { x: seg.a[0] * claw.scale, y: seg.a[1] * claw.scale, z: 0 });
            const pb = quatRotate(q, { x: seg.b[0] * claw.scale, y: seg.b[1] * claw.scale, z: 0 });
            return {
              a: { x: t.x + pa.x, y: t.y + pa.y, z: t.z + pa.z },
              b: { x: t.x + pb.x, y: t.y + pb.y, z: t.z + pb.z },
              r: seg.r * claw.scale,
            };
          });
        });
      },
      dollCount: () => dolls.length,
      aliveCount: () => dolls.filter((d) => !d.caught).length,
      hubPos: () => hub.translation(),
      fingerAngles: () => [fingerAngle(0), fingerAngle(1), fingerAngle(2)],
    };
  }

  return { create, MACHINE, DEFAULTS, DOLL_SCALE, DOLL_HEIGHT };
});
