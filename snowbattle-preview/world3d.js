(function (global) {
  'use strict';

  const { CONFIG, getGroundY, SnowbattleGame } = global.SnowbattleRules;

  // DOM 요소
  const container = document.getElementById('game-container');
  const enemyPipsEl = document.getElementById('enemy-pips');
  const allyPipsEl = document.getElementById('ally-pips');
  const enemyCountEl = document.getElementById('enemy-count');
  const allyCountEl = document.getElementById('ally-count');
  const roundStatusEl = document.getElementById('round-status');
  const controlTipEl = document.getElementById('control-tip');

  const startOverlay = document.getElementById('start-overlay');
  const resultOverlay = document.getElementById('result-overlay');
  const resultIcon = document.getElementById('result-icon');
  const resultTitle = document.getElementById('result-title');
  const resultDesc = document.getElementById('result-desc');
  const statAllies = document.getElementById('stat-allies');
  const statTime = document.getElementById('stat-time');

  const btnStart = document.getElementById('btn-start');
  const btnRestart = document.getElementById('btn-restart');

  // 게임 규칙 엔진 인스턴스
  const game = new SnowbattleGame();

  // Three.js 기본 구성
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd8ebfa);
  scene.fog = new THREE.Fog(0xd8ebfa, 38, 80);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.5, 140);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // 조명 (파스텔톤 또렷한 복셀 음영)
  const hemiLight = new THREE.HemisphereLight(0xf6fbff, 0xc7b8c4, 0.82);
  hemiLight.position.set(0, 28, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff6e6, 0.86);
  dirLight.position.set(14, 26, 16);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.camera.near = 6;
  dirLight.shadow.camera.far = 65;
  dirLight.shadow.camera.left = -18;
  dirLight.shadow.camera.right = 18;
  dirLight.shadow.camera.top = 18;
  dirLight.shadow.camera.bottom = -18;
  dirLight.shadow.bias = -0.0008;
  scene.add(dirLight);

  // 반응형 고정 쿼터뷰 카메라 (모바일 세로 화면에서도 전장이 한눈에 들어오도록 자동 보정)
  const BASE_CAM_POS = new THREE.Vector3(0, 22.5, 20.5);
  const CAM_LOOK_AT = new THREE.Vector3(0, -0.25, 0.35);

  function updateCameraLayout() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(h, 1);

    camera.aspect = aspect;
    let distScale = 1.0;
    if (aspect < 1.18) {
      camera.fov = 41;
      distScale = Math.min(1.88, 1.18 / Math.max(aspect, 0.48));
    } else {
      camera.fov = 36;
      distScale = 1.0;
    }

    camera.position.copy(BASE_CAM_POS).multiplyScalar(distScale);
    camera.lookAt(CAM_LOOK_AT);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  updateCameraLayout();
  window.addEventListener('resize', updateCameraLayout);

  // ---------------------------------------------------------------------------
  // 맵 구성: '후문 붉은 벽돌길' 1차 임시 맵
  // ---------------------------------------------------------------------------
  let groundMesh = null;

  function buildEnvironment() {
    // 1. 완만한 경사가 적용된 눈밭 지면
    const groundGeo = new THREE.PlaneGeometry(34, 34, 28, 28);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, getGroundY(vx, vz));
    }
    groundGeo.computeVertexNormals();

    const groundMat = new THREE.MeshLambertMaterial({ color: 0xf1f7fd });
    groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // 2. 살짝 꺾이는 붉은 벽돌길 (좌상단 후문 -> 중앙 부근에서 완만하게 꺾임 -> 우하단)
    const brickPalette = [0xc96f5b, 0xd47d68, 0xbf6552, 0xd88e79];
    const brickMats = brickPalette.map(c => new THREE.MeshLambertMaterial({ color: c }));
    const curbMat = new THREE.MeshLambertMaterial({ color: 0xe6d7cf });

    const roadGroup = new THREE.Group();
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0(좌상단) -> 1(우하단)
      // 대각선을 따라 내려오다 중간에서 살짝 S자로 꺾이는 길
      const cx = -11.5 + t * 23.0 + Math.sin(t * Math.PI * 1.35) * 1.7;
      const cz = -11.0 + t * 22.0 - Math.sin(t * Math.PI * 1.15) * 1.2;

      const tileWidth = 3.1;
      const cols = 4;
      for (let c = 0; c < cols; c++) {
        const offset = (c - (cols - 1) * 0.5) * (tileWidth / cols);
        // 길에 수직인 방향(+1, -1)으로 타일 배치
        const tx = cx + offset * Math.SQRT1_2;
        const tz = cz - offset * Math.SQRT1_2;
        const ty = getGroundY(tx, tz);

        const tileGeo = new THREE.BoxGeometry(0.74, 0.14, 0.96);
        const tile = new THREE.Mesh(tileGeo, brickMats[(i + c) % brickMats.length]);
        tile.position.set(tx, ty + 0.03, tz);
        tile.rotation.y = Math.PI / 4 + Math.cos(t * Math.PI) * 0.12;
        tile.receiveShadow = true;
        roadGroup.add(tile);
      }

      // 길 양옆 연석 블록
      if (i % 2 === 0) {
        [-1.85, 1.85].forEach(side => {
          const sx = cx + side * Math.SQRT1_2;
          const sz = cz - side * Math.SQRT1_2;
          const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 1.15), curbMat);
          curb.position.set(sx, getGroundY(sx, sz) + 0.05, sz);
          curb.rotation.y = Math.PI / 4;
          curb.receiveShadow = true;
          roadGroup.add(curb);
        });
      }
    }
    scene.add(roadGroup);

    // 3. 대각선 진영 경계 점선 (눈 위의 파스텔 경계 마커)
    const lineMat = new THREE.MeshLambertMaterial({ color: 0xb7d4ec });
    for (let k = -9; k <= 9; k += 1.3) {
      const lx = k * Math.SQRT1_2;
      const lz = -k * Math.SQRT1_2;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.22), lineMat);
      dash.position.set(lx, getGroundY(lx, lz) + 0.05, lz);
      dash.rotation.y = Math.PI / 4;
      dash.receiveShadow = true;
      scene.add(dash);
    }

    // 4. 경기장 외곽 가이드(낮은 눈둑) + 좌상단 후문 붉은 벽돌 기둥
    buildBackGate(-10.8, -10.5);
    buildPineTree(-12.2, -4.5, 1.15);
    buildPineTree(-12.4, 3.2, 1.0);
    buildPineTree(-5.2, -12.2, 1.1);
    buildPineTree(4.6, -12.0, 0.95);
    buildPineTree(12.2, -5.0, 1.05);
    buildPineTree(12.3, 4.2, 1.15);
    buildPineTree(-4.8, 11.8, 0.9);
    buildPineTree(5.2, 11.8, 1.05);

    // 5. 물리 판정과 1:1 일치하는 눈 덮인 담장(엄폐물) 3개
    game.fences.forEach(buildFenceMesh);
  }

  function buildBackGate(x, z) {
    const group = new THREE.Group();
    const brickMat = new THREE.MeshLambertMaterial({ color: 0xb85c49 });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xf4f8fc });
    const signMat = new THREE.MeshLambertMaterial({ color: 0x384d68 });

    [-2.4, 2.4].forEach(offset => {
      const px = x + offset * Math.SQRT1_2;
      const pz = z - offset * Math.SQRT1_2;
      const py = getGroundY(px, pz);

      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 1.1), brickMat);
      pillar.position.set(px, py + 1.4, pz);
      pillar.rotation.y = Math.PI / 4;
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      group.add(pillar);

      const snowCap = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 1.26), capMat);
      snowCap.position.set(px, py + 2.95, pz);
      snowCap.rotation.y = Math.PI / 4;
      snowCap.castShadow = true;
      group.add(snowCap);
    });

    // 작은 후문 명패 블록
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.14), signMat);
    const sx = x + 2.4 * Math.SQRT1_2 + 0.45;
    const sz = z - 2.4 * Math.SQRT1_2 + 0.45;
    sign.position.set(sx, getGroundY(sx, sz) + 1.85, sz);
    sign.rotation.y = Math.PI / 4;
    group.add(sign);

    scene.add(group);
  }

  function buildPineTree(x, z, scale) {
    const group = new THREE.Group();
    const y = getGroundY(x, z);

    const trunk = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.1, 0.45),
      new THREE.MeshLambertMaterial({ color: 0x8b674f })
    );
    trunk.position.y = 0.55;
    trunk.castShadow = true;
    group.add(trunk);

    const leafMat = new THREE.MeshLambertMaterial({ color: 0x6ba088 });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf4f9ff });

    const tiers = [
      { y: 1.5, w: 1.9, h: 1.0 },
      { y: 2.35, w: 1.45, h: 0.9 },
      { y: 3.1, w: 0.95, h: 0.8 }
    ];
    tiers.forEach(t => {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), leafMat);
      leaf.position.y = t.y;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      group.add(leaf);

      const snow = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.08, 0.22, t.w + 0.08), snowMat);
      snow.position.y = t.y + t.h * 0.5 + 0.05;
      group.add(snow);
    });

    group.position.set(x, y, z);
    group.scale.setScalar(scale);
    scene.add(group);
  }

  function buildFenceMesh(fence) {
    const group = new THREE.Group();
    const baseY = getGroundY(fence.x, fence.z);
    const snowHeight = 0.26;
    const bodyHeight = fence.height - snowHeight;

    if (fence.style === 'brick') {
      const brickMat = new THREE.MeshLambertMaterial({ color: 0xc46957 });
      const mortarMat = new THREE.MeshLambertMaterial({ color: 0xdca596 });

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(fence.width, bodyHeight, fence.depth),
        brickMat
      );
      body.position.y = bodyHeight * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // 벽돌 기둥 양끝 포인트
      [-1, 1].forEach(side => {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, bodyHeight + 0.04, fence.depth + 0.1),
          mortarMat
        );
        post.position.set(side * (fence.width * 0.5 - 0.18), bodyHeight * 0.5, 0);
        post.castShadow = true;
        group.add(post);
      });
    } else {
      // 목재 담장
      const woodMat = new THREE.MeshLambertMaterial({ color: 0xb68a63 });
      const postMat = new THREE.MeshLambertMaterial({ color: 0x916a49 });

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(fence.width, bodyHeight, fence.depth * 0.85),
        woodMat
      );
      body.position.y = bodyHeight * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      [-1, 0, 1].forEach(slot => {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, bodyHeight + 0.04, fence.depth),
          postMat
        );
        post.position.set(slot * (fence.width * 0.42), bodyHeight * 0.5, 0);
        post.castShadow = true;
        group.add(post);
      });
    }

    // 꼭대기 눈 덮개 (총 높이 = 정확히 fence.height)
    const snowCap = new THREE.Mesh(
      new THREE.BoxGeometry(fence.width + 0.12, snowHeight, fence.depth + 0.14),
      new THREE.MeshLambertMaterial({ color: 0xf7fbff })
    );
    snowCap.position.y = bodyHeight + snowHeight * 0.5;
    snowCap.castShadow = true;
    snowCap.receiveShadow = true;
    group.add(snowCap);

    group.position.set(fence.x, baseY, fence.z);
    group.rotation.y = fence.ry;
    scene.add(group);
  }

  buildEnvironment();

  // ---------------------------------------------------------------------------
  // 복셀 학생 캐릭터 메시 생성 및 동기화
  // ---------------------------------------------------------------------------
  const charVisuals = new Map();

  function createCharacterVisual(ch) {
    const root = new THREE.Group();

    // 발밑 팀 컬러 링
    const teamColor = ch.team === 'ally' ? 0xf25c5c : 0x4397e8;
    const ringGeo = new THREE.RingGeometry(0.56, 0.78, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: teamColor,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.06;
    root.add(ring);

    // 쓰러짐 / 스턴 흔들림을 적용할 바디 피벗
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfcd5b5 });
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x3c2e2a });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
    const scarfMat = new THREE.MeshLambertMaterial({ color: teamColor });

    const isBrown = ch.uniform === 'brown';
    const torsoMat = new THREE.MeshLambertMaterial({ color: isBrown ? 0x825d46 : 0x3b537a });
    const accentMat = new THREE.MeshLambertMaterial({ color: isBrown ? 0xefe3d0 : 0xdfe9f5 });
    const pantsMat = new THREE.MeshLambertMaterial({ color: isBrown ? 0x57453b : 0x2c3d5c });

    // 다리 (왼/오른)
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 0.26), pantsMat);
    leftLeg.position.set(-0.16, 0.25, 0);
    leftLeg.castShadow = true;
    bodyPivot.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 0.26), pantsMat);
    rightLeg.position.set(0.16, 0.25, 0);
    rightLeg.castShadow = true;
    bodyPivot.add(rightLeg);

    // 몸통 (갈색 교복 또는 남색 체육복)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.68, 0.42), torsoMat);
    torso.position.y = 0.84;
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyPivot.add(torso);

    // 교복 셔츠/체육복 앞 포인트
    const chestAccent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.44), accentMat);
    chestAccent.position.set(0, 0.86, 0.01);
    bodyPivot.add(chestAccent);

    // 팀 목도리 + 뒤로 펄럭이는 목도리 끝
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.2, 0.5), scarfMat);
    scarf.position.y = 1.18;
    scarf.castShadow = true;
    bodyPivot.add(scarf);

    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.14), scarfMat);
    scarfTail.position.set(0.2, 1.0, -0.26);
    scarfTail.rotation.x = 0.25;
    bodyPivot.add(scarfTail);

    // 머리 + 머리카락 + 눈
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.54), skinMat);
    head.position.y = 1.54;
    head.castShadow = true;
    bodyPivot.add(head);

    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.58), hairMat);
    hairTop.position.y = 1.76;
    hairTop.castShadow = true;
    bodyPivot.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.36, 0.2), hairMat);
    hairBack.position.set(0, 1.58, -0.22);
    bodyPivot.add(hairBack);

    [-0.12, 0.12].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.04), eyeMat);
      eye.position.set(ex, 1.54, 0.27);
      bodyPivot.add(eye);
    });

    // 왼팔 / 오른팔 피벗 (차징 및 투척 모션)
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.44, 1.08, 0);
    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.54, 0.22), torsoMat);
    leftArm.position.y = -0.22;
    leftArm.castShadow = true;
    leftArmPivot.add(leftArm);
    bodyPivot.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.44, 1.08, 0);
    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.54, 0.22), torsoMat);
    rightArm.position.y = -0.22;
    rightArm.castShadow = true;
    rightArmPivot.add(rightArm);

    // 차징 중 손에 쥐는 눈덩이
    const handBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
    handBall.position.set(0, -0.48, 0.12);
    handBall.visible = false;
    rightArmPivot.add(handBall);
    bodyPivot.add(rightArmPivot);

    // 스턴 시 몸에 묻은 눈 효과 블록
    const stunSnow = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.22, 0.62),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
    stunSnow.position.set(0, 1.88, 0);
    stunSnow.visible = false;
    bodyPivot.add(stunSnow);

    // 머리 위 HP 점 3개
    const hpGroup = new THREE.Group();
    hpGroup.position.y = 2.28;
    const hpDots = [];
    for (let i = 0; i < CONFIG.MAX_HP; i++) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 10, 10),
        new THREE.MeshBasicMaterial({ color: teamColor })
      );
      dot.position.x = (i - 1) * 0.28;
      hpGroup.add(dot);
      hpDots.push(dot);
    }
    root.add(hpGroup);

    // 모바일 터치 픽킹용 넉넉한 투명 히트박스
    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 2.3, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.15;
    hitMesh.userData.charId = ch.id;
    root.add(hitMesh);

    scene.add(root);

    return {
      root,
      bodyPivot,
      ring,
      ringMat,
      leftLeg,
      rightLeg,
      leftArmPivot,
      rightArmPivot,
      handBall,
      stunSnow,
      hpGroup,
      hpDots,
      hitMesh,
      teamColor
    };
  }

  function initCharacterVisuals() {
    charVisuals.forEach(v => scene.remove(v.root));
    charVisuals.clear();
    game.characters.forEach(ch => {
      charVisuals.set(ch.id, createCharacterVisual(ch));
    });
  }
  initCharacterVisuals();

  // ---------------------------------------------------------------------------
  // 3D 포물선 점선 궤적 & 착지점 링/마커
  // ---------------------------------------------------------------------------
  const ARC_DOT_COUNT = 30;
  const arcDots = [];
  const arcGroup = new THREE.Group();
  const arcClearMat = new THREE.MeshBasicMaterial({ color: 0xff5a5a });
  const arcBlockedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  for (let i = 0; i < ARC_DOT_COUNT; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), arcClearMat);
    dot.visible = false;
    arcGroup.add(dot);
    arcDots.push(dot);
  }
  scene.add(arcGroup);

  const landingMarker = new THREE.Group();
  const outerRingGeo = new THREE.RingGeometry(0.55, 0.78, 28);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xff4d4d,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  landingMarker.add(outerRing);

  const innerDotGeo = new THREE.CircleGeometry(0.22, 18);
  innerDotGeo.rotateX(-Math.PI / 2);
  const innerDotMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide
  });
  const innerDot = new THREE.Mesh(innerDotGeo, innerDotMat);
  innerDot.position.y = 0.01;
  landingMarker.add(innerDot);

  landingMarker.visible = false;
  scene.add(landingMarker);

  // ---------------------------------------------------------------------------
  // 눈덩이 & 지면 그림자(높이감 강조) 관리
  // ---------------------------------------------------------------------------
  const snowballMeshes = new Map();
  const snowballGeo = new THREE.SphereGeometry(CONFIG.SNOWBALL_RADIUS, 12, 12);
  const snowballMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const shadowDiscGeo = new THREE.CircleGeometry(0.24, 14);
  shadowDiscGeo.rotateX(-Math.PI / 2);
  const shadowDiscMat = new THREE.MeshBasicMaterial({
    color: 0x3d5b7a,
    transparent: true,
    opacity: 0.32,
    depthWrite: false
  });

  function syncSnowballs() {
    const activeIds = new Set();

    for (let i = 0; i < game.snowballs.length; i++) {
      const b = game.snowballs[i];
      activeIds.add(b.id);
      let entry = snowballMeshes.get(b.id);
      if (!entry) {
        const mesh = new THREE.Mesh(snowballGeo, snowballMat);
        mesh.castShadow = true;
        const shadow = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
        scene.add(mesh);
        scene.add(shadow);
        entry = { mesh, shadow };
        snowballMeshes.set(b.id, entry);
      }

      entry.mesh.position.set(b.x, b.y, b.z);
      const gy = getGroundY(b.x, b.z);
      const heightAboveGround = Math.max(0, b.y - gy);
      entry.shadow.position.set(b.x, gy + 0.05, b.z);
      const s = Math.max(0.45, 1.0 - heightAboveGround * 0.11);
      entry.shadow.scale.set(s, s, s);
    }

    snowballMeshes.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        scene.remove(entry.mesh);
        scene.remove(entry.shadow);
        snowballMeshes.delete(id);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 눈 파편 파티클 시스템
  // ---------------------------------------------------------------------------
  const particles = [];
  const particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const particleMats = [
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    new THREE.MeshLambertMaterial({ color: 0xdff2ff }),
    new THREE.MeshLambertMaterial({ color: 0xc2e2fa })
  ];

  function spawnSnowBurst(x, y, z, count, power) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(particleGeo, particleMats[i % particleMats.length]);
      mesh.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * power;
      const vy = (0.5 + Math.random() * 0.9) * power;
      scene.add(mesh);
      particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy,
        vz: Math.sin(angle) * spd,
        life: 0.42 + Math.random() * 0.32,
        maxLife: 0.74
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      p.vy -= 16.0 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 7 * dt;
      p.mesh.rotation.y += 6 * dt;

      const scale = Math.max(0.1, p.life / p.maxLife);
      p.mesh.scale.setScalar(scale);
    }
  }

  // ---------------------------------------------------------------------------
  // 터치 / 마우스 입력 바인딩 (Raycaster + 넉넉한 모바일 히트 반경)
  // ---------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const fallbackPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let activePointerId = null;
  let dragOffsetX = 0;
  let dragOffsetZ = 0;
  let hasThrownOnce = false;

  function getGroundPointFromEvent(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);

    if (groundMesh) {
      const hits = raycaster.intersectObject(groundMesh, false);
      if (hits.length > 0) {
        return hits[0].point;
      }
    }
    const fallbackPoint = new THREE.Vector3();
    raycaster.ray.intersectPlane(fallbackPlane, fallbackPoint);
    return fallbackPoint;
  }

  function pickAllyCharacter(e, groundPoint) {
    // 1) 투명 히트박스 Raycaster 직접 충돌 체크
    const allyHitMeshes = [];
    game.characters.forEach(ch => {
      if (ch.team === 'ally' && ch.state !== 'stunned' && ch.state !== 'ko') {
        const v = charVisuals.get(ch.id);
        if (v) allyHitMeshes.push(v.hitMesh);
      }
    });

    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);

    const directHits = raycaster.intersectObjects(allyHitMeshes, false);
    if (directHits.length > 0) {
      return game.getCharacter(directHits[0].object.userData.charId);
    }

    // 2) 손가락 터치 오차를 감안한 넉넉한 지면 반경(2.15) 내 가장 가까운 아군 선택
    if (!groundPoint) return null;
    let best = null;
    let bestDist = 2.15;
    for (let i = 0; i < game.characters.length; i++) {
      const ch = game.characters[i];
      if (ch.team !== 'ally' || ch.state === 'stunned' || ch.state === 'ko') continue;
      const d = Math.hypot(groundPoint.x - ch.x, groundPoint.z - ch.z);
      if (d < bestDist) {
        bestDist = d;
        best = ch;
      }
    }
    return best;
  }

  const canvasEl = renderer.domElement;

  canvasEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (game.phase !== 'playing') return;
    if (activePointerId !== null) return;

    const pt = getGroundPointFromEvent(e);
    const picked = pickAllyCharacter(e, pt);
    if (!picked) return;

    if (game.beginAllyDrag(picked.id)) {
      activePointerId = e.pointerId;
      if (canvasEl.setPointerCapture) {
        try { canvasEl.setPointerCapture(e.pointerId); } catch (_) {}
      }
      dragOffsetX = pt ? picked.x - pt.x : 0;
      dragOffsetZ = pt ? picked.z - pt.z : 0;
    }
  }, { passive: false });

  canvasEl.addEventListener('pointermove', (e) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    e.preventDefault();
    if (!game.selectedAllyId) {
      activePointerId = null;
      return;
    }
    const pt = getGroundPointFromEvent(e);
    if (pt) {
      game.dragAllyTo(pt.x + dragOffsetX, pt.z + dragOffsetZ);
    }
  }, { passive: false });

  function handlePointerRelease(e) {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    e.preventDefault();
    activePointerId = null;
    const thrown = game.releaseAllyDrag();
    if (thrown && !hasThrownOnce) {
      hasThrownOnce = true;
      controlTipEl.classList.add('faded');
    }
  }

  canvasEl.addEventListener('pointerup', handlePointerRelease, { passive: false });
  canvasEl.addEventListener('pointercancel', handlePointerRelease, { passive: false });

  // 모바일 제스처/컨텍스트 메뉴 차단
  window.addEventListener('contextmenu', e => e.preventDefault());

  // ---------------------------------------------------------------------------
  // HUD & 오버레이 동기화
  // ---------------------------------------------------------------------------
  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function updateHUD() {
    const aliveEnemies = game.getAliveCount('enemy');
    const aliveAllies = game.getAliveCount('ally');

    enemyCountEl.textContent = String(aliveEnemies);
    allyCountEl.textContent = String(aliveAllies);

    const enemyPips = enemyPipsEl.querySelectorAll('.pip');
    enemyPips.forEach((pip, idx) => {
      pip.classList.toggle('alive', idx < aliveEnemies);
      pip.classList.toggle('ko', idx >= aliveEnemies);
    });

    const allyPips = allyPipsEl.querySelectorAll('.pip');
    allyPips.forEach((pip, idx) => {
      pip.classList.toggle('alive', idx < aliveAllies);
      pip.classList.toggle('ko', idx >= aliveAllies);
    });

    if (game.phase === 'ready') {
      roundStatusEl.textContent = '경기 준비';
    } else if (game.phase === 'playing') {
      roundStatusEl.textContent = '눈싸움 진행 중 · ' + formatTime(game.elapsedTime);
    } else if (game.phase === 'victory') {
      roundStatusEl.textContent = '우리팀 승리!';
    } else {
      roundStatusEl.textContent = '상대팀 승리';
    }
  }

  function showResultOverlay(result) {
    const aliveAllies = game.getAliveCount('ally');
    if (result === 'victory') {
      resultIcon.textContent = '🏆';
      resultTitle.textContent = '승리!';
      resultTitle.className = 'result-title win';
      resultDesc.textContent = '서광고 후문 붉은 벽돌길 눈싸움을 제패했습니다!';
    } else {
      resultIcon.textContent = '❄️';
      resultTitle.textContent = '패배...';
      resultTitle.className = 'result-title lose';
      resultDesc.textContent = '우리 팀이 모두 눈밭에 쓰러졌습니다. 다시 도전해 보세요!';
    }
    statAllies.textContent = aliveAllies + ' / 3';
    statTime.textContent = formatTime(game.elapsedTime);
    resultOverlay.classList.remove('hidden');
  }

  function startOrRestartGame() {
    activePointerId = null;
    startOverlay.classList.add('hidden');
    resultOverlay.classList.add('hidden');

    // 기존 눈덩이 및 파티클 정리
    snowballMeshes.forEach(entry => {
      scene.remove(entry.mesh);
      scene.remove(entry.shadow);
    });
    snowballMeshes.clear();

    particles.forEach(p => scene.remove(p.mesh));
    particles.length = 0;

    game.startMatch();
    initCharacterVisuals();
    updateHUD();
  }

  btnStart.addEventListener('click', startOrRestartGame);
  btnRestart.addEventListener('click', startOrRestartGame);

  // ---------------------------------------------------------------------------
  // 캐릭터 애니메이션 & 포물선 렌더링 업데이트
  // ---------------------------------------------------------------------------
  function syncCharacters(nowSec) {
    for (let i = 0; i < game.characters.length; i++) {
      const ch = game.characters[i];
      const v = charVisuals.get(ch.id);
      if (!v) continue;

      v.root.position.set(ch.x, ch.y, ch.z);
      v.bodyPivot.rotation.set(0, ch.facing, 0);
      v.bodyPivot.position.set(0, 0, 0);
      v.stunSnow.visible = false;
      v.handBall.visible = false;

      // HP 점 3개 갱신 (항상 카메라를 향하도록 빌보드)
      v.hpGroup.visible = ch.state !== 'ko';
      v.hpGroup.lookAt(camera.position);
      for (let h = 0; h < v.hpDots.length; h++) {
        const aliveDot = h < ch.hp;
        v.hpDots[h].material.color.setHex(aliveDot ? v.teamColor : 0x9aa9b8);
        v.hpDots[h].scale.setScalar(aliveDot ? 1.0 : 0.55);
      }

      // 선택된 아군 발밑 링 강조
      const isSelected = game.selectedAllyId === ch.id;
      if (ch.state === 'ko') {
        v.ringMat.opacity = 0.16;
        v.ring.scale.setScalar(0.9);
      } else if (isSelected) {
        const pulse = 1.08 + Math.sin(nowSec * 12) * 0.08 + ch.charge * 0.18;
        v.ringMat.opacity = 0.95;
        v.ring.scale.setScalar(pulse);
      } else {
        v.ringMat.opacity = 0.65;
        v.ring.scale.setScalar(1.0);
      }

      // 상태별 애니메이션
      if (ch.state === 'ko') {
        // 3타 KO: 눈밭에 뒤로 90도 푹 쓰러짐
        const p = ch.koProgress;
        const ease = 1 - Math.pow(1 - p, 3);
        v.bodyPivot.rotation.order = 'YXZ';
        v.bodyPivot.rotation.y = ch.facing;
        v.bodyPivot.rotation.x = -ease * (Math.PI * 0.5);
        v.bodyPivot.position.y = ease * 0.24;
        v.leftArmPivot.rotation.x = -0.5 * ease;
        v.rightArmPivot.rotation.x = -0.5 * ease;
        v.leftLeg.rotation.x = 0;
        v.rightLeg.rotation.x = 0;
      } else if (ch.state === 'stunned') {
        // 1·2타 피격 스턴: 1초간 몸을 빠르게 흔들어 눈을 털어냄
        const shake = Math.sin(nowSec * 38) * 0.22;
        v.bodyPivot.rotation.z = shake;
        v.bodyPivot.position.x = Math.sin(nowSec * 44) * 0.08;
        v.leftArmPivot.rotation.z = 0.75 + shake * 1.4;
        v.rightArmPivot.rotation.z = -0.75 + shake * 1.4;
        v.leftArmPivot.rotation.x = -0.4;
        v.rightArmPivot.rotation.x = -0.4;
        v.stunSnow.visible = true;

        // 스턴 중 간헐적으로 작은 눈가루 떨어짐
        if (Math.random() < 0.22) {
          spawnSnowBurst(ch.x, ch.y + 1.4, ch.z, 1, 1.8);
        }
      } else if (ch.state === 'charging') {
        // 차징 중: 오른팔을 뒤로 젖히며 눈덩이 준비
        v.rightArmPivot.rotation.x = -1.65 - ch.charge * 0.75;
        v.rightArmPivot.rotation.z = -0.15;
        v.leftArmPivot.rotation.x = -0.45;
        v.leftArmPivot.rotation.z = 0.1;
        v.handBall.visible = true;
        v.handBall.scale.setScalar(0.85 + ch.charge * 0.45);

        const speed = Math.hypot(ch.vx, ch.vz);
        if (speed > 0.4) {
          v.leftLeg.rotation.x = Math.sin(ch.walkPhase) * 0.55;
          v.rightLeg.rotation.x = -Math.sin(ch.walkPhase) * 0.55;
          v.bodyPivot.position.y = Math.abs(Math.sin(ch.walkPhase)) * 0.09;
        } else {
          v.leftLeg.rotation.x = 0;
          v.rightLeg.rotation.x = 0;
        }
      } else if (ch.state === 'throwing') {
        // 투척 스윙 모션
        v.rightArmPivot.rotation.x = 0.95;
        v.rightArmPivot.rotation.z = 0;
        v.leftArmPivot.rotation.x = -0.35;
        v.leftArmPivot.rotation.z = 0;
        v.leftLeg.rotation.x = 0;
        v.rightLeg.rotation.x = 0;
      } else {
        // 기본 대기 / 이동
        const speed = Math.hypot(ch.vx, ch.vz);
        if (speed > 0.35) {
          const swing = Math.sin(ch.walkPhase) * 0.55;
          v.leftLeg.rotation.x = swing;
          v.rightLeg.rotation.x = -swing;
          v.leftArmPivot.rotation.x = -swing * 0.65;
          v.rightArmPivot.rotation.x = swing * 0.65;
          v.leftArmPivot.rotation.z = 0;
          v.rightArmPivot.rotation.z = 0;
          v.bodyPivot.position.y = Math.abs(Math.sin(ch.walkPhase)) * 0.08;
        } else {
          v.leftLeg.rotation.x = 0;
          v.rightLeg.rotation.x = 0;
          v.leftArmPivot.rotation.x = 0;
          v.rightArmPivot.rotation.x = 0;
          v.leftArmPivot.rotation.z = 0.06;
          v.rightArmPivot.rotation.z = -0.06;
        }
      }
    }
  }

  function syncTrajectoryPreview(nowSec) {
    const traj = game.getSelectedTrajectory();
    if (!traj) {
      for (let i = 0; i < arcDots.length; i++) arcDots[i].visible = false;
      landingMarker.visible = false;
      return;
    }

    const pts = traj.points;
    const dotMat = traj.hitFence ? arcBlockedMat : arcClearMat;

    for (let i = 0; i < arcDots.length; i++) {
      const dot = arcDots[i];
      const t = (i + 1) / (arcDots.length + 1);
      const idx = Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)));
      const p = pts[idx];
      dot.material = dotMat;
      dot.position.set(p.x, p.y, p.z);
      dot.scale.setScalar(0.8 + Math.sin(t * Math.PI) * 0.45);
      dot.visible = true;
    }

    // 바닥 착지점 링/마커 표시
    landingMarker.visible = true;
    outerRingMat.color.setHex(traj.hitFence ? 0xf59e0b : 0xff4d4d);
    const lx = traj.landing.x;
    const lz = traj.landing.z;
    const ly = traj.hitFence ? traj.landing.y : getGroundY(lx, lz) + 0.07;
    landingMarker.position.set(lx, ly, lz);

    const pulse = 1.0 + Math.sin(nowSec * 10) * 0.1;
    landingMarker.scale.setScalar(pulse);
  }

  function processGameEvents() {
    const events = game.consumeEvents();
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'hit_fence') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 12, 4.4);
      } else if (ev.type === 'hit_ground') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 7, 2.8);
      } else if (ev.type === 'char_hit') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 16, 5.2);
      } else if (ev.type === 'char_ko') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 24, 6.2);
      } else if (ev.type === 'match_end') {
        setTimeout(() => {
          if (game.phase === 'victory' || game.phase === 'defeat') {
            showResultOverlay(ev.result);
          }
        }, 650);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 메인 렌더 루프
  // ---------------------------------------------------------------------------
  let lastTime = performance.now();
  let hudTick = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const nowSec = now * 0.001;

    game.update(dt);
    processGameEvents();
    syncCharacters(nowSec);
    syncSnowballs();
    syncTrajectoryPreview(nowSec);
    updateParticles(dt);

    hudTick += dt;
    if (hudTick >= 0.1) {
      hudTick = 0;
      updateHUD();
    }

    renderer.render(scene, camera);
  }

  updateHUD();
  requestAnimationFrame(animate);
})(window);
