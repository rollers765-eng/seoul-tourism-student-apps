(function (global) {
  'use strict';

  const btnChangeTeam = document.getElementById('btn-change-team');
  const BEST_SCORE_KEY = 'snowbattle_seogwang_best_score_v1';
  const DEPT_KEY = 'snowbattle_department_v1';

  const DEPARTMENTS = [
    { id: 'cafe', name: '카페경영과', icon: '☕' },
    { id: 'tourism', name: '관광서비스과', icon: '✈️' },
    { id: 'culinary', name: '외식조리과', icon: '🍳' }
  ];

  let selectedDeptId = 'cafe';
  let selectedGrade = 1, selectedMode = 'solo';
  let tournament = null, storyResult = null, activeStoryEnemy = null;
  // 진행 중인 토너먼트와 우승 기록은 이 기기에만 남긴다.
  const BRACKET_KEY='snowbattle_tournament_v1', TROPHY_KEY='snowbattle_trophies_v1';
  let resumedScore=null;
  function readSaved(key) {
    try { return JSON.parse(localStorage.getItem(key)||'null'); } catch (_) { return null; }
  }
  function writeSaved(key,value) {
    try { if(value===null) localStorage.removeItem(key); else localStorage.setItem(key,JSON.stringify(value)); } catch (_) {}
  }
  function saveStoryProgress(result) {
    if(result.status==='champion') {
      const old=readSaved(TROPHY_KEY);
      writeSaved(TROPHY_KEY,{count:(Number.isSafeInteger(old?.count)?old.count:0)+1,team:getAllyDept().label,date:new Date().toISOString()});
    }
    writeSaved(BRACKET_KEY,tournament.current ? {bracket:tournament.toJSON(),score:game.score,allyWins:game.allyWins,enemyWins:game.enemyWins} : null);
  }
  function trophyText() {
    const saved=readSaved(TROPHY_KEY);
    if(!Number.isSafeInteger(saved?.count)||saved.count<1) return '토너먼트 우승 · 아직 없어요. 첫 우승에 도전해 보세요!';
    const d=new Date(saved.date);
    const when=Number.isNaN(d.getTime())?'':` (${d.getMonth()+1}월 ${d.getDate()}일)`;
    return `🏆 이 기기 토너먼트 우승 ${saved.count}번 · 최근 ${String(saved.team||'').slice(0,20)}${when}`;
  }
  const TEAM_PREFS = 'snowbattle_team_preferences_v1';
  try {
    const stored = localStorage.getItem(DEPT_KEY);
    if (DEPARTMENTS.some(d=>d.id===stored)) selectedDeptId = stored;
    const prefs=JSON.parse(localStorage.getItem(TEAM_PREFS)||'{}');
    if ([1,2,3].includes(prefs.grade)) selectedGrade=prefs.grade;
    if (prefs.mode==='story') selectedMode=prefs.mode;
  } catch (_) {}

  function teamFor(dept, grade) {
    return global.SnowbattleTournament.TEAMS.find(t=>t.id===dept.id&&t.grade===grade);
  }
  function getAllyDept() {
    return teamFor(DEPARTMENTS.find(d => d.id === selectedDeptId) || DEPARTMENTS[0],selectedGrade);
  }

  function getEnemyDept(round) {
    if (activeStoryEnemy) return activeStoryEnemy;
    const others = DEPARTMENTS.filter(d => d.id !== selectedDeptId);
    return teamFor(round % 2 === 1 ? others[0] : others[1], Math.min(3,Math.ceil(round/2)));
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
  const startBest = document.getElementById('start-best-score');
  const settingsPanel = document.getElementById('audio-settings-panel');
  const aimStatus = document.getElementById('aim-status');
  const aimReading = document.getElementById('aim-reading');
  const aimGauge = document.getElementById('aim-gauge');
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
    document.getElementById('snow-help').classList.add('hidden');
    for (const id of ['snow-practice','snow-help-open','ally-picker','throw-skill']) document.getElementById(id).hidden=true;
    hudMetaEl.textContent = '3D 오류';
  }

  if (typeof global.THREE === 'undefined') {
    showInitError('게임 파일을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
    return;
  }

  if (!global.SnowbattleRules) {
    showInitError('게임 파일을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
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

  function showPersonalBest(value = loadBestScore()) {
    startBest.textContent = value ? `이 기기 최고 기록 · ${value.toLocaleString()}점` : '이 기기 최고 기록 · 아직 없어요. 첫 기록에 도전해 보세요!';
  }
  showPersonalBest();
  refreshEntry();
  for(const el of document.querySelectorAll('[data-grade],[data-mode]')) el.addEventListener('click',()=>{
    if(el.dataset.grade) selectedGrade=Number(el.dataset.grade);
    if(el.dataset.mode) selectedMode=el.dataset.mode;
    try {localStorage.setItem(TEAM_PREFS,JSON.stringify({grade:selectedGrade,mode:selectedMode}));} catch (_) {}
    refreshEntry();updateHUD();
  });
  // 학과 선택 버튼 이벤트
  if (deptGridEl) {
    const deptButtons = deptGridEl.querySelectorAll('.dept-btn');
    function refreshDeptButtons() {
      deptButtons.forEach(b => {
        const isSel = b.dataset.dept === selectedDeptId;
        b.classList.toggle('selected', isSel);
        b.setAttribute('aria-pressed', String(isSel));
        const check = b.querySelector('.dept-check');
        if (check) check.textContent = isSel ? '선택됨' : '선택';
      });
    }
    refreshDeptButtons();
    deptButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        selectedDeptId = btn.dataset.dept;
        try { localStorage.setItem(DEPT_KEY,selectedDeptId); } catch (_) {}
        refreshDeptButtons();
        updateHUD();
      });
    });
  }

  // 단계별 오리지널 배경음악과 효과음, 별도 버스 믹서는 audio.js에서 제공합니다.
  const SoundFX = global.SnowbattleAudio || {
    bgmRunning: false, unlock() {}, prepareStage() {}, startBgm() {}, stopBgmLoop() {},
    playThrow() {}, playSnowBreak() {}, playCharHit() {}, playCharacterKo() {}, playHeavyCollapse() {},
    startIntroCountdown() {}, cancelIntroCountdown() {}, playFightCue() {},
    playPersonalBestFanfare() {}, playAimResultTone() {}, playVictoryFanfare() {}
  };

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
    showInitError('Safari나 Chrome에서 직접 열어 보세요. PC에서는 브라우저 설정에서 그래픽 가속을 켠 뒤 다시 시도할 수 있어요.');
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
  const awardLook = new THREE.Vector3();
  const endingCamera = new THREE.Vector3();
  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let viewZoom = 1;
  let introActive = false;
  let endingBlend = 0;
  let endingStartedAt = 0;
  let championBanner = null;
  const zoomControls = document.getElementById('zoom-controls');
  const skillButton = document.getElementById('throw-skill');
  const zoomReset = document.getElementById('zoom-reset');

  function applyCameraPose(jitter = 0) {
    camera.position.copy(currentBaseCamPos).add(cameraPan);
    cameraTarget.copy(CAM_LOOK_AT).add(cameraPan);
    if (endingBlend > 0) {
      const ease = endingBlend * endingBlend * (3 - 2 * endingBlend);
      camera.position.lerp(endingCamera, ease);
      cameraTarget.lerp(game.storyStage ? awardLook : endingTarget, ease);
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
  // 마우스로 누른 버튼에 초점이 남으면 방향키·스페이스가 버튼으로 가 버린다. 누른 뒤 게임으로 돌려준다.
  for (const button of document.querySelectorAll('#zoom-controls button, #btn-mute')) button.addEventListener('click', e => { if (e.detail) button.blur(); });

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

    group.name = 'winter-campus-photo-landmarks';
    const palette = {
      brick: 0xa35b4d, chimney: 0x884b41, mortar: 0xc18472,
      sandstone: 0xd8ba91, concrete: 0xb1b7c0, snow: 0xecf4ff,
      frame: 0x485768, glass: 0x78a7c9, darkGlass: 0x364c62,
      shadow: 0x555661, steel: 0xc1c7cf, pine: 0x4a6951,
      hazard: 0xdec054, asphalt: 0x626471
    };
    const materials = {};
    function box(w, h, d, bx, by, bz, type, solid = false) {
      const mat = materials[type] ||= new THREE.MeshLambertMaterial({ color: palette[type] });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
      mesh.position.set(bx,by,bz);
      mesh.castShadow = mesh.receiveShadow = solid;
      group.add(mesh);
      return mesh;
    }
    function plaque(name, w, h, bx, by, bz, draw) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = Math.round(512 * h / w);
      draw(c.getContext('2d'), c.width, c.height);
      const map = new THREE.CanvasTexture(c);
      map.encoding = THREE.sRGBEncoding;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshBasicMaterial({map}));
      mesh.name = name;
      mesh.position.set(bx,by,bz);
      group.add(mesh);
    }
    function lettering(ctx, txt, x, y, size, ink, width) {
      ctx.font = '800 ' + size + 'px "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt,x,y,width);
    }

    // Photo cues: long strips of brick and windows, with the offset clock bay.
    box(10.6,6.15,4.45,0,3.075,0,'brick',true);
    box(10.85,.22,4.64,0,6.23,0,'concrete',true);
    box(10.83,.15,4.57,0,6.41,0,'snow');
    box(1.9,1.31,1.31,2.81,6.38,1.55,'chimney',true);
    box(2,.14,1.42,2.81,7.107,1.55,'snow');
    for (let row=1; row<19; row++) {
      box(10.6,.017,.046,0,.31*row,2.236,'mortar');
    }
    const bays = [-4.14,-2.40,-.66,1.08,2.82,4.56];
    const entrance = bays[4];
    for (let i=0;i<bays.length;i++) {
      const wx=bays[i];
      box(.14,5.97,.13,wx-.83,3.13,2.266,'chimney');
      for(let f=0;f<3;f++){
        if (f===0 && i===4) continue;
        const y=.87+1.79*f;
        box(1.45,.79,.105,wx,y,2.257,'frame');
        box(1.27,.63,.083,wx,y,2.323,((i+f)%4===0)?'darkGlass':'glass');
        box(.036,.63,.029,wx-.31,y,2.372,'steel');
        box(.036,.63,.029,wx+.32,y,2.372,'steel');
        box(1.46,.075,.14,wx,y+.48,2.308,'sandstone');
        box(1.44,.058,.16,wx,y-.39,2.314,'concrete');
      }
    }
    box(1.34,.38,.10,entrance,6.62,2.236,'darkGlass');
    box(.048,.38,.02,entrance,6.62,2.295,'steel');
    box(1.65,1.48,.13,entrance,.81,2.26,'frame');
    box(1.36,1.23,.08,entrance,.83,2.347,'darkGlass');
    box(.049,1.21,.035,entrance,.84,2.397,'steel');
    box(2.27,.18,.96,entrance,1.67,2.58,'sandstone',true);
    box(2.31,.09,.94,entrance,1.81,2.58,'snow');
    for(let i=-1;i<=1;i++){
      box(.035,.91,.035,entrance+.34*i,7.56,1.55,'steel');
    }
    box(.25,.16,.025,entrance+.12,7.81,1.55,'snow');

    plaque('campus-blue-clock',.76,.76,entrance,5.29,2.321,(c,w,h)=>{
      const center=w/2;
      c.fillStyle='#41698f'; c.fillRect(0,0,w,h);
      c.fillStyle='#d7eaff';c.beginPath();c.arc(center,center,w*.43,0,2*Math.PI);c.fill();
      c.strokeStyle='#335775';c.lineWidth=9;c.lineCap='round';
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;c.beginPath();
        c.moveTo(center+Math.sin(a)*w*.345,center+Math.cos(a)*w*.345);
        c.lineTo(center+Math.sin(a)*w*.39,center+Math.cos(a)*w*.39);c.stroke();
      }
      c.lineWidth=14;c.beginPath();c.moveTo(w*.432,w*.57);c.lineTo(center,center);c.lineTo(w*.695,w*.31);c.stroke();
    });

    // Low pine planter along the brick elevation; snow collects on the ledges.
    box(6.43,.37,.75,-1.51,.172,3.05,'chimney',true);
    box(6.48,.082,.78,-1.51,.391,3.05,'snow');
    for(let j=0;j<6;j++){
      const bx=-4.25+j*1.04, top=.77+(j%3)*.09;
      box(.11,.32,.13,bx,.50,3.03,'chimney');
      box(.72,.37,.55,bx,top,3.03,'pine',true);
      box(.46,.21,.42,bx+.06,top+.18,3.05,'pine');
      box(.49,.077,.44,bx+.07,top+.31,3.05,'snow');
    }

    // Side classroom wing: outdoor stairs, silver rails and an open ground floor.
    box(3.85,4.33,3.11,6.52,4.39,.25,'brick',true);
    box(3.98,.19,3.27,6.52,6.63,.25,'concrete',true);
    box(3.98,.105,3.24,6.52,6.78,.25,'snow');
    box(3.76,.24,2.08,6.52,2.17,1.24,'concrete',true);
    box(3.35,1.79,.10,6.55,.99,1.01,'shadow');
    box(3.94,.09,2.1,6.52,.073,1.14,'asphalt');
    for(let i=0;i<3;i++){
      const px=5.12+i*1.39;
      box(.24,2.01,.3,px,1.09,2.06,'concrete',true);
      box(.247,.55,.307,px,.36,2.06,'shadow');
      const warning=box(.057,.44,.013,px,.37,2.223,'hazard');
      warning.rotation.z=-.30;
    }
    for(let i=0;i<7;i++){
      const px=5.4+i*.46, hy=.31+i*.26;
      box(.48,hy,.63,px,hy*.5,2.60,'concrete',true);
      box(.45,.042,.61,px,hy+.021,2.6,'snow');
      box(.029,.46,.029,px,hy+.23,2.87,'steel');
    }
    const handrail=box(3.27,.053,.049,6.76,1.55,2.87,'steel');
    handrail.rotation.z=Math.atan2(.26,.46);
    for(let f=0;f<2;f++)for(let i=0;i<3;i++){
      const wx=5.37+1.10*i, wy=3.12+1.51*f;
      box(.96,.68,.086,wx,wy,1.83,'frame');
      box(.83,.57,.065,wx,wy,1.885,'glass');
      box(.027,.57,.029,wx,wy,1.928,'steel');
    }
    plaque('campus-led-sign',2.56,.62,6.65,4.02,1.973,(c,w,h)=>{
      c.fillStyle='#283342';c.fillRect(0,0,w,h);
      c.strokeStyle='#8493a0';c.lineWidth=10;c.strokeRect(0,0,w,h);
      lettering(c,'서울관광고등학교',w/2,h*.44,49,'#b9e8ff',w*.91);
      lettering(c,'SEOUL TOURISM HIGH SCHOOL',w/2,h*.77,20,'#f5f8ff',w*.90);
    });
    plaque('campus-guide-map',.69,1.00,5.65,1.2,1.115,(c,w,h)=>{
      c.fillStyle='#f6f2e8';c.fillRect(0,0,w,h);
      lettering(c,'학교 안내',w/2,h*.12,72,'#324857',w*.87);
      const spots=['후문','믿음관','체육관','사랑관','정문'];
      spots.forEach((t,i)=>{
        c.fillStyle=i%2?'#b8d3aa':'#d9e5dd';c.fillRect(w*.12,h*(.23+.128*i),w*.76,h*.1);
        lettering(c,t,w/2,h*(.28+.128*i),49,'#344754',w*.84);
      });
    });

    const signSprite = createSignSprite('서울관광고등학교', '#633d3e', '#fff6e6');
    signSprite.name='campus-name-billboard';
    signSprite.position.set(-1.78, 7.5, 1.66);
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
    c.fillText(dept.label + ' 우승', 512, 155, 910);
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

  // Landmarks outside the playable boundary: no movement or projectile blockers.
  function buildSportsAnnex() {
    const concrete = 0xbfc2c5, snow = 0xf2f8ff, steel = 0x667b88;
    const materials = new Map();
    function box(parent, w, h, d, x, y, z, color, solid = false) {
      if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({color}));
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), materials.get(color));
      mesh.position.set(x,y,z);
      mesh.castShadow = solid;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function texture(w, h, draw) {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      draw(canvas.getContext('2d'), w, h);
      const map = new THREE.CanvasTexture(canvas);
      map.encoding = THREE.sRGBEncoding;
      map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return map;
    }

    const court = new THREE.Group();
    court.name = 'blue-basketball-half-court';
    court.position.set(.15, getGroundY(.15,-12.78), -12.78);
    scene.add(court);
    box(court,6.46,.27,4.28,0,.018,0,concrete,true);
    const courtMap = texture(768,512,(ctx,w,h)=>{
      ctx.scale(w/768,h/512);
      ctx.fillStyle = '#2876ad'; ctx.fillRect(0,0,768,512);
      ctx.fillStyle = '#3694cb'; ctx.fillRect(19,17,730,476);
      ctx.fillStyle = '#216697'; ctx.fillRect(283,20,202,219);
      ctx.strokeStyle = '#f5fbff'; ctx.lineWidth = 5;
      ctx.strokeRect(22,21,724,469);
      ctx.strokeRect(283,21,202,218);
      ctx.beginPath(); ctx.moveTo(122,21); ctx.lineTo(122,65);
      ctx.bezierCurveTo(122,432,646,432,646,65); ctx.lineTo(646,21); ctx.stroke();
      ctx.beginPath(); ctx.arc(384,239,101,0,Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(384,490,75,Math.PI,Math.PI*2); ctx.stroke();
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.32,4.18), new THREE.MeshLambertMaterial({map:courtMap}));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = .157;
    floor.receiveShadow = true;
    court.add(floor);
    for (const [x,z,w,d] of [[-2.81,-2.04,1.12,.19],[2.71,-2.03,.86,.17],[-3.11,1.51,.32,1.20],[2.87,2.04,.61,.20]]) {
      box(court,w,.06,d,x,.17,z,snow);
    }
    box(court,.38,.16,.38,0,.235,-2.02,concrete);
    box(court,.075,1.40,.075,0,.91,-2.02,steel,true);
    box(court,.075,.085,.34,0,1.60,-1.87,steel);
    box(court,.65,.38,.055,0,1.57,-1.70,steel);
    box(court,.59,.32,.024,0,1.57,-1.661,0xe8f5ff);
    box(court,.19,.13,.014,0,1.54,-1.643,0x8fbbcf);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.124,.017,6,16),
      new THREE.MeshLambertMaterial({color:0xe58239}));
    rim.rotation.x = -Math.PI/2;
    rim.position.set(0,1.44,-1.50);
    court.add(rim);
    const netPoints = [];
    for (let i=0;i<10;i++) {
      const a=i*Math.PI/5,b=(i+.5)*Math.PI/5,d=(i-.5)*Math.PI/5;
      for (const bottom of [b,d]) netPoints.push(
        .121*Math.cos(a),0,.121*Math.sin(a),
        .072*Math.cos(bottom),-.19,.072*Math.sin(bottom));
    }
    const netGeometry = new THREE.BufferGeometry();
    netGeometry.setAttribute('position', new THREE.Float32BufferAttribute(netPoints,3));
    const net = new THREE.LineSegments(netGeometry, new THREE.LineBasicMaterial({color:0xf3f8ff}));
    net.position.copy(rim.position);
    court.add(net);

    const gym = new THREE.Group();
    gym.name = 'irueojim-gym-pilotis';
    gym.position.set(12.1,getGroundY(12.1,-8.75),-8.75);
    gym.rotation.y = -Math.PI/4;
    scene.add(gym);
    const brick = 0xa25d51, warmBrick = 0xbe7866, mortar = 0xc49180;
    const base = .12, soffit = 1.25;
    box(gym,9.7,.66,4.8,0,base-.33,0,0x9da4ae);
    box(gym,9.64,.06,4.75,0,base+.034,0,0x9ca4ac);
    // The ground floor stays open: just concrete columns and a recessed stair core.
    for (const x of [-4.25,-2.05,.20,2.45,4.25]) for (const z of [-1.92,1.84]) {
      box(gym,.34,1.36,.34,x,.58,z,concrete,true);
      if (z>0) {
        box(gym,.35,.28,.35,x,base+.15,z,0x4d5660);
        for (const dx of [-.095,.018,.132]) box(gym,.048,.22,.022,x+dx,base+.16,z+.184,0xe0af48);
      }
    }
    box(gym,1.20,1.13,1.14,-4.13,.70,-.90,brick);
    box(gym,9.70,.19,4.82,0,soffit,0,concrete,true);
    box(gym,9.46,2.27,4.57,0,2.48,0,brick,true);
    const front = 2.293;
    for (const y of [1.60,2.34,3.09,3.49]) box(gym,9.42,.032,.035,0,y,front,mortar);
    for (const x of [-4.56,-2.78,-.96,.96,2.78,4.56]) box(gym,.12,2.22,.10,x,2.50,front,warmBrick);
    for (const y of [2.02,2.78]) for (const x of [-3.65,-1.88,0,1.88,3.65]) {
      box(gym,1.33,.44,.05,x,y,front+.024,steel);
      box(gym,1.22,.34,.024,x,y,front+.058,0x83a9c8);
      box(gym,.038,.34,.022,x,y,front+.079,0xd4e0eb);
      box(gym,1.43,.065,.17,x,y-.24,front+.025,concrete);
    }
    for (const z of [-1.55,-.48,.59,1.66]) {
      box(gym,.055,.49,.77,4.745,2.77,z,steel);
      box(gym,.027,.38,.66,4.784,2.77,z,0x8eafc6);
    }
    box(gym,9.90,.19,4.97,0,3.69,0,steel,true);
    box(gym,9.78,.15,4.88,0,3.84,0,snow);
    box(gym,1.42,.22,1.02,2.98,4.00,-.89,steel);
    box(gym,1.50,.08,1.10,2.98,4.15,-.89,snow);
    // Exterior stair and rail, tucked into the visible façade.
    for (let i=0;i<9;i++) {
      const y=base+(i+1)*.123, x=4.28-i*.29;
      box(gym,.32,y,.57,x,y/2,2.58,concrete,true);
      if (i%2===0) box(gym,.036,.44,.036,x,y+.20,2.86,steel);
    }
    const rail = box(gym,2.65,.041,.048,3.11,.12+.123*5+.42,2.86,steel);
    rail.rotation.z = -Math.atan(.123/.29);
    const signMap = texture(512,112,(ctx,w,h)=>{
      ctx.fillStyle='#374958'; ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#7399b1'; ctx.fillRect(0,0,w,8);
      ctx.font='bold 61px "Noto Sans KR","Apple SD Gothic Neo",sans-serif';
      ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#fff8ee';
      ctx.fillText('이루어짐 체육관',w/2,61,w-30);
    });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3.23,.71),
      new THREE.MeshBasicMaterial({map:signMap}));
    plaque.name = 'irueojim-gym-sign';
    plaque.position.set(0,2.43,front+.108);
    gym.add(plaque);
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
    buildSportsAnnex();
    const rearGate = {x:-13.55,z:-6.70,yaw:Math.PI*3/4};
    buildRearGatePath(rearGate);
    buildGatePillars(rearGate);
    buildCampusBench(-10.85,3.3);
    buildCampusBench(-3.65,10.95);

    buildTerraceFlowerbed(-14.4, -.95, Math.PI / 4);
    buildTerraceFlowerbed(4.0, -16.5, Math.PI / 4);
    buildTerraceFlowerbed(14.9, -1.6, Math.PI / 4);

    buildStreetLamp(-9.6, -5.8);
    buildStreetLamp(-5.6, -9.8);
    buildStreetLamp(6.0, 9.6);
    buildStreetLamp(9.8, 5.6);

    buildPineTree(-16.6, -8.8, 1.15);
    buildPineTree(-12.8, 3.6, 1.05);
    buildPineTree(-5.8, -13.0, 1.12);
    buildPineTree(5.0, -14.4, 0.98);
    buildPineTree(16.1, -3.6, 1.06);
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

  function buildRearGatePath({x,z,yaw}) {
    const points=[];
    function segment(a,b,width) {
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      const offX=-dz*width/(2*len),offZ=dx*width/(2*len);
      const corners=[[a[0]+offX,a[1]+offZ],[b[0]+offX,b[1]+offZ],[b[0]-offX,b[1]-offZ],[a[0]-offX,a[1]-offZ]];
      for(const i of [0,1,2,0,2,3]){
        const [px,pz]=corners[i];
        points.push(px,getGroundY(px,pz)+.026,pz);
      }
    }
    const traverse = t => [x+t*Math.sin(yaw),z+t*Math.cos(yaw)];
    const inner=traverse(2.1);
    segment(traverse(-3.85),inner,2.20);
    segment(inner,[-10.62,-9.15],2.20);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.computeVertexNormals();
    const path=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:0xb1bec9,side:THREE.DoubleSide}));
    path.name='rear-gate-walkway';
    path.receiveShadow=true;scene.add(path);
  }

  function buildCampusBench(x,z) {
    const g=new THREE.Group();
    g.position.set(x,getGroundY(x,z),z);g.rotation.y=-Math.PI/4;
    g.name='wooden-campus-bench';
    const material=(color)=>new THREE.MeshLambertMaterial({color});
    const iron=material(0x495867), wood=material(0xb17a4d), edge=material(0x8d593a);
    function piece(w,h,d,px,py,pz,mat){
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      mesh.position.set(px,py,pz);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);
    }
    for(const sx of [-.72,.72]){
      piece(.085,.47,.089,sx,.22,.20,iron);piece(.085,.91,.089,sx,.45,-.23,iron);
      piece(.14,.067,.59,sx,.38,0,iron);
    }
    for(const pz of [-.19,0,.19]) piece(1.94,.09,.16,0,.45,pz,wood);
    for(const py of [.63,.79]) piece(1.94,.125,.09,0,py,-.21,edge);
    scene.add(g);
  }

  function buildGatePillars({x,z,yaw}) {
    const group = new THREE.Group();
    const ground = getGroundY(x,z);
    group.name = 'school-rear-gate';
    group.position.set(x,ground,z);
    group.rotation.y = yaw;
    const brick = new THREE.MeshLambertMaterial({color:0xb05644});
    const snow = new THREE.MeshLambertMaterial({color:0xdbe6f0});
    const sign = new THREE.MeshLambertMaterial({color:0x264366});
    for (const offset of [-1.72,1.72]) {
      const y = getGroundY(x+offset*Math.cos(yaw),z-offset*Math.sin(yaw))-ground;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.15,2.9,1.15),brick);
      pillar.position.set(offset,y+1.45,0);
      pillar.castShadow=pillar.receiveShadow=true;
      group.add(pillar);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.32,.34,1.32),snow);
      cap.position.set(offset,y+3.05,0);
      cap.castShadow=true;
      group.add(cap);
      if(offset>0){
        const plaque=new THREE.Mesh(new THREE.BoxGeometry(1.06,.52,.14),sign);
        plaque.position.set(offset,y+1.9,-.58);
        group.add(plaque);
      }
    }
    const marker=createSignSprite('후문','#633d3e','#fff6e6');
    marker.scale.multiplyScalar(.51);
    marker.position.set(0,3.42,0);
    group.add(marker);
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

  function playerNumber(ch) {
    if(ch.team!=='ally'||!/^ally-[12]$/.test(ch.id)) return null;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#19334e';ctx.strokeStyle='#fff';ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(32,32,27,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.font='900 41px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';
    ctx.fillText(ch.id.slice(-1),32,34);
    const tex=new THREE.CanvasTexture(canvas);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,depthWrite:false}));
    sprite.position.set(0,2.87,0);sprite.scale.set(.66,.66,1);sprite.renderOrder=15;sprite.visible=false;
    return sprite;
  }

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
    const numberBadge=playerNumber(ch);
    if(numberBadge) root.add(numberBadge);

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

    const earmuffs = looseGear?.makeEarmuffs(teamColor);
    if (earmuffs) {
      earmuffs.position.set(0, 1.55, -0.025);
      bodyPivot.add(earmuffs);
    }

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
      cheerBubble = createSpeechBubbleSprite(['이겼다!','해냈다!','우승이다!','최고야!','만세!'][charIndex % 5]);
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
      numberBadge,
      scarf,
      scarfTail,
      earmuffs,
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
  const arcHitMat = new THREE.MeshBasicMaterial({ color: 0x30ad67 });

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
  const groundOrigin = getGroundY(0,0);
  const gradeNormal = new THREE.Vector3(groundOrigin-getGroundY(1,0),1,groundOrigin-getGroundY(0,1)).normalize();
  const slopePlane = new THREE.Plane().setFromNormalAndCoplanarPoint(gradeNormal,new THREE.Vector3(0,groundOrigin,0));
  const projVec = new THREE.Vector3();

  let activePointerId = null;
  let dragOffsetX = 0;
  let dragOffsetZ = 0;
  let hasThrownOnce = false;
  // 패배 카피 분기용 계측 (문구 전용 — 판정·물리·점수에는 쓰지 않음)
  let copyPlayerThrows = 0;
  let copyAllyHitsTaken = 0;
  let copyEnemyHitsTaken = 0;
  let copyManualAllyHits = 0;
  function resetCopyStats() {
    copyPlayerThrows = 0;
    copyAllyHitsTaken = 0;
    copyEnemyHitsTaken = 0;
    copyManualAllyHits = 0;
  }
  function countCopyHit(ev) {
    if (ev.team === 'ally') {
      copyAllyHitsTaken++;
      if (ev.charId === 'ally-1' || ev.charId === 'ally-2') copyManualAllyHits++;
    } else if (ev.team === 'enemy') {
      copyEnemyHitsTaken++;
    }
  }
  let activeAllyId = 'ally-1';
  let practiceSession = null;
  let practiceSeen = false;
  try { practiceSeen = localStorage.getItem('sb-practice-v1') === '1'; } catch (_) {}
  const practicePanel=document.getElementById('snow-practice');
  const practiceStep=document.getElementById('snow-practice-step');
  const practiceText=document.getElementById('snow-practice-text');
  const practiceNext=document.getElementById('snow-practice-next');
  const helpPanel=document.getElementById('snow-help');
  const helpButton=document.getElementById('snow-help-open');
  const helpClose=document.getElementById('snow-help-close');
  const allyPicker=document.getElementById('ally-picker');
  const allyButtons=[...allyPicker.querySelectorAll('button')];
  const helpTitle=document.getElementById('snow-help-title');
  const helpOpen=()=>!helpPanel.classList.contains('hidden');

  function practiceMessage(step, message) {
    practiceStep.textContent=step;
    practiceText.textContent=message;
  }

  function updatePractice() {
    const session=practiceSession;
    if(!session || session.step!==0) return;
    const ch=game.characters[0];
    if(Math.hypot(ch.x-session.x,ch.z-session.z)<.62) return;
    session.step=1;
    practiceMessage('2/3 · 가까이 던지기','초록 점선은 앞쪽으로만 나가요. 가볍게 눌렀다 떼서 가까이에 던져 보세요.');
  }

  function practiceThrow(charge) {
    const session=practiceSession;
    if(!session) return;
    if(session.step===1 && charge<=.64) {
      session.step=2;
      practiceMessage('3/3 · 멀리 던지기','이번엔 거리 게이지를 70% 이상 채운 다음 손을 떼 보세요.');
    } else if(session.step===2 && charge>=.784) {
      session.step=3;
      practiceMessage('연습 완료!','자리를 옮겨 경로를 맞추고, 누르는 시간으로 거리를 조절하면 돼요.');
      practiceNext.hidden=false;
      document.getElementById('snow-practice-skip').hidden=true;
    }
  }

  function beginPractice(continueToMatch) {
    cancelActiveInput();
    startOverlay.classList.add('hidden');
    resetGameplayCamera();
    activeAllyId='ally-1';
    game.storyStage=0; game.round=1; game.score=0; game.resetRound('playing');
    game.practice=true;
    const {x,z}=game.characters[0];
    practiceSession={continueToMatch,step:0,x,z};
    game.roundSkill=null;
    hasThrownOnce=false;
    practiceNext.hidden=true;
    document.getElementById('snow-practice-skip').hidden=false;
    practiceMessage('1/3 · 자리 잡기','아군을 누른 채 옆으로 움직여 점선을 맞춰 보세요. PC는 방향키로 이동해요.');
    practicePanel.hidden=false;
    zoomControls.hidden=false;
    initCharacterVisuals();SoundFX.unlock();updateHUD();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  function continueFromEntry() {
    if(selectedMode==='story') openStoryBracket();
    else startRoundUI('start');
  }

  function exitPractice() {
    if(!practiceSession) return;
    const {continueToMatch}=practiceSession;
    practiceSession=null;
    practiceSeen=true;
    try { localStorage.setItem('sb-practice-v1','1'); } catch (_) {}
    cancelActiveInput();
    practicePanel.hidden=true;
    game.resetRound('ready');
    zoomControls.hidden=true;
    initCharacterVisuals();
    if(continueToMatch) continueFromEntry();
    else {startOverlay.classList.remove('hidden');btnStart.focus({preventScroll:true});}
    updateHUD();
  }

  practiceNext.addEventListener('click',exitPractice);
  document.getElementById('snow-practice-skip').addEventListener('click',exitPractice);
  document.getElementById('btn-practice').addEventListener('click',()=>beginPractice(false));
  function openPause(title) {
    cancelActiveInput();helpTitle.textContent=title;helpPanel.classList.remove('hidden');helpClose.focus();
  }
  helpButton.addEventListener('click',()=>openPause('잠깐 멈췄어요 · 조작법'));
  function closeHelp() {
    helpPanel.classList.add('hidden');if(document.activeElement===helpClose) helpClose.blur();
    if(game.phase==='playing'&&!introActive&&!game.practice&&!SoundFX.bgmVoice) SoundFX.startBgm(game.round);
  }
  helpClose.addEventListener('click',closeHelp);

  function pickAllyCharacter(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    const touchX = e.clientX;
    const touchY = e.clientY;
    // 터치 기기에서는 원근 화면의 작은 캐릭터를 잡기 쉽게 반경을 넓힌다(판정·물리 무관).
    const MAX_PICK_RADIUS_PX = TOUCH_DISPLAY ? 96 : 76;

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
  const moveKeys = new Set();
  const arrows = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
  let keyboardAim = false;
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
    return raycaster.ray.intersectPlane(slopePlane, new THREE.Vector3());
  }

  canvasEl.addEventListener('pointerdown', e => {
    if (game.phase !== 'playing' || introActive || !settingsPanel.hidden || helpOpen() || keyboardAim || e.button !== 0) return;
    e.preventDefault();
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x:e.clientX, y:e.clientY });
      capture(e.pointerId);
      if (touches.size === 2 && !waitForFingersUp) {
        game.cancelAllyDrag();
        updateThrowSkill();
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
    const pt = pointOnGrade(e);
    if (game.beginAllyDrag(picked.id)) {
      if (!picked.isAi) activeAllyId=picked.id;
      activePointerId = e.pointerId;
      capture(e.pointerId);
      dragOffsetX = pt ? picked.x - pt.x : 0;
      dragOffsetZ = pt ? picked.z - pt.z : 0;
      updateThrowSkill();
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
    const pt = pointOnGrade(e);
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
      updateThrowSkill();
      return;
    }
    if (game.releaseAllyDrag() && !game.practice) {
      copyPlayerThrows++;
      if (!hasThrownOnce) {
        hasThrownOnce = true;
        controlTipEl.classList.add('faded');
      }
    }
    updateThrowSkill();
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
    const actor = keyboardPlayer();
    if (actor && moveKeys.size) game.moveAllyWithKeys(actor.id,0,0);
    moveKeys.clear();
    keyboardAim = false;
    game.cancelAllyDrag();
  }
  canvasEl.addEventListener('contextmenu', e => e.preventDefault());
  function activateThrowSkill() {
    if (introActive || !settingsPanel.hidden || helpOpen() || pinch || !game.useThrowSkill()) return;
    if (!game.practice) copyPlayerThrows++;
    if (!hasThrownOnce) {
      hasThrownOnce = true;
      controlTipEl.classList.add('faded');
    }
    updateThrowSkill();
  }
  skillButton.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || introActive || pinch) return;
    e.preventDefault();
    activateThrowSkill();
  });
  skillButton.addEventListener('click', activateThrowSkill);
  const canControl=ch=>Boolean(ch&&ch.team==='ally'&&!ch.isAi&&ch.state!=='ko'&&ch.state!=='stunned');
  function keyboardPlayer() {
    const chosen=game.getCharacter(activeAllyId);
    return canControl(chosen)?chosen:game.characters.find(canControl);
  }
  function selectManualAlly(id) {
    if(game.phase!=='playing'||introActive||helpOpen()||!settingsPanel.hidden||activePointerId!==null||pinch) return;
    const ch=game.getCharacter(id);
    if(!canControl(ch)||id===activeAllyId) return;
    cancelActiveInput();
    activeAllyId=id;
    updateHUD();
  }
  for(const b of allyButtons)b.addEventListener('click',()=>{
    selectManualAlly(b.dataset.ally);b.blur();
  });
  function tickKeyboard(dt) {
    if (activePointerId !== null || pinch || !moveKeys.size) return;
    const ch = keyboardAim && game.selectedAllyId ? game.getCharacter(game.selectedAllyId) : keyboardPlayer();
    if (!ch) return;
    const x = Number(moveKeys.has('ArrowRight')) - Number(moveKeys.has('ArrowLeft'));
    const z = Number(moveKeys.has('ArrowDown')) - Number(moveKeys.has('ArrowUp'));
    const k = 10 * dt / Math.max(1,Math.hypot(x,z));
    game.moveAllyWithKeys(ch.id, x*k, z*k);
  }
  window.addEventListener('keydown', e => {
    if(helpOpen()){if(e.code==='Escape'){e.preventDefault();closeHelp();}return;}
    if (e.altKey || e.ctrlKey || e.metaKey || game.phase !== 'playing' || introActive ||
        !settingsPanel.hidden || e.target.closest?.('button,input,select,textarea,a,[contenteditable]')) return;
    if (['Digit1','Digit2','Numpad1','Numpad2'].includes(e.code)&&!e.repeat) {
      e.preventDefault();selectManualAlly('ally-'+e.code.slice(-1));
    } else if (arrows.includes(e.code) && activePointerId === null && !pinch) {
      e.preventDefault();
      moveKeys.add(e.code);
    } else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      if (activePointerId !== null) {
        activateThrowSkill();
      } else if (!keyboardAim && !pinch) {
        const ch = keyboardPlayer();
        keyboardAim = Boolean(ch && game.beginAllyDrag(ch.id));
        updateThrowSkill();
      }
    } else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && keyboardAim && !e.repeat) {
      activateThrowSkill();
    }
  });
  window.addEventListener('keyup', e => {
    if (arrows.includes(e.code) && moveKeys.delete(e.code) && !moveKeys.size) {
      const ch = keyboardPlayer();
      if (ch) game.moveAllyWithKeys(ch.id,0,0);
    }
    if (e.code !== 'Space' || !keyboardAim) return;
    e.preventDefault();
    keyboardAim = false;
    const thrown = game.releaseAllyDrag();
    if (thrown && !game.practice) {
      copyPlayerThrows++;
      if (!hasThrownOnce) {
        hasThrownOnce = true;
        controlTipEl.classList.add('faded');
      }
    }
    updateThrowSkill();
  });
  window.addEventListener('snowbattle:audio-panel', e => {
    if (e.detail) cancelActiveInput();
    updateHUD();
  });
  window.addEventListener('blur', cancelActiveInput);
  canvasEl.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    cancelActiveInput();
    SoundFX.bgmRunning = false;
    SoundFX.stopBgmLoop();
    global.SnowbattleMatchup.cancel();
    SoundFX.cancelIntroCountdown();
    introActive = false;
    zoomControls.hidden = true;
    showInitError('그래픽 연결이 끊겼어요. 새로고침해 다시 시작해 주세요.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelActiveInput();
      SoundFX.stopBgmLoop();
      // 돌아오자마자 맞지 않도록, 경기 중에 나갔다 오면 「경기 계속하기」를 누를 때까지 멈춰 둔다.
      if (game.phase === 'playing' && !introActive && !game.practice && settingsPanel.hidden && !helpOpen()) openPause('잠깐 멈췄어요');
    } else if (!helpOpen() && game.phase === 'playing' && !introActive) {
      SoundFX.startBgm(game.round);
    }
  });

  // ---------------------------------------------------------------------------
  // HUD & 5단계 결과 오버레이 동기화 (학과명 표시 + 승리 세러머니)
  // ---------------------------------------------------------------------------
  let lastResultAction = 'next';
  // 이번 판(1단계 시작) 전의 기기 최고 점수. 「최고 기록 갱신」 배지를 판이 끝날 때 한 번만 비교하려고 쓴다.
  let runStartBest = 0;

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

  const allyHintEl = document.getElementById('ally-hint');
  // 첫 투척 전까지 「내 캐릭터」 위치를 화면 좌표로 따라가며 알려 준다(판정·물리 무관).
  function updateAllyHint() {
    if (!allyHintEl) return;
    const ch = game.getCharacter(game.selectedAllyId || activeAllyId) ||
      game.characters.find(c => c.team === 'ally' && c.state !== 'ko') || game.characters[0];
    // 연습은 1단계(자리 잡기)에서만 끌어 보기 힌트를 보이고, 2·3단계에서는 숨긴다.
    const waiting = practiceSession ? practiceSession.step === 0 : !hasThrownOnce;
    const show = waiting && game.phase === 'playing' && !introActive && settingsPanel.hidden &&
      !helpOpen() && !awardScene && document.documentElement.clientWidth > 0 &&
      ch && ch.team === 'ally' && ch.state !== 'ko';
    if (!show) {
      if (!allyHintEl.hidden) allyHintEl.hidden = true;
      return;
    }
    const rect = canvasEl.getBoundingClientRect();
    projVec.set(ch.x, ch.y + 3.3, ch.z).project(camera);
    if (projVec.z > 1 || Math.abs(projVec.x) > 1.1 || Math.abs(projVec.y) > 1.1) {
      if (!allyHintEl.hidden) allyHintEl.hidden = true;
      return;
    }
    const label = practiceSession ? '이 친구를 끌어 보세요' : '내 캐릭터';
    const labelEl = allyHintEl.firstElementChild;
    if (labelEl && labelEl.textContent !== label) labelEl.textContent = label;
    allyHintEl.style.left = Math.round(rect.left + (projVec.x * 0.5 + 0.5) * rect.width) + 'px';
    allyHintEl.style.top = Math.round(rect.top + (-projVec.y * 0.5 + 0.5) * rect.height) + 'px';
    if (allyHintEl.hidden) allyHintEl.hidden = false;
  }

  function updateThrowSkill() {
    const hidden = game.practice || game.phase !== 'playing' || introActive || !settingsPanel.hidden || helpOpen();
    if (skillButton.hidden !== hidden) skillButton.hidden = hidden;
    if (hidden) return;
    const ready = game.canUseThrowSkill();
    const name = game.roundSkill === 'move' ? '이동 투척' : '연속 투척';
    const label = game.skillUsed ? name + ' · 사용 완료' : name + (ready ? ' · 사용' : ' · 조준 중 사용');
    if (skillButton.textContent !== label) skillButton.textContent = label;
    if (skillButton.disabled === ready) skillButton.disabled = !ready;
  }

  function refreshEntry() {
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===selectedMode)));
    document.querySelectorAll('[data-grade]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.grade)===selectedGrade)));
    btnStart.textContent = selectedMode==='story' ? '토너먼트 대진표 보기' : '1단계 눈싸움 시작';
    if(selectedMode==='story') startBest.textContent=trophyText(); else showPersonalBest();
  }

  function paintBracket(container) {
    global.SnowbattleTournament.paintBracket(container,tournament);
  }

  function storyBeat(stage) {
    return [
      '',
      '눈 쌓인 후문에서 본선 티켓을 걸고 첫 승부가 시작됩니다.',
      '후문길에서 본선 첫 상대를 만났어요. 이제 8강입니다.',
      '결승행을 두고 두 팀이 맞붙습니다. 한 판씩 집중하세요.',
      '우승 현수막까지 단 한 시리즈. 서광고의 마지막 승부입니다.'
    ][stage] || '';
  }

  function openStoryBracket(fresh=false) {
    const saved=fresh?null:readSaved(BRACKET_KEY);
    tournament=null;resumedScore=null;
    if(saved?.bracket?.team===getAllyDept().key) {
      try { tournament=global.SnowbattleTournament.Bracket.restore(saved.bracket); resumedScore=saved; } catch (_) { tournament=null; }
    }
    tournament??=new global.SnowbattleTournament.Bracket(getAllyDept().key);
    storyResult=null;
    document.getElementById('btn-story-new').hidden=!resumedScore;
    document.getElementById('btn-story-play').textContent=resumedScore?'이어서 하기':'경기 시작';
    document.getElementById('story-matchup').textContent = resumedScore
      ? `${tournament.team.label}의 도전을 이어서 해요. ${tournament.current.name} ${tournament.gameNumber}경기, 상대는 ${tournament.opponent.label}! ${storyBeat(tournament.current.stage)}`
      : `${tournament.team.label}의 도전 · 첫 상대는 ${tournament.opponent.label}! 조작 2명 + AI 팀원 3명으로 출전합니다. ${storyBeat(tournament.current.stage)}`;
    paintBracket(document.getElementById('story-bracket'));
    startOverlay.classList.add('hidden');
    document.getElementById('story-overlay').classList.remove('hidden');
    document.getElementById('btn-story-play').focus({preventScroll:true});
  }

  // 패배 카피: 시간 종료 → 투척 0~1회 → 피격 집중 순으로 분기하고 다음 행동을 한 줄 붙인다.
  function defeatNextAction(summary) {
    if (summary.byTimeOver) return '다음엔 초반부터 한 명씩 확실히 맞춰 보세요.';
    if (copyPlayerThrows <= 1) return '내 캐릭터를 끌어 초록 점선을 맞추고, 망설이지 말고 손을 떼 보세요.';
    if (copyManualAllyHits >= 3 || copyAllyHitsTaken >= copyEnemyHitsTaken + 3) return '엄폐물 뒤로 자리를 옮기며 던져 보세요.';
    return '초록 점선이 보일 때 던져 보세요!';
  }
  function defeatDesc(summary) {
    const situation = summary.byTimeOver
      ? '제한 시간 종료! 생존 인원과 남은 체력 판정에서 뒤졌어요.'
      : copyPlayerThrows <= 1
        ? '던질 기회를 거의 못 잡았어요.'
        : (copyManualAllyHits >= 3 || copyAllyHitsTaken >= copyEnemyHitsTaken + 3)
          ? '우리 팀이 눈덩이를 집중해서 맞았어요.'
          : '우리 팀이 모두 쓰러졌어요.';
    return situation + ' ' + defeatNextAction(summary);
  }

  function writeStoryResult(summary) {
    const r=storyResult;
    const won=summary.result==='victory';
    const newBestEl=document.getElementById('result-new-best');
    if(newBestEl) newBestEl.hidden=true;
    resultBadge.textContent=`${r.name} · ${getAllyDept().label} vs ${r.opponent.label}`;
    const title={ongoing:won?'이번 경기 승리!':'이번 경기 패배',advanced:'다음 대진 진출!',champion:'서광고 토너먼트 우승!',eliminated:'토너먼트 도전 종료'};
    resultIcon.textContent=r.status==='champion'?'🏆':won?'🎉':'❄️';
    resultTitle.textContent=title[r.status];
    resultDesc.textContent=`시리즈 ${r.score[0]} : ${r.score[1]} · ${r.status==='ongoing'?'먼저 2승 한 팀이 진출합니다.':r.status==='advanced'?('다음 상대: '+tournament.opponent.label+' · '+storyBeat(tournament.current.stage)):r.status==='champion'?('우승 팀: '+getAllyDept().label):'새 대진표에서 다시 도전할 수 있어요.'}` + (won ? '' : ' ' + defeatNextAction(summary));
    statRoundScore.textContent=r.name+' (5 대 5)';
    statTime.textContent=formatTime(summary.timeLeft);
    statTotalLabel.textContent='토너먼트 누적 점수';
    statTotalScore.textContent=summary.score.toLocaleString()+'점';
    statBestScore.textContent=r.score.join(' : ');
    statBestScore.parentElement.querySelector('.stat-label').textContent='시리즈 전적';
    bonusBreakdownEl.classList.add('hidden');
    const results=document.getElementById('story-results');
    results.hidden=false;
    results.open=r.status!=='ongoing';
    paintBracket(document.getElementById('story-result-bracket'));
    const ended=r.status==='champion'||r.status==='eliminated';
    btnResultAction.textContent=ended?'새 토너먼트 도전':r.status==='advanced'?'다음 대진 시작':tournament.gameNumber+'경기 시작';
    lastResultAction=ended?'story-restart':'story';
    resultOverlay.classList.remove('hidden');
    btnResultAction.focus({preventScroll:true});
  }

  function updateHUD() {
    updateThrowSkill();
    const actionable=game.phase==='playing'&&!introActive&&errorOverlay.classList.contains('hidden');
    helpButton.hidden=!actionable||game.practice;
    allyPicker.hidden=!actionable||game.getStageConfig().manualAllies<2;
    if(!allyPicker.hidden){
      const id=game.selectedAllyId||keyboardPlayer()?.id;
      for(const b of allyButtons){
        b.disabled=!canControl(game.getCharacter(b.dataset.ally));
        b.setAttribute('aria-pressed',String(b.dataset.ally===id));
      }
    }
    const allyDept = getAllyDept();
    const enemyDept = getEnemyDept(game.round || 1);

    if (enemyTeamLabelEl) {
      enemyTeamLabelEl.textContent = `${enemyDept.icon} ${enemyDept.label}`;
    }
    if (allyTeamLabelEl) {
      allyTeamLabelEl.textContent = `${allyDept.icon} ${allyDept.label}`;
    }

    const totalPerTeam = game.getStageConfig().teamSize;
    renderPips(enemyPipsEl, enemyCountEl, totalPerTeam, game.getAliveCount('enemy'), 'enemy');
    renderPips(allyPipsEl, allyCountEl, totalPerTeam, game.getAliveCount('ally'), 'ally');

    const maxRounds = CONFIG.MAX_ROUNDS || 5;
    const timeText = formatTime(game.timeLeft != null ? game.timeLeft : (CONFIG.ROUND_TIME || 60));
    if (hudMetaEl && errorOverlay.classList.contains('hidden')) {
      const modeLabel = game.storyStage && tournament?.current ? `${tournament.current.name} ${tournament.gameNumber}경기` : `${game.round || 1}/${maxRounds}단계`;
      hudMetaEl.textContent = game.practice ? '투척 연습 · 점수 없음' : `${modeLabel} · ${timeText}${settingsPanel.hidden ? '' : ' · 일시정지'}`;
    }

    if (roundScoreEl) {
      roundScoreEl.textContent = `${totalPerTeam} 대 ${totalPerTeam} · ${game.score.toLocaleString()}점`;
    }
  }

  const awardPanel = document.getElementById('award-dialog');
  let awardScene = null;
  let awardSummary = null;
  let awardStep = 0;
  let championshipCelebration = null;

  function setupAwardScene() {
    const root=new THREE.Group();
    root.name='championship-awards';
    const billboard=scene.getObjectByName('campus-name-billboard');
    if(billboard) billboard.visible=false;
    scene.add(root);
    const giftParts=new THREE.Group();
    const base=endingTarget.clone();
    const colors=[0xd49039,0xffe49a,0x28425d,0xf6c9a6,0x56505b,0x612e42,0x182b3e];
    const mats=colors.map(color=>new THREE.MeshLambertMaterial({color}));
    const cube=(parent,x,y,z,w,h,d,i)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mats[i]);
      mesh.position.set(x,y,z);parent.add(mesh);return mesh;
    };
    const students=[];
    for(let i=0;i<5;i++){
      const v=createCharacterVisual({team:'ally',isAi:i>1,uniform:i%2?'navy':'brown'},i);
      v.root.name='award-student-'+(i+1);
      root.add(v.root);
      v.hpGroup.visible=false;v.ring.visible=false;
      v.root.rotation.y=.08;
      const x=base.x+.28+i*1.02,z=base.z+7.34-i*.12;
      const y=getGroundY(x,z);
      v.root.position.set(x,y,z);
      students.push({v,y});
    }
    const principal=new THREE.Group();
    principal.name='award-principal';
    root.add(principal);
    principal.position.set(base.x+5.83,getGroundY(base.x+5.83,base.z+6.85),base.z+6.85);
    principal.rotation.y=-.38;
    cube(principal,0,.86,0,.72,.78,.38,2);
    cube(principal,0,1.49,0,.58,.52,.49,3);
    cube(principal,0,1.77,-.04,.61,.19,.53,4);
    cube(principal,0,1.02,.203,.25,.40,.032,1);
    cube(principal,0,.98,.229,.095,.32,.032,5);
    for(const side of [-1,1]){
      cube(principal,side*.18,.30,0,.29,.50,.29,6);
      cube(principal,side*.15,1.54,.261,.18,.074,.034,6);
      cube(principal,side*.45,.89,.09,.19,.56,.22,2).rotation.x=-.42;
    }
    root.add(giftParts); giftParts.name='school-prize';
    cube(giftParts,0,.11,0,.36,.18,.29,0);
    cube(giftParts,0,.30,0,.14,.24,.14,1);
    cube(giftParts,0,.49,0,.40,.18,.29,0);
    cube(giftParts,0,.585,0,.43,.06,.30,1);
    giftParts.position.copy(principal.position).add(new THREE.Vector3(-.42,.75,.38));
    awardScene={root,students,principal,gift:giftParts,billboard};
  }

  function clearAwardScene() {
    championshipCelebration?.stop();
    championshipCelebration=null;
    awardPanel.hidden=true;awardSummary=null;
    if(!awardScene) return;
    scene.remove(awardScene.root);
    if(awardScene.billboard) awardScene.billboard.visible=true;
    const resources=new Set();
    awardScene.root.traverse(o=>{
      if(o.geometry&&!o.isSprite) resources.add(o.geometry);
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map);}
    });
    resources.forEach(x=>x.dispose()); awardScene=null;
  }

  function showAwardDialogue(summary) {
    awardSummary=summary;awardStep=0;
    awardPanel.hidden=false;updateAwardDialogue();
    document.getElementById('award-next').focus({preventScroll:true});
  }

  function updateAwardDialogue() {
    const team=getAllyDept().label;
    const lines=['함께해서 이겼어요!','끝까지 서로 응원했어요.','결승까지 와서 정말 기뻐요!','우리 팀 모두 수고했어요!','다음 겨울에도 또 도전할래요!'];
    document.getElementById('award-speaker').textContent=awardStep<5?'우승 팀 · 선수 '+(awardStep+1):'서울관광고등학교 · 교장 선생님';
    const principalFlavor={cafe:'따뜻한 코코아처럼 달콤한 우승입니다. ',tourism:'우승 여행의 마지막 도장까지 찍으셨네요. ',culinary:'정성껏 빚은 눈덩이처럼 완벽한 우승입니다. '}[getAllyDept().id]||'';
    document.getElementById('award-line').textContent=awardStep<5
      ? '저는 '+team+'입니다. '+lines[awardStep]
      : principalFlavor+team+' 다섯 선수 모두 축하합니다. 서광고 눈싸움 대회 우승 상품을 드립니다!';
    document.getElementById('award-next').textContent=awardStep<5?'다음':'기념사진 찍기';
    if(awardScene){
      awardScene.students.forEach(({v,y},i)=>{v.root.position.y=y+(i === awardStep ? .12 : 0);});
      if(awardStep>=5){
        const to=awardScene.students[4].v.root.position;
        awardScene.gift.position.copy(to).add(new THREE.Vector3(.34,.79,.32));
        SoundFX.playFightCue();
      }
    }
  }
  function finishAward(){
    if(!awardSummary) return;
    const result=awardSummary;
    awardPanel.hidden=true;awardSummary=null;
    showResultOverlay(result);
  }
  function startAwardPhotos(){
    if(!awardSummary || championshipCelebration) return;
    const effects=global.SnowbattleCelebration;
    if(!effects || !awardScene){finishAward();return;}
    awardPanel.hidden=true;
    championshipCelebration=effects.create({
      audio:SoundFX, reduced:REDUCED_MOTION,
      onDone(){
        championshipCelebration=null;
        if(awardScene){
          awardScene.students.forEach(({v,y})=>{
            v.root.position.y=y;
            v.leftArmPivot.rotation.set(0,0,0);v.rightArmPivot.rotation.set(0,0,0);
          });
          awardScene.gift.position.y=awardScene.students[4].y+.79;
        }
        finishAward();
      }
    });
  }

  function updateAwardPhotos(dt){
    if(!championshipCelebration || !awardScene) return;
    championshipCelebration.update(dt);
    if(!championshipCelebration || !awardScene) return;
    const t=championshipCelebration.time;
    const effects=global.SnowbattleCelebration;
    const cheering=t>=effects.PHOTO_SECONDS;
    for(let i=0;i<awardScene.students.length;i++){
      const {v,y}=awardScene.students[i];
      const jump=effects.jumpHeight(t,i,REDUCED_MOTION);
      v.root.position.y=y+jump;
      v.leftArmPivot.rotation.z=cheering ? -2.12-jump*.5 : 0;
      v.rightArmPivot.rotation.z=cheering ? 2.12+jump*.5 : 0;
    }
    awardScene.gift.position.y=awardScene.students[4].v.root.position.y+.79;
  }

  document.getElementById('award-next').addEventListener('click',()=>{
    if(!awardSummary) return;
    if(awardStep===5) startAwardPhotos();
    else {awardStep++;updateAwardDialogue();}
  });
  document.getElementById('award-skip').addEventListener('click',finishAward);

  function clearVictoryCeremony() {
    clearAwardScene();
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

  function knockoutRevealMs() {
    const revealTime = CONFIG.KO_FALL_DURATION + CONFIG.KO_SIT_DELAY + CONFIG.KO_SIT_TRANSITION + 0.28;
    return Math.max(0, ...game.characters.map(ch => ch.state === 'ko'
      ? (revealTime - ch.koElapsed) * 1000 : 0));
  }

  function startVictoryCeremony(summary) {
    clearVictoryCeremony();
    ceremonyActive = true;

    const allyDept = getAllyDept();
    const maxRounds = CONFIG.MAX_ROUNDS || 5;
    const isFinalWin = game.storyStage ? storyResult?.status==='champion' : (game.round || 1) >= maxRounds;

    if (isFinalWin) {
      resetGameplayCamera();
      showChampionCloth(allyDept);
      document.body.classList.add('final-ceremony');
      endingStartedAt = performance.now();
      const distance = Math.max(15.8, 11.0 / camera.aspect);
      if (game.storyStage) {
        awardLook.copy(endingTarget).add(new THREE.Vector3(2.15,-2.21,4.0));
        endingCamera.set(.40,.44,.82).normalize().multiplyScalar(Math.max(21.4,13.1/camera.aspect)).add(awardLook);
      } else endingCamera.copy(BASE_CAM_POS).normalize().multiplyScalar(distance).add(endingTarget);
      endingBlend = REDUCED_MOTION ? 1 : .001;
      if(game.storyStage) setupAwardScene();
    }

    if (victoryBannerEl) {
      // 360px 폭에서도 잘리지 않게 학년·학과 아이콘을 빼고 짧게 쓴다(예: 🎉 관광서비스과 3단계 진출!).
      const bannerCheer = ['승리!', '해냈어요!', '진출!', '멋져요!'][(game.round || 1) - 1] || '승리!';
      victoryBannerEl.textContent = isFinalWin
        ? `🏆 ${allyDept.name} 최종 우승!`
        : `🎉 ${allyDept.name} ${game.round}단계 ${bannerCheer}`;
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
      if (game.storyStage && isFinalWin) showAwardDialogue(summary);
      else showResultOverlay(summary);
    }, isFinalWin ? (game.storyStage ? 1800 : 4400) : Math.max(2000, knockoutRevealMs()));
  }

  // 「최고 기록 갱신」 배지는 한 판이 끝나는 5단계 최종 우승 때 한 번만 띄운다.
  // 단계마다 다시 띄우거나 패배 화면에 띄우지 않는다.
  function shouldShowNewBestBadge(isFinalWin, totalScore, bestBeforeRun) {
    return Boolean(isFinalWin && totalScore > 0 && totalScore > bestBeforeRun);
  }

  function showResultOverlay(summary) {
    if(game.storyStage) {writeStoryResult(summary);return;}
    document.getElementById('story-results').hidden=true;
    statBestScore.parentElement.querySelector('.stat-label').textContent='이 기기 최고 기록';
    const won = summary.result === 'victory';
    const maxRounds = CONFIG.MAX_ROUNDS || 5;
    const currentRound = (summary && summary.round) || game.round || 1;
    const isFinalWin = won && currentRound >= maxRounds;

    const allyDept = getAllyDept();
    const enemyDept = getEnemyDept(currentRound);

    const totalScore = summary.score;
    const timeLeft = (summary && summary.timeLeft != null) ? summary.timeLeft : (game.timeLeft || 0);
    const bestScore = saveBestScore(totalScore);
    const newBestEl = document.getElementById('result-new-best');
    if (newBestEl) {
      // 「최고 기록 갱신」 배지는 한 판이 끝나는 5단계 최종 우승 때 한 번만 띄운다.
      // 단계마다 다시 띄우거나 패배 화면에 띄우지 않는다. 비교 대상은 이번 판 시작 전의 기기 최고.
      const newRecord = shouldShowNewBestBadge(isFinalWin, totalScore, runStartBest);
      newBestEl.hidden = !newRecord;
      if (newRecord) newBestEl.textContent = runStartBest > 0
        ? `🎉 최고 기록 갱신! 이전 기록보다 ${(totalScore - runStartBest).toLocaleString()}점 높아요`
        : '🎉 첫 최고 기록을 세웠어요!';
      if (newRecord) SoundFX.playPersonalBestFanfare();
    }
    showPersonalBest(bestScore);

    if (resultBadge) {
      resultBadge.textContent = `${currentRound}/${maxRounds}단계 · ${allyDept.name} vs ${enemyDept.name}`;
    }

    if (isFinalWin) {
      if (resultIcon) resultIcon.textContent = '🏆';
      if (resultTitle) resultTitle.textContent = `${allyDept.name} 최종 우승!`;
      if (resultDesc) resultDesc.textContent = '5단계 오르막길 눈싸움 대전을 모두 제패했습니다! ' + ({cafe:'오늘 카페경영과의 눈덩이는 특제 블렌드였네요.',tourism:'관광서비스과 여권에 우승 도장까지 찍었어요.',culinary:'외식조리과의 완벽한 플레이팅 같은 우승이에요.'}[allyDept.id] || '');
      if (btnResultAction) btnResultAction.textContent = '처음부터 다시 도전';
      lastResultAction = 'restart';
    } else if (won) {
      if (resultIcon) resultIcon.textContent = '🎉';
      if (resultTitle) resultTitle.textContent = `${currentRound}단계 승리!`;
      if (resultDesc) resultDesc.textContent = summary.byTimeOver ? '제한 시간 종료! 생존 인원과 남은 체력 판정으로 진출했어요.' : `${enemyDept.name} 팀을 물리쳤습니다. ${['다음 단계로 진출하세요!','이 기세로 다음 단계까지 가요!','다음 상대도 이겨 보세요!','우승까지 한 걸음 더!'][currentRound - 1] || '다음 단계로 진출하세요!'}`;
      if (btnResultAction) btnResultAction.textContent = `${currentRound + 1}단계 도전 (${currentRound + 1}vs${currentRound + 1})`;
      lastResultAction = 'next';
    } else {
      if (resultIcon) resultIcon.textContent = '❄️';
      if (resultTitle) resultTitle.textContent = summary.byTimeOver ? '시간 종료!' : `${currentRound}단계 패배`;
      if (resultDesc) resultDesc.textContent = defeatDesc(summary);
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
    activeAllyId='ally-1';
    resetGameplayCamera();
    zoomControls.hidden = true;

    if (startOverlay) startOverlay.classList.add('hidden');
    if (resultOverlay) resultOverlay.classList.add('hidden');

    if (action === 'story') {
      if (!tournament?.current) return;
      activeStoryEnemy=tournament.opponent;
      game.storyStage=tournament.current.stage;
      game.round=game.storyStage;
      game.setTeamGrades(selectedGrade,activeStoryEnemy.grade);
      if (!storyResult) {
        const n=key=>Number.isSafeInteger(resumedScore?.[key])?resumedScore[key]:0;
        game.score=n('score');game.allyWins=n('allyWins');game.enemyWins=n('enemyWins');resumedScore=null;
      }
      game.resetRound('playing');
      storyResult=null;
    } else {
      game.storyStage=0;
      activeStoryEnemy=null;
      game.setTeamGrades(selectedGrade,getEnemyDept(action==='next'?game.round+1:action==='retry'?game.round:1).grade);
      if (action === 'next') game.startNextRound();
      else if (action === 'retry') game.retryCurrentRound();
      else { runStartBest = loadBestScore(); game.startMatch(); }
    }
    resetCopyStats();
    if(action === 'start' || action==='restart') {
      hasThrownOnce = false;
      controlTipEl.classList.remove('faded');
    }

    initCharacterVisuals();
    introActive = true;
    updateHUD();
    SoundFX.unlock();
    SoundFX.prepareStage(game.round);
    SoundFX.startIntroCountdown();
    global.SnowbattleMatchup.play({
      round:game.round, maxRounds:game.maxRounds, teamSize:game.getStageConfig().teamSize,
      ally:getAllyDept(), enemy:getEnemyDept(game.round),
      series:game.storyStage ? {name:tournament.current.name,gameNumber:tournament.gameNumber} : null,
      onFight() {
        SoundFX.playFightCue();
      },
      onDone() {
        introActive = false;
        if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
        zoomControls.hidden = false;
        if (!document.hidden) SoundFX.startBgm(game.round);
      }
    });
  }

  if (btnStart) {
    btnStart.addEventListener('click', () => {
      if(!practiceSeen) beginPractice(true);
      else continueFromEntry();
    });
  }

  document.getElementById('btn-story-play').addEventListener('click',()=>{
    document.getElementById('story-overlay').classList.add('hidden');startRoundUI('story');
  });
  document.getElementById('btn-story-new').addEventListener('click',()=>{writeSaved(BRACKET_KEY,null);openStoryBracket(true);});
  document.getElementById('btn-story-back').addEventListener('click',()=>{
    document.getElementById('story-overlay').classList.add('hidden');startOverlay.classList.remove('hidden');btnStart.focus();
  });
  btnResultAction.addEventListener('click', () => {
    if(lastResultAction==='story-restart') {clearVictoryCeremony();resultOverlay.classList.add('hidden');openStoryBracket(true);}
    else startRoundUI(lastResultAction);
  });
  btnChangeTeam.addEventListener('click', () => {
    clearVictoryCeremony();
    tournament=null;storyResult=null;activeStoryEnemy=null;game.storyStage=0;
    game.round = 1;
    game.score = 0;
    game.resetRound('ready');
    zoomControls.hidden = true;
    resetGameplayCamera();
    initCharacterVisuals();
    updateHUD();
    resultOverlay.classList.add('hidden');
    refreshEntry();
    startOverlay.classList.remove('hidden');
    btnStart.focus({preventScroll:true});
  });

  // ---------------------------------------------------------------------------
  // 게임 이벤트 처리 (효과음, 파티클, 진동, 카메라 셰이크, 승리 세러머니)
  // ---------------------------------------------------------------------------
  function handleGameEvents(events) {
    if (!Array.isArray(events) || events.length === 0) return;
    let softImpactsPlayed = 0;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (!ev) continue;

      switch (ev.type) {
        case 'throw': {
          if (ev.team==='ally' && practiceSession) practiceThrow(ev.charge);
          SoundFX.playThrow(ev.charge != null ? ev.charge : 0.4);
          break;
        }
        case 'snowball_flurry': {
          spawnSnowBurst(ev.x, ev.y, ev.z, 14, 4.0, false);
          spawnSnowBurst(ev.x, ev.y, ev.z, 5, 2.4, true);
          if (softImpactsPlayed < 2) SoundFX.playSnowBreak(true);
          softImpactsPlayed++;
          break;
        }
        case 'hit_ground': {
          spawnSnowBurst(ev.x, ev.y, ev.z, 7, 3.2, false);
          if (softImpactsPlayed < 2) SoundFX.playSnowBreak(true);
          softImpactsPlayed++;
          break;
        }
        case 'hit_obstacle': {
          spawnSnowBurst(ev.x, ev.y, ev.z, 10, 3.8, false);
          if (softImpactsPlayed < 2) SoundFX.playSnowBreak(false);
          softImpactsPlayed++;
          break;
        }
        case 'snowman_break': {
          spawnSnowBurst(ev.x, ev.y, ev.z, 24, 5.6, false);
          SoundFX.playHeavyCollapse();
          triggerCameraShake(0.22, 0.22);
          break;
        }
        case 'char_hit': {
          countCopyHit(ev);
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
          countCopyHit(ev);
          const ch = game.getCharacter(ev.charId);
          const visual = charVisuals.get(ev.charId);
          if (ch && visual && looseGear && visual.scarf.visible) {
            visual.root.position.set(ch.x,ch.y,ch.z);
            visual.root.updateMatrixWorld(true);
            const part = (mesh,kind) => ({
              kind, position:mesh.getWorldPosition(new THREE.Vector3()),
              quaternion:mesh.getWorldQuaternion(new THREE.Quaternion()),color:mesh.material.color.getHex()
            });
            const parts = [part(visual.scarf,'scarf'),...visual.boots.map(boot=>part(boot,'shoe'))];
            if (visual.earmuffs) parts.push(part(visual.earmuffs,'earmuffs'));
            looseGear.spawn(parts,
              {x:ch.hitRecoilDirX,z:ch.hitRecoilDirZ});
            visual.scarf.visible = false;
            visual.scarfTail.visible = false;
            if (visual.earmuffs) visual.earmuffs.visible = false;
            visual.boots.forEach(boot=>{boot.visible=false;});
          }
          spawnSnowBurst(ev.x, ev.y + 0.9, ev.z, 22, 5.5, false);
          spawnSnowBurst(ev.x, ev.y + 1.1, ev.z, 10, 4.2, true);
          SoundFX.playCharacterKo();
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
          SoundFX.stopBgmLoop(0.06);
          const summary = ev;
          if (game.storyStage) {storyResult=tournament.play(summary.result==='victory');saveStoryProgress(storyResult);}
          if (summary.result === 'victory') {
            startVictoryCeremony(summary);
          } else {
            const reveal = knockoutRevealMs();
            if (reveal > 0) {
              ceremonyTimeoutId = setTimeout(() => {
                ceremonyTimeoutId = null;
                showResultOverlay(summary);
              }, reveal);
            } else {
              showResultOverlay(summary);
            }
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
    const selectedId = game.selectedAllyId || (!allyPicker.hidden ? keyboardPlayer()?.id : null);

    for (let i = 0; i < game.characters.length; i++) {
      const ch = game.characters[i];
      const v = charVisuals.get(ch.id);
      if (!v) continue;
      v.root.visible=!awardScene;
      if(awardScene) continue;

      const isKo = ch.state === 'ko';
      v.scarf.visible = v.scarfTail.visible = !isKo || !looseGear;
      for (const boot of v.boots) boot.visible = !isKo || !looseGear;
      if (v.earmuffs) v.earmuffs.visible = !isKo;
      const isStunned = ch.state === 'stunned';
      const isCharging = ch.state === 'charging';
      const isSelected = ch.id === selectedId;
      const isCelebrating = ceremonyActive && ch.team === 'ally' && !isKo;

      v.root.position.set(ch.x, ch.y, ch.z);

      if(v.numberBadge){
        v.numberBadge.visible=!allyPicker.hidden&&!isCelebrating&&canControl(ch);
        v.numberBadge.material.color.setHex(isSelected?0xffe066:0xffffff);
        v.numberBadge.scale.setScalar(isSelected?.78:.66);
      }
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
      v.leftLeg.position.y = v.rightLeg.position.y = 0.25;
      v.leftLeg.position.z = v.rightLeg.position.z = 0;
      v.leftArmPivot.rotation.set(0, 0, 0);
      v.rightArmPivot.rotation.set(0, 0, 0);
      v.handBall.visible = false;
      v.stunSnow.visible = isStunned;

      if (isKo) {
        const fall = 1 - (1-ch.koProgress)**3;
        const sitStart = CONFIG.KO_FALL_DURATION + CONFIG.KO_SIT_DELAY;
        const sitT = Math.max(0, Math.min(1, ((ch.koElapsed || 0) - sitStart) / CONFIG.KO_SIT_TRANSITION));
        const sit = sitT * sitT * (3 - 2 * sitT);
        // 잠깐 넘어져 있다가 2초 후 무리 없이 제자리에 앉아 쉬는 자세로 전환한다.
        v.bodyPivot.rotation.x = (-Math.PI * 0.48 * fall) * (1 - sit) + 0.12 * sit;
        v.bodyPivot.position.y = (0.22 * fall) * (1 - sit) - 0.35 * sit;
        const knee = 1.48 * sit;
        for (const leg of [v.leftLeg, v.rightLeg]) {
          leg.rotation.x = -knee;
          leg.position.y = 0.50 - 0.25 * Math.cos(knee);
          leg.position.z = 0.25 * Math.sin(knee);
        }
        v.leftArmPivot.rotation.x = -0.76 * sit;
        v.rightArmPivot.rotation.x = -0.76 * sit;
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
          const ratio = Math.max(0, Math.min(1, ch.charge != null ? ch.charge : 0));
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
      aimStatus.hidden = true;
      SoundFX.playAimResultTone(null);
      return;
    }

    const pts = preview.points;
    const isBlocked = preview.hitObstacle;
    const isHit = Boolean(preview.hitCharacter);
    const dotMat = isBlocked ? arcBlockedMat : isHit ? arcHitMat : arcClearMat;
    const ch = game.getCharacter(game.selectedAllyId);
    const pct = Math.round(100 * (ch?.charge ?? 0));
    const status = isBlocked ? '엄폐물에 막혀요' : isHit ? '명중 예상 · 지금 던지기!' : '투척 거리';
    if (aimReading.textContent !== status) aimReading.textContent = status;
    if (Number(aimGauge.value) !== pct) aimGauge.value = pct;
    const aimResult = isBlocked ? 'blocked' : isHit ? 'hit' : 'clear';
    aimStatus.dataset.result = aimResult;
    SoundFX.playAimResultTone(aimResult);
    aimStatus.hidden = false;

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
      outerRingMat.color.setHex(isBlocked ? 0xf59e0b : isHit ? 0x30ad67 : 0xff4242);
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

    const wallDt = Math.max(0.001, (nowMs - lastFrameTime) / 1000);
    const dt = Math.min(0.05, wallDt);
    lastFrameTime = nowMs;
    const nowSec = nowMs * 0.001;
    if (document.hidden || !errorOverlay.classList.contains('hidden')) return;

    applyPendingPinch();
    if (!introActive && settingsPanel.hidden && !helpOpen()) {
      tickKeyboard(dt);
      game.update(dt);
      updatePractice();
    }
    handleGameEvents(game.consumeEvents());

    syncCharacters(nowSec);
    syncSnowmen(nowSec);
    syncSnowballs();
    syncAimIndicator(nowSec);
    updateAllyHint();

    updateParticles(dt);
    updateSnowTrails(dt);
    updateConfetti(dt);
    updateAwardPhotos(wallDt > 1 ? dt : wallDt);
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
