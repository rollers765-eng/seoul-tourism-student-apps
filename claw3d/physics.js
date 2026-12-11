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
      lowY: 1.50,          // 허브 중심의 최저 높이(바닥 한계)
      cable: 0.20,         // 윈치 앵커 ~ 허브 고리
      hubR: 0.085,
      yaw: [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3],
      scale: 1.72,         // buildCrane 의 hub.scale
      // 팔톱 모양(허브 기준 로컬, buildCrane 과 같은 좌표)
      arm: [
        { a: [0.028, -0.015], b: [0.036, -0.158], r: 0.017 },
        { a: [0.036, -0.158], b: [-0.004, -0.272], r: 0.015 },
      ],
      tip: { x: -0.004, y: -0.272, r: 0.021 },
      joint: { x: 0.028, y: -0.015 },
    },
  };

  /* ── 조절값 — CFG.physics 로 덮어쓴다 ── */
  const DEFAULTS = {
    gravity: -9.82,
    timeStep: 1 / 60,
    maxStepsPerFrame: 3,
    dollCount: 9,
    dollDensity: 28,
    dollFriction: 1.2,
    dollRestitution: 0.02,
    dollLinearDamping: 0.05,
    dollAngularDamping: 0.32,
    floorFriction: 0.85,
    fingerFriction: 1.15,
    clawForce: 1.2,         // 발톱 모터 최대 토크(N·m) = 집게 힘
    clawForceLeft: 0.75,    // 다 올라간 뒤 남는 힘 비율
    motorStiffness: 80,     // 발톱 모터 스프링 강성
    motorDamping: 2.2,      // 발톱 모터 감쇠
    clawCloseSpeed: 2.4,    // 목표 각이 움직이는 속도(rad/s)
    clawOpenSpeed: 3.6,
    closeAngle: 0.29,
    openAngle: 0.52,
    cableDamping: 2.2,      // 허브 흔들림 감쇠
    hubUpright: 0,          // 허브 수평 복원 토크(0 = 끔, 케이블에 매달린 그대로 기운다)
    carriageAccel: 3.4,
    carriageSpeed: 0.80,
    descendSpeed: 0.55,
    liftSpeed: 0.62,
    topJerk: 0.35,          // 맨 위 정지 충격(멈출 때 흔들림 세기)
    guardHeight: 0.07,      // 배출구 아크릴 가림막 높이
    settleSeconds: 3.0,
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
      carriage = world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, M.glassTop - 0.08, 0)
      );
      world.createCollider(
        R.ColliderDesc.cuboid(0.09, 0.05, 0.08).setCollisionGroups(groups(G.MACHINE, G.MACHINE)),
        carriage
      );
      winch = world.createRigidBody(
        R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, claw.homeY + claw.cable, 0)
      );

      hub = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(0, claw.homeY, 0)
          .setLinearDamping(config.cableDamping)
          .setAngularDamping(config.cableDamping)
          .setCanSleep(false)
      );

      world.createCollider(
        R.ColliderDesc.ball(claw.hubR).setDensity(260).setFriction(0.6)
          .setCollisionGroups(groups(G.HUB, G.DOLL)),
        hub
      );
      world.createImpulseJoint(
        R.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: claw.cable, z: 0 }),
        winch, hub, true
      );

      for (let i = 0; i < 3; i++) {
        const yaw = claw.yaw[i];
        const q = quatY(yaw);
        const body = world.createRigidBody(
          R.RigidBodyDesc.dynamic()
            .setTranslation(hub.translation().x, hub.translation().y, hub.translation().z)
            .setRotation(q)
            .setLinearDamping(0.25)
            .setAngularDamping(0.5)
            .setCanSleep(false)
        );
        const fGroup = groups(G.FINGER, G.DOLL);
        for (const seg of claw.arm) {
          const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
          const len = Math.hypot(dx, dy);
          const half = Math.max(0.004, len / 2 - seg.r * 0.4);
          const ang = Math.atan2(-dx, dy);
          const segCol = world.createCollider(
            R.ColliderDesc.capsule(half, seg.r)
              .setTranslation(((seg.a[0] + seg.b[0]) / 2) * claw.scale, ((seg.a[1] + seg.b[1]) / 2) * claw.scale, 0)
              .setRotation(quatZ(ang))
              .setDensity(300).setFriction(config.fingerFriction).setRestitution(0.02)
              .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
              .setCollisionGroups(fGroup),
            body
          );
          fingerHandles.add(segCol.handle);
        }
        const tipCol = world.createCollider(
          R.ColliderDesc.ball(claw.tip.r)
            .setTranslation(claw.tip.x * claw.scale, claw.tip.y * claw.scale, 0)
            .setDensity(300).setFriction(config.fingerFriction).setRestitution(0.02)
            .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
            .setCollisionGroups(fGroup),
          body
        );
        fingerHandles.add(tipCol.handle);
        // 관절: 발톱은 허브의 (yaw 만큼 돌아간) Z 축으로만 돈다
        const axisHub = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
        const jd = R.JointData.revoluteWithAxes(
          { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, axisHub, { x: 0, y: 0, z: 1 }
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
        dolls.forEach((d) => { if (d.caught) { d.caught = false; STAT.caughtTotal = Math.max(0, STAT.caughtTotal - 1); } });
      }
      clearEvents();
    }

    // 공중에서 무작위 자세로 떨어뜨려 더미를 만든다
    function spawnDolls() {
      const fy = M.floorY;
      const margin = 0.16;
      const cx = M.chute.x, cz = M.chute.z, hh = M.chute.half + 0.1;
      dolls.forEach((d, i) => {
        let x = 0, z = 0;
        for (let k = 0; k < 40; k++) {
          x = -M.halfX + margin + rand() * (2 * (M.halfX - margin));
          z = -M.halfZ + margin + rand() * (2 * (M.halfZ - margin));
          if (Math.abs(x - cx) > hh + 0.12 || Math.abs(z - cz) > hh + 0.12) break;
        }
        const y = fy + 0.16 + rand() * 0.34 + i * 0.012;
        const yaw = rand() * Math.PI * 2;
        const tiltA = (rand() - 0.5) * 1.5;
        const tiltB = (rand() - 0.5) * 1.5;
        const q = quatMul(quatY(yaw), quatMul(quatZ(tiltA), { x: Math.sin(tiltB / 2), y: 0, z: 0, w: Math.cos(tiltB / 2) }));
        d.body.setTranslation({ x, y, z }, true);
        d.body.setRotation(q, true);
        d.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        d.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        d.body.wakeUp();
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
    const drive = {
      x: 0, z: 0, vx: 0, vz: 0,
      targetX: 0, targetZ: 0,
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
      const amax = config.clawCloseSpeed * dt;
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
        updateAttemptTracking();
        acc -= config.timeStep;
        n++;
        STAT.steps++;
      }
      STAT.substeps = n;
      STAT.lastStepMs = Date.now() - t0;
      return n * config.timeStep;   // 이번 프레임에 실제로 진행된 시뮬레이션 시간
    }

    /* ── 상태 읽기 ── */
    function fingerAngle(i) {
      const b = fingerBodies[i];
      const q = b.rotation();
      const yaw = claw.yaw[i];
      // yaw 프레임으로 되돌린 뒤 팔 끝 방향으로 각을 잰다
      const tipLocal = { x: claw.tip.x * claw.scale, y: claw.tip.y * claw.scale, z: 0 };
      const v = quatRotate(q, tipLocal);
      const c = Math.cos(-yaw), s = Math.sin(-yaw);
      const vx = c * v.x + s * v.z;
      const vy = v.y;
      return Math.atan2(vx, -vy) + Math.atan2(-claw.tip.x, -claw.tip.y);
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
        stats: { steps: STAT.steps, lastStepMs: STAT.lastStepMs, substeps: STAT.substeps, caughtTotal: STAT.caughtTotal },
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
        d.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        d.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        d.body.wakeUp();
        return true;
      },
      dollCount: () => dolls.length,
      aliveCount: () => dolls.filter((d) => !d.caught).length,
      hubPos: () => hub.translation(),
      fingerAngles: () => [fingerAngle(0), fingerAngle(1), fingerAngle(2)],
    };
  }

  return { create, MACHINE, DEFAULTS, DOLL_SCALE, DOLL_HEIGHT };
});
