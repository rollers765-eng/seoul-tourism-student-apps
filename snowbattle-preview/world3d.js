(function (global) {
  'use strict';

  const BEST_SCORE_KEY = 'snowbattle_seogwang_best_score_v1';

  const container = document.getElementById('game-container');
  const damageVignetteEl = document.getElementById('damage-vignette');
  const enemyPipsEl = document.getElementById('enemy-pips');
  const allyPipsEl = document.getElementById('ally-pips');
  const enemyCountEl = document.getElementById('enemy-count');
  const allyCountEl = document.getElementById('ally-count');
  const hudMetaEl = document.getElementById('hud-meta');
  const roundScoreEl = document.getElementById('round-score');
  const controlTipEl = document.getElementById('control-tip');
  const btnMute = document.getElementById('btn-mute');

  const startOverlay = document.getElementById('start-overlay');
  const resultOverlay = document.getElementById('result-overlay');
  const resultBadge = document.getElementById('result-badge');
  const resultIcon = document.getElementById('result-icon');
  const resultTitle = document.getElementById('result-title');
  const resultDesc = document.getElementById('result-desc');
  const statRoundScore = document.getElementById('stat-round-score');
  const statTime = document.getElementById('stat-time');
  const statTotalLabel = document.getElementById('stat-total-label');
  const statTotalScore = document.getElementById('stat-total-score');
  const statBestScore = document.getElementById('stat-best-score');
  const bonusBreakdownEl = document.getElementById('bonus-breakdown');

  const errorOverlay = document.getElementById('error-overlay');
  const errorDetail = document.getElementById('error-detail');

  const btnStart = document.getElementById('btn-start');
  const btnResultAction = document.getElementById('btn-result-action');

  function showInitError(message) {
    startOverlay.classList.add('hidden');
    resultOverlay.classList.add('hidden');
    errorDetail.textContent = message;
    errorOverlay.classList.remove('hidden');
    hudMetaEl.textContent = '3D 오류';
  }

  if (typeof global.THREE === 'undefined') {
    showInitError('vendor/three.min.js 파일을 불러오지 못했습니다. 저장소에 파일이 올바른 경로로 업로드되어 있는지 확인해 주세요.');
    return;
  }

  if (!global.SnowbattleRules) {
    showInitError('rules.js 게임 규칙 스크립트를 불러오지 못했습니다.');
    return;
  }

  const THREE = global.THREE;
  const { CONFIG, getGroundY, SnowbattleGame } = global.SnowbattleRules;

  function loadBestScore() {
    try {
      const val = parseInt(global.localStorage.getItem(BEST_SCORE_KEY), 10);
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveBestScore(score) {
    const prev = loadBestScore();
    const next = Math.max(prev, score);
    try {
      global.localStorage.setItem(BEST_SCORE_KEY, String(next));
    } catch (_) {}
    return next;
  }

  // ---------------------------------------------------------------------------
  // Web Audio API: 효과음 5종 + 오르골/8비트풍 「징글벨」 캐롤 BGM 루프
  // ---------------------------------------------------------------------------
  const NOTE_FREQ = {
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00
  };

  // 징글벨 후렴 멜로디 (음이름, 박자 길이)
  const JINGLE_BELLS_SEQ = [
    ['E5', 1], ['E5', 1], ['E5', 2],
    ['E5', 1], ['E5', 1], ['E5', 2],
    ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
    ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
    ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
    ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 2], ['G5', 2],
    ['E5', 1], ['E5', 1], ['E5', 2],
    ['E5', 1], ['E5', 1], ['E5', 2],
    ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 4],
    ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
    ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
    ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1], ['C5', 4]
  ];

  const SoundFX = {
    ctx: null,
    noiseBuffer: null,
    muted: false,
    bgmRunning: false,
    bgmTimerId: null,
    bgmIndex: 0,

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, sr * 0.6, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    },

    unlock() {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },

    startBgm() {
      this.bgmRunning = true;
      if (this.muted) return;
      this.unlock();
      if (this.bgmTimerId !== null) return;
      this._scheduleNextBgmNote();
    },

    stopBgmLoop() {
      if (this.bgmTimerId !== null) {
        clearTimeout(this.bgmTimerId);
        this.bgmTimerId = null;
      }
    },

    _scheduleNextBgmNote() {
      if (!this.bgmRunning || this.muted) {
        this.stopBgmLoop();
        return;
      }

      const [noteName, beats] = JINGLE_BELLS_SEQ[this.bgmIndex];
      this.bgmIndex = (this.bgmIndex + 1) % JINGLE_BELLS_SEQ.length;

      const beatMs = 215; // 경쾌한 캐롤 템포
      const durSec = (beats * beatMs) / 1000;
      const freq = NOTE_FREQ[noteName];

      const ctx = this.ensureContext();
      if (ctx && freq) {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        // 오르골 느낌의 부드러운 어택 + 맑은 감쇠
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.052, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.14, durSec * 0.92));

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + durSec + 0.03);
      }

      this.bgmTimerId = setTimeout(() => {
        this.bgmTimerId = null;
        this._scheduleNextBgmNote();
      }, beats * beatMs);
    },

    toggleMute() {
      this.muted = !this.muted;
      btnMute.textContent = this.muted ? '🔇' : '🔊';
      if (this.muted) {
        this.stopBgmLoop();
      } else {
        this.unlock();
        if (this.bgmRunning) {
          this._scheduleNextBgmNote();
        }
      }
    },

    playThrow(charge) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const strong = charge >= 0.55;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = strong ? 2.4 : 1.8;
      filter.frequency.setValueAtTime(strong ? 620 : 950, now);
      filter.frequency.exponentialRampToValueAtTime(strong ? 2100 : 1850, now + (strong ? 0.14 : 0.08));

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(strong ? 0.24 : 0.13, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (strong ? 0.22 : 0.12));

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + (strong ? 0.24 : 0.14));

      if (strong) {
        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
        oGain.gain.setValueAtTime(0.09, now);
        oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(oGain);
        oGain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    },

    playSnowBreak(isLight) {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(isLight ? 1400 : 900, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(isLight ? 0.12 : 0.18, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      src.connect(hp);
      hp.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.16);

      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isLight ? 160 : 135, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
      oGain.gain.setValueAtTime(isLight ? 0.12 : 0.2, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    },

    playCharHit() {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.12);
      oGain.gain.setValueAtTime(0.28, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.Q.value = 1.2;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.15);
    },

    playHeavyCollapse() {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      oGain.gain.setValueAtTime(0.34, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.34);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);
      lp.frequency.exponentialRampToValueAtTime(380, now + 0.34);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      src.connect(lp);
      lp.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.38);
    }
  };

  btnMute.addEventListener('click', () => SoundFX.toggleMute());

  // ---------------------------------------------------------------------------
  // WebGLRenderer & 씬 초기화
  // ---------------------------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
  } catch (err) {
    showInitError('WebGL 3D 렌더러를 생성할 수 없습니다. 브라우저 설정에서 하드웨어 가속(WebGL)을 활성화하거나 다른 브라우저로 접속해 주세요. (' + (err && err.message ? err.message : 'WebGL Error') + ')');
    return;
  }

  const game = new SnowbattleGame();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd8ebfa);
  scene.fog = new THREE.Fog(0xd8ebfa, 38, 80);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.5, 140);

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

  // 반응형 고정 쿼터뷰 카메라 + 카메라 셰이크 상태
  const BASE_CAM_POS = new THREE.Vector3(0, 22.5, 20.5);
  const CAM_LOOK_AT = new THREE.Vector3(0, -0.25, 0.35);
  const currentBaseCamPos = BASE_CAM_POS.clone();

  let shakeTimer = 0;
  let shakeDuration = 0.2;
  let shakeIntensity = 0;
  let vignetteTimeoutId = null;

  function triggerCameraShake(intensity, duration) {
    if (intensity >= shakeIntensity || shakeTimer <= 0) {
      shakeIntensity = intensity;
      shakeDuration = duration;
      shakeTimer = duration;
    }
  }

  function triggerAllyHitFeedback() {
    damageVignetteEl.classList.add('active');
    if (vignetteTimeoutId !== null) {
      clearTimeout(vignetteTimeoutId);
    }
    vignetteTimeoutId = setTimeout(() => {
      damageVignetteEl.classList.remove('active');
      vignetteTimeoutId = null;
    }, 250);

    if (navigator.vibrate) {
      try { navigator.vibrate(25); } catch (_) {}
    }
  }

  function updateCameraLayout() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(h, 1);

    camera.aspect = aspect;
    let distScale = 1.0;
    if (aspect < 1.18) {
      camera.fov = 42;
      distScale = Math.min(1.48, 1.18 / Math.max(aspect, 0.48));
    } else {
      camera.fov = 36;
      distScale = 1.0;
    }

    currentBaseCamPos.copy(BASE_CAM_POS).multiplyScalar(distScale);
    camera.position.copy(currentBaseCamPos);
    camera.lookAt(CAM_LOOK_AT);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);

    game.setPortraitBounds(aspect < 0.85);
  }
  updateCameraLayout();
  window.addEventListener('resize', updateCameraLayout);

  // ---------------------------------------------------------------------------
  // 맵 구성: 'STR 후문 붉은 벽돌길' + 담장 + HP 표시 눈사람 + 복셀 눈송이
  // ---------------------------------------------------------------------------
  let groundMesh = null;
  const snowmanVisuals = new Map();

  function buildEnvironment() {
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

    const brickPalette = [0xc96f5b, 0xd47d68, 0xbf6552, 0xd88e79];
    const brickMats = brickPalette.map(c => new THREE.MeshLambertMaterial({ color: c }));
    const curbMat = new THREE.MeshLambertMaterial({ color: 0xe6d7cf });

    const roadGroup = new THREE.Group();
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = -11.5 + t * 23.0 + Math.sin(t * Math.PI * 1.35) * 1.7;
      const cz = -11.0 + t * 22.0 - Math.sin(t * Math.PI * 1.15) * 1.2;

      const tileWidth = 3.1;
      const cols = 4;
      for (let c = 0; c < cols; c++) {
        const offset = (c - (cols - 1) * 0.5) * (tileWidth / cols);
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

    buildBackGate(-10.8, -10.5);
    buildTrafficCone(-8.2, -9.8);
    buildTrafficCone(-10.2, -7.8);
    buildTrafficCone(9.4, 8.2);

    buildPineTree(-12.2, -4.5, 1.15);
    buildPineTree(-12.4, 3.2, 1.0);
    buildPineTree(-5.2, -12.2, 1.1);
    buildPineTree(4.6, -12.0, 0.95);
    buildPineTree(12.2, -5.0, 1.05);
    buildPineTree(12.3, 4.2, 1.15);
    buildPineTree(-4.8, 11.8, 0.9);
    buildPineTree(5.2, 11.8, 1.05);

    game.obstacles.forEach(obs => {
      if (obs.type === 'snowman') {
        snowmanVisuals.set(obs.id, buildSnowmanMesh(obs));
      } else {
        buildFenceMesh(obs);
      }
    });
  }

  function buildTrafficCone(x, z) {
    const group = new THREE.Group();
    const y = getGroundY(x, z);
    const orangeMat = new THREE.MeshLambertMaterial({ color: 0xf4845f });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xfafcff });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), orangeMat);
    base.position.y = 0.05;
    base.castShadow = true;
    group.add(base);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.38), orangeMat);
    lower.position.y = 0.22;
    lower.castShadow = true;
    group.add(lower);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.3), whiteMat);
    stripe.position.y = 0.43;
    stripe.castShadow = true;
    group.add(stripe);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), orangeMat);
    tip.position.y = 0.62;
    tip.castShadow = true;
    group.add(tip);

    group.position.set(x, y, z);
    scene.add(group);
  }

  function buildCheckeredFlag(x, y, z) {
    const flagGroup = new THREE.Group();
    const poleMat = new THREE.MeshLambertMaterial({ color: 0xdbe4ee });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x2c3a4b });
    const lightMat = new THREE.MeshLambertMaterial({ color: 0xfafcff });

    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.75, 0.1), poleMat);
    pole.position.y = 0.88;
    pole.castShadow = true;
    flagGroup.add(pole);

    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const isDark = (row + col) % 2 === 0;
        const cell = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.28, 0.06),
          isDark ? darkMat : lightMat
        );
        cell.position.set(0.19 + col * 0.28, 1.56 - row * 0.28, 0);
        cell.castShadow = true;
        flagGroup.add(cell);
      }
    }

    flagGroup.position.set(x, y, z);
    flagGroup.rotation.y = Math.PI / 4;
    scene.add(flagGroup);
  }

  function buildBackGate(x, z) {
    const group = new THREE.Group();
    const brickMat = new THREE.MeshLambertMaterial({ color: 0xb85c49 });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xf4f8fc });
    const signMat = new THREE.MeshLambertMaterial({ color: 0x304763 });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xf56565 });

    [-2.4, 2.4].forEach((offset, idx) => {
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

      if (idx === 0) {
        buildCheckeredFlag(px, py + 3.05, pz);
      }
    });

    const sx = x + 2.4 * Math.SQRT1_2 + 0.45;
    const sz = z - 2.4 * Math.SQRT1_2 + 0.45;
    const sy = getGroundY(sx, sz);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.48, 0.14), signMat);
    sign.position.set(sx, sy + 1.85, sz);
    sign.rotation.y = Math.PI / 4;
    group.add(sign);

    const signStripe = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.16), stripeMat);
    signStripe.position.set(sx, sy + 1.98, sz);
    signStripe.rotation.y = Math.PI / 4;
    group.add(signStripe);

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

  /**
   * 눈사람 엄폐물 + 머리 위 체력 점 3개 (파스텔 하늘색/흰색)
   */
  function buildSnowmanMesh(obs) {
    const root = new THREE.Group();
    const baseY = getGroundY(obs.x, obs.z);

    const bodyGroup = new THREE.Group();
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf9fcff });
    const coalMat = new THREE.MeshLambertMaterial({ color: 0x2d3748 });
    const carrotMat = new THREE.MeshLambertMaterial({ color: 0xf28c38 });
    const accentColor = obs.team === 'ally' ? 0xf25c5c : 0x4397e8;
    const accentMat = new THREE.MeshLambertMaterial({ color: accentColor });

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.86, 1.18), snowMat);
    lower.position.y = 0.43;
    lower.castShadow = true;
    lower.receiveShadow = true;
    bodyGroup.add(lower);

    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.88), accentMat);
    scarf.position.y = 0.88;
    scarf.castShadow = true;
    bodyGroup.add(scarf);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.76), snowMat);
    head.position.y = 1.18;
    head.castShadow = true;
    head.receiveShadow = true;
    bodyGroup.add(head);

    const hat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.56), accentMat);
    hat.position.y = 1.50;
    hat.castShadow = true;
    bodyGroup.add(hat);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.34), carrotMat);
    nose.position.set(0, 1.16, 0.44);
    bodyGroup.add(nose);

    [-0.16, 0.16].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.06), coalMat);
      eye.position.set(ex, 1.26, 0.39);
      bodyGroup.add(eye);
    });

    bodyGroup.rotation.y = obs.team === 'ally' ? -Math.PI * 0.75 : Math.PI * 0.25;
    root.add(bodyGroup);

    // 눈사람 위 체력 점 3개
    const hpGroup = new THREE.Group();
    hpGroup.position.y = 1.96;
    const hpDots = [];
    for (let i = 0; i < CONFIG.SNOWMAN_MAX_HP; i++) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xa7dcff })
      );
      dot.position.x = (i - 1) * 0.24;
      hpGroup.add(dot);
      hpDots.push(dot);
    }
    root.add(hpGroup);

    root.position.set(obs.x, baseY, obs.z);
    scene.add(root);

    return { root, bodyGroup, hpGroup, hpDots };
  }

  function syncSnowmen(nowSec) {
    for (let i = 0; i < game.obstacles.length; i++) {
      const obs = game.obstacles[i];
      if (obs.type !== 'snowman') continue;
      const v = snowmanVisuals.get(obs.id);
      if (!v) continue;

      v.root.visible = !obs.destroyed;
      if (obs.destroyed) continue;

      const scaleMap = [0.76, 0.76, 0.88, 1.0];
      const targetScale = scaleMap[Math.max(0, Math.min(3, obs.hp))] || 1.0;
      v.bodyGroup.scale.setScalar(targetScale);

      if (obs.hitShakeTimer > 0) {
        v.bodyGroup.rotation.z = Math.sin(nowSec * 52) * 0.16;
      } else {
        v.bodyGroup.rotation.z = 0;
      }

      v.hpGroup.lookAt(camera.position);
      for (let h = 0; h < v.hpDots.length; h++) {
        const aliveDot = h < obs.hp;
        v.hpDots[h].material.color.setHex(aliveDot ? 0xa7dcff : 0x8da0b3);
        v.hpDots[h].scale.setScalar(aliveDot ? 1.0 : 0.52);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 내리는 복셀 눈송이 배경 (46개, 저부하)
  // ---------------------------------------------------------------------------
  const snowflakes = [];
  function buildSnowflakes() {
    const flakeGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const flakeMat = new THREE.MeshBasicMaterial({
      color: 0xf7fbff,
      transparent: true,
      opacity: 0.85
    });

    const count = 46;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(flakeGeo, flakeMat);
      const x = (Math.random() - 0.5) * 28;
      const y = 1 + Math.random() * 17;
      const z = (Math.random() - 0.5) * 28;
      mesh.position.set(x, y, z);
      const s = 0.7 + Math.random() * 0.75;
      mesh.scale.setScalar(s);
      scene.add(mesh);
      snowflakes.push({
        mesh,
        baseX: x,
        baseZ: z,
        speedY: 1.15 + Math.random() * 1.15,
        swayAmp: 0.35 + Math.random() * 0.45,
        swayFreq: 0.8 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function updateSnowflakes(dt, nowSec) {
    for (let i = 0; i < snowflakes.length; i++) {
      const f = snowflakes[i];
      f.mesh.position.y -= f.speedY * dt;
      f.mesh.position.x = f.baseX + Math.sin(nowSec * f.swayFreq + f.phase) * f.swayAmp;
      f.mesh.position.z = f.baseZ + Math.cos(nowSec * f.swayFreq * 0.8 + f.phase) * f.swayAmp * 0.6;
      f.mesh.rotation.y += 1.2 * dt;

      if (f.mesh.position.y < -1.0) {
        f.mesh.position.y = 17.5 + Math.random() * 2.0;
      }
    }
  }

  buildEnvironment();
  buildSnowflakes();

  // ---------------------------------------------------------------------------
  // 복셀 학생 캐릭터 메시 생성 및 동기화
  // ---------------------------------------------------------------------------
  const charVisuals = new Map();

  function createCharacterVisual(ch) {
    const root = new THREE.Group();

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

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 0.26), pantsMat);
    leftLeg.position.set(-0.16, 0.25, 0);
    leftLeg.castShadow = true;
    bodyPivot.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 0.26), pantsMat);
    rightLeg.position.set(0.16, 0.25, 0);
    rightLeg.castShadow = true;
    bodyPivot.add(rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.68, 0.42), torsoMat);
    torso.position.y = 0.84;
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyPivot.add(torso);

    const chestAccent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.44), accentMat);
    chestAccent.position.set(0, 0.86, 0.01);
    bodyPivot.add(chestAccent);

    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.2, 0.5), scarfMat);
    scarf.position.y = 1.18;
    scarf.castShadow = true;
    bodyPivot.add(scarf);

    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.14), scarfMat);
    scarfTail.position.set(0.2, 1.0, -0.26);
    scarfTail.rotation.x = 0.25;
    bodyPivot.add(scarfTail);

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

    const handBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
    handBall.position.set(0, -0.48, 0.12);
    handBall.visible = false;
    rightArmPivot.add(handBall);
    bodyPivot.add(rightArmPivot);

    const stunSnow = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.22, 0.62),
      new THREE.MeshLambertMaterial({ color: 0xffffff })
    );
    stunSnow.position.set(0, 1.88, 0);
    stunSnow.visible = false;
    bodyPivot.add(stunSnow);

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
  // 눈덩이 & 지면 그림자 관리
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
      p.vy -= 18.0 * dt;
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
  // 터치 / 마우스 입력 바인딩 (2D 화면 픽셀 반경 76px 판정 + lostpointercapture)
  // ---------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const fallbackPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const projVec = new THREE.Vector3();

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

  function pickAllyCharacter(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    const touchX = e.clientX;
    const touchY = e.clientY;
    const MAX_PICK_RADIUS_PX = 76;

    let best = null;
    let bestDistPx = MAX_PICK_RADIUS_PX;

    for (let i = 0; i < game.characters.length; i++) {
      const ch = game.characters[i];
      if (ch.team !== 'ally' || ch.state === 'stunned' || ch.state === 'ko') continue;

      projVec.set(ch.x, ch.y + 0.9, ch.z).project(camera);
      const screenX = rect.left + (projVec.x * 0.5 + 0.5) * rect.width;
      const screenY = rect.top + (-projVec.y * 0.5 + 0.5) * rect.height;

      const distPx = Math.hypot(touchX - screenX, touchY - screenY);
      if (distPx <= bestDistPx) {
        bestDistPx = distPx;
        best = ch;
      }
    }
    return best;
  }

  const canvasEl = renderer.domElement;

  canvasEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    SoundFX.unlock();

    if (game.phase !== 'playing') return;

    if (activePointerId !== null) {
      activePointerId = null;
      game.cancelAllyDrag();
    }

    const picked = pickAllyCharacter(e);
    if (!picked) return;

    const pt = getGroundPointFromEvent(e);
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

  canvasEl.addEventListener('pointerup', (e) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    e.preventDefault();
    activePointerId = null;
    const thrown = game.releaseAllyDrag();
    if (thrown && !hasThrownOnce) {
      hasThrownOnce = true;
      controlTipEl.classList.add('faded');
    }
  }, { passive: false });

  canvasEl.addEventListener('pointercancel', (e) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    e.preventDefault();
    activePointerId = null;
    game.cancelAllyDrag();
  }, { passive: false });

  canvasEl.addEventListener('lostpointercapture', (e) => {
    if (activePointerId !== null && e.pointerId === activePointerId) {
      activePointerId = null;
      game.cancelAllyDrag();
    }
  });

  window.addEventListener('contextmenu', e => e.preventDefault());

  // ---------------------------------------------------------------------------
  // HUD & 3라운드 보너스 결과 오버레이 동기화
  // ---------------------------------------------------------------------------
  let isFinalResultMode = false;

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function formatScore(num) {
    return Number(num || 0).toLocaleString('ko-KR') + '점';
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

    const timeStr = formatTime(game.timeLeft);
    const urgentClass = game.timeLeft <= 10 && game.phase === 'playing' ? ' class="timer-urgent"' : '';
    hudMetaEl.innerHTML =
      game.round + '/' + game.maxRounds + ' 라운드 · <span' + urgentClass + '>' + timeStr + '</span> · ' + formatScore(game.score);

    roundScoreEl.innerHTML =
      '<span class="ally-s">우리 ' + game.allyWins + '</span> : <span class="enemy-s">' + game.enemyWins + ' 상대</span>';
  }

  function showResultOverlay(ev) {
    isFinalResultMode = Boolean(ev.isFinalRound);
    const bestScore = isFinalResultMode ? saveBestScore(ev.score) : Math.max(loadBestScore(), ev.score);

    statRoundScore.textContent = '우리 ' + ev.allyWins + ' : ' + ev.enemyWins + ' 상대';
    statTime.textContent = formatTime(ev.timeLeft);
    statTotalLabel.textContent = isFinalResultMode ? '최종 총점' : '현재 총점';
    statTotalScore.textContent = formatScore(ev.score);
    statBestScore.textContent = formatScore(bestScore);

    if (ev.roundBonus) {
      const b = ev.roundBonus;
      bonusBreakdownEl.textContent =
        '라운드 승리 +' + b.winBonus + ' · 남은 시간(' + b.remainSec + '초) +' + b.timeBonus +
        ' · 생존 아군(' + b.aliveAllies + '명) +' + b.allyBonus;
      bonusBreakdownEl.classList.remove('hidden');
    } else {
      bonusBreakdownEl.classList.add('hidden');
    }

    if (!isFinalResultMode) {
      resultBadge.textContent = ev.round + ' / ' + ev.maxRounds + ' 라운드 종료';
      if (ev.result === 'victory') {
        resultIcon.textContent = '🎉';
        resultTitle.textContent = ev.round + '라운드 승리!';
        resultTitle.className = 'result-title win';
        resultDesc.textContent = ev.byTimeOver
          ? '시간 종료 판정으로 라운드를 가져왔습니다!'
          : '기세를 몰아 다음 라운드도 제압해 보세요!';
      } else {
        resultIcon.textContent = '❄️';
        resultTitle.textContent = ev.round + '라운드 패배';
        resultTitle.className = 'result-title lose';
        resultDesc.textContent = ev.byTimeOver
          ? '시간 종료 판정에서 아쉽게 밀렸습니다.'
          : '아직 기회가 남았습니다. 다음 라운드에서 반격하세요!';
      }
      btnResultAction.textContent = '다음 라운드';
    } else {
      resultBadge.textContent = '최종 결과 (총 3라운드)';
      if (ev.allyWins > ev.enemyWins) {
        resultIcon.textContent = '🏆';
        resultTitle.textContent = '최종 승리!';
        resultTitle.className = 'result-title win';
        resultDesc.textContent = '서광고 후문 붉은 벽돌길 눈싸움 챔피언이 되었습니다!';
      } else if (ev.allyWins < ev.enemyWins) {
        resultIcon.textContent = '❄️';
        resultTitle.textContent = '최종 패배...';
        resultTitle.className = 'result-title lose';
        resultDesc.textContent = '아쉬운 패배입니다. 다시 도전해 설욕해 보세요!';
      } else {
        resultIcon.textContent = '🤝';
        resultTitle.textContent = '무승부!';
        resultTitle.className = 'result-title draw';
        resultDesc.textContent = '막상막하의 눈싸움이었습니다!';
      }
      btnResultAction.textContent = '처음부터 다시 하기';
    }

    resultOverlay.classList.remove('hidden');
  }

  function clearTransientMeshes() {
    snowballMeshes.forEach(entry => {
      scene.remove(entry.mesh);
      scene.remove(entry.shadow);
    });
    snowballMeshes.clear();

    particles.forEach(p => scene.remove(p.mesh));
    particles.length = 0;
  }

  function startNewMatch() {
    SoundFX.unlock();
    SoundFX.startBgm();
    activePointerId = null;
    startOverlay.classList.add('hidden');
    resultOverlay.classList.add('hidden');
    clearTransientMeshes();

    game.startMatch();
    initCharacterVisuals();
    syncSnowmen(performance.now() * 0.001);
    updateHUD();
  }

  function startNextRoundAction() {
    SoundFX.unlock();
    SoundFX.startBgm();
    activePointerId = null;
    resultOverlay.classList.add('hidden');
    clearTransientMeshes();

    if (isFinalResultMode) {
      game.startMatch();
    } else {
      game.startNextRound();
    }
    initCharacterVisuals();
    syncSnowmen(performance.now() * 0.001);
    updateHUD();
  }

  btnStart.addEventListener('click', startNewMatch);
  btnResultAction.addEventListener('click', startNextRoundAction);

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

      v.hpGroup.visible = ch.state !== 'ko';
      v.hpGroup.lookAt(camera.position);
      for (let h = 0; h < v.hpDots.length; h++) {
        const aliveDot = h < ch.hp;
        v.hpDots[h].material.color.setHex(aliveDot ? v.teamColor : 0x9aa9b8);
        v.hpDots[h].scale.setScalar(aliveDot ? 1.0 : 0.55);
      }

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

      if (ch.state === 'ko') {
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
        const shake = Math.sin(nowSec * 38) * 0.22;
        v.bodyPivot.rotation.z = shake;
        v.bodyPivot.position.x = Math.sin(nowSec * 44) * 0.08;
        v.leftArmPivot.rotation.z = 0.75 + shake * 1.4;
        v.rightArmPivot.rotation.z = -0.75 + shake * 1.4;
        v.leftArmPivot.rotation.x = -0.4;
        v.rightArmPivot.rotation.x = -0.4;
        v.stunSnow.visible = true;

        if (Math.random() < 0.22) {
          spawnSnowBurst(ch.x, ch.y + 1.4, ch.z, 1, 1.8);
        }
      } else if (ch.state === 'charging') {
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
        v.rightArmPivot.rotation.x = 0.95;
        v.rightArmPivot.rotation.z = 0;
        v.leftArmPivot.rotation.x = -0.35;
        v.leftArmPivot.rotation.z = 0;
        v.leftLeg.rotation.x = 0;
        v.rightLeg.rotation.x = 0;
      } else {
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
    const dotMat = traj.hitObstacle ? arcBlockedMat : arcClearMat;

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

    landingMarker.visible = true;
    outerRingMat.color.setHex(traj.hitObstacle ? 0xf59e0b : 0xff4d4d);
    const lx = traj.landing.x;
    const lz = traj.landing.z;
    const ly = traj.hitObstacle ? traj.landing.y : getGroundY(lx, lz) + 0.07;
    landingMarker.position.set(lx, ly, lz);

    const pulse = 1.0 + Math.sin(nowSec * 10) * 0.1;
    landingMarker.scale.setScalar(pulse);
  }

  function updateCameraShake(dt) {
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      const ratio = shakeTimer / Math.max(0.01, shakeDuration);
      const mag = shakeIntensity * ratio;
      camera.position.set(
        currentBaseCamPos.x + (Math.random() - 0.5) * mag * 2,
        currentBaseCamPos.y + (Math.random() - 0.5) * mag * 1.4,
        currentBaseCamPos.z + (Math.random() - 0.5) * mag * 2
      );
      camera.lookAt(CAM_LOOK_AT);
    } else {
      camera.position.copy(currentBaseCamPos);
      camera.lookAt(CAM_LOOK_AT);
    }
  }

  function processGameEvents() {
    const events = game.consumeEvents();
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'throw') {
        SoundFX.playThrow(ev.charge);
      } else if (ev.type === 'hit_obstacle') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 12, 4.6);
        SoundFX.playSnowBreak(false);
      } else if (ev.type === 'hit_ground') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 7, 2.8);
        SoundFX.playSnowBreak(true);
      } else if (ev.type === 'snowman_break') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 26, 6.2);
        SoundFX.playHeavyCollapse();
        triggerCameraShake(0.32, 0.22);
      } else if (ev.type === 'char_hit') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 16, 5.4);
        SoundFX.playCharHit();
        triggerCameraShake(0.22, 0.14);
        if (ev.team === 'ally') {
          triggerAllyHitFeedback();
        }
      } else if (ev.type === 'char_ko') {
        spawnSnowBurst(ev.x, ev.y, ev.z, 24, 6.4);
        SoundFX.playHeavyCollapse();
        triggerCameraShake(0.42, 0.26);
        if (ev.team === 'ally') {
          triggerAllyHitFeedback();
        }
      } else if (ev.type === 'match_end') {
        setTimeout(() => {
          if (game.phase === 'victory' || game.phase === 'defeat') {
            showResultOverlay(ev);
          }
        }, 650);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 메인 렌더 루프
  // ---------------------------------------------------------------------------
  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const nowSec = now * 0.001;

    game.update(dt);
    processGameEvents();
    syncCharacters(nowSec);
    syncSnowmen(nowSec);
    syncSnowballs();
    syncTrajectoryPreview(nowSec);
    updateParticles(dt);
    updateSnowflakes(dt, nowSec);
    updateCameraShake(dt);
    updateHUD();

    renderer.render(scene, camera);
  }

  updateHUD();
  requestAnimationFrame(animate);
})(window);