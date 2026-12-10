(function (global) {
  'use strict';

  const btnChangeTeam = document.getElementById('btn-change-team');
  const BEST_SCORE_KEY = 'snowbattle_seogwang_best_score_v1';

  const DEPARTMENTS = [
    { id: 'cafe', name: '카페경영과', icon: '☕' },
    { id: 'tourism', name: '관광서비스과', icon: '✈️' },
    { id: 'culinary', name: '외식조리과', icon: '🍳' }
  ];

  let selectedDeptId = 'cafe';

  function getAllyDept() {
    return DEPARTMENTS.find(d => d.id === selectedDeptId) || DEPARTMENTS[0];
  }

  function getEnemyDept(round) {
    const others = DEPARTMENTS.filter(d => d.id !== selectedDeptId);
    return round % 2 === 1 ? others[0] : others[1];
  }

  function vibrateSafe(pattern) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  const container = document.getElementById('game-container');
  const damageVignetteEl = document.getElementById('damage-vignette');
  const victoryBannerEl = document.getElementById('victory-banner');
  const enemyTeamLabelEl = document.getElementById('enemy-team-label');
  const allyTeamLabelEl = document.getElementById('ally-team-label');
  const enemyPipsEl = document.getElementById('enemy-pips');
  const allyPipsEl = document.getElementById('ally-pips');
  const enemyCountEl = document.getElementById('enemy-count');
  const allyCountEl = document.getElementById('ally-count');
  const hudMetaEl = document.getElementById('hud-meta');
  const roundScoreEl = document.getElementById('round-score');
  const controlTipEl = document.getElementById('control-tip');
  const btnMute = document.getElementById('btn-mute');

  const startOverlay = document.getElementById('start-overlay');
  const deptGridEl = document.getElementById('dept-grid');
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

  if (!global.SnowbattleCampus || !global.SnowbattleMatchup) {
    showInitError('전장과 라운드 연출 파일을 불러오지 못했어요. 새로고침해 주세요.');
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

  // 학과 선택 버튼 이벤트
  if (deptGridEl) {
    const deptButtons = deptGridEl.querySelectorAll('.dept-btn');
    deptButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        selectedDeptId = btn.getAttribute('data-dept') || 'cafe';
        deptButtons.forEach(b => {
          const isSel = b === btn;
          b.classList.toggle('selected', isSel);
          b.setAttribute('aria-pressed', String(isSel));
          const check = b.querySelector('.dept-check');
          if (check) check.textContent = isSel ? '선택됨' : '선택';
        });
        updateHUD();
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Web Audio API: 효과음 5종 + 승리 팡파르 + 징글벨 캐롤 BGM (저볼륨)
  // ---------------------------------------------------------------------------
  const NOTE_FREQ = {
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, C6: 1046.50
  };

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
        try { this.ctx = new AudioCtx(); } catch (_) { return null; }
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

      const beatMs = 215;
      const durSec = (beats * beatMs) / 1000;
      const freq = NOTE_FREQ[noteName];

      const ctx = this.ensureContext();
      if (ctx && freq) {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.014, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0004, now + Math.max(0.14, durSec * 0.92));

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
      btnMute.setAttribute('aria-pressed', String(this.muted));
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
    },

    playVictoryFanfare() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [
        { freq: NOTE_FREQ.C5, delay: 0.00, dur: 0.14 },
        { freq: NOTE_FREQ.E5, delay: 0.11, dur: 0.14 },
        { freq: NOTE_FREQ.G5, delay: 0.22, dur: 0.16 },
        { freq: NOTE_FREQ.C6, delay: 0.34, dur: 0.42 }
      ];
      notes.forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.freq, now + n.delay);
        gain.gain.setValueAtTime(0.001, now + n.delay);
        gain.gain.linearRampToValueAtTime(0.14, now + n.delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.dur + 0.03);
      });
    }
  };

  btnMute.addEventListener('click', () => SoundFX.toggleMute());

  // ---------------------------------------------------------------------------
  // WebGLRenderer & 씬 초기화 (눈부심 완화 겨울 오후 톤)
  // ---------------------------------------------------------------------------
  let renderer;
  const TOUCH_DISPLAY = navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;
  const NORMAL_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, 1.5);
  let overviewResolution = false;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(NORMAL_PIXEL_RATIO);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
  } catch (err) {
    showInitError('WebGL 3D 렌더러를 생성할 수 없습니다. 브라우저 설정에서 하드웨어 가속(WebGL)을 활성화하거나 다른 브라우저로 접속해 주세요. (' + (err && err.message ? err.message : 'WebGL Error') + ')');
    return;
  }

  const game = new SnowbattleGame();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xacc4da);
  scene.fog = new THREE.Fog(0xacc4da, 42, 88);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.5, 150);

  const hemiLight = new THREE.HemisphereLight(0xe4effa, 0x9aa8b8, 0.62);
  hemiLight.position.set(0, 28, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff1dc, 0.66);
  dirLight.position.set(14, 26, 16);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.camera.near = 6;
  dirLight.shadow.camera.far = 70;
  dirLight.shadow.camera.left = -22;
  dirLight.shadow.camera.right = 22;
  dirLight.shadow.camera.top = 22;
  dirLight.shadow.camera.bottom = -22;
  dirLight.shadow.bias = -0.0008;
  scene.add(dirLight);

  // 반응형 고정 쿼터뷰 카메라 + 카메라 셰이크 상태
  const BASE_CAM_POS = new THREE.Vector3(0, 22.8, 21.0);
  const CAM_LOOK_AT = new THREE.Vector3(0, -0.1, -0.2);
  const currentBaseCamPos = BASE_CAM_POS.clone();
  const cameraPan = new THREE.Vector3();
  const cameraTarget = new THREE.Vector3();
  const endingTarget = new THREE.Vector3();
  const endingCamera = new THREE.Vector3();
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let viewZoom = 1;
  let introActive = false;
  let endingBlend = 0;
  let endingStartedAt = 0;
  let championBanner = null;
  const zoomControls = document.getElementById('zoom-controls');
  const zoomReset = document.getElementById('zoom-reset');

  function applyCameraPose(jitter = 0) {
    camera.position.copy(currentBaseCamPos).add(cameraPan);
    cameraTarget.copy(CAM_LOOK_AT).add(cameraPan);
    if (endingBlend > 0) {
      const ease = endingBlend * endingBlend * (3 - 2 * endingBlend);
      camera.position.lerp(endingCamera, ease);
      cameraTarget.lerp(endingTarget, ease);
    }
    if (jitter > 0 && !REDUCED_MOTION) {
      camera.position.x += (Math.random() - 0.5) * jitter;
      camera.position.y += (Math.random() - 0.5) * jitter;
      camera.position.z += (Math.random() - 0.5) * jitter;
    }
    camera.lookAt(cameraTarget);
    camera.updateMatrixWorld();
  }

  const clampZoom = v => THREE.MathUtils.clamp(v, 0.84, 1.65);
  function setViewZoom(value) {
    viewZoom = clampZoom(value);
    if (!pinch) syncOverviewResolution();
    camera.zoom = viewZoom;
    if (viewZoom <= 1) cameraPan.set(0, 0, 0);
    else {
      const maxPan = Math.min(4.2, 14 * (viewZoom - 1));
      cameraPan.x = THREE.MathUtils.clamp(cameraPan.x, -maxPan, maxPan);
      cameraPan.z = THREE.MathUtils.clamp(cameraPan.z, -maxPan, maxPan);
    }
    camera.updateProjectionMatrix();
    applyCameraPose();
  }

  function syncOverviewResolution() {
    // Don't reallocate the drawing buffer for every pinch event; use a
    // lower density once the gesture settles in a far-out view on touch.
    if (!TOUCH_DISPLAY || NORMAL_PIXEL_RATIO <= 1.12) return;
    const next = overviewResolution ? viewZoom < .97 : viewZoom <= .90;
    if (next === overviewResolution) return;
    overviewResolution = next;
    renderer.setPixelRatio(next ? 1.12 : NORMAL_PIXEL_RATIO);
  }

  function resetGameplayCamera() {
    cameraPan.set(0, 0, 0);
    setViewZoom(1);
  }
  zoomReset.addEventListener('click', resetGameplayCamera);
  document.getElementById('zoom-in').addEventListener('click', () => setViewZoom(viewZoom * 1.17));
  document.getElementById('zoom-out').addEventListener('click', () => setViewZoom(viewZoom / 1.17));

  let shakeTimer = 0;
  let shakeDuration = 0.2;
  let shakeIntensity = 0;
  let vignetteTimeoutId = null;

  // 승리 세러머니 상태
  let ceremonyActive = false;
  let ceremonyTimeoutId = null;

  function triggerCameraShake(intensity, duration) {
    if (intensity >= shakeIntensity || shakeTimer <= 0) {
      shakeIntensity = intensity;
      shakeDuration = duration;
      shakeTimer = duration;
    }
  }

  function triggerAllyHitFeedback(isKo) {
    damageVignetteEl.classList.add('active');
    if (vignetteTimeoutId !== null) {
      clearTimeout(vignetteTimeoutId);
    }
    vignetteTimeoutId = setTimeout(() => {
      damageVignetteEl.classList.remove('active');
      vignetteTimeoutId = null;
    }, 250);

    vibrateSafe(isKo ? [80, 30, 100] : [40, 25, 65]);
  }

  function updateCameraLayout() {
    const { width: w, height: h } = container.getBoundingClientRect();
    if (w < 1 || h < 1) return;
    const aspect = w / h;
    const portrait = aspect < 0.85;
    camera.aspect = aspect;
    camera.zoom = 1;
    camera.fov = aspect < 1.18 ? 42 : 36;
    camera.updateProjectionMatrix();

    // Fit the corners of the playable rectangle clipped by the diagonal bounds.
    const margin = CONFIG.CHAR_RADIUS + 0.35;
    const bx = CONFIG.ARENA_HALF_X - margin - (portrait ? CONFIG.PORTRAIT_INSET : 0);
    const bz = CONFIG.ARENA_HALF_Z - margin;
    const diag = portrait ? 10.6 : 16.4;
    const corners = [];
    for (const sign of [1,-1]) {
      for (const [x,z] of [[bx,bz],[bx,Math.max(-bz,bx-diag)],[Math.max(-bx,bz-diag),bz]]) {
        for (const dx of [-.55,.55]) for (const dz of [-.55,.55]) {
          const px = sign*x+dx, pz = sign*z+dz;
          for (const height of [0,2.4]) corners.push(new THREE.Vector3(px,getGroundY(px,pz)+height,pz));
        }
      }
    }
    const hudBottom = document.getElementById('hud').getBoundingClientRect().bottom - container.getBoundingClientRect().top;
    const test = new THREE.Vector3();
    function fits(scale) {
      currentBaseCamPos.copy(BASE_CAM_POS).multiplyScalar(scale);
      camera.position.copy(currentBaseCamPos);
      camera.lookAt(CAM_LOOK_AT);
      camera.updateMatrixWorld();
      return corners.every(point => {
        test.copy(point).project(camera);
        return Math.abs(test.x) <= 1 - 24/w && test.y <= 1 - 2*(hudBottom+5)/h && test.y >= -1 + 68/h;
      });
    }
    let lo = 1, hi = 5;
    if (!fits(lo)) {
      for (let i=0; i<12; i++) {
        const mid = (lo+hi)/2;
        if (fits(mid)) hi=mid; else lo=mid;
      }
      fits(hi);
    }
    camera.zoom = viewZoom;
    camera.updateProjectionMatrix();
    applyCameraPose();
    renderer.setSize(w, h, false);
    if (game.isPortrait !== portrait) game.setPortraitBounds(portrait);
  }
  updateCameraLayout();
  window.addEventListener('resize', updateCameraLayout);
  window.visualViewport?.addEventListener('resize', updateCameraLayout);

  // ---------------------------------------------------------------------------
  // 맵 구성: 서울관광고등학교 오르막길 캠퍼스 (차분한 스노우 톤 적용)
  // ---------------------------------------------------------------------------
  let groundMesh = null;
  const snowmanVisuals = new Map();

  function roundedPath(ctx, x, y, w, h, radius) {
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, radius);
    else ctx.rect(x, y, w, h);
  }

  function createSignSprite(text, bgColor, textColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor || '#264366';
    ctx.beginPath();
    roundedPath(ctx, 10, 14, 492, 100, 22);
    ctx.fill();

    ctx.lineWidth = 6;
    ctx.strokeStyle = '#f5ecd8';
    ctx.stroke();

    ctx.fillStyle = textColor || '#ffffff';
    ctx.font = 'bold 44px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 65);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(6.8, 1.7, 1);
    return sprite;
  }

  function createSpeechBubbleSprite(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    roundedPath(ctx, 18, 12, 220, 78, 28);
    ctx.fill();

    // 말풍선 꼬리
    ctx.beginPath();
    ctx.moveTo(114, 88);
    ctx.lineTo(128, 114);
    ctx.lineTo(142, 88);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#e05252';
    ctx.beginPath();
    roundedPath(ctx, 18, 12, 220, 78, 28);
    ctx.stroke();

    ctx.fillStyle = '#c53030';
    ctx.font = '900 38px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 52);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.1, 1.05, 1);
    return sprite;
  }

  function buildMainSchoolBuilding(x, z) {
    const group = new THREE.Group();
    const baseY = getGroundY(x, z);

    const wallMat = new THREE.MeshLambertMaterial({ color: 0xf5ecd8 });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xdccbb0 });
    const roofSnowMat = new THREE.MeshLambertMaterial({ color: 0xdbe6f0 });
    const windowMat = new THREE.MeshLambertMaterial({ color: 0x6fa4cf });
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x4f6175 });
    const canopyMat = new THREE.MeshLambertMaterial({ color: 0xc26956 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(10.2, 6.2, 4.4), wallMat);
    body.position.y = 3.1;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    [2.1, 4.2, 6.0].forEach(hy => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.24, 4.65), trimMat);
      band.position.y = hy;
      group.add(band);
    });

    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.36, 4.8), roofSnowMat);
    roofSnow.position.y = 6.38;
    roofSnow.receiveShadow = true;
    group.add(roofSnow);

    for (let floor = 0; floor < 3; floor++) {
      for (let col = -2; col <= 2; col++) {
        if (floor === 0 && col === 0) continue;
        const wx = col * 1.85;
        const wy = 1.15 + floor * 2.0;

        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.1, 0.14), frameMat);
        frame.position.set(wx, wy, 2.22);
        group.add(frame);

        const glass = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.92, 0.18), windowMat);
        glass.position.set(wx, wy, 2.23);
        group.add(glass);
      }
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.75, 0.18), frameMat);
    door.position.set(0, 0.88, 2.23);
    group.add(door);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 1.2), canopyMat);
    canopy.position.set(0, 1.92, 2.75);
    canopy.castShadow = true;
    group.add(canopy);

    const canopySnow = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 1.3), roofSnowMat);
    canopySnow.position.set(0, 2.1, 2.75);
    group.add(canopySnow);

    const signSprite = createSignSprite('사랑관 · 서울관광고', '#244163', '#ffffff');
    signSprite.position.set(0, 7.65, 1.8);
    group.add(signSprite);

    const flagCanvas = document.createElement('canvas');
    flagCanvas.width = 1024;
    flagCanvas.height = 288;
    const flagInk = flagCanvas.getContext('2d');
    const flagTexture = new THREE.CanvasTexture(flagCanvas);
    flagTexture.encoding = THREE.sRGBEncoding;
    const cloth = new THREE.Group();
    cloth.position.set(0, 5.78, 2.46);
    cloth.visible = false;
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(9.0, 2.53),
      new THREE.MeshBasicMaterial({map: flagTexture, side: THREE.DoubleSide})
    );
    flag.position.y = -1.27;
    cloth.add(flag);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(9.5, .11, .13), new THREE.MeshBasicMaterial({color:0xd9a247}));
    trim.position.y = .02;
    cloth.add(trim);
    group.add(cloth);
    championBanner = { cloth, flagInk, flagTexture };

    group.position.set(x, baseY, z);
    group.rotation.y = Math.PI / 4;
    scene.add(group);
    group.updateMatrixWorld(true);
    endingTarget.copy(group.localToWorld(new THREE.Vector3(0, 3.75, 2.46)));
  }

  const DEPT_THEME = {
    cafe: { apron:0x376f60, item:0xf2d1a3, color:'#174f43', label:'바리스타' },
    tourism: { apron:0x3b5678, item:0x73b8e8, color:'#1f4775', label:'관광서비스' },
    culinary: { apron:0xeee9df, item:0x8a6249, color:'#933c49', label:'조리' }
  };

  function showChampionCloth(dept) {
    const { cloth, flagInk: c, flagTexture } = championBanner;
    const skin = DEPT_THEME[dept.id];
    c.fillStyle = skin.color;
    c.fillRect(0, 0, 1024, 288);
    c.lineWidth = 7;
    c.strokeStyle = '#ffd985';
    c.strokeRect(17, 17, 990, 254);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffd985';
    c.font = 'bold 37px "Noto Sans KR", sans-serif';
    c.fillText('서울관광고등학교 · SNOWBATTLE', 512, 67, 900);
    c.fillStyle = '#fff9ed';
    c.font = 'bold 95px "Noto Sans KR", sans-serif';
    c.fillText(dept.name + ' 우승', 512, 155, 910);
    c.fillStyle = '#ffd985';
    c.font = 'bold 32px sans-serif';
    c.fillText('SEOGWANG WINTER CHAMPIONS', 512, 234, 860);
    flagTexture.needsUpdate = true;
    cloth.scale.y = REDUCED_MOTION ? 1 : .04;
    cloth.visible = true;
  }

  function buildTerraceFlowerbed(x, z, ry) {
    const group = new THREE.Group();
    const baseY = getGroundY(x, z);
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0xd9cbb8 });
    const soilMat = new THREE.MeshLambertMaterial({ color: 0x735644 });
    const bushMat = new THREE.MeshLambertMaterial({ color: 0x568b72 });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xdbe6f0 });

    const wall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.62, 1.15), stoneMat);
    wall.position.y = 0.31;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const soil = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.14, 0.85), soilMat);
    soil.position.y = 0.62;
    group.add(soil);

    [-1.05, 0, 1.05].forEach(bx => {
      const bush = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, 0.72), bushMat);
      bush.position.set(bx, 0.88, 0);
      bush.castShadow = true;
      group.add(bush);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.76), snowMat);
      cap.position.set(bx, 1.18, 0);
      group.add(cap);
    });

    group.position.set(x, baseY, z);
    group.rotation.y = ry;
    scene.add(group);
  }

  let lampGlowTexture;
  function streetGlowTexture() {
    if (lampGlowTexture) return lampGlowTexture;
    const icon = document.createElement('canvas');
    icon.width = icon.height = 64;
    const ctx = icon.getContext('2d');
    const halo = ctx.createRadialGradient(32,32,0,32,32,32);
    halo.addColorStop(0,'rgba(255,227,154,.91)');
    halo.addColorStop(.38,'rgba(255,222,150,.44)');
    halo.addColorStop(1,'rgba(255,220,150,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0,0,64,64);
    lampGlowTexture = new THREE.CanvasTexture(icon);
    return lampGlowTexture;
  }

  function buildStreetLamp(x, z) {
    const group = new THREE.Group();
    group.name = 'lamp-facing-road';
    const center = global.SnowbattleCampus.roadCenterNear(x,z);
    const heading = Math.atan2(z-center.z, center.x-x);
    const ux = Math.cos(heading), uz = -Math.sin(heading);
    const baseY = getGroundY(x, z);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x3b4d63 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe9af });

    const base = new THREE.Mesh(new THREE.BoxGeometry(.42,.24,.42),poleMat);
    base.position.y = .12;
    group.add(base);

    const pole = new THREE.Mesh(new THREE.BoxGeometry(.14,3.3,.14),poleMat);
    pole.position.y = 1.78;
    pole.castShadow = true;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.08,.12,.12),poleMat);
    arm.position.set(.50,3.35,0);
    group.add(arm);

    const shade = new THREE.Mesh(new THREE.BoxGeometry(.43,.14,.32),poleMat);
    shade.position.set(.98,3.28,0);
    group.add(shade);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.31,.09,.25),glowMat);
    lamp.position.set(.98,3.17,0);
    group.add(lamp);

    const light = new THREE.Sprite(new THREE.SpriteMaterial({
      map:streetGlowTexture(), transparent:true, depthWrite:false, opacity:.55
    }));
    light.position.set(.98,3.15,0);
    light.scale.set(1.26,1.26,1);
    group.add(light);
    group.position.set(x,baseY,z);
    group.rotation.y = heading;
    scene.add(group);

    // Use feathered, terrain-aligned light pools instead of four shadow-casting lights.
    const poolGeo = new THREE.PlaneGeometry(2.50,2.75,1,1);
    poolGeo.rotateX(-Math.PI/2);
    const pos = poolGeo.attributes.position;
    const px = center.x-ux*.51, pz = center.z-uz*.51;
    for (let i=0;i<pos.count;i++) {
      const localX=pos.getX(i),localZ=pos.getZ(i);
      const gx=px+localX*ux-localZ*uz;
      const gz=pz+localX*uz+localZ*ux;
      pos.setXYZ(i,gx,getGroundY(gx,gz)+.044,gz);
    }
    const pool = new THREE.Mesh(poolGeo,new THREE.MeshBasicMaterial({
      map:streetGlowTexture(), transparent:true, opacity:.31, depthWrite:false, side:THREE.DoubleSide,
      blending:THREE.AdditiveBlending
    }));
    pool.name = 'lamp-road-light-pool';
    scene.add(pool);
  }

  // Static opaque voxel blocks use shared geometry and instance colors. Keep
  // animated snowmen, the championship banner and transparent lamps separate.
  function batchStaticBlocks(roots) {
    scene.updateMatrixWorld(true);
    const groups = new Map();
    for (const root of roots) root.traverseVisible(mesh => {
      if (!mesh.isMesh || mesh.geometry.type !== 'BoxGeometry' ||
          mesh.material.type !== 'MeshLambertMaterial' || mesh.material.map || mesh.material.transparent ||
          mesh.material.vertexColors || mesh.material.side !== THREE.FrontSide) return;
      const key = Number(mesh.castShadow)*2 + Number(mesh.receiveShadow);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(mesh);
    });
    const cube = new THREE.BoxGeometry(1,1,1);
    const material = new THREE.MeshLambertMaterial({color:0xffffff});
    const scale = new THREE.Matrix4();
    const matrix = new THREE.Matrix4();
    groups.forEach((originals,key) => {
      const batch = new THREE.InstancedMesh(cube,material,originals.length);
      batch.name = 'static-campus-blocks';
      batch.castShadow = !!(key&2);
      batch.receiveShadow = !!(key&1);
      originals.forEach((original,i) => {
        const {width,height,depth} = original.geometry.parameters;
        matrix.copy(original.matrixWorld).multiply(scale.makeScale(width,height,depth));
        batch.setMatrixAt(i,matrix);
        batch.setColorAt(i,original.material.color);
        original.parent.remove(original);
      });
      batch.instanceMatrix.needsUpdate = true;
      batch.instanceColor.needsUpdate = true;
      scene.add(batch);
    });
  }

  function buildEnvironment() {
    const groundGeo = new THREE.PlaneGeometry(42, 42, 30, 30);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, getGroundY(vx, vz));
    }
    groundGeo.computeVertexNormals();

    // 차분한 스노우 톤 지면
    const groundMat = new THREE.MeshLambertMaterial({ color: 0xdbe6f0 });
    groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    global.SnowbattleCampus.buildRoad(THREE, scene, getGroundY);

    const staticStart = scene.children.length;

    // 중앙 경계선 점선
    const lineMat = new THREE.MeshLambertMaterial({ color: 0x9bb8d3 });
    for (let k = -9.2; k <= 9.2; k += 1.3) {
      const lx = k * Math.SQRT1_2;
      const lz = -k * Math.SQRT1_2;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.22), lineMat);
      dash.position.set(lx, getGroundY(lx, lz) + 0.05, lz);
      dash.rotation.y = Math.PI / 4;
      dash.receiveShadow = true;
      scene.add(dash);
    }

    buildMainSchoolBuilding(-13.8, -13.6);
    buildGatePillars(-10.4, -10.1, true);
    buildGatePillars(10.8, 10.4, false);

    buildTerraceFlowerbed(-12.2, -1.6, Math.PI / 4);
    buildTerraceFlowerbed(-1.4, -12.4, Math.PI / 4);
    buildTerraceFlowerbed(11.6, -2.0, Math.PI / 4);

    buildStreetLamp(-9.6, -5.8);
    buildStreetLamp(-5.6, -9.8);
    buildStreetLamp(6.0, 9.6);
    buildStreetLamp(9.8, 5.6);

    buildPineTree(-13.0, -5.5, 1.15);
    buildPineTree(-12.8, 3.6, 1.05);
    buildPineTree(-5.8, -13.0, 1.12);
    buildPineTree(4.6, -12.4, 0.98);
    buildPineTree(12.4, -5.4, 1.06);
    buildPineTree(12.5, 4.2, 1.15);
    buildPineTree(-5.2, 12.0, 0.95);
    buildPineTree(5.4, 12.2, 1.05);

    for (const obs of game.obstacles) {
      if (obs.type === 'barricade') buildBarricadeMesh(obs);
      if (obs.type === 'fence') buildFenceMesh(obs);
    }
    batchStaticBlocks(scene.children.slice(staticStart));
    for (const obs of game.obstacles) {
      if (obs.type === 'snowman') snowmanVisuals.set(obs.id, buildSnowmanMesh(obs));
    }
  }

  function buildGatePillars(x, z, withBanner) {
    const group = new THREE.Group();
    const brickMat = new THREE.MeshLambertMaterial({ color: 0xb05644 });
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0xdfd3be });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xdbe6f0 });
    const signMat = new THREE.MeshLambertMaterial({ color: 0x264366 });

    [-2.5, 2.5].forEach(offset => {
      const px = x + offset * Math.SQRT1_2;
      const pz = z - offset * Math.SQRT1_2;
      const py = getGroundY(px, pz);

      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.9, 1.15), withBanner ? brickMat : stoneMat);
      pillar.position.set(px, py + 1.45, pz);
      pillar.rotation.y = Math.PI / 4;
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      group.add(pillar);

      const snowCap = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.34, 1.32), capMat);
      snowCap.position.set(px, py + 3.05, pz);
      snowCap.rotation.y = Math.PI / 4;
      snowCap.castShadow = true;
      group.add(snowCap);
    });

    if (withBanner) {
      const sx = x + 2.5 * Math.SQRT1_2 + 0.48;
      const sz = z - 2.5 * Math.SQRT1_2 + 0.48;
      const sy = getGroundY(sx, sz);

      const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.52, 0.14), signMat);
      plaque.position.set(sx, sy + 1.9, sz);
      plaque.rotation.y = Math.PI / 4;
      group.add(plaque);
    }

    scene.add(group);
  }

  function buildPineTree(x, z, scale) {
    const group = new THREE.Group();
    const y = getGroundY(x, z);

    const trunk = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.1, 0.45),
      new THREE.MeshLambertMaterial({ color: 0x805f48 })
    );
    trunk.position.y = 0.55;
    trunk.castShadow = true;
    group.add(trunk);

    const leafMat = new THREE.MeshLambertMaterial({ color: 0x5c8f78 });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xdbe6f0 });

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

    const brickMat = new THREE.MeshLambertMaterial({ color: 0xbc6352 });
    const mortarMat = new THREE.MeshLambertMaterial({ color: 0xd19b8c });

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

    const snowCap = new THREE.Mesh(
      new THREE.BoxGeometry(fence.width + 0.12, snowHeight, fence.depth + 0.14),
      new THREE.MeshLambertMaterial({ color: 0xe4ecf4 })
    );
    snowCap.position.y = bodyHeight + snowHeight * 0.5;
    snowCap.castShadow = true;
    snowCap.receiveShadow = true;
    group.add(snowCap);

    group.position.set(fence.x, baseY, fence.z);
    group.rotation.y = fence.ry;
    scene.add(group);
  }

  function buildBarricadeMesh(obs) {
    const group = new THREE.Group();
    const baseY = getGroundY(obs.x, obs.z);
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xe4ecf4 });

    if (obs.style === 'flowerbed') {
      const stoneMat = new THREE.MeshLambertMaterial({ color: 0xd4c2ac });
      const bushMat = new THREE.MeshLambertMaterial({ color: 0x52886e });

      const planter = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width, 0.72, obs.depth),
        stoneMat
      );
      planter.position.y = 0.36;
      planter.castShadow = true;
      planter.receiveShadow = true;
      group.add(planter);

      const bush = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width * 0.88, 0.48, obs.depth * 0.78),
        bushMat
      );
      bush.position.y = 0.94;
      bush.castShadow = true;
      group.add(bush);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width * 0.92, 0.22, obs.depth * 0.84),
        snowMat
      );
      cap.position.y = 1.26;
      cap.castShadow = true;
      group.add(cap);
    } else {
      const iceMat = new THREE.MeshLambertMaterial({ color: 0xcfdceb });

      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width, 0.78, obs.depth),
        iceMat
      );
      lower.position.y = 0.39;
      lower.castShadow = true;
      lower.receiveShadow = true;
      group.add(lower);

      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width * 0.76, 0.56, obs.depth * 0.76),
        snowMat
      );
      upper.position.y = 1.04;
      upper.castShadow = true;
      upper.receiveShadow = true;
      group.add(upper);
    }

    group.position.set(obs.x, baseY, obs.z);
    group.rotation.y = obs.ry;
    scene.add(group);
  }

  function buildSnowmanMesh(obs) {
    const root = new THREE.Group();
    const baseY = getGroundY(obs.x, obs.z);

    const bodyGroup = new THREE.Group();
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xe4ecf4 });
    const coalMat = new THREE.MeshLambertMaterial({ color: 0x2d3748 });
    const carrotMat = new THREE.MeshLambertMaterial({ color: 0xf28c38 });
    const accentColor = obs.team === 'ally'
      ? 0xf25c5c
      : (obs.team === 'enemy' ? 0x4397e8 : 0x38a169);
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

    const hpGroup = new THREE.Group();
    hpGroup.position.y = 1.98;
    const hpDots = [];
    for (let i = 0; i < CONFIG.SNOWMAN_MAX_HP; i++) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x8cccf5 })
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
        v.hpDots[h].material.color.setHex(aliveDot ? 0x8cccf5 : 0x7a8fa3);
        v.hpDots[h].scale.setScalar(aliveDot ? 1.0 : 0.52);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 은은하게 내리는 복셀 눈송이 배경 (75개, 부드러운 속도와 흔들림)
  // ---------------------------------------------------------------------------
  const snowflakes = [];
  const flakeTransform = new THREE.Object3D();
  let flakeMesh;
  function buildSnowflakes() {
    const geo = new THREE.BoxGeometry(.12,.12,.12);
    const mat = new THREE.MeshBasicMaterial({color:0xe4ecf4,transparent:true,opacity:.68,depthWrite:false});
    flakeMesh = new THREE.InstancedMesh(geo,mat,75);
    flakeMesh.name = 'instanced-snowfall';
    flakeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i=0;i<75;i++) {
      snowflakes.push({
        x:(Math.random()-.5)*32, y:.5+Math.random()*18, z:(Math.random()-.5)*32,
        scale:.55+Math.random()*.65, phase:Math.random()*Math.PI*2,
        speedY:.55+Math.random()*.65, swayAmp:.25+Math.random()*.35,
        swayFreq:.5+Math.random()*.55
      });
    }
    updateSnowflakes(0,0);
    scene.add(flakeMesh);
  }

  function updateSnowflakes(dt, nowSec) {
    flakeTransform.rotation.y = nowSec*.65;
    for (let i=0;i<snowflakes.length;i++) {
      const f=snowflakes[i], t=nowSec*f.swayFreq;
      f.y -= f.speedY*dt;
      if (f.y < -1) f.y=17.5+Math.random()*2.5;
      flakeTransform.position.set(f.x+Math.sin(t+f.phase)*f.swayAmp,
        f.y, f.z+Math.sin(t*.75+f.phase)*f.swayAmp*.65);
      flakeTransform.scale.setScalar(f.scale);
      flakeTransform.updateMatrix();
      flakeMesh.setMatrixAt(i,flakeTransform.matrix);
    }
    flakeMesh.instanceMatrix.needsUpdate = true;
  }

  buildEnvironment();
  buildSnowflakes();
  const looseGear = global.SnowbattleGear?.create(THREE, scene, getGroundY, {reducedMotion:REDUCED_MOTION});

  // ---------------------------------------------------------------------------
  // 복셀 학생 캐릭터 메시 생성 및 동기화 (승리 말풍선 포함)
  // ---------------------------------------------------------------------------
  const charVisuals = new Map();

  function createCharacterVisual(ch, charIndex) {
    const root = new THREE.Group();

    const deptId = (ch.team === 'ally' ? getAllyDept() : getEnemyDept(game.round)).id;
    const theme = DEPT_THEME[deptId];
    const teamColor = ch.team === 'ally' ? 0xf25c5c : 0x4397e8;
    const ringColor = ch.team === 'ally' && ch.isAi ? 0xf6ad55 : teamColor;
    const ringGeo = new THREE.RingGeometry(0.56, 0.78, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: ringColor,
      transparent: true,
      opacity: 0.75,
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
    const shoeMat = new THREE.MeshLambertMaterial({color:isBrown ? 0x302b2c : 0x344157});
    const boots = [leftLeg,rightLeg].map(leg => {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(.31,.16,.41),shoeMat);
      boot.position.set(0,-.17,.073);
      leg.add(boot);
      return boot;
    });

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

    // 학과 소품은 눈덩이 던지는 오른손을 가리지 않게 의상에 붙인다.
    function costumeBox(w,h,d,x,y,z,color) {
      const part = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshLambertMaterial({color}));
      part.position.set(x,y,z);
      bodyPivot.add(part);
      return part;
    }
    if (deptId === 'cafe') {
      costumeBox(.51,.56,.46,0,.80,.015,theme.apron);
      costumeBox(.31,.17,.045,0,.67,.27,0x264d43);
      costumeBox(.25,.23,.24,.39,.66,-.17,theme.item);
      costumeBox(.28,.06,.27,.39,.80,-.17,0xfff4dd);
      costumeBox(.21,.08,.25,.39,.64,-.17,0x805632);
      costumeBox(.62,.11,.60,0,1.84,0,theme.apron);
      costumeBox(.50,.055,.30,0,1.81,.35,theme.apron);
    } else if (deptId === 'tourism') {
      costumeBox(.65,.57,.46,0,.83,.015,theme.apron);
      costumeBox(.27,.14,.025,-.14,.93,.25,0xf0c87b);
      costumeBox(.36,.38,.18,-.39,.67,-.06,theme.item);
      costumeBox(.23,.05,.19,-.39,.85,-.06,0xf0e3c1);
      costumeBox(.68,.12,.56,0,1.86,0,theme.apron);
      costumeBox(.48,.04,.26,0,1.81,.30,0xcfad67);
    } else {
      costumeBox(.62,.58,.46,0,.83,.018,theme.apron);
      for (let y=.67;y<=1.04;y+=.12) {
        costumeBox(.055,.055,.04,-.13,y,.26,0x56414a);
        costumeBox(.055,.055,.04,.13,y,.26,0x56414a);
      }
      costumeBox(.25,.40,.09,-.40,.69,-.11,theme.item).rotation.z = -.18;
      costumeBox(.57,.11,.53,0,1.84,0,0xfff8e8);
      costumeBox(.65,.23,.58,0,2.00,0,0xfffbf1);
    }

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

    const handBallMat = new THREE.MeshLambertMaterial({ color: 0xe4ecf4 });
    const handBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      handBallMat
    );
    handBall.position.set(0, -0.48, 0.12);
    handBall.visible = false;
    rightArmPivot.add(handBall);
    bodyPivot.add(rightArmPivot);

    const stunSnow = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.22, 0.62),
      new THREE.MeshLambertMaterial({ color: 0xe4ecf4 })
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

    // 승리 세러머니 말풍선 ("이겼다!")
    let cheerBubble = null;
    if (ch.team === 'ally') {
      cheerBubble = createSpeechBubbleSprite('이겼다!');
      cheerBubble.position.set(0, 3.05, 0);
      cheerBubble.visible = false;
      root.add(cheerBubble);
    }

    scene.add(root);

    return {
      root,
      bodyPivot,
      ring,
      ringMat,
      ringColor,
      scarf,
      scarfTail,
      boots,
      leftLeg,
      rightLeg,
      leftArmPivot,
      rightArmPivot,
      handBall,
      handBallMat,
      stunSnow,
      hpGroup,
      hpDots,
      cheerBubble,
      teamColor,
      charIndex,
      deptId
    };
  }

  function initCharacterVisuals() {
    looseGear?.clear();
    const current = new Map(game.characters.map(ch => [ch.id, (ch.team === 'ally' ? getAllyDept() : getEnemyDept(game.round)).id]));
    charVisuals.forEach((v,id) => {
      if (current.get(id) === v.deptId) return;
      scene.remove(v.root);
      const resources = new Set();
      v.root.traverse(obj => {
        if (obj.geometry && !obj.isSprite) resources.add(obj.geometry);
        if (obj.material) {
          resources.add(obj.material);
          if (obj.material.map) resources.add(obj.material.map);
        }
      });
      resources.forEach(resource => resource.dispose());
      charVisuals.delete(id);
    });
    game.characters.forEach((ch, idx) => {
      if (!charVisuals.has(ch.id)) charVisuals.set(ch.id, createCharacterVisual(ch, idx));
    });
  }
  initCharacterVisuals();

  // ---------------------------------------------------------------------------
  // 3D 포물선 점선 궤적 & 착지점 링/마커
  // ---------------------------------------------------------------------------
  const ARC_DOT_COUNT = 30;
  const arcDots = [];
  const arcGroup = new THREE.Group();
  const arcClearMat = new THREE.MeshBasicMaterial({ color: 0xff4747 });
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
    color: 0xff4242,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  landingMarker.add(outerRing);

  const innerDotGeo = new THREE.CircleGeometry(0.22, 18);
  innerDotGeo.rotateX(-Math.PI / 2);
  const innerDotMat = new THREE.MeshBasicMaterial({
    color: 0xf0f6fc,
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
  // 눈덩이 & 지면 그림자 + 비행 눈가루 잔상 관리
  // ---------------------------------------------------------------------------
  const snowballMeshes = new Map();
  const snowballGeo = new THREE.SphereGeometry(CONFIG.SNOWBALL_RADIUS, 12, 12);
  const snowballMat = new THREE.MeshLambertMaterial({ color: 0xe4ecf4 });
  const shadowDiscGeo = new THREE.CircleGeometry(0.24, 14);
  shadowDiscGeo.rotateX(-Math.PI / 2);
  const shadowDiscMat = new THREE.MeshBasicMaterial({
    color: 0x354f6b,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });

  const trailParticles = [];
  const trailGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0xe4ecf4,
    transparent: true,
    opacity: 0.72
  });

  function spawnSnowTrail(x, y, z) {
    const mesh = new THREE.Mesh(trailGeo, trailMat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 0.14,
      y + (Math.random() - 0.5) * 0.14,
      z + (Math.random() - 0.5) * 0.14
    );
    scene.add(mesh);
    trailParticles.push({
      mesh,
      life: 0.22,
      maxLife: 0.22
    });
  }

  function updateSnowTrails(dt) {
    for (let i = trailParticles.length - 1; i >= 0; i--) {
      const t = trailParticles[i];
      t.life -= dt;
      if (t.life <= 0) {
        scene.remove(t.mesh);
        trailParticles.splice(i, 1);
        continue;
      }
      t.mesh.position.y -= 0.45 * dt;
      t.mesh.scale.setScalar(Math.max(0.08, t.life / t.maxLife));
    }
  }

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
        entry = { mesh, shadow, trailTick: 0 };
        snowballMeshes.set(b.id, entry);
      }

      entry.mesh.position.set(b.x, b.y, b.z);
      const gy = getGroundY(b.x, b.z);
      const heightAboveGround = Math.max(0, b.y - gy);
      entry.shadow.position.set(b.x, gy + 0.05, b.z);
      const s = Math.max(0.45, 1.0 - heightAboveGround * 0.11);
      entry.shadow.scale.set(s, s, s);

      entry.trailTick += 1;
      if (entry.trailTick % 2 === 0) {
        spawnSnowTrail(b.x, b.y, b.z);
      }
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
  // 눈 파편 파티클 & 승리 꽃가루(Confetti) 시스템
  // ---------------------------------------------------------------------------
  const particles = [];
  const particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const particleMats = [
    new THREE.MeshLambertMaterial({ color: 0xe4ecf4 }),
    new THREE.MeshLambertMaterial({ color: 0xdbe6f0 }),
    new THREE.MeshLambertMaterial({ color: 0xcfdceb })
  ];
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffe478 });

  function spawnSnowBurst(x, y, z, count, power, isSparkle) {
    for (let i = 0; i < count; i++) {
      const mat = isSparkle ? sparkleMat : particleMats[i % particleMats.length];
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.85) * power;
      const vy = (0.5 + Math.random() * 0.95) * power;
      scene.add(mesh);
      particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy,
        vz: Math.sin(angle) * spd,
        life: (isSparkle ? 0.28 : 0.44) + Math.random() * 0.3,
        maxLife: isSparkle ? 0.58 : 0.74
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

  const confettiList = [];
  const confettiGeo = new THREE.BoxGeometry(0.24, 0.04, 0.15);
  const confettiColors = [0xff5e6c, 0xffd166, 0x4ecdc4, 0x5c9ce6, 0xff8fab, 0xb388eb];
  const confettiMats = confettiColors.map(c => new THREE.MeshBasicMaterial({ color: c }));

  function spawnConfettiBurst(count, origin = CAM_LOOK_AT) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
      const x = origin.x + (Math.random() - 0.5) * 18;
      const y = origin.y + 7 + Math.random() * 7;
      const z = origin.z + (Math.random() - 0.5) * 18;
      mesh.position.set(x, y, z);
      scene.add(mesh);
      confettiList.push({
        mesh,
        vx: (Math.random() - 0.5) * 2.2,
        vy: -(1.8 + Math.random() * 2.2),
        vz: (Math.random() - 0.5) * 2.2,
        rx: (Math.random() - 0.5) * 9,
        ry: (Math.random() - 0.5) * 9,
        rz: (Math.random() - 0.5) * 9,
        life: 2.2 + Math.random() * 1.1
      });
    }
  }

  function updateConfetti(dt) {
    for (let i = confettiList.length - 1; i >= 0; i--) {
      const c = confettiList[i];
      c.life -= dt;
      if (c.life <= 0) {
        scene.remove(c.mesh);
        confettiList.splice(i, 1);
        continue;
      }
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      c.mesh.rotation.z += c.rz * dt;
    }
  }

  // ---------------------------------------------------------------------------
  // 터치 / 마우스 입력 바인딩 (2D 화면 픽셀 반경 76px 판정 + lostpointercapture)
  // ---------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const fallbackPlane = new THREE.Plane(new THREE.Vector3(.036, 1, .036).normalize(), 0);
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
    return raycaster.ray.intersectPlane(fallbackPlane, fallbackPoint);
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

  // Two touch pointers turn a charge into a camera gesture; neither lift can fire.
  const touches = new Map();
  let pinch = null;
  let pendingPinch = null;
  let waitForFingersUp = false;
  const clampPan = n => {
    const bound = Math.min(4.2, 14 * (viewZoom - 1));
    return THREE.MathUtils.clamp(n, -bound, bound);
  };
  function capture(id) {
    try { canvasEl.setPointerCapture(id); } catch (_) {}
  }
  function pinchPair() {
    const [a,b] = touches.values();
    return { distance: Math.max(8, Math.hypot(a.x-b.x, a.y-b.y)),
      midpoint:{clientX:(a.x+b.x)/2, clientY:(a.y+b.y)/2} };
  }
  function applyPendingPinch() {
    if (!pinch || !pendingPinch) return;
    const pair = pendingPinch;
    pendingPinch = null;
    setViewZoom(pinch.zoom * pair.distance / pinch.distance);
    const now = pointOnGrade(pair.midpoint);
    if (viewZoom > 1 && now && pinch.anchor) {
      cameraPan.x = clampPan(cameraPan.x + pinch.anchor.x - now.x);
      cameraPan.z = clampPan(cameraPan.z + pinch.anchor.z - now.z);
      applyCameraPose();
    }
  }

  function pointOnGrade(event) {
    const rect = canvasEl.getBoundingClientRect();
    pointerNDC.set((event.clientX-rect.left)/rect.width*2-1, 1-(event.clientY-rect.top)/rect.height*2);
    raycaster.setFromCamera(pointerNDC, camera);
    return raycaster.ray.intersectPlane(fallbackPlane, new THREE.Vector3());
  }

  canvasEl.addEventListener('pointerdown', e => {
    if (game.phase !== 'playing' || introActive || e.button !== 0) return;
    e.preventDefault();
    SoundFX.unlock();
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x:e.clientX, y:e.clientY });
      capture(e.pointerId);
      if (touches.size === 2 && !waitForFingersUp) {
        game.cancelAllyDrag();
        activePointerId = null;
        const pair = pinchPair();
        pinch = { distance:pair.distance, anchor:pointOnGrade(pair.midpoint), zoom:viewZoom };
        waitForFingersUp = true;
        return;
      }
      if (waitForFingersUp || touches.size > 1) return;
    }
    if (activePointerId !== null) return;
    const picked = pickAllyCharacter(e);
    if (!picked) return;
    const pt = getGroundPointFromEvent(e);
    if (game.beginAllyDrag(picked.id)) {
      activePointerId = e.pointerId;
      capture(e.pointerId);
      dragOffsetX = pt ? picked.x - pt.x : 0;
      dragOffsetZ = pt ? picked.z - pt.z : 0;
    }
  }, { passive:false });

  canvasEl.addEventListener('pointermove', e => {
    if (touches.has(e.pointerId)) {
      e.preventDefault();
      touches.set(e.pointerId, { x:e.clientX, y:e.clientY });
      if (pinch && touches.size === 2) pendingPinch = pinchPair();
      if (waitForFingersUp) return;
    }
    if (e.pointerId !== activePointerId || !game.selectedAllyId) return;
    e.preventDefault();
    const pt = getGroundPointFromEvent(e);
    if (pt) game.dragAllyTo(pt.x + dragOffsetX, pt.z + dragOffsetZ);
  }, { passive:false });

  function finishPointer(e, shouldThrow) {
    const wasTouch = touches.delete(e.pointerId);
    if (wasTouch && waitForFingersUp) {
      applyPendingPinch();
      pinch = null;
      syncOverviewResolution();
      if (touches.size === 0) waitForFingersUp = false;
      return;
    }
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    if (!shouldThrow) {
      game.cancelAllyDrag();
      return;
    }
    if (game.releaseAllyDrag() && !hasThrownOnce) {
      hasThrownOnce = true;
      controlTipEl.classList.add('faded');
    }
  }
  canvasEl.addEventListener('pointerup', e => finishPointer(e, true));
  canvasEl.addEventListener('pointercancel', e => finishPointer(e, false));
  canvasEl.addEventListener('lostpointercapture', e => finishPointer(e, false));

  function cancelActiveInput() {
    const captured = [...touches.keys(), activePointerId];
    activePointerId = null;
    touches.clear();
    pinch = null;
    pendingPinch = null;
    waitForFingersUp = false;
    for (const id of captured) {
      if (id !== null && canvasEl.hasPointerCapture(id)) canvasEl.releasePointerCapture(id);
    }
    game.cancelAllyDrag();
  }
  canvasEl.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', cancelActiveInput);
  canvasEl.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    cancelActiveInput();
    SoundFX.bgmRunning = false;
    SoundFX.stopBgmLoop();
    global.SnowbattleMatchup.cancel();
    introActive = false;
    zoomControls.hidden = true;
    showInitError('그래픽 연결이 끊겼어요. 새로고침해 다시 시작해 주세요.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelActiveInput();
      SoundFX.stopBgmLoop();
    } else if (game.phase === 'playing' && !introActive) {
      SoundFX.startBgm();
    }
  });

  // ---------------------------------------------------------------------------
  // HUD & 5단계 결과 오버레이 동기화 (학과명 표시 + 승리 세러머니)
  // ---------------------------------------------------------------------------
  let lastResultAction = 'next';

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function renderPips(containerEl, countEl, total, alive, teamClass) {
    if (containerEl.childElementCount !== total + 1) {
      const pips = Array.from({length: total}, () => {
        const pip = document.createElement('span');
        pip.className = `pip ${teamClass}`;
        pip.setAttribute('aria-hidden','true');
        return pip;
      });
      containerEl.replaceChildren(...pips, countEl);
    }
    for (let i=0; i<total; i++) {
      containerEl.children[i].classList.toggle('alive', i<alive);
      containerEl.children[i].classList.toggle('ko', i>=alive);
    }
    countEl.textContent = `${alive}/${total}`;
  }

  function updateHUD() {
    const allyDept = getAllyDept();
    const enemyDept = getEnemyDept(game.round || 1);

    if (enemyTeamLabelEl) {
      enemyTeamLabelEl.textContent = `${enemyDept.icon} ${enemyDept.name}`;
    }
    if (allyTeamLabelEl) {
      allyTeamLabelEl.textContent = `${allyDept.icon} ${allyDept.name}`;
    }

    const totalPerTeam = game.getStageConfig().teamSize;
    renderPips(enemyPipsEl, enemyCountEl, totalPerTeam, game.getAliveCount('enemy'), 'enemy');
    renderPips(allyPipsEl, allyCountEl, totalPerTeam, game.getAliveCount('ally'), 'ally');

    const maxRounds = CONFIG.MAX_ROUNDS || 5;
    const timeText = formatTime(game.timeLeft != null ? game.timeLeft : (CONFIG.ROUND_TIME || 60));
    if (hudMetaEl && errorOverlay.classList.contains('hidden')) {
      hudMetaEl.textContent = `${game.round || 1}/${maxRounds}단계 · ${timeText}`;
    }

    if (roundScoreEl) {
      roundScoreEl.textContent = `${totalPerTeam} 대 ${totalPerTeam} · ${game.score.toLocaleString()}점`;
    }
  }

  function clearVictoryCeremony() {
    ceremonyActive = false;
    endingBlend = 0;
    document.body.classList.remove('final-ceremony');
    if (championBanner) championBanner.cloth.visible = false;
    if (ceremonyTimeoutId !== null) {
      clearTimeout(ceremonyTimeoutId);
      ceremonyTimeoutId = null;
    }
    if (victoryBannerEl) {
      victoryBannerEl.classList.remove('active');
    }
    charVisuals.forEach(v => {
      if (v.cheerBubble) v.cheerBubble.visible = false;
    });
  }

  function startVictoryCeremony(summary) {
    clearVictoryCeremony();
    ceremonyActive = true;

    const allyDept = getAllyDept();
    const maxRounds = CONFIG.MAX_ROUNDS || 5;
    const isFinalWin = (game.round || 1) >= maxRounds;

    if (isFinalWin) {
      resetGameplayCamera();
      showChampionCloth(allyDept);
      document.body.classList.add('final-ceremony');
      endingStartedAt = performance.now();
      const distance = Math.max(15.8, 11.0 / camera.aspect);
      endingCamera.copy(BASE_CAM_POS).normalize().multiplyScalar(distance).add(endingTarget);
      endingBlend = REDUCED_MOTION ? 1 : .001;
    }

    if (victoryBannerEl) {
      victoryBannerEl.textContent = isFinalWin
        ? `🏆 ${allyDept.icon} ${allyDept.name} 최종 우승!`
        : `🎉 ${allyDept.icon} ${allyDept.name} ${game.round}단계 승리!`;
      if (!isFinalWin) victoryBannerEl.classList.add('active');
    }

    SoundFX.playVictoryFanfare();
    spawnConfettiBurst(isFinalWin ? 90 : 56, isFinalWin ? endingTarget : CAM_LOOK_AT);
    vibrateSafe([40, 40, 80]);

    ceremonyTimeoutId = setTimeout(() => {
      ceremonyTimeoutId = null;
      if (victoryBannerEl) {
        victoryBannerEl.classList.remove('active');
      }
      showResultOverlay(summary);
    }, isFinalWin ? 4400 : 2000);
  }

  function showResultOverlay(summary) {
    const won = summary.result === 'victory';
    const maxRounds = CONFIG.MAX_ROUNDS || 5;
    const currentRound = (summary && summary.round) || game.round || 1;
    const isFinalWin = won && currentRound >= maxRounds;

    const allyDept = getAllyDept();
    const enemyDept = getEnemyDept(currentRound);

    const totalScore = summary.score;
    const timeLeft = (summary && summary.timeLeft != null) ? summary.timeLeft : (game.timeLeft || 0);
    const bestScore = saveBestScore(totalScore);

    if (resultBadge) {
      resultBadge.textContent = `${currentRound}/${maxRounds}단계 · ${allyDept.name} vs ${enemyDept.name}`;
    }

    if (isFinalWin) {
      if (resultIcon) resultIcon.textContent = '🏆';
      if (resultTitle) resultTitle.textContent = `${allyDept.name} 최종 우승!`;
      if (resultDesc) resultDesc.textContent = '5단계 오르막길 눈싸움 대전을 모두 제패했습니다!';
      if (btnResultAction) btnResultAction.textContent = '처음부터 다시 도전';
      lastResultAction = 'restart';
    } else if (won) {
      if (resultIcon) resultIcon.textContent = '🎉';
      if (resultTitle) resultTitle.textContent = `${currentRound}단계 승리!`;
      if (resultDesc) resultDesc.textContent = summary.byTimeOver ? '제한 시간 종료! 생존 인원과 남은 체력 판정으로 진출했어요.' : `${enemyDept.name} 팀을 물리쳤습니다. 다음 단계로 진출하세요!`;
      if (btnResultAction) btnResultAction.textContent = `${currentRound + 1}단계 도전 (${currentRound + 1}vs${currentRound + 1})`;
      lastResultAction = 'next';
    } else {
      if (resultIcon) resultIcon.textContent = '❄️';
      if (resultTitle) resultTitle.textContent = summary.byTimeOver ? '시간 종료!' : `${currentRound}단계 패배`;
      if (resultDesc) resultDesc.textContent = `${enemyDept.name} 팀의 눈덩이 공세에 밀렸습니다. 다시 도전해 보세요!`;
      if (btnResultAction) btnResultAction.textContent = `${currentRound}단계 다시 도전`;
      lastResultAction = 'retry';
    }

    if (statRoundScore) statRoundScore.textContent = `${currentRound}단계 (${summary.teamSize} 대 ${summary.teamSize})`;
    if (statTime) statTime.textContent = formatTime(timeLeft);
    if (statTotalLabel) statTotalLabel.textContent = isFinalWin ? '최종 누적 점수' : '현재 누적 점수';
    if (statTotalScore) statTotalScore.textContent = `${totalScore.toLocaleString()}점`;
    if (statBestScore) statBestScore.textContent = `${bestScore.toLocaleString()}점`;

    if (bonusBreakdownEl) {
      if (won && summary.roundBonus) {
        const {timeBonus, allyBonus: surviveBonus, winBonus} = summary.roundBonus;
        const parts = [`승리 +${winBonus.toLocaleString()}`];
        if (timeBonus > 0) parts.push(`시간 보너스 +${timeBonus.toLocaleString()}`);
        if (surviveBonus > 0) parts.push(`생존 보너스 +${surviveBonus.toLocaleString()}`);
        bonusBreakdownEl.textContent = parts.length > 0 ? parts.join(' · ') : '완벽한 팀워크 승리!';
        bonusBreakdownEl.classList.remove('hidden');
      } else {
        bonusBreakdownEl.textContent = '승리해야 다음 단계로 진출할 수 있습니다.';
        bonusBreakdownEl.classList.remove('hidden');
      }
    }

    if (resultOverlay) {
      resultOverlay.classList.remove('hidden');
      btnResultAction.focus({preventScroll:true});
    }
  }

  function startRoundUI(action) {
    if (introActive || (game.phase === 'playing' && action !== 'start')) return;
    clearVictoryCeremony();
    cancelActiveInput();
    resetGameplayCamera();
    zoomControls.hidden = true;

    if (startOverlay) startOverlay.classList.add('hidden');
    if (resultOverlay) resultOverlay.classList.add('hidden');

    if (action === 'next') game.startNextRound();
    else if (action === 'retry') game.retryCurrentRound();
    else {
      game.startMatch();
      hasThrownOnce = false;
      controlTipEl.classList.remove('faded');
    }

    initCharacterVisuals();
    updateHUD();
    SoundFX.unlock();
    introActive = true;
    global.SnowbattleMatchup.play({
      round:game.round, maxRounds:game.maxRounds, teamSize:game.getStageConfig().teamSize,
      ally:getAllyDept(), enemy:getEnemyDept(game.round),
      onFight() {
        const ctx = SoundFX.ensureContext();
        if (!ctx) return;
        for (const [hz,delay] of [[190,0],[380,.07]]) {
          const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime+delay;
          osc.type = 'triangle';
          osc.frequency.value = hz;
          gain.gain.setValueAtTime(.08,t);
          gain.gain.exponentialRampToValueAtTime(.001,t+.20);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t); osc.stop(t+.21);
        }
      },
      onDone() {
        introActive = false;
        zoomControls.hidden = false;
        if (!document.hidden) SoundFX.startBgm();
      }
    });
  }

  if (btnStart) {
    btnStart.addEventListener('click', () => {
      startRoundUI('start');
    });
  }

  btnResultAction.addEventListener('click', () => startRoundUI(lastResultAction));
  btnChangeTeam.addEventListener('click', () => {
    clearVictoryCeremony();
    game.round = 1;
    game.score = 0;
    game.resetRound('ready');
    zoomControls.hidden = true;
    resetGameplayCamera();
    initCharacterVisuals();
    updateHUD();
    resultOverlay.classList.add('hidden');
    startOverlay.classList.remove('hidden');
    btnStart.focus({preventScroll:true});
  });

  // ---------------------------------------------------------------------------
  // 게임 이벤트 처리 (효과음, 파티클, 진동, 카메라 셰이크, 승리 세러머니)
  // ---------------------------------------------------------------------------
  function handleGameEvents(events) {
    if (!Array.isArray(events) || events.length === 0) return;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (!ev) continue;

      switch (ev.type) {
        case 'throw': {
          SoundFX.playThrow(ev.charge != null ? ev.charge : 0.4);
          break;
        }
        case 'hit_ground': {
          spawnSnowBurst(ev.x, ev.y, ev.z, 7, 3.2, false);
          SoundFX.playSnowBreak(true);
          break;
        }
        case 'hit_obstacle': {
          spawnSnowBurst(ev.x, ev.y, ev.z, 10, 3.8, false);
          SoundFX.playSnowBreak(false);
          break;
        }
        case 'snowman_break': {
          spawnSnowBurst(ev.x, ev.y, ev.z, 24, 5.6, false);
          SoundFX.playHeavyCollapse();
          triggerCameraShake(0.22, 0.22);
          break;
        }
        case 'char_hit': {
          spawnSnowBurst(ev.x, ev.y + 0.9, ev.z, 14, 4.6, false);
          spawnSnowBurst(ev.x, ev.y + 1.1, ev.z, 6, 3.5, true);
          SoundFX.playCharHit();
          if (ev.team === 'ally') {
            triggerCameraShake(0.24, 0.22);
            triggerAllyHitFeedback(false);
          } else {
            vibrateSafe(25);
          }
          break;
        }
        case 'char_ko': {
          const ch = game.getCharacter(ev.charId);
          const visual = charVisuals.get(ev.charId);
          if (ch && visual && looseGear && visual.scarf.visible) {
            visual.root.position.set(ch.x,ch.y,ch.z);
            visual.root.updateMatrixWorld(true);
            const part = (mesh,kind) => ({
              kind, position:mesh.getWorldPosition(new THREE.Vector3()),
              quaternion:mesh.getWorldQuaternion(new THREE.Quaternion()),color:mesh.material.color.getHex()
            });
            looseGear.spawn([part(visual.scarf,'scarf'),...visual.boots.map(boot=>part(boot,'shoe'))],
              {x:ch.hitRecoilDirX,z:ch.hitRecoilDirZ});
            visual.scarf.visible = false;
            visual.scarfTail.visible = false;
            visual.boots.forEach(boot=>{boot.visible=false;});
          }
          spawnSnowBurst(ev.x, ev.y + 0.9, ev.z, 22, 5.5, false);
          spawnSnowBurst(ev.x, ev.y + 1.1, ev.z, 10, 4.2, true);
          SoundFX.playHeavyCollapse();
          triggerCameraShake(0.32, 0.28);
          if (ev.team === 'ally') {
            triggerAllyHitFeedback(true);
          } else {
            vibrateSafe([30, 20, 40]);
          }
          break;
        }
        case 'charge_full':
          vibrateSafe(18);
          break;
        case 'match_end': {
          zoomControls.hidden = true;
          cancelActiveInput();
          SoundFX.bgmRunning = false;
          SoundFX.stopBgmLoop();
          const summary = ev;
          if (summary.result === 'victory') {
            startVictoryCeremony(summary);
          } else {
            showResultOverlay(summary);
          }
          break;
        }
        default:
          break;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 캐릭터 애니메이션 & 포물선 조준선 동기화
  // ---------------------------------------------------------------------------
  function syncCharacters(nowSec) {
    const selectedId = game.selectedAllyId;

    for (let i = 0; i < game.characters.length; i++) {
      const ch = game.characters[i];
      const v = charVisuals.get(ch.id);
      if (!v) continue;

      const isKo = ch.state === 'ko';
      v.scarf.visible = v.scarfTail.visible = !isKo || !looseGear;
      for (const boot of v.boots) boot.visible = !isKo || !looseGear;
      const isStunned = ch.state === 'stunned';
      const isCharging = ch.state === 'charging';
      const isSelected = ch.id === selectedId;
      const isCelebrating = ceremonyActive && ch.team === 'ally' && !isKo;

      v.root.position.set(ch.x, ch.y, ch.z);

      // 발밑 링 강조
      v.ring.visible = !isKo;
      if (!isKo) {
        if (isSelected) {
          v.ringMat.color.setHex(0xffe066);
          v.ringMat.opacity = 0.95;
          const pulse = 1.08 + Math.sin(nowSec * 9) * 0.08;
          v.ring.scale.setScalar(pulse);
        } else {
          v.ringMat.color.setHex(v.ringColor);
          v.ringMat.opacity = isStunned ? 0.35 : 0.72;
          v.ring.scale.setScalar(1.0);
        }
      }

      // 기본 자세 초기화
      v.bodyPivot.position.set(0, 0, 0);
      v.bodyPivot.rotation.set(0, ch.facing != null ? ch.facing : (ch.team === 'ally' ? -Math.PI * 0.75 : Math.PI * 0.25), 0);
      v.leftLeg.rotation.x = 0;
      v.rightLeg.rotation.x = 0;
      v.leftArmPivot.rotation.set(0, 0, 0);
      v.rightArmPivot.rotation.set(0, 0, 0);
      v.handBall.visible = false;
      v.stunSnow.visible = isStunned;

      if (isKo) {
        const fall = 1 - (1-ch.koProgress)**3;
        v.bodyPivot.rotation.x = -Math.PI * 0.48 * fall;
        v.bodyPivot.position.y = 0.22 * fall;
      } else if (isCelebrating) {
        // 승리 세러머니 점프 & 만세
        const phase = nowSec * 8.5 + v.charIndex * 1.1;
        const hop = Math.abs(Math.sin(phase)) * 0.55;
        v.bodyPivot.position.y = hop;
        v.leftArmPivot.rotation.x = -2.65;
        v.rightArmPivot.rotation.x = -2.65;
        v.leftArmPivot.rotation.z = -0.25;
        v.rightArmPivot.rotation.z = 0.25;
      } else if (isStunned) {
        v.bodyPivot.rotation.z = Math.sin(nowSec * 28 + v.charIndex) * 0.14;
        v.bodyPivot.rotation.x = -0.22 * ch.hitRecoil;
      } else {
        // 이동 보행 애니메이션
        const speed = Math.hypot(ch.vx || 0, ch.vz || 0);
        if (speed > 0.25) {
          const walk = Math.sin(nowSec * 14 + v.charIndex);
          v.leftLeg.rotation.x = walk * 0.55;
          v.rightLeg.rotation.x = -walk * 0.55;
          v.leftArmPivot.rotation.x = -walk * 0.4;
          v.rightArmPivot.rotation.x = walk * 0.4;
          v.bodyPivot.position.y = Math.abs(walk) * 0.08;
        }

        // 차징(투구 준비) 애니메이션
        if (isCharging) {
          const ratio = Math.max(0, Math.min(1, ch.chargeRatio != null ? ch.chargeRatio : 0));
          v.rightArmPivot.rotation.x = -1.65 - ratio * 0.95;
          v.leftArmPivot.rotation.x = -0.55 - ratio * 0.25;
          v.bodyPivot.rotation.x = -0.08 - ratio * 0.14;
          v.handBall.visible = true;
          v.handBall.scale.setScalar(0.85 + ratio * 0.45);
        }

        // 투구 팔로우 스루 애니메이션
        if (ch.throwAnimTimer > 0) {
          const dur = CONFIG.THROW_ANIM_DURATION || 0.18;
          const t = 1 - Math.max(0, Math.min(1, ch.throwAnimTimer / dur));
          v.rightArmPivot.rotation.x = -2.2 + t * 3.1;
          v.bodyPivot.rotation.x = 0.18 * (1 - t);
        }

        // 피격 반동(Recoil) 애니메이션
        if (ch.hitRecoil > 0) {
          const recoil = Math.sin(nowSec * 45) * 0.18;
          v.bodyPivot.rotation.x -= 0.22;
          v.bodyPivot.rotation.z += recoil;
        }
      }

      // 머리 위 체력 도트
      v.hpGroup.visible = !isKo;
      if (!isKo) {
        v.hpGroup.lookAt(camera.position);
        for (let h = 0; h < v.hpDots.length; h++) {
          const aliveDot = h < ch.hp;
          v.hpDots[h].material.color.setHex(aliveDot ? v.teamColor : 0x7a8fa3);
          v.hpDots[h].scale.setScalar(aliveDot ? 1.0 : 0.48);
        }
      }

      // 승리 말풍선
      if (v.cheerBubble) {
        v.cheerBubble.visible = isCelebrating;
        if (isCelebrating) {
          v.cheerBubble.position.y = 3.0 + Math.abs(Math.sin(nowSec * 8.5 + v.charIndex * 1.1)) * 0.45;
        }
      }
    }
  }

  function syncAimIndicator(nowSec) {
    const preview = game.getSelectedTrajectory();

    if (!preview || !Array.isArray(preview.points) || preview.points.length === 0) {
      for (let i = 0; i < arcDots.length; i++) {
        arcDots[i].visible = false;
      }
      landingMarker.visible = false;
      return;
    }

    const pts = preview.points;
    const isBlocked = preview.hitObstacle;
    const dotMat = isBlocked ? arcBlockedMat : arcClearMat;

    for (let i = 0; i < arcDots.length; i++) {
      const dot = arcDots[i];
      const idx = Math.floor((i / Math.max(1, arcDots.length - 1)) * (pts.length - 1));
      const p = pts[idx];
      if (p) {
        dot.visible = true;
        dot.material = dotMat;
        dot.position.set(p.x, p.y, p.z);
        const s = 0.72 + 0.35 * Math.sin((i / arcDots.length) * Math.PI);
        dot.scale.setScalar(s);
      } else {
        dot.visible = false;
      }
    }

    const endPt = preview.landing || pts[pts.length - 1];
    if (endPt) {
      const gy = getGroundY(endPt.x, endPt.z);
      landingMarker.visible = true;
      landingMarker.position.set(endPt.x, Math.max(endPt.y, gy) + 0.06, endPt.z);
      outerRingMat.color.setHex(isBlocked ? 0xf59e0b : 0xff4242);
      const pulse = 0.94 + Math.sin(nowSec * 10) * 0.08;
      outerRing.scale.setScalar(pulse);
    } else {
      landingMarker.visible = false;
    }
  }

  // ---------------------------------------------------------------------------
  // 메인 애니메이션 루프
  // ---------------------------------------------------------------------------
  let lastFrameTime = performance.now();
  let hudAccum = 0;

  updateHUD();

  function animate(nowMs) {
    requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameTime) / 1000));
    lastFrameTime = nowMs;
    const nowSec = nowMs * 0.001;
    if (document.hidden || !errorOverlay.classList.contains('hidden')) return;

    applyPendingPinch();
    if (!introActive) game.update(dt);
    handleGameEvents(game.consumeEvents());

    syncCharacters(nowSec);
    syncSnowmen(nowSec);
    syncSnowballs();
    syncAimIndicator(nowSec);

    updateParticles(dt);
    updateSnowTrails(dt);
    updateConfetti(dt);
    looseGear?.update(dt);
    updateSnowflakes(dt, nowSec);

    let jitter = 0;
    if (shakeTimer > 0 && !pinch && !endingBlend) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      jitter = 2 * shakeIntensity * (shakeDuration > 0 ? shakeTimer / shakeDuration : 0);
    }
    if (endingBlend > 0) {
      const seconds = Math.max(0, (nowMs - endingStartedAt) / 1000);
      endingBlend = REDUCED_MOTION ? 1 : Math.max(.001, Math.min(1, seconds / .85));
      championBanner.cloth.scale.y = REDUCED_MOTION ? 1 : Math.min(1, .04 + Math.max(0, seconds - .27) * 1.25);
    }
    applyCameraPose(jitter);

    hudAccum += dt;
    if (hudAccum >= 0.1) {
      hudAccum = 0;
      updateHUD();
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})(window);