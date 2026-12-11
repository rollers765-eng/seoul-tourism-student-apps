/* 왔다가게 인형뽑기 3D · 학생용 v1
   Three.js(r160, 저장소 로컬 vendor) + 순수 JS. 외부 이미지·음원·CDN 없음. */
(function () {
  'use strict';

  /* ════════════════════════════════════════════
     0. 기본 유틸
     ════════════════════════════════════════════ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const TAU = Math.PI * 2;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ════════════════════════════════════════════
     1. 설정
     ════════════════════════════════════════════ */
  const CFG = {
    attempts: 5,
    aimSeconds: 30,
    floorY: 0.98,
    playX: 0.98,
    playZ: 0.60,
    chute: { x: -0.74, z: 0.44, r: 0.23 },
    clawHome: 2.04,
    clawLow: 1.46,          // 빈 집게가 내려가는 한계(발톱 끝이 바닥에 닿기 직전)
    clawReach: 0.46,        // 허브 중심에서 닫힌 발톱 끝까지의 아래 방향 길이
    wheelSpeed: 0.8,
    dollScale: 0.82,
    dollCount: 9,
    gap: 0.05,              // 인형끼리 최소 간격 — 서로 닿지 않고 또렷하게 보이도록
    store: {
      collection: 'sgclaw3d.v1.collection',
      sound: 'sgclaw3d.v1.sound',
    },
  };

  const TIMING = {
    descend: 1.12,
    close: 0.44,
    lift: 1.0,
    release: 0.62,
    home: 0.85,
  };

  /* ════════════════════════════════════════════
     2. 인형 10종 정의 — 오리지널 도형 캐릭터
     ════════════════════════════════════════════ */
  const DOLLS = [
    {
      id: 'chef', name: '요리사', species: 'bunny', pose: 'sit', // flopRight면 팬이 바닥 쪽으로 돌아가 납작하게 떨어진 것처럼 보인다
      job: '재료를 다듬고 불을 다뤄 손님에게 맛있는 한 접시를 내는 사람이에요.',
      fur: '#f2dfc6', belly: '#fff4e4', earInner: '#e6a6a1', nose: '#c9787a',
      outfit: '#fffaf0', apron: '#f6e8d2', trim: '#c23a2b',
      hat: 'toque', hatColor: '#fffdf7', prop: 'pan',
    },
    {
      id: 'baker', name: '제빵사', species: 'bear', pose: 'sit',
      job: '반죽을 치대고 구워 매일 아침 갓 나온 빵을 만드는 사람이에요.',
      fur: '#d89b69', belly: '#fff0d5', earInner: '#a96c4d', nose: '#69463b',
      outfit: '#f8eed7', apron: '#d9a95c', trim: '#a9743c',
      hat: 'baker', hatColor: '#f4e4c4', prop: 'baguette',
    },
    {
      id: 'pastry', name: '파티시에', species: 'cat', pose: 'tummy',
      job: '케이크와 디저트를 만들어 기념일을 달콤하게 만드는 사람이에요.',
      fur: '#f2a392', belly: '#fff0e8', earInner: '#f0b5c1', nose: '#c8787d',
      outfit: '#fdeef3', apron: '#ef93ab', trim: '#d9738f',
      hat: 'toque', hatColor: '#f7adc0', prop: 'cake',
    },
    {
      id: 'hotelier', name: '호텔리어', species: 'penguin', pose: 'sit',
      job: '호텔 로비에서 손님을 맞고 머무는 동안 필요한 일을 챙기는 사람이에요.',
      fur: '#536c83', belly: '#fff2d9', earInner: '#a9c5cf', nose: '#e8aa55',
      outfit: '#2f4468', apron: '#3a5484', trim: '#e6c06a',
      hat: 'cap', hatColor: '#2b3f61', prop: 'bell',
    },
    {
      id: 'crewMint', name: '승무원 · 민트', species: 'puppy', pose: 'sit',
      job: '비행기 안에서 손님의 안전과 편안한 여행을 책임지는 사람이에요.',
      fur: '#9acdbb', belly: '#fff4e3', earInner: '#6f9f8d', nose: '#654a45',
      outfit: '#f4fbf8', apron: '#7fd8c2', trim: '#4fbfa6',
      hat: 'pillbox', hatColor: '#7fd8c2', prop: 'wings',
    },
    {
      id: 'crewWine', name: '승무원 · 버건디', species: 'fox', pose: 'sit',
      job: '장거리 노선에서 손님의 식사와 휴식을 세심하게 챙기는 사람이에요.',
      fur: '#db896f', belly: '#fff0dc', earInner: '#b75f55', nose: '#74443e',
      outfit: '#fbf5f1', apron: '#8e3b4c', trim: '#7a3040',
      hat: 'pillbox', hatColor: '#8e3b4c', prop: 'wings',
    },
    {
      id: 'bartender', name: '바텐더', species: 'bear', pose: 'snooze',
      job: '무알코올 칵테일을 섞으며 손님의 이야기를 들어 주는 사람이에요.',
      fur: '#927463', belly: '#f6e4cf', earInner: '#6e5145', nose: '#513b34',
      outfit: '#f2ece0', apron: '#2c2a30', trim: '#c9a24a',
      hat: 'none', hatColor: '#241d1a', prop: 'shaker',
    },
    {
      id: 'dealer', name: '카지노 딜러', species: 'raccoon', pose: 'sit',
      job: '게임 규칙을 정확히 진행하며 손님이 즐겁게 머물도록 돕는 사람이에요.',
      fur: '#858995', belly: '#f5eadd', earInner: '#666a73', nose: '#49464b',
      outfit: '#f1e9da', apron: '#232a29', trim: '#c9a24a',
      hat: 'visor', hatColor: '#1f2a27', prop: 'cards',
    },
    {
      id: 'barista', name: '바리스타', species: 'cat', pose: 'sit',
      job: '커피를 내리고 손님에게 따뜻한 한 잔을 건네는 사람이에요.',
      fur: '#a9805a', belly: '#f6e4cf', earInner: '#7d5a3c', nose: '#5b3d2c',
      outfit: '#f2e8d8', apron: '#2f7d6c', trim: '#f4b23c',
      hat: 'cap', hatColor: '#3a2e24', prop: 'cup',
    },
    {
      id: 'golden', name: '황금 교표', species: 'bear', pose: 'sit',
      job: '서광의 상징, 황금 교표 인형이에요. 기계에 가끔만 나타나는 행운의 인형이에요.',
      fur: '#f4b23c', belly: '#fff3cf', earInner: '#c98a1e', nose: '#7a4d12',
      outfit: '#fff3cf', apron: '#d9a521', trim: '#c23a2b',
      hat: 'cap', hatColor: '#f4b23c', prop: 'emblem',
    },
  ];
  const DOLL_BY_ID = Object.fromEntries(DOLLS.map((d) => [d.id, d]));

  /* ════════════════════════════════════════════
     3. 저장
     ════════════════════════════════════════════ */
  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : raw;
    } catch (e) { return fallback; }
  }
  function writeStore(key, value) {
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  }
  let collection = {};
  try {
    const parsed = JSON.parse(readStore(CFG.store.collection, '{}'));
    if (parsed && typeof parsed === 'object') {
      DOLLS.forEach((d) => { if (Number(parsed[d.id]) > 0) collection[d.id] = Number(parsed[d.id]); });
    }
  } catch (e) { collection = {}; }

  let soundOn = readStore(CFG.store.sound, 'on') !== 'off';

  /* ════════════════════════════════════════════
     4. 사운드 — Web Audio 합성
     ════════════════════════════════════════════ */
  const Sound = {
    ctx: null, master: null, motor: null, motorGain: null, motorFilter: null,
    ready: false,
    init() {
      if (this.ready) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        // 효과음·모터음을 배경음악보다 앞에 두기 위해 마스터를 올린다 (BGM은 0.15)
        this.master.gain.value = soundOn ? 0.85 : 0;
        this.master.connect(this.ctx.destination);
        // 모터 소리
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 62;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 240;
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        osc.connect(filt).connect(gain).connect(this.master);
        osc.start();
        this.motor = osc; this.motorFilter = filt; this.motorGain = gain;
        this.ready = true;
      } catch (e) { /* 소리 없이 계속 */ }
    },
    resume() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },
    setOn(v) {
      soundOn = v;
      writeStore(CFG.store.sound, v ? 'on' : 'off');
      if (this.master) this.master.gain.setTargetAtTime(v ? 0.85 : 0, this.ctx.currentTime, 0.02);
    },
    tone(freq, dur, { type = 'sine', gain = 0.16, slide = null, delay = 0 } = {}) {
      if (!this.ready || !soundOn) return;
      const t0 = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    },
    noise(dur, { gain = 0.12, freq = 900, delay = 0 } = {}) {
      if (!this.ready || !soundOn) return;
      const t0 = this.ctx.currentTime + delay;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass'; filt.frequency.value = freq; filt.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      src.connect(filt).connect(g).connect(this.master);
      src.start(t0);
    },
    motorLevel(v) {
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      this.motorGain.gain.setTargetAtTime(soundOn ? v * 0.05 : 0, t, 0.06);
      this.motorFilter.frequency.setTargetAtTime(180 + v * 260, t, 0.1);
    },
    close() { this.noise(0.09, { gain: 0.1, freq: 1300 }); this.tone(210, 0.14, { type: 'square', gain: 0.045, slide: 120 }); },
    grab() { this.tone(420, 0.1, { gain: 0.07, slide: 620 }); this.noise(0.06, { gain: 0.05, freq: 700 }); },
    thud() { this.tone(105, 0.16, { gain: 0.12, slide: 62 }); this.noise(0.08, { gain: 0.05, freq: 240 }); },
    slip() { this.tone(560, 0.22, { gain: 0.07, slide: 180 }); this.noise(0.12, { gain: 0.05, freq: 500 }); },
    success() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', gain: 0.11, delay: i * 0.085 }));
      this.noise(0.3, { gain: 0.03, freq: 2600, delay: 0.05 });
    },
    click() { this.tone(660, 0.05, { type: 'square', gain: 0.045 }); },
    tick() { this.tone(880, 0.05, { type: 'sine', gain: 0.04 }); },
  };

  /* 오락실 배경음악 — assets/bgm.mp3 (68초 인스트루멘탈, 반복 재생) */
  const BGM = {
    el: null,
    VOLUME: 0.15,
    ensure() {
      if (this.el) return this.el;
      try {
        this.el = new Audio('assets/bgm.mp3');
        this.el.loop = true;
        this.el.volume = this.VOLUME;
        this.el.preload = 'auto';
        this.el.muted = !soundOn;
      } catch (e) { this.el = null; }
      return this.el;
    },
    play() {
      const el = this.ensure();
      if (!el) return;
      el.volume = this.VOLUME;
      el.muted = !soundOn;
      if (!soundOn) return;
      const p = el.play();
      if (p && p.catch) p.catch(() => {});
    },
    apply() {
      const el = this.ensure();
      if (!el) return;
      el.volume = this.VOLUME;
      el.muted = !soundOn;
      if (!soundOn) { el.pause(); return; }
      if (state.roundActive) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
    },
    pause() { if (this.el && !this.el.paused) this.el.pause(); },
    resume() { if (this.el && soundOn && state.roundActive) { const p = this.el.play(); if (p && p.catch) p.catch(() => {}); } },
  };

  /* ════════════════════════════════════════════
     5. 상태
     ════════════════════════════════════════════ */
  const state = {
    phase: 'boot',
    phaseT: 0,
    prevPhase: 'boot',
    roundActive: false,
    paused: false,
    hidden: false,
    attempts: CFG.attempts,
    dropsUsed: 0,
    autoDropPending: false,
    caught: 0,
    timeLeft: CFG.aimSeconds,
    timerOn: false,
    grab: null,
    carrying: null,
    releasedDoll: null,
    holdT: 0,
    slipped: false,
    edgeRolled: false,
    lastResult: null,
    newIds: new Set(),
    moving: false,
    returnToOver: false,
  };

  /* ════════════════════════════════════════════
     6. DOM
     ════════════════════════════════════════════ */
  const dom = {
    canvas: $('#stage'),
    tries: $('#triesLeft'),
    dots: $('#triesDots'),
    caught: $('#caughtCount'),
    bookCount: $('#bookCount'),
    timeLeft: $('#timeLeft'),
    ring: $('#ringFg'),
    timer: $('#timer'),
    timerNote: $('#timerNote'),
    toast: $('#toast'),
    stick: $('#stick'),
    knob: $('#stickKnob'),
    dropBtn: $('#dropBtn'),
    startScreen: $('#startScreen'),
    startBtn: $('#startBtn'),
    bookScreen: $('#bookScreen'),
    bookBtn: $('#bookBtn'),
    bookGrid: $('#bookGrid'),
    bookSum: $('#bookSum'),
    winScreen: $('#winScreen'),
    winEyebrow: $('#winEyebrow'),
    winImg: $('#winImg'),
    winTitle: $('#winTitle'),
    winJob: $('#winJob'),
    winNote: $('#winNote'),
    winNext: $('#winNext'),
    overScreen: $('#overScreen'),
    overEyebrow: $('#overEyebrow'),
    overCaught: $('#overCaught'),
    overMsg: $('#overMsg'),
    overBook: $('#overBook'),
    retryBtn: $('#retryBtn'),
    overClose: $('#overClose'),
    helpScreen: $('#helpScreen'),
    helpBtn: $('#helpBtn'),
    soundBtn: $('#soundBtn'),
    hint: $('#clawHint'), graphicsScreen: $('#graphicsScreen'), zoom: $('#viewZoom'),
  };

  /* ════════════════════════════════════════════
     7. Three.js 준비
     ════════════════════════════════════════════ */
  let renderer, scene, camera;
  let machine, crane, dollRoot, spotLight;
  let clock;
  let PORTRAITS = {};

  const matCache = new Map();
  function mat(color, o = {}) {
    const key = color + '|' + (o.roughness ?? 0.9) + '|' + (o.metalness ?? 0) + '|' + (o.opacity ?? 1) + '|' + (o.emissive ?? '') + '|' + (o.emissiveIntensity ?? 0);

    let m = matCache.get(key);
    if (m) return m;
    m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: o.roughness ?? 0.9,
      metalness: o.metalness ?? 0,
      transparent: (o.opacity ?? 1) < 1,
      opacity: o.opacity ?? 1,
      side: o.side ?? THREE.FrontSide,
    });
    if (o.emissive) {
      m.emissive = new THREE.Color(o.emissive);
      m.emissiveIntensity = o.emissiveIntensity ?? 1;
    }
    matCache.set(key, m);
    return m;
  }

  let fabricTex = null;
  const plushMaterialCache = new Map();
  function plushMaterial(color) {
    if (plushMaterialCache.has(color)) return plushMaterialCache.get(color);
    if (!fabricTex) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const rnd = mulberry32(0x5eedc10);
      const image = ctx.createImageData(128, 128);
      for (let i = 0; i < image.data.length; i += 4) {
        const grain = Math.floor(244 + rnd() * 12);
        image.data[i] = grain;
        image.data[i + 1] = grain;
        image.data[i + 2] = grain;
        image.data[i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
      ctx.globalAlpha = 0.12;
      for (let i = 0; i < 430; i++) {
        const x = rnd() * 128, y = rnd() * 128;
        ctx.strokeStyle = i % 2 ? '#8f8075' : '#ffffff';
        ctx.lineWidth = 0.45 + rnd() * 0.45;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 0.8 + rnd() * 2.2, y - 0.4 + rnd() * 0.8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      fabricTex = new THREE.CanvasTexture(canvas);
      fabricTex.colorSpace = THREE.SRGBColorSpace;
      fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping;
      fabricTex.repeat.set(1.5, 1.5);
    }
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color), map: fabricTex, roughness: 1, metalness: 0,
    });
    plushMaterialCache.set(color, material);
    return material;
  }

  const GEO = {};
  function initGeo() {
    GEO.sphere = new THREE.SphereGeometry(1, 20, 14);
    GEO.plush = plushSphere();
    GEO.small = new THREE.SphereGeometry(1, 12, 10);
    GEO.box = new THREE.BoxGeometry(1, 1, 1);
    GEO.cyl = new THREE.CylinderGeometry(1, 1, 1, 18);
    GEO.cyl12 = new THREE.CylinderGeometry(1, 1, 1, 12);
    GEO.cone = new THREE.ConeGeometry(1, 1, 16);
    GEO.torus = new THREE.TorusGeometry(1, 0.3, 8, 18);
    GEO.torusArc = new THREE.TorusGeometry(1, 0.26, 6, 12, Math.PI);
    GEO.hair = new THREE.SphereGeometry(1, 20, 14);
  }
  function plushSphere() {
    const g = new THREE.SphereGeometry(1, 22, 16);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + 0.009 * Math.sin(x * 11.3) * Math.cos(y * 9.1) + 0.006 * Math.sin(z * 13.7 + y * 7.3);
      p.setXYZ(i, x * n, y * n, z * n);
    }
    g.computeVertexNormals();
    return g;
  }

  function addPart(parent, geo, color, pos, scale = [1, 1, 1], rot = [0, 0, 0], o = {}) {
    const mesh = new THREE.Mesh(geo, mat(color, o.mat || {}));
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = o.shadow !== false;
    mesh.receiveShadow = false;
    if (o.renderOrder) mesh.renderOrder = o.renderOrder;
    parent.add(mesh);
    return mesh;
  }

  /* ════════════════════════════════════════════
     8. 텍스처 (캔버스로 그린 글자/바닥)
     ════════════════════════════════════════════ */
  function makeTexture(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const KFONT = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  function signTexture() {
    return makeTexture(1024, 210, (g, w, h) => {
      g.fillStyle = '#fffdf7'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e8d8ba'; g.lineWidth = 10; g.strokeRect(16, 16, w - 32, h - 32);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#c23a2b';
      g.font = '900 118px ' + KFONT;
      g.fillText('왔다가게', w / 2, h * 0.47);
      g.fillStyle = '#7a5537';
      g.font = '800 26px ' + KFONT;
      g.fillText('서울관광고등학교 매점', w / 2, h * 0.85);
    });
  }

  function marqueeTexture() {
    return makeTexture(1024, 300, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#fff8e8'); grad.addColorStop(0.55, '#ffeec9'); grad.addColorStop(1, '#f9ddaa');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f4b23c'; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, h - 28);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#c23a2b';
      g.font = '900 128px ' + KFONT;
      g.fillText('왔다가게', w / 2, 118);
      g.fillStyle = '#f4b23c';
      g.fillRect(w / 2 - 150, 186, 300, 6);
      g.fillStyle = '#5b3825';
      g.font = '900 58px ' + KFONT;
      g.fillText('인형뽑기 3D', w / 2, 236);
    });
  }

  function doorTexture() {
    return makeTexture(512, 200, (g, w, h) => {
      g.fillStyle = '#fff3d8'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a26a'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#5b3825';
      g.font = '900 62px ' + KFONT;
      g.fillText('상품 배출구', w / 2, h * 0.42);
      g.fillStyle = '#b07b35';
      g.font = '800 30px ' + KFONT;
      g.fillText('PRIZE', w / 2, h * 0.75);
    });
  }

  function coinTexture() {
    return makeTexture(512, 256, (g, w, h) => {
      g.fillStyle = '#fff4d9'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f4b23c'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#5b3825';
      g.font = '900 74px ' + KFONT;
      g.fillText('무료 5회', w / 2, h * 0.4);
      g.fillStyle = '#a57c4d';
      g.font = '800 28px ' + KFONT;
      g.fillText('FREE PLAY', w / 2, h * 0.72);
    });
  }

  function badgeTexture() {
    return makeTexture(256, 120, (g, w, h) => {
      g.fillStyle = '#f4b23c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#a76d14'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#43290f';
      g.font = '900 52px ' + KFONT;
      g.fillText('SAC 08', w / 2, h * 0.44);
      g.font = '800 20px ' + KFONT;
      g.fillText('서광 오락실', w / 2, h * 0.78);
    });
  }

  function menuTexture() {
    return makeTexture(320, 400, (g, w, h) => {
      g.fillStyle = '#3d2b1e'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a26a'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffeec9';
      g.font = '900 36px ' + KFONT;
      g.fillText('오늘의 간식', w / 2, 56);
      g.strokeStyle = '#8a6a4a'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(50, 88); g.lineTo(w - 50, 88); g.stroke();
      const items = [['김밥', '2,500'], ['라면', '3,000'], ['소프트콘', '1,500'], ['우유', '1,200']];
      g.font = '800 26px ' + KFONT;
      items.forEach((it, i) => {
        g.fillStyle = '#fff3d8';
        g.textAlign = 'left'; g.fillText(it[0], 46, 128 + i * 52);
        g.textAlign = 'right'; g.fillStyle = '#f4b23c'; g.fillText(it[1], w - 46, 128 + i * 52);
      });
      g.textAlign = 'center';
      g.fillStyle = '#9c7b57'; g.font = '700 22px ' + KFONT;
      g.fillText('왔다가게 · 서울관광고', w / 2, h - 34);
    });
  }

  function floorTexture() {
    return makeTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#8d7752'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          g.fillStyle = (i + j) % 2 ? '#97805a' : '#9d8761';
          g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
        }
      }
      g.strokeStyle = '#735e3d'; g.lineWidth = 4;
      g.strokeRect(0, 0, w, h);
      g.beginPath(); g.moveTo(128, 0); g.lineTo(128, h); g.moveTo(0, 128); g.lineTo(w, 128); g.stroke();
      g.globalAlpha = 0.05; g.fillStyle = '#6b4f2e';
      for (let i = 0; i < 500; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    });
  }

  function wallTexture() {
    return makeTexture(64, 512, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#d8b184');
      grad.addColorStop(0.55, '#c69a68');
      grad.addColorStop(1, '#a67d53');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    });
  }

  /* ════════════════════════════════════════════
     9. 무대 — 왔다가게 매점 + 인형뽑기 기계
     ════════════════════════════════════════════ */
  function buildScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf3ddb6);
    scene.fog = new THREE.Fog(0xf0d6ad, 15, 30);

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 80);

    renderer.setClearColor(0xf3ddb6, 1);

    // 조명
    scene.add(new THREE.HemisphereLight(0xffeccb, 0x8d6c46, 0.28));
    const key = new THREE.DirectionalLight(0xffe7ba, 1.05);
    key.position.set(4.6, 7.4, 5.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -5; key.shadow.camera.right = 5;
    key.shadow.camera.top = 6; key.shadow.camera.bottom = -2;
    key.shadow.camera.near = 1; key.shadow.camera.far = 18;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffdcaa, 0.2);
    fill.position.set(-5.5, 3.4, 3.4);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffd6a0, 0.25);
    rim.position.set(0, 3, -6);
    scene.add(rim);

    // 바닥
    const ft = floorTexture();
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    ft.repeat.set(13, 13);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ map: ft, roughness: 0.96, metalness: 0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // 뒤 벽
    const wt = wallTexture();
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 14),
      new THREE.MeshBasicMaterial({ map: wt })
    );
    wall.position.set(0, 5.2, -9);
    scene.add(wall);

    buildStore();
    buildMachine();
    buildCrane();

    dollRoot = new THREE.Group();
    machine.add(dollRoot);
  }

  function buildStore() {
    const store = new THREE.Group();
    const bodyMat = '#c6b99c';
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.9, 2.62, 1.95), mat(bodyMat, { roughness: 0.94 }));
    body.position.set(0, 1.31, -2.72);
    body.castShadow = true; body.receiveShadow = true;
    store.add(body);

    // 컨테이너 골(주름)
    for (let x = -3.32; x <= 3.33; x += 0.31) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.17, 2.48, 0.13), mat('#d6cab0', { roughness: 0.96 }));
      rib.position.set(x, 1.31, -1.72);
      rib.castShadow = true;
      store.add(rib);
    }
    // 상단·하단 테두리
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(7.02, 0.14, 2.05), mat('#bfb093', { roughness: 0.9 }));
    topRail.position.set(0, 2.67, -2.72);
    topRail.castShadow = true;
    store.add(topRail);
    const kick = new THREE.Mesh(new THREE.BoxGeometry(7.02, 0.16, 2.05), mat('#a89173', { roughness: 0.95 }));
    kick.position.set(0, 0.08, -2.72);
    store.add(kick);

    // 간판 (기계 지붕 위로 올려 두 개의 '왔다가게'가 겹치지 않게)
    const signTex = signTexture();
    const signMats = [
      mat('#fffdf7', { roughness: 0.9 }), mat('#fffdf7', { roughness: 0.9 }),
      mat('#fffdf7', { roughness: 0.9 }), mat('#fffdf7', { roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.82 }),
      mat('#fffdf7', { roughness: 0.9 }),
    ];
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.72, 0.1), signMats);
    sign.position.set(0, 3.36, -1.66);
    sign.castShadow = true;
    store.add(sign);
    [-1.62, 1.62].forEach((x) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), mat('#8a6a4a', { roughness: 0.85 }));
      post.position.set(x, 2.95, -1.68);
      post.castShadow = true;
      store.add(post);
    });
    const signLamp = new THREE.PointLight(0xffd9a0, 0.5, 3.0, 2);
    signLamp.position.set(0, 2.98, -1.42);
    store.add(signLamp);

    // 창구 (오른쪽) — 코르게이트 앞으로 내밀어 보이게
    const winZ = -1.56;
    const winW = 1.9, winH = 1.12;
    const winGlow = new THREE.Mesh(
      new THREE.BoxGeometry(winW - 0.14, winH - 0.14, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xe8b076 })
    );
    winGlow.position.set(2.05, 1.55, winZ - 0.02);
    store.add(winGlow);
    const winGlow2 = new THREE.Mesh(
      new THREE.BoxGeometry(winW - 0.3, winH - 0.5, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xf6c894 })
    );
    winGlow2.position.set(2.05, 1.62, winZ);
    store.add(winGlow2);
    // 창틀 네 변
    [[0, winH / 2, winW, 0.1], [0, -winH / 2, winW, 0.1], [-winW / 2 + 0.05, 0, 0.1, winH], [winW / 2 - 0.05, 0, 0.1, winH]].forEach((b) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(b[2], b[3], 0.12), mat('#5b3825', { roughness: 0.8 }));
      bar.position.set(2.05 + b[0], 1.55 + b[1], winZ - 0.01);
      bar.castShadow = true;
      store.add(bar);
    });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.3, 0.06, 0.4), mat('#c23a2b', { roughness: 0.85 }));
    awning.position.set(2.05, 2.2, winZ + 0.12);
    awning.rotation.x = -0.12;
    awning.castShadow = true;
    store.add(awning);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.15, 0.09, 0.34), mat('#f6e6c6', { roughness: 0.85 }));
    counter.position.set(2.05, 0.96, winZ + 0.16);
    counter.castShadow = true;
    store.add(counter);

    // 메뉴판 (왼쪽)
    const menu = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 1.06, 0.07),
      [mat('#3d2b1e', { roughness: 0.9 }), mat('#3d2b1e', { roughness: 0.9 }), mat('#3d2b1e', { roughness: 0.9 }),
       mat('#3d2b1e', { roughness: 0.9 }),
       new THREE.MeshStandardMaterial({ map: menuTexture(), roughness: 0.85 }),
       mat('#3d2b1e', { roughness: 0.9 })]
    );
    menu.position.set(-2.28, 1.5, -1.62);
    menu.rotation.y = 0.08;
    menu.castShadow = true;
    store.add(menu);
    const menuLeg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0, 0.5), mat('#7a5138', { roughness: 0.85 }));
    menuLeg.position.set(-2.28, 0.5, -1.66);
    store.add(menuLeg);

    // 우유 크레이트
    for (let i = 0; i < 2; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.34, 0.42), mat(i ? '#d9b478' : '#e7cf9f', { roughness: 0.95 }));
      crate.position.set(-2.95, 0.18 + i * 0.35, -1.34);
      crate.rotation.y = 0.1 * (i ? -1 : 1);
      crate.castShadow = true; crate.receiveShadow = true;
      store.add(crate);
    }

    // 화분
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.26, 14), mat('#b9784d', { roughness: 0.9 }));
    pot.position.set(3.0, 0.13, -1.36);
    pot.castShadow = true;
    store.add(pot);
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(GEO.sphere, mat(i % 2 ? '#6d9a5d' : '#7cab69', { roughness: 0.9 }));
      leaf.scale.set(0.11, 0.2, 0.09);
      leaf.position.set(3.0 + Math.cos(i) * 0.13, 0.42 + (i % 3) * 0.09, -1.36 + Math.sin(i) * 0.1);
      leaf.rotation.set(Math.sin(i) * 0.4, i, Math.cos(i) * 0.3);
      leaf.castShadow = true;
      store.add(leaf);
    }

    // 매달린 전구
    [-1.5, 1.7].forEach((x, idx) => {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 5), mat('#4a3a2a', { roughness: 0.8 }));
      wire.position.set(x, 3.62, -1.2);
      store.add(wire);
      const bulb = new THREE.Mesh(GEO.sphere, mat('#ffe3a5', { emissive: '#ffcf72', emissiveIntensity: 1.6, roughness: 0.4 }));
      bulb.scale.setScalar(0.075);
      bulb.position.set(x, 3.36, -1.2);
      store.add(bulb);
      const gl = new THREE.PointLight(0xffcf8a, idx ? 0.55 : 0.45, 3.2, 2);
      gl.position.set(x, 3.3, -1.15);
      store.add(gl);
    });

    scene.add(store);
  }

  function buildMachine() {
    machine = new THREE.Group();
    scene.add(machine);

    const cream = '#fff3d9';
    const cream2 = '#f7e3bd';
    const brown = '#5b3825';
    const gold = '#f4b23c';

    // 받침대
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.94, 1.5), mat(cream, { roughness: 0.72 }));
    base.position.set(0, 0.47, 0);
    base.castShadow = true; base.receiveShadow = true;
    machine.add(base);

    const kick = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.16, 1.54), mat(brown, { roughness: 0.8 }));
    kick.position.set(0, 0.08, 0);
    kick.castShadow = true;
    machine.add(kick);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.06, 1.54), mat(gold, { roughness: 0.4, metalness: 0.35 }));
    belt.position.set(0, 0.86, 0);
    machine.add(belt);

    // 놀이 바닥
    const floorPlate = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.06, 1.42), mat('#e8cda0', { roughness: 0.9 }));
    floorPlate.position.set(0, 0.95, 0);
    floorPlate.receiveShadow = true;
    machine.add(floorPlate);

    // 안쪽 뒷판 — 인형이 배경에 묻히지 않게
    const backTex = makeTexture(512, 320, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#f0d4a4');
      grad.addColorStop(0.55, '#e4bd85');
      grad.addColorStop(1, '#c2925a');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      // 위에서 내려오는 조명 느낌의 부드러운 세로 그라데이션
      // (인형 뒤에 둥둥 떠 보이던 반투명 원형 하이라이트/링은 제거)
      const lamp = g.createLinearGradient(0, 0, 0, h);
      lamp.addColorStop(0, 'rgba(255,243,214,0.60)');
      lamp.addColorStop(0.40, 'rgba(255,231,188,0.10)');
      lamp.addColorStop(1, 'rgba(120,80,40,0.18)');
      g.fillStyle = lamp; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.72; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#b9382b'; g.font = '900 38px ' + KFONT;
      g.fillText('왔다가게', w / 2, 40);
      g.fillStyle = '#7d5230'; g.font = '800 17px ' + KFONT;
      g.fillText('오늘도 하나 뽑아 볼까?', w / 2, 74);
      g.globalAlpha = 1;
    });
    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(2.22, 1.44, 0.03),
      [mat('#e0b784'), mat('#e0b784'), mat('#e0b784'), mat('#e0b784'),
       new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.92 }), mat('#e0b784')]
    );
    backPanel.position.set(0, 1.7, -0.702);
    backPanel.receiveShadow = true;
    machine.add(backPanel);

    // 배출구 구멍
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.46), mat('#241610', { roughness: 1 }));
    hole.position.set(CFG.chute.x, 0.975, CFG.chute.z);
    machine.add(hole);
    const rimY = 0.982;
    [[0, 0.25, 0.5, 0.05], [0, -0.25, 0.5, 0.05], [0.25, 0, 0.05, 0.5], [-0.25, 0, 0.05, 0.5]].forEach((r) => {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(r[2], 0.03, r[3]), mat(gold, { roughness: 0.45, metalness: 0.4 }));
      rim.position.set(CFG.chute.x + r[0], rimY, CFG.chute.z + r[1]);
      machine.add(rim);
    });
    // 구멍 안쪽 깊이감
    const tunnel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.4), mat('#150d08', { roughness: 1 }));
    tunnel.position.set(CFG.chute.x, 0.86, CFG.chute.z);
    machine.add(tunnel);

    // 유리
    // 유리 — 한 겹으로만 그리고(양면 렌더 제거) 깊이 쓰기를 꺼서
    // 인형과 겹칠 때 면끼리 깜빡이거나 깨져 보이지 않게 한다.
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xd8e8f2, roughness: 0.05, metalness: 0.05, transparent: true, opacity: 0.14,
      side: THREE.FrontSide, depthWrite: false, depthTest: true,
    });
    // 유리 면마다 renderOrder를 달리해 투명 정렬이 흔들리지 않게 한다.
    // 뒷유리(z=-0.725)는 불투명 backPanel(z=-0.702) 바로 뒤라 화면에 보이지 않고
    // 오버드로우만 늘리므로 그리지 않는다.
    const pane = (w, h, d, x, y, z, order) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat);
      m.position.set(x, y, z);
      m.renderOrder = order;
      machine.add(m);
    };
    const glassH = 1.48;
    const glassY = 0.98 + glassH / 2;
    pane(2.24, glassH, 0.025, 0, glassY, 0.725, 20);   // 앞유리
    pane(0.025, glassH, 1.45, 1.115, glassY, 0, 18);    // 오른쪽 유리
    pane(0.025, glassH, 1.45, -1.115, glassY, 0, 19);   // 왼쪽 유리

    // 유리 반사 시인성
    const sheenTex = makeTexture(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const grad = g.createLinearGradient(0, h, w, 0);
      grad.addColorStop(0.30, 'rgba(255,255,255,0)');
      grad.addColorStop(0.46, 'rgba(255,255,255,0.55)');
      grad.addColorStop(0.54, 'rgba(255,255,255,0)');
      grad.addColorStop(0.72, 'rgba(255,255,255,0)');
      grad.addColorStop(0.79, 'rgba(255,255,255,0.32)');
      grad.addColorStop(0.86, 'rgba(255,255,255,0)');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    });
    const sheen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.22, 1.44),
      new THREE.MeshBasicMaterial({ map: sheenTex, transparent: true, opacity: 0.7, depthWrite: false })
    );
    sheen.position.set(0, glassY, 0.742);
    sheen.renderOrder = 21;
    machine.add(sheen);

    // 기둥
    [[1.12, 0.735], [1.12, -0.735], [-1.12, 0.735], [-1.12, -0.735]].forEach(([x, z]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, glassH + 0.1, 0.07), mat(brown, { roughness: 0.65 }));
      post.position.set(x, glassY, z);
      post.castShadow = true;
      machine.add(post);
    });

    // 상단 프레임 + 간판
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.07, 1.5), mat(brown, { roughness: 0.7 }));
    frame.position.set(0, 2.47, 0);
    machine.add(frame);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.34, 1.6), mat(cream, { roughness: 0.7 }));
    roof.position.set(0, 2.66, 0);
    roof.castShadow = true;
    machine.add(roof);

    const roofGold = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.045, 1.62), mat(gold, { roughness: 0.4, metalness: 0.35 }));
    roofGold.position.set(0, 2.5, 0);
    machine.add(roofGold);

    const marquee = new THREE.Mesh(
      new THREE.BoxGeometry(2.28, 0.3, 0.06),
      [mat(cream2), mat(cream2), mat(cream2), mat(cream2), new THREE.MeshStandardMaterial({ map: marqueeTexture(), roughness: 0.8 }), mat(cream2)]
    );
    marquee.position.set(0, 2.67, 0.79);
    machine.add(marquee);

    // 탑뷰에서 지붕을 열어 내부를 보여 주기 위한 목록
    machine.userData.roofParts = [roof, roofGold, frame, marquee];

    // 마퀴 전구 — 오락기 느낌
    const bulbMat = mat('#fff2c8', { emissive: '#ffcf78', emissiveIntensity: 1.7, roughness: 0.45 });
    for (let i = -3; i <= 3; i++) {
      const b = new THREE.Mesh(GEO.sphere, bulbMat);
      b.scale.setScalar(0.032);
      b.position.set(i * 0.34, 2.492, 0.838);
      machine.add(b);
    }
    const redStripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.03, 0.02), mat('#c23a2b', { roughness: 0.7 }));
    redStripe.position.set(0, 0.46, 0.766);
    machine.add(redStripe);

    // 앞면 패널 (무료 5회)
    const coinPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.4, 0.05),
      [mat(gold, { roughness: 0.5, metalness: 0.25 }), mat(gold), mat(gold), mat(gold),
       new THREE.MeshStandardMaterial({ map: coinTexture(), roughness: 0.8 }), mat(gold)]
    );
    coinPanel.position.set(0.62, 0.55, 0.765);
    machine.add(coinPanel);
    // 코인 투입구·반환 버튼은 아래 앞면 패널로 분리 — 명판 글자를 가리지 않게
    const slotFrame = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.025), mat(gold, { roughness: 0.4, metalness: 0.5 }));
    slotFrame.position.set(0.30, 0.295, 0.772);
    machine.add(slotFrame);
    const slotHole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.062, 0.012), mat('#241610', { roughness: 1 }));
    slotHole.position.set(0.30, 0.295, 0.787);
    machine.add(slotHole);
    const coinBtn = new THREE.Mesh(GEO.cyl, mat('#c23a2b', { roughness: 0.4 }));
    coinBtn.scale.set(0.038, 0.016, 0.038);
    coinBtn.rotation.x = Math.PI / 2;
    coinBtn.position.set(0.50, 0.295, 0.779);
    machine.add(coinBtn);
    const coinBtnRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 18), mat(gold, { roughness: 0.35, metalness: 0.5 }));
    coinBtnRing.position.set(0.50, 0.295, 0.779);
    machine.add(coinBtnRing);

    // 앞면 하단 패널
    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.24, 0.03), mat('#6b452c', { roughness: 0.82 }));
    frontPanel.position.set(0, 0.28, 0.762);
    machine.add(frontPanel);
    const frontLine = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.025, 0.035), mat(gold, { roughness: 0.4, metalness: 0.4 }));
    frontLine.position.set(0, 0.405, 0.763);
    machine.add(frontLine);
    const arcadeBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.14, 0.02),
      [mat('#f4b23c'), mat('#f4b23c'), mat('#f4b23c'), mat('#f4b23c'),
       new THREE.MeshStandardMaterial({ map: badgeTexture(), roughness: 0.7 }), mat('#f4b23c')]
    );
    arcadeBadge.position.set(0.06, 0.6, 0.762);
    machine.add(arcadeBadge);

    // 상품 배출구 — 라벨은 위에, 아래는 어두운 입구
    const doorLabel = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.17, 0.04),
      [mat('#fff3d8'), mat('#fff3d8'), mat('#fff3d8'), mat('#fff3d8'),
       new THREE.MeshStandardMaterial({ map: doorTexture(), roughness: 0.85 }), mat('#fff3d8')]
    );
    doorLabel.position.set(CFG.chute.x, 0.7, 0.766);
    machine.add(doorLabel);
    const doorOpen = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.04), mat('#2c1b11', { roughness: 1 }));
    doorOpen.position.set(CFG.chute.x, 0.43, 0.762);
    machine.add(doorOpen);
    const doorRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.014, 6, 22), mat(gold, { roughness: 0.4, metalness: 0.45 }));
    doorRim.rotation.x = Math.PI / 2;
    doorRim.scale.set(1, 1, 0.6);
    doorRim.position.set(CFG.chute.x, 0.575, 0.766);
    machine.add(doorRim);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.015), mat('#40291a', { roughness: 0.9 }));
    flap.position.set(CFG.chute.x, 0.43, 0.784);
    flap.rotation.x = -0.08;
    machine.add(flap);

    // 측면 장식
    [[1.253, 0], [-1.253, 0]].forEach(([x]) => {
      const deco = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 1.0), mat(gold, { roughness: 0.5, metalness: 0.3 }));
      deco.position.set(x, 0.5, 0);
      machine.add(deco);
    });

    // 측면 8번 배지 — 유리 옆 허공에 떠 보이지 않도록 베이스 측면 앞쪽에 붙인다
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20), mat(brown, { roughness: 0.6 }));
    badge.rotation.z = Math.PI / 2;
    badge.position.set(-1.258, 0.50, -0.62);
    machine.add(badge);
    const badgeRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 20), mat(gold, { roughness: 0.35, metalness: 0.5 }));
    badgeRing.rotation.y = Math.PI / 2;
    badgeRing.position.set(-1.272, 0.50, -0.62);
    machine.add(badgeRing);

    // 기계 내부 조명
    spotLight = new THREE.PointLight(0xffdca8, 0.85, 3.4, 2);
    spotLight.position.set(0, 2.26, 0.1);
    machine.add(spotLight);
    const innerGlow = new THREE.PointLight(0xffe9c4, 0.55, 2.8, 2);
    innerGlow.position.set(0, 2.18, -0.45);
    machine.add(innerGlow);
    const lightBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.035, 0.035),
      new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffd79a, emissiveIntensity: 1.4, roughness: 0.5 })
    );
    lightBar.position.set(0, 2.42, -0.56);
    machine.add(lightBar);
    const clawFill = new THREE.PointLight(0xfff0d4, 0.5, 1.9, 2);
    clawFill.position.set(0, 2.36, 0.42);
    machine.add(clawFill);
  }

  function buildCrane() {
    crane = {
      x: 0, z: 0, hubY: CFG.clawHome, open: 0, openTarget: 0,
      px: 0, pz: 0, vx: 0, vz: 0, pvx: 0, pvz: 0,
      beam: null, carriage: null, cable: null, hub: null, fingers: [],
    };
    const brown = '#5b3825';
    const gold = '#f4b23c';

    // 레일
    [-1.06, 1.06].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 1.44), mat(brown, { roughness: 0.6 }));
      rail.position.set(x, 2.38, 0);
      machine.add(rail);
    });

    // 빔 (Z 이동)
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.055, 0.055), mat(brown, { roughness: 0.55 }));
    beam.position.set(0, 2.38, 0);
    beam.castShadow = true;
    machine.add(beam);
    crane.beam = beam;

    // 캐리지 (X 이동)
    const carriage = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.2), mat('#6a4a30', { roughness: 0.5 }));
    cBody.castShadow = true;
    carriage.add(cBody);
    const cTrim = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.028, 0.21), mat(gold, { roughness: 0.35, metalness: 0.5 }));
    cTrim.position.y = 0.055;
    carriage.add(cTrim);
    carriage.position.set(0, 2.29, 0);
    machine.add(carriage);
    crane.carriage = carriage;

    // 케이블
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 6), mat('#5f5a50', { roughness: 0.7, metalness: 0.2 }));
    cable.position.set(0, 2.1, 0);
    machine.add(cable);
    crane.cable = cable;

    // 집게 몸통 — 참고 이미지 스타일: 분홍·마젠타 돔 캡 + 금색 밴드
    const hub = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.108, 22, 12, 0, TAU, 0, Math.PI / 2), mat('#e83e8c', { roughness: 0.32, metalness: 0.1 }));
    dome.position.y = 0.028;
    dome.castShadow = true;
    hub.add(dome);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.116, 0.055, 20), mat(gold, { roughness: 0.3, metalness: 0.7 }));
    band.position.y = 0.0;
    band.castShadow = true;
    hub.add(band);
    const bandRim = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.011, 8, 22), mat(gold, { roughness: 0.3, metalness: 0.7 }));
    bandRim.rotation.x = Math.PI / 2;
    bandRim.position.y = -0.027;
    hub.add(bandRim);
    const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14), mat('#8a6f7d', { roughness: 0.4, metalness: 0.5 }));
    hubCore.position.y = -0.05;
    hub.add(hubCore);
    hub.scale.setScalar(1.72);
    hub.position.set(0, CFG.clawHome, 0);
    machine.add(hub);
    crane.hub = hub;

    const guide = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(.185,.212,36),
      new THREE.MeshBasicMaterial({color:0xffc93c,side:THREE.DoubleSide,depthWrite:false,transparent:true,opacity:.95}));
    ring.rotation.x = -Math.PI/2;
    const backing = new THREE.Mesh(new THREE.RingGeometry(.17,.227,36),
      new THREE.MeshBasicMaterial({color:0x523915,side:THREE.DoubleSide,depthWrite:false,transparent:true,opacity:.55}));
    backing.rotation.x=-Math.PI/2;backing.position.y=-.003;
    // 가장 잘 잡히는 자리(중심) 표시 — 작은 점
    const sweet = new THREE.Mesh(new THREE.CircleGeometry(0.042, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.55, depthWrite: false }));
    sweet.rotation.x = -Math.PI / 2;
    sweet.position.y = 0.001;
    guide.add(backing, ring, sweet);
    const dots=[];
    const dotMat=new THREE.MeshBasicMaterial({color:0xffc93c,transparent:true,opacity:.9,depthWrite:false});
    const dotGeo=new THREE.SphereGeometry(.02,8,6);
    for(let i=0;i<9;i++){
      const dot=new THREE.Mesh(dotGeo,dotMat);
      dots.push(dot);guide.add(dot);
    }
    guide.visible=false;machine.add(guide);
    crane.guide=guide;crane.guideDots=dots;crane.guideRing=ring;
    crane.guideBacking=backing;crane.guideSweet=sweet;crane.guideDotMat=dotMat;
    // 집게 바로 아래 바닥에 떨어지는 그림자 원 — 앞 시점에서도 깊이를 가늠하게 한다
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 28),
      new THREE.MeshBasicMaterial({ color: 0x3a2212, transparent: true, opacity: 0.45, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.renderOrder = 2;
    shadowDisc.visible = false;
    machine.add(shadowDisc);
    crane.shadowDisc = shadowDisc;
    // 집게에서 바닥까지 이어지는 점선 낙하선
    const dropLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0),
    ]);
    const dropLine = new THREE.Line(dropLineGeo, new THREE.LineDashedMaterial({
      color: 0xffc93c, dashSize: 0.09, gapSize: 0.07, transparent: true, opacity: 0.85, depthWrite: false,
    }));
    dropLine.computeLineDistances();
    dropLine.visible = false;
    dropLine.renderOrder = 4;
    machine.add(dropLine);
    crane.dropLine = dropLine;
    // 바닥 깊이선 — 앞 시점에서도 앞뒤 깊이를 가늠하게 한다 (앞쪽 유리에서 집게 아래까지)
    const depthLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1),
    ]);
    const depthLine = new THREE.Line(depthLineGeo, new THREE.LineDashedMaterial({
      color: 0xffc93c, dashSize: 0.07, gapSize: 0.05, transparent: true, opacity: 0.7, depthWrite: false,
    }));
    depthLine.computeLineDistances();
    depthLine.visible = false;
    depthLine.renderOrder = 4;
    machine.add(depthLine);
    crane.depthLine = depthLine;

    // 손가락 3개 — 참고 이미지 스타일: 가늘고 마디 있는 핑크빛 다리, 끝이 살짝 안쪽으로 굽음
    // (닿는 길이·개폐 회전 구조는 기존과 동일해 잡기 판정은 그대로)
    const pink = '#f27fb8';
    const pinkDeep = '#e85d9e';
    const segGeo = new THREE.CylinderGeometry(0.011, 0.009, 0.15, 8);
    const seg2Geo = new THREE.CylinderGeometry(0.009, 0.007, 0.13, 8);
    for (let i = 0; i < 3; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 3) * TAU;
      const arm = new THREE.Group();
      const upper = new THREE.Mesh(segGeo, mat(pink, { roughness: 0.35, metalness: 0.15 }));
      upper.position.set(0.028, -0.085, 0);
      upper.rotation.z = 0.1;
      upper.castShadow = true;
      arm.add(upper);
      const knee = new THREE.Mesh(GEO.sphere, mat(pinkDeep, { roughness: 0.35, metalness: 0.2 }));
      knee.scale.setScalar(0.017);
      knee.position.set(0.036, -0.158, 0);
      arm.add(knee);
      const lower = new THREE.Mesh(seg2Geo, mat(pink, { roughness: 0.35, metalness: 0.15 }));
      lower.position.set(0.016, -0.215, 0);
      // 기울기 부호 수정: +0.48이면 아래쪽 원통이 무릎(0.036,-0.158)과 끝부분(-0.004,-0.272)
      // 모두에서 0.05씩 어긋나 열린 상태에서 다리가 떠 보인다. -0.34면 양쪽 끝이 관절 공 안에 들어간다.
      lower.rotation.z = -0.34;
      lower.castShadow = true;
      arm.add(lower);
      const tip = new THREE.Mesh(GEO.sphere, mat(pinkDeep, { roughness: 0.35, metalness: 0.2 }));
      tip.scale.setScalar(0.013);
      tip.position.set(-0.004, -0.272, 0);
      arm.add(tip);
      const joint = new THREE.Mesh(GEO.sphere, mat(gold, { roughness: 0.35, metalness: 0.6 }));
      joint.scale.setScalar(0.02);
      joint.position.set(0.028, -0.015, 0);
      arm.add(joint);
      pivot.add(arm);
      pivot.userData.arm = arm;
      hub.add(pivot);
      crane.fingers.push(pivot);
    }
  }

  let CONTACT_TEX = null;
  function contactTexture() {
    if (CONTACT_TEX) return CONTACT_TEX;
    CONTACT_TEX = makeTexture(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 3, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(58,34,18,0.55)');
      gr.addColorStop(0.55, 'rgba(58,34,18,0.26)');
      gr.addColorStop(1, 'rgba(58,34,18,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    return CONTACT_TEX;
  }

  /* ════════════════════════════════════════════
     10. 인형 만들기
     ════════════════════════════════════════════ */
  function buildDoll(def) {
    const g = new THREE.Group();
    const soft = (color, pos, scale, rot = [0, 0, 0], shadow = true) => {
      const mesh = new THREE.Mesh(GEO.plush, plushMaterial(color));
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.scale.set(scale[0], scale[1], scale[2]);
      mesh.rotation.set(rot[0], rot[1], rot[2]);
      mesh.castShadow = shadow;
      mesh.receiveShadow = false;
      g.add(mesh);
      return mesh;
    };
    const trim = def.trim;
    const fur = def.fur;
    const cream = def.belly;
    // 황금 교표는 금빛 몸에 금빛 모자가 묻혀 곰인지 장식인지 구분이 안 돼, 모자는 빨강으로 바꾼다
    const hatColor = def.id === 'golden' ? '#c23a2b' : def.hatColor;

    // 치비 비율 — 참고 이미지처럼 몸보다 큰 둥근 머리, 작고 동글한 몸, 짧은 팔다리.
    soft(fur, [0, 0.148, -0.005], [0.142, 0.115, 0.13]);
    soft(cream, [0, 0.145, 0.112], [0.088, 0.068, 0.032], [0, 0, 0], false);
    [-1, 1].forEach((s) => {
      soft(fur, [s * 0.118, 0.16, 0.034], [0.052, 0.058, 0.055], [0, 0, -s * 0.34]);
      soft(fur, [s * 0.132, 0.098, 0.086], [0.04, 0.036, 0.038]);
      soft('#f3b6ab', [s * 0.132, 0.096, 0.122], [0.019, 0.014, 0.008], [0, 0, 0], false);
      soft(fur, [s * 0.064, 0.052, 0.042], [0.06, 0.042, 0.06]);
      soft('#f4b8aa', [s * 0.064, 0.047, 0.092], [0.024, 0.014, 0.008], [0, 0, 0], false);
    });

    // Little tails make the silhouettes read as stuffed animals from the side.
    if (def.species === 'fox') {
      soft(fur, [0.015, 0.105, -0.16], [0.072, 0.062, 0.105], [0.18, 0, -0.24]);
      soft('#fff1da', [0.023, 0.105, -0.235], [0.052, 0.047, 0.042]);
    } else if (def.species === 'bunny') {
      soft('#fff4e4', [0, 0.093, -0.15], [0.051, 0.051, 0.047]);
    } else {
      soft(def.species === 'raccoon' ? '#d7d1c5' : fur, [0, 0.11, -0.15], [0.047, 0.047, 0.052]);
    }

    // Head and a pale muzzle: no skin, hair, sharp human nose or realistic face.
    soft(fur, [0, 0.325, 0.036], [0.168, 0.15, 0.15]);
    if (def.species === 'penguin') {
      soft('#fff3d9', [0, 0.319, 0.158], [0.104, 0.088, 0.028], [0, 0, 0], false);
    } else if (def.species === 'raccoon') {
      [-1, 1].forEach((s) => soft('#5b5d66', [s * 0.056, 0.344, 0.172], [0.046, 0.032, 0.016], [0, 0, s * 0.16], false));
    }
    if (def.species !== 'penguin') {
      [-1, 1].forEach((s) => soft(cream, [s * 0.031, 0.292, 0.178], [0.04, 0.03, 0.022], [0, 0, s * 0.1], false));
    }
    [-1, 1].forEach((s) => {
      const eyeZ = 0.19;
      soft('#efa4a0', [s * 0.094, 0.30, 0.172], [0.024, 0.015, 0.008], [0, 0, s * 0.12], false);
      addPart(g, GEO.small, '#332b2a', [s * 0.055, 0.345, eyeZ], [0.017, 0.021, 0.011], [0, 0, 0], { shadow: false, mat: { roughness: 0.24 } });
      addPart(g, GEO.small, '#fffaf0', [s * 0.059, 0.352, eyeZ + 0.008], [0.006, 0.0065, 0.003], [0, 0, 0], { shadow: false, mat: { roughness: 0.2 } });
    });
    if (def.species === 'penguin') {
      addPart(g, GEO.cone, def.nose, [0, 0.30, 0.199], [0.018, 0.022, 0.016], [Math.PI / 2, 0, 0], { shadow: false });
    } else {
      addPart(g, GEO.small, def.nose, [0, 0.306, 0.202], [0.012, 0.009, 0.008], [0, 0, 0], { shadow: false, mat: { roughness: 0.65 } });
    }
    addPart(g, GEO.torusArc, '#8b5b56', [0, 0.282, 0.199], [0.013, 0.012, 0.006], [0, 0, Math.PI], { shadow: false });

    // Rounded ears with a soft inset; species-specific shapes stay easy to read.
    const ears = {
      bunny: { y: 0.443, outer: [0.043, 0.096, 0.034], inner: [0.021, 0.068, 0.009], x: 0.108, tilt: 0.12 },
      bear: { y: 0.436, outer: [0.052, 0.054, 0.038], inner: [0.026, 0.029, 0.009], x: 0.118, tilt: 0.02 },
      cat: { y: 0.439, outer: [0.045, 0.072, 0.034], inner: [0.023, 0.043, 0.009], x: 0.11, tilt: 0.2 },
      fox: { y: 0.443, outer: [0.043, 0.077, 0.034], inner: [0.021, 0.046, 0.009], x: 0.11, tilt: 0.16 },
      puppy: { y: 0.362, outer: [0.045, 0.078, 0.038], inner: [0.022, 0.047, 0.009], x: 0.136, tilt: 0.62 },
      raccoon: { y: 0.436, outer: [0.046, 0.05, 0.036], inner: [0.021, 0.025, 0.009], x: 0.118, tilt: 0.03 },
      penguin: { y: 0.402, outer: [0.035, 0.046, 0.035], inner: [0.018, 0.026, 0.008], x: 0.148, tilt: 0.05 },
    }[def.species];
    [-1, 1].forEach((s) => {
      soft(fur, [s * ears.x, ears.y, 0.006], ears.outer, [0, 0, -s * ears.tilt]);
      if (def.species !== 'penguin') {
        soft(def.earInner, [s * ears.x, ears.y, 0.039], ears.inner, [0, 0, -s * ears.tilt], false);
      }
    });

    // Soft career bib and bow, then a tiny prop rather than a rigid full-size outfit.
    soft(def.apron, [0, 0.12, 0.148], [0.084, 0.06, 0.02], [0, 0, 0], false);
    [-1, 1].forEach((s) => {
      soft(trim, [s * 0.019, 0.208, 0.142], [0.033, 0.022, 0.019], [0, 0, s * 0.35], false);
    });
    soft(trim, [0, 0.208, 0.154], [0.014, 0.014, 0.013], [0, 0, 0], false);
    addPart(g, GEO.small, trim, [0, 0.128, 0.168], [0.007, 0.007, 0.004], [0, 0, 0], { shadow: false });

    // Plush-sized versions of each tiny job accessory.
    if (def.hat === 'toque') {
      soft(hatColor, [0, 0.458, 0.025], [0.095, 0.05, 0.086]);
      soft(hatColor, [0, 0.472, 0.025], [0.061, 0.044, 0.061]);
      soft(trim, [0, 0.433, 0.03], [0.1, 0.015, 0.09], [0, 0, 0], false);
    } else if (def.hat === 'baker') {
      [-1, 0, 1].forEach((s) => soft(hatColor, [s * 0.039, 0.459 + (s === 0 ? 0.012 : 0), 0.022], [0.058, 0.05, 0.065]));
    } else if (def.hat === 'cap' || def.hat === 'visor') {
      soft(hatColor, [0, 0.452, 0.019], [0.11, 0.04, 0.095]);
      soft(hatColor, [0, 0.442, 0.071], [0.115, 0.015, 0.052], [0.08, 0, 0], false);
      soft(trim, [0, 0.437, 0.021], [0.104, 0.01, 0.082], [0, 0, 0], false);
    } else if (def.hat === 'pillbox') {
      soft(hatColor, [0, 0.457, 0.025], [0.098, 0.038, 0.086]);
      soft('#f4b23c', [0, 0.438, 0.045], [0.09, 0.01, 0.012], [0, 0, 0], false);
    }

    const prop = new THREE.Group();
    prop.position.set(0.125, 0.145, 0.105);
    prop.scale.setScalar(0.92);
    if (def.id === 'golden') prop.scale.setScalar(1.35);
    g.add(prop);
    buildProp(prop, def);

    if (def.id === 'golden') {
      // 가슴 교표 배지 — 멀리서도 곰 인형임을 알 수 있게
      addPart(g, GEO.torus, '#c23a2b', [0, 0.195, 0.142], [0.042, 0.042, 0.042], [0, 0, 0], { shadow: false, mat: { roughness: 0.35, metalness: 0.5 } });
      addPart(g, GEO.cyl, '#f4b23c', [0, 0.195, 0.146], [0.028, 0.005, 0.028], [Math.PI / 2, 0, 0], { shadow: false, mat: { roughness: 0.3, metalness: 0.7 } });
      addPart(g, GEO.small, '#c23a2b', [0, 0.195, 0.152], [0.008, 0.008, 0.005], [0, 0, 0], { shadow: false, mat: { roughness: 0.5 } });
      // 금빛 후광 — 다른 인형과 확실히 구분되게 (반짝임은 loop에서 조절)
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
      const glow = new THREE.Mesh(GEO.sphere, glowMat);
      glow.position.set(0, 0.225, 0);
      glow.scale.setScalar(0.36);
      glow.renderOrder = 5;
      glow.userData.noBounds = true;
      g.add(glow);
      goldenGlows.push(glow);
    }

    g.userData.def = def;
    g.userData.species = def.species;
    return g;
  }

  function buildProp(parent, def) {
    const P = (geo, color, pos, scale, rot, o) => addPart(parent, geo, color, pos, scale, rot || [0, 0, 0], o || {});
    if (def.prop === 'pan') {
      P(GEO.cyl, '#3b3a3d', [0.105, 0.02, 0.055], [0.055, 0.01, 0.055], [0, 0, 0.1], { mat: { roughness: 0.35, metalness: 0.7 } });
      P(GEO.box, '#3b3a3d', [0.155, 0.026, 0.055], [0.07, 0.012, 0.024], [0, 0, -0.15], { mat: { roughness: 0.4, metalness: 0.6 } });
    } else if (def.prop === 'baguette') {
      P(GEO.sphere, '#d9a25b', [0.125, 0.035, 0.045], [0.036, 0.105, 0.036], [0, 0, 0.7], { mat: { roughness: 0.95 } });
      [0.0, 0.045, 0.09].forEach((y, i) => P(GEO.box, '#b7803d', [0.145 - i * 0.032, 0.05 + y, 0.078], [0.05, 0.008, 0.006], [0, 0, 0.7], { shadow: false }));
    } else if (def.prop === 'cake') {
      P(GEO.cyl, '#fdf4e2', [0.13, 0.03, 0.045], [0.058, 0.055, 0.058], [0, 0, 0], { mat: { roughness: 0.9 } });
      P(GEO.cyl, '#f6aec0', [0.13, 0.062, 0.045], [0.06, 0.016, 0.06], [0, 0, 0], { mat: { roughness: 0.85 } });
      P(GEO.small, '#c23a2b', [0.13, 0.082, 0.045], [0.016, 0.016, 0.016], [0, 0, 0], { mat: { roughness: 0.5 } });
    } else if (def.prop === 'bell') {
      P(GEO.sphere, '#f4b23c', [0.12, 0.032, 0.05], [0.05, 0.038, 0.05], [0, 0, 0], { mat: { roughness: 0.3, metalness: 0.75 } });
      P(GEO.cyl, '#f4b23c', [0.12, 0.062, 0.05], [0.012, 0.022, 0.012], [0, 0, 0], { mat: { roughness: 0.3, metalness: 0.75 } });
      P(GEO.cyl, '#c8871f', [0.12, 0.008, 0.05], [0.055, 0.012, 0.055], [0, 0, 0], { mat: { roughness: 0.4, metalness: 0.6 } });
    } else if (def.prop === 'wings') {
      [-1, 1].forEach((s) => {
        P(GEO.box, '#f4b23c', [-0.052, 0.198 + (s > 0 ? 0.012 : 0), 0.118 + 0.001], [0.045, 0.008, 0.005], [0, 0, s * 0.18], { shadow: false, mat: { roughness: 0.35, metalness: 0.6 } });
      });
      P(GEO.small, '#f4b23c', [-0.052, 0.206, 0.121], [0.009, 0.009, 0.006], [0, 0, 0], { shadow: false, mat: { roughness: 0.35, metalness: 0.6 } });
    } else if (def.prop === 'shaker') {
      P(GEO.cyl, '#c9d0d8', [0.12, 0.04, 0.05], [0.036, 0.08, 0.036], [0, 0, 0.08], { mat: { roughness: 0.25, metalness: 0.85 } });
      P(GEO.cyl, '#aab2bb', [0.116, 0.088, 0.05], [0.028, 0.026, 0.028], [0, 0, 0.08], { mat: { roughness: 0.25, metalness: 0.85 } });
      P(GEO.cyl, '#ffe0b0', [0.158, 0.03, 0.06], [0.03, 0.055, 0.03], [0, 0, 0], { mat: { roughness: 0.2, metalness: 0.1, opacity: 0.9 } });
      P(GEO.cyl, '#ff9d4d', [0.158, 0.014, 0.06], [0.028, 0.028, 0.028], [0, 0, 0], { shadow: false });
    } else if (def.prop === 'cards') {
      [-0.05, 0, 0.05].forEach((r, i) => {
        P(GEO.box, i === 1 ? '#f4b23c' : '#fffdf5', [0.13, 0.035, 0.045], [0.052, 0.072, 0.004], [0.15, r, 0.05], { shadow: false, mat: { roughness: 0.7 } });
      });
    } else if (def.prop === 'cup') {
      P(GEO.cyl, '#fffaf0', [0.125, 0.04, 0.05], [0.045, 0.055, 0.045], [0, 0, 0], { mat: { roughness: 0.6 } });
      P(GEO.cyl, '#6b4226', [0.125, 0.068, 0.05], [0.038, 0.008, 0.038], [0, 0, 0], { mat: { roughness: 0.5 } });
      P(GEO.box, '#fffaf0', [0.178, 0.04, 0.05], [0.012, 0.03, 0.012], [0, 0, 0], { shadow: false, mat: { roughness: 0.6 } });
      P(GEO.cyl, '#2f7d6c', [0.125, 0.012, 0.05], [0.05, 0.01, 0.05], [0, 0, 0], { mat: { roughness: 0.6 } });
    } else if (def.prop === 'emblem') {
      P(GEO.cyl, '#f4b23c', [0.125, 0.04, 0.05], [0.055, 0.012, 0.055], [0, 0, 0.1], { mat: { roughness: 0.3, metalness: 0.7 } });
      P(GEO.small, '#c23a2b', [0.125, 0.048, 0.05], [0.02, 0.02, 0.008], [0, 0, 0], { shadow: false, mat: { roughness: 0.5 } });
      P(GEO.box, '#fff3cf', [0.125, 0.075, 0.05], [0.014, 0.028, 0.006], [0, 0, 0], { shadow: false, mat: { roughness: 0.5 } });
    }
  }

  /* ════════════════════════════════════════════
     11. 인형 배치
     ════════════════════════════════════════════ */
  let dolls = [];
  let goldenGlows = [];

  function clearDolls() {
    goldenGlows = [];
    dolls.forEach((d) => {
      dollRoot.remove(d.group);
      if (d.shadow) { dollRoot.remove(d.shadow); d.shadow.geometry.dispose(); d.shadow.material.dispose(); }
    });
    dolls = [];
  }

  // 반투명 후광 같은 장식 메시는 크기 계산에서 뺀다
  function solidBox(group) {
    const box = new THREE.Box3(), tmp = new THREE.Box3();
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      for (let p = o; p && p !== group.parent; p = p.parent) if (p.userData && p.userData.noBounds) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      box.union(tmp);
    });
    return box;
  }

  // 인형의 실제 메쉬 상자(소품·귀 포함)를 인형 자신의 축 기준으로 잰다
  function measureDoll(d) {
    const ry = d.group.rotation.y;
    d.group.rotation.y = 0;
    const box = solidBox(d.group);
    d.group.rotation.y = ry;
    d.group.updateMatrixWorld(true);
    const p = d.group.position;
    d.hx = Math.max(0.02, (box.max.x - box.min.x) / 2);
    d.hz = Math.max(0.02, (box.max.z - box.min.z) / 2);
    d.cx0 = (box.min.x + box.max.x) / 2 - p.x;
    d.cz0 = (box.min.z + box.max.z) / 2 - p.z;
    d.r = Math.max(d.hx, d.hz);
    d.topLocal = box.max.y - p.y;
    d.topY = box.max.y;
    d.bottomLocal = box.min.y - p.y;
    d.centerY = (box.min.y + box.max.y) / 2;
    const lean = (Math.abs(d.group.rotation.x) + Math.abs(d.group.rotation.z)) / 1.35;
    d.tilt01 = clamp(lean, 0, 1);
    d.tilt = d.tilt01 * 0.3;
    return box;
  }

  // 바닥에서 인형이 차지하는 사각형(중심 + 두 축)
  function footprint(d) {
    const th = d.group.rotation.y;
    const c = Math.cos(th), s = Math.sin(th);
    return {
      cx: d.group.position.x + d.cx0 * c + d.cz0 * s,
      cz: d.group.position.z - d.cx0 * s + d.cz0 * c,
      ux: c, uz: -s,
      vx: s, vz: c,
      hx: d.hx, hz: d.hz,
    };
  }

  // 두 인형의 바닥 사각형이 겹치는지 (SAT). 겹치면 가장 작게 밀어낼 축과 깊이
  function obbHit(a, b, gap) {
    const A = footprint(a), B = footprint(b);
    const dX = B.cx - A.cx, dZ = B.cz - A.cz;
    let best = null;
    for (let i = 0; i < 4; i++) {
      const ux = i === 0 ? A.ux : i === 1 ? A.vx : i === 2 ? B.ux : B.vx;
      const uz = i === 0 ? A.uz : i === 1 ? A.vz : i === 2 ? B.uz : B.vz;
      const ra = A.hx * Math.abs(ux * A.ux + uz * A.uz) + A.hz * Math.abs(ux * A.vx + uz * A.vz);
      const rb = B.hx * Math.abs(ux * B.ux + uz * B.uz) + B.hz * Math.abs(ux * B.vx + uz * B.vz);
      const dist = Math.abs(dX * ux + dZ * uz);
      const overlap = ra + rb + gap - dist;
      if (overlap <= 0) return null;
      if (!best || overlap < best.overlap) {
        const sgn = (dX * ux + dZ * uz) >= 0 ? 1 : -1;
        best = { overlap, ax: ux * sgn, az: uz * sgn };
      }
    }
    return best;
  }

  function footprintHalf(d) {
    const th = d.group.rotation.y;
    const c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));
    return { x: d.hx * c + d.hz * s, z: d.hx * s + d.hz * c };
  }

  function boxGapNow() {
    let worst = -Infinity, pair = null, clear = Infinity, tightA = null, tightB = null;
    for (let i = 0; i < dolls.length; i++) for (let j = i + 1; j < dolls.length; j++) {
      if (dolls[i].caught || dolls[j].caught) continue;
      const h = obbHit(dolls[i], dolls[j], 0);
      if (h && h.overlap > worst) { worst = h.overlap; pair = [dolls[i].def.id, dolls[j].def.id, +h.overlap.toFixed(3)]; }
      // 두 인형 발자국 사이의 가장 가까운 여유 (음수면 겹침)
      const A = footprint(dolls[i]), B = footprint(dolls[j]);
      const dX = B.cx - A.cx, dZ = B.cz - A.cz;
      let pairClear = -Infinity;
      for (let k = 0; k < 4; k++) {
        const ux = k === 0 ? A.ux : k === 1 ? A.vx : k === 2 ? B.ux : B.vx;
        const uz = k === 0 ? A.uz : k === 1 ? A.vz : k === 2 ? B.uz : B.vz;
        const ra = A.hx * Math.abs(ux * A.ux + uz * A.uz) + A.hz * Math.abs(ux * A.vx + uz * A.vz);
        const rb = B.hx * Math.abs(ux * B.ux + uz * B.uz) + B.hz * Math.abs(ux * B.vx + uz * B.vz);
        const gap = Math.abs(dX * ux + dZ * uz) - ra - rb;
        if (gap > pairClear) pairClear = gap;
      }
      if (pairClear < clear) { clear = pairClear; tightA = dolls[i]; tightB = dolls[j]; }
    }
    return {
      penetration: worst === -Infinity ? 0 : +worst.toFixed(4),
      minClearance: clear === Infinity ? null : +clear.toFixed(4),
      pair,
      tightPair: tightA && tightB ? [tightA.def.id, tightB.def.id] : null,
    };
  }

  function clearOfOthers(d, gap) {
    let worst = -Infinity;
    for (let i = 0; i < dolls.length; i++) {
      const o = dolls[i];
      if (o === d || o.caught) continue;
      const h = obbHit(d, o, gap);
      if (h && h.overlap > worst) worst = h.overlap;
    }
    return worst;
  }

  function separateDolls(mover) {
    for (let iter = 0; iter < 160; iter++) {
      let moved = false;
      for (let i = 0; i < dolls.length; i++) {
        for (let j = i + 1; j < dolls.length; j++) {
          const a = dolls[i], b = dolls[j];
          if (a.caught || b.caught) continue;
          if (mover && a !== mover && b !== mover) continue;
          const h = obbHit(a, b, CFG.gap);
          if (!h) continue;
          const wa = mover === a ? 1 : (mover === b ? 0 : 0.5);
          const wb = 1 - wa;
          a.group.position.x -= h.ax * h.overlap * wa;
          a.group.position.z -= h.az * h.overlap * wa;
          b.group.position.x += h.ax * h.overlap * wb;
          b.group.position.z += h.az * h.overlap * wb;
          moved = true;
        }
      }
      dolls.forEach((d) => { if (!d.caught && (!mover || d === mover)) keepInPlay(d); });
      if (!moved) {
        // 벽·배출구 쪽으로 밀어낸 뒤 새로 생긴 겹침이 있으면 한 번 더 풀어 본다
        let again = false;
        for (let i = 0; i < dolls.length && !again; i++) {
          for (let j = i + 1; j < dolls.length; j++) {
            const a = dolls[i], b2 = dolls[j];
            if (a.caught || b2.caught) continue;
            if (mover && a !== mover && b2 !== mover) continue;
            if (obbHit(a, b2, CFG.gap)) { again = true; break; }
          }
        }
        if (!again) break;
      }
    }
    dolls.forEach((d) => { if (!d.caught) moveShadow(d); });
  }

  // 겹침이 남으면 가장 깊게 겹친 인형 하나를 빈 자리로 옮겨 완전히 떼어 놓는다
  function repairLayout(rnd) {
    for (let t = 0; t < 60; t++) {
      let worst = null;
      const g = boxGapNow();
      if (g.penetration <= 0 && (g.minClearance === null || g.minClearance >= CFG.gap)) return true;
      if (g.penetration > 0) {
        for (let i = 0; i < dolls.length; i++) for (let j = i + 1; j < dolls.length; j++) {
          if (dolls[i].caught || dolls[j].caught) continue;
          const h = obbHit(dolls[i], dolls[j], 0);
          if (h && (!worst || h.overlap > worst.overlap)) worst = { a: dolls[i], b: dolls[j] };
        }
      } else if (g.tightPair) {
        const a = dolls.find((x) => x.def.id === g.tightPair[0]);
        const b2 = dolls.find((x) => x.def.id === g.tightPair[1]);
        if (a && b2) worst = { a, b: b2 };
      }
      if (!worst) return true;
      const d = (worst.a.hx * worst.a.hz <= worst.b.hx * worst.b.hz) ? worst.a : worst.b;
      let bestSpot = null, bestScore = Infinity;
      const hw = footprintHalf(d);
      for (let k = 0; k < 1200; k++) {
        const x = -maxX + hw.x + rnd() * Math.max(0.01, (maxX - hw.x) * 2);
        const z = -maxZ + hw.z + rnd() * Math.max(0.01, (maxZ - hw.z) * 2);
        d.group.position.set(x, 0, z);
        if (Math.hypot(x + d.cx0 - CFG.chute.x, z + d.cz0 - CFG.chute.z) < CFG.chute.r + 0.09) continue;
        let score = -Infinity;
        for (const o of dolls) {
          if (o === d || o.caught) continue;
          const h = obbHit(d, o, CFG.gap);
          if (h && h.overlap > score) score = h.overlap;
        }
        if (score < bestScore) { bestScore = score; bestSpot = { x, z }; }
        if (bestScore < 0) break;
      }
      if (bestSpot) d.group.position.set(bestSpot.x, 0, bestSpot.z);
      measureDoll(d);
      keepInPlay(d);
    }
    return boxGapNow().penetration === 0;
  }

  function resolveOverlaps(mover) {
    for (let k = 0; k < 8; k++) {
      separateDolls(mover);
      dolls.forEach((d) => { if (!d.caught) { measureDoll(d); keepInPlay(d); } });
      if (boxGapNow().penetration <= 0) break;
      mover = null;
    }
    dolls.forEach((d) => { if (!d.caught) moveShadow(d); });
  }

  function moveShadow(d) {
    if (!d.shadow) return;
    const f = footprint(d);
    d.shadow.position.set(f.cx, CFG.floorY + 0.004, f.cz);
  }

  const maxX = 1.045, maxZ = 0.655;

  function keepInPlay(d) {
    const f = footprint(d);
    const h = footprintHalf(d);
    const nx = clamp(f.cx, -maxX + h.x, maxX - h.x);
    const nz = clamp(f.cz, -maxZ + h.z, maxZ - h.z);
    d.group.position.x += nx - f.cx;
    d.group.position.z += nz - f.cz;
    // 배출구 구멍 위에는 앉지 않는다
    const g = footprint(d);
    const dx = g.cx - CFG.chute.x, dz = g.cz - CFG.chute.z;
    const cd = Math.hypot(dx, dz), need = CFG.chute.r + 0.09;
    if (cd < need) {
      if (cd < 1e-4) d.group.position.x += need;
      else { d.group.position.x += (dx / cd) * (need - cd); d.group.position.z += (dz / cd) * (need - cd); }
    }
  }

  // 착지한 인형이 다른 인형과 겹쳤을 때, 지금 자리에서 가장 가까운 빈 자리를 찾는다.
  // 반복 분리(separateDolls)로 목표를 잡으면 깊게 겹친 경우 몇 미터씩 밀리는 수가 있어
  // 반지름을 정해 두고 가장 가까운 곳을 고른다.
  function nearestFreeSpot(d, maxR = 0.36) {
    const x0 = d.group.position.x, z0 = d.group.position.z;
    let best = null, bestPen = Infinity;
    const test = (x, z) => {
      d.group.position.x = x;
      d.group.position.z = z;
      const f = footprint(d), hw = footprintHalf(d);
      if (Math.abs(f.cx) > maxX - hw.x + 1e-4 || Math.abs(f.cz) > maxZ - hw.z + 1e-4) return false;
      if (Math.hypot(f.cx - CFG.chute.x, f.cz - CFG.chute.z) < CFG.chute.r + 0.09) return false;
      const worst = clearOfOthers(d, CFG.gap);
      if (worst < bestPen) { bestPen = worst; best = { x, z }; }
      return worst <= 0;
    };
    d.group.position.set(x0, d.group.position.y, z0);
    if (test(x0, z0)) { d.group.position.set(x0, d.group.position.y, z0); return { x: x0, z: z0, pen: clearOfOthers(d, CFG.gap) }; }
    for (let r = 0.05; r <= maxR + 1e-6; r += 0.05) {
      const n = 18;
      for (let i = 0; i < n; i++) {
        const th = (i / n) * TAU;
        if (test(x0 + Math.cos(th) * r, z0 + Math.sin(th) * r)) {
          d.group.position.set(best.x, d.group.position.y, best.z);
          return { x: best.x, z: best.z, pen: bestPen };
        }
      }
    }
    d.group.position.set(x0, d.group.position.y, z0);
    return best ? { x: best.x, z: best.z, pen: bestPen } : { x: x0, z: z0, pen: bestPen };
  }

  function placeShadow(d) {
    if (!d.shadow) {
      const size = Math.max(0.3, Math.max(d.hx, d.hz) * 2.4);
      d.shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, opacity: 0.8 })
      );
      d.shadow.rotation.x = -Math.PI / 2;
      d.shadow.renderOrder = 3;
      dollRoot.add(d.shadow);
    }
    moveShadow(d);
    d.shadow.visible = !d.caught;
    d.shadow.material.opacity = 0.8;
  }

  function settle(d) {
    // 바닥 높이에 맞춰 내려앉히고 그림자·크기를 다시 잰다
    measureDoll(d);
    d.group.position.y = CFG.floorY + 0.002 - d.bottomLocal;
    measureDoll(d);
    placeShadow(d);
  }

  let LAYOUT_LOG = null;

  const poseAngles = {
    sit: [0.12, 0, 0.04], flopLeft: [0.08, 0, 0.98], flopRight: [0.06, 0, -0.92],
    tummy: [0.78, 0, 0.08], cuddle: [0.22, 0, 0.55], snooze: [0.22, 0, -1.12],
    loaf: [0.38, 0, 0.16],
  };

  function layoutDolls(rebuild = 0) {
    clearDolls();
    const rnd = mulberry32((Date.now() ^ 0x5f3759df) >>> 0);
    const goldenIn = rnd() < 0.4;
    const pool = ['chef', 'baker', 'pastry', 'hotelier', 'crewMint', 'crewWine', 'bartender', 'dealer', 'barista', goldenIn ? 'golden' : 'chef'];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }

    // 1) 인형을 만들고 실제 크기를 잰다 (소품·귀까지 포함한 Box3)
    pool.slice(0, CFG.dollCount).forEach((id) => {
      const def = DOLL_BY_ID[id];
      const group = buildDoll(def);
      group.scale.setScalar(CFG.dollScale);
      const pose = poseAngles[def.pose] || poseAngles.sit;
      group.rotation.set(pose[0] + (rnd() - 0.5) * 0.1, (rnd() - 0.5) * TAU, pose[2] + (rnd() - 0.5) * 0.12);
      group.position.set(0, 0, 0);
      dollRoot.add(group);
      const d = {
        def, group,
        hx: 0.16, hz: 0.15,
        topLocal: 0.5, topY: 1.5, bottomLocal: 0, centerY: 0.25, tilt: 0, tilt01: 0,
        exposure: 1, caught: false, grabbed: false, falling: false,
        vy: 0, vx: 0, vz: 0, spin: 0, bounce: 0, shadow: null,
      };
      measureDoll(d);
      dolls.push(d);
    });

    // 2) 이미 앉은 인형과 겹치지 않는 자리를 골라 하나씩 앉힌다
    const order = dolls.slice().sort((a, b) => (b.hx * b.hz) - (a.hx * a.hz));

    // 보는 방향은 배치를 고르기 전에 한 번만 정한다.
    // (예전에는 자리를 고른 뒤 방향을 다시 흔들면서 scatter()를 두 번 더 불러,
    //  애써 고른 bestLayout을 덮어쓰고 겹침을 만들었다.)
    dolls.forEach((d) => {
      d.group.rotation.y = (rnd() - 0.5) * 0.7;
      measureDoll(d);
    });
    const scatter = () => {
      const placed = [];
      order.forEach((d) => {
        let bestSpot = null, bestScore = Infinity;
        const hw = footprintHalf(d);
        for (let k = 0; k < 1400; k++) {
          const x = -maxX + hw.x + rnd() * Math.max(0.01, (maxX - hw.x) * 2);
          const z = -maxZ + hw.z + rnd() * Math.max(0.01, (maxZ - hw.z) * 2);
          d.group.position.set(x, 0, z);
          if (Math.hypot(x + d.cx0 - CFG.chute.x, z + d.cz0 - CFG.chute.z) < CFG.chute.r + Math.min(d.hx, d.hz) * 0.9 + 0.05) continue;
          let score = -Infinity;
          for (const o of placed) {
            const h = obbHit(d, o, CFG.gap + 0.07);
            if (h && h.overlap > score) score = h.overlap;
          }
          if (score < bestScore) { bestScore = score; bestSpot = { x, z }; }
          if (bestScore < 0) break;  // 여유 있게 들어가는 자리를 찾으면 바로 확정
        }
        if (!bestSpot) {
          const i = placed.length;
          bestSpot = { x: -0.72 + (i % 4) * 0.48, z: -0.4 + Math.floor(i / 4) * 0.4 };
        }
        d.group.position.set(bestSpot.x, 0, bestSpot.z);
        measureDoll(d);
        keepInPlay(d);
        placed.push(d);
      });
    };

    // 몇 번 흩뿌려 보고 가장 여유 있는 배치를 고른다.
    // 겹침(penetration)이 0이면서 서로 가장 멀리 떨어진 배치를 best로 삼는다.
    let bestLayout = null, bestPen = Infinity, bestClear = -Infinity;
    for (let attempt = 0; attempt < 20; attempt++) {
      if (attempt > 0 && attempt % 3 === 0) {
        // 자리가 계속 안 나오면 인형이 보는 방향을 조금씩 흔들어 본다
        dolls.forEach((d) => { d.group.rotation.y += (rnd() - 0.5) * 0.34; measureDoll(d); });
      }
      scatter();
      const g = boxGapNow();
      const pen = g.penetration;
      const clear = g.minClearance === null ? 9 : g.minClearance;
      if (pen < bestPen - 1e-6 || (Math.abs(pen - bestPen) <= 1e-6 && clear > bestClear)) {
        bestPen = pen;
        bestClear = clear;
        // 자리와 그때의 방향을 함께 기억한다 (방향이 바뀌면 발자국도 바뀐다)
        bestLayout = dolls.map((d) => [d.group.position.x, d.group.position.z, d.group.rotation.y]);
      }
      if (bestPen <= 0 && bestClear >= CFG.gap) break;
    }
    if (bestLayout) {
      dolls.forEach((d, i) => {
        d.group.position.set(bestLayout[i][0], 0, bestLayout[i][1]);
        d.group.rotation.y = bestLayout[i][2];
        measureDoll(d);
        keepInPlay(d);
      });
    }
    dolls.forEach((d) => { measureDoll(d); keepInPlay(d); });

    dolls.forEach((d) => { settle(d); });
    separateDolls(null);
    dolls.forEach((d) => { settle(d); });
    separateDolls(null);
    dolls.forEach((d) => { settle(d); });
    repairLayout(rnd);
    dolls.forEach((d) => { settle(d); });
    const gaps = boxGapNow();
    LAYOUT_LOG = {
      afterPlace: gaps.penetration, afterRelax: gaps.penetration,
      minClearance: gaps.minClearance, pairs: gaps.pair, rebuild,
    };

    // 그래도 자리가 안 나오면 처음부터 다시 배치한다 (최대 3번)
    if (boxGapNow().penetration > 0 && rebuild < 3) return layoutDolls(rebuild + 1);

    updateExposure();
  }

  function updateExposure() {
    dolls.forEach((d) => {
      if (d.caught) return;
      let n = 0;
      dolls.forEach((o) => {
        if (o === d || o.caught) return;
        const fd = footprint(d), fo = footprint(o);
        const dx = Math.abs(fd.cx - fo.cx);
        const dz = Math.abs(fd.cz - fo.cz);
        if (dx < d.hx + o.hx + 0.06 && dz < d.hz + o.hz + 0.06) n++;
      });
      d.exposure = clamp(1 - n * 0.14, 0.55, 1);
    });
  }

  function dollCenter(d) {
    const f = footprint(d);
    return { x: f.cx, z: f.cz };
  }

  /* ════════════════════════════════════════════
     12. 집게 조작 · 판정
     ════════════════════════════════════════════ */
  const input = { keys: new Set(), stickActive: false, stickX: 0, stickY: 0, pointerId: null };

  function updateGuide() {
    const aim=state.phase==='idle' && state.roundActive && !anyScreenOpen();
    crane.guide.visible=aim;
    crane.shadowDisc.visible=aim;
    crane.dropLine.visible=aim;
    crane.depthLine.visible=aim;
    if(!aim)return;
    // 탑뷰는 위내려봄이 강해 금색 링·가운데 점이 있으면 2D 점 맞추기처럼 느껴진다.
    // 위에서 볼 때는 둘을 숨기고 점선만 흐리게 남긴다.
    const topView = cam.view === 'top';
    crane.guideRing.visible = !topView;
    crane.guideBacking.visible = !topView;
    crane.guideSweet.visible = !topView;
    if (crane.guideDotMat) crane.guideDotMat.opacity = topView ? 0.32 : 0.9;
    crane.shadowDisc.material.opacity = topView ? 0.28 : 0.45;
    crane.guide.position.set(crane.x,CFG.floorY+.018,crane.z);
    crane.guideDots.forEach((dot,i)=>{
      dot.position.y=(crane.hubY-CFG.floorY-.28)*(i+1)/(crane.guideDots.length+1);
    });
    const pulse = 1 + 0.07 * Math.sin(performance.now() * 0.005);
    crane.guideRing.scale.setScalar(pulse);
    crane.shadowDisc.position.set(crane.x, CFG.floorY + 0.012, crane.z);
    crane.dropLine.position.set(crane.x, CFG.floorY + 0.02, crane.z);
    crane.dropLine.scale.y = Math.max(0.05, crane.hubY - CFG.floorY - 0.02);
    crane.depthLine.position.set(crane.x, CFG.floorY + 0.015, 0.70);
    crane.depthLine.scale.z = Math.max(0.02, 0.70 - crane.z);
  }

  // 시점별 안내 문구 — 보고 있는 방향에 맞는 조작법을 알려 준다
  const HINTS = {
    front: '앞에서 좌우로 옮기고, 바닥 금선 길이로 깊이를 맞춰요',
    left: '옆에서 보면 앞뒤 깊이가 보여요 · 좌우는 조이스틱으로',
    right: '옆에서 보면 앞뒤 깊이가 보여요 · 좌우는 조이스틱으로',
    top: '위에서는 인형 사이 빈자리를 보고, 앞·옆 시점에서 깊이를 확인해요',
    free: '돌려 본 시점에서 좌우·앞뒤를 맞춰 보세요',
  };
  function updateHintText() {
    const t = HINTS[cam.view] || HINTS.front;
    if (dom.hint.textContent !== t) dom.hint.textContent = t;
  }

  function setPhase(p) {
    if (state.phase === p) return;
    state.prevPhase = state.phase;
    state.phase = p;
    state.phaseT = 0;
    if (p === 'descend' || p === 'lift' || p === 'toChute' || p === 'home') {
      Sound.motorLevel(0.5);
    } else if (p === 'idle' || p === 'roundOver') {
      Sound.motorLevel(0);
    }
    const dropLabel=dom.dropBtn.querySelector('.drop-main');
    dropLabel.textContent=({
      idle:'집게 내리기',descend:'내려가는 중',close:'인형 집는 중',lift:'올리는 중',
      toChute:'배출구로 이동',release:'인형 내려놓기',home:'복귀 중'
    })[p] || '집게 내리기';
    if (p === 'idle') {
      state.timeLeft = CFG.aimSeconds;
      state.timerOn = false;
      updateTimerUI();
      dom.dropBtn.disabled = false;
    } else {
      dom.dropBtn.disabled = true;
    }
  }

  function startAimTimer() {
    if (state.phase === 'idle' && state.roundActive && !state.timerOn) {
      state.timerOn = true;
    }
  }

  // 집게 축이 인형 몸통 상자 안에서 얼마나 벗어났는지 (0 = 정중앙, 1 = 몸통 가장자리)
  function clawOffset(d) {
    const c = dollCenter(d);
    const nx = (crane.x - c.x) / Math.max(0.06, d.hx + 0.015);
    const nz = (crane.z - c.z) / Math.max(0.06, d.hz + 0.015);
    return { c, dist: Math.hypot(crane.x - c.x, crane.z - c.z), off: Math.hypot(nx, nz) };
  }

  // 집게를 어디까지 내릴지 — 집게 아래 인형의 실제 상단 높이(Box3)로 계산한다
  function planDescent() {
    const emptyY = CFG.floorY + CFG.clawReach + 0.02;
    let target = emptyY;
    dolls.forEach((d) => {
      if (d.caught || d.grabbed) return;
      if (clawOffset(d).off > 1.02) return;
      const h = Math.max(0.08, d.topY - CFG.floorY);
      // 발톱이 인형 몸통을 감쌀 높이: 상단에서 약 0.58h 아래까지
      target = Math.max(target, CFG.floorY + h * 0.42 + CFG.clawReach);
    });
    return clamp(target, emptyY, CFG.clawHome - 0.10);
  }

  function drop(auto) {
    if (!state.roundActive || state.paused || state.hidden || anyScreenOpen()) return false;
    if (state.phase !== 'idle' || state.attempts <= 0) return false;

    clearInputs();
    state.dropsUsed += 1;
    state.autoDropPending = false;
    state.attempts -= 1;
    state.timerOn = false;
    state.slipped = false;
    state.edgeRolled = false;
    state.grab = null;
    state.lastResult = null;
    state.descentTarget = planDescent();
    updateHUD();
    Sound.resume();
    Sound.init();
    Sound.click();
    dom.dropBtn.classList.add('pressed');
    setTimeout(() => dom.dropBtn.classList.remove('pressed'), 130);

    if (auto) toast('시간 종료! 집게가 그 자리에서 내려갑니다');
    setPhase('descend');
    crane.openTarget = 1;
    return true;
  }

  function beginClose() {
    // 발톱이 다 내려온 순간의 위치로 후보를 고른다
    state.grab = evaluateGrab();
    crane.openTarget = 0;
    Sound.close();
    const g = state.grab;
    if (g.type === 'touch') {
      // 발톱이 스치기만 해도 인형은 살짝 밀리고 돌아간다 (닿을 때마다 조금씩 누적된다)
      const d = g.doll;
      const c = dollCenter(d);
      let dx = c.x - crane.x, dz = c.z - crane.z;
      const len = Math.hypot(dx, dz) || 1;
      const push = 0.045 + Math.random() * 0.03;
      d.group.position.x += (dx / len) * push;
      d.group.position.z += (dz / len) * push;
      d.group.rotation.y += (Math.random() - 0.5) * 0.5;
      d.group.rotation.z = clamp(d.group.rotation.z + (Math.random() - 0.5) * 0.2, -1.45, 1.45);
      d.group.rotation.x = clamp(d.group.rotation.x + (Math.random() - 0.5) * 0.14, -1.45, 1.45);
      measureDoll(d);
      keepInPlay(d);
      settle(d);
      separateDolls(d);
      resolveOverlaps(d);
      dolls.forEach((x) => { if (!x.caught) settle(x); });
      updateExposure();
    }
  }

  function evaluateGrab() {
    let best = null;
    dolls.forEach((d) => {
      if (d.caught || d.grabbed) return;
      const o = clawOffset(d);
      if (o.off > 1.12) return;
      const score = o.off + d.tilt01 * 0.02;
      if (!best || score < best.score) best = { doll: d, off: o.off, dist: o.dist, score };
    });
    if (!best) return { type: 'empty' };

    const d = best.doll;
    // 발톱 축이 인형 중심에 가까울수록 단단히 물린다.
    // 기울어진 인형, 이웃에 끼인 인형은 발톱이 헛돌아 약해진다.
    let grip = Math.exp(-Math.pow(best.off / 0.40, 2));
    grip *= 1 - 0.38 * d.tilt01;
    grip *= 1 - 0.30 * (1 - d.exposure);
    grip = clamp(grip, 0, 1);

    if (grip >= 0.78) return { type: 'solid', doll: d, dist: best.dist, grip, off: best.off };
    if (grip >= 0.24) return { type: 'loose', doll: d, dist: best.dist, grip, off: best.off };
    if (best.off <= 1.0) return { type: 'touch', doll: d, dist: best.dist, grip, off: best.off };
    return { type: 'empty' };
  }

  // 물린 뒤 어느 순간 발톱 사이로 빠질지 — 잡힘 강도에서 미리 정해 둔다
  function slipPlan(grip) {
    if (grip >= 0.78) return null;
    // 아슬아슬 구간(0.55~0.78): 잡힘 강도에 비례해 25~50% 확률로 끝까지 버틴다.
    // 미끄러질 때도 배출구에 가까워질수록 늦게 빠져 "아깝다"는 느낌이 나게 한다.
    if (grip >= 0.55) {
      const k = clamp((grip - 0.55) / (0.78 - 0.55), 0, 1);
      if (Math.random() < 0.25 + 0.25 * k) return null;
      return { phase: 'toChute', at: clamp(lerp(0.50, 0.86, k) + (Math.random() - 0.5) * 0.08, 0.2, 0.96), k };
    }
    if (grip >= 0.34) {
      const k = clamp((0.55 - grip) / (0.55 - 0.34), 0, 1);
      return { phase: 'toChute', at: clamp(lerp(0.76, 0.40, k) + (Math.random() - 0.5) * 0.08, 0.15, 0.95), k };
    }
    const k = clamp((0.34 - grip) / 0.34, 0, 1);
    return { phase: 'lift', at: clamp(lerp(0.16, 0.92, k) + (Math.random() - 0.5) * 0.08, 0.08, 0.95), k };
  }

  function attachDoll(d, grip) {
    // 발톱이 닫히며 인형이 축 쪽으로 살짝 끌려온다 (순간이동이 아니라 밀리는 정도)
    const c0 = dollCenter(d);
    const pull = 0.16 * (1 - grip);
    d.group.position.x -= (c0.x - crane.x) * pull;
    d.group.position.z -= (c0.z - crane.z) * pull;
    measureDoll(d);

    state.carrying = d;
    d.grabbed = true;
    d.falling = false;
    d.vy = 0; d.vx = 0; d.vz = 0;
    if (d.shadow) d.shadow.visible = false;

    const c = dollCenter(d);
    // 잡힌 순간의 높이 차이를 그대로 쓴다 — 붙잡자마자 위로 튀어오르지 않게
    const topGap = clamp(crane.hubY - (d.group.position.y + d.topLocal), 0.05, 0.32);
    const hangLen = d.topLocal + topGap;
    state.carry = {
      dx: c.x - crane.x,
      dz: c.z - crane.z,
      grip,
      hangLen,
      baseRotX: d.group.rotation.x,
      baseRotZ: d.group.rotation.z,
      swingX: 0, swingZ: 0, swingVX: 0, swingVZ: 0,
      slip: slipPlan(grip),
    };
  }

  function slipDoll() {
    const d = state.carrying;
    if (!d) return;
    const c = state.carry;
    state.carrying = null;
    state.carry = null;
    state.slipped = true;
    d.grabbed = false;
    d.falling = true;
    d.vy = -0.05;
    d.bounce = 0;
    // 발톱에서 빠져나온 쪽으로 굴러떨어진다
    let ox = c ? c.dx : 0, oz = c ? c.dz : 0;
    const ol = Math.hypot(ox, oz);
    if (ol > 0.005) { ox /= ol; oz /= ol; }
    else { const a = Math.random() * TAU; ox = Math.cos(a); oz = Math.sin(a); }
    const push = 0.24 + Math.random() * 0.18;
    d.vx = ox * push + (crane.vx || 0) * 0.18;
    d.vz = oz * push + (crane.vz || 0) * 0.18;
    if (c) {
      d.group.rotation.z = clamp(d.group.rotation.z + (Math.random() - 0.5) * 0.3, -1.45, 1.45);
      d.group.rotation.x = clamp(d.group.rotation.x + (Math.random() - 0.5) * 0.18, -1.45, 1.45);
    }
    d.spin = (Math.random() > 0.5 ? 1 : -1) * (1.6 + Math.random() * 1.2);
    state.lastResult = { ok: false, reason: 'slip', id: d.def.id, name: d.def.name };
    Sound.slip();
    toast('발톱 사이로 스르르 미끄러졌어요 — 조금 더 가운데를 노려 보세요');
    updateExposure();
  }

  // 배출구 위에서 발톱을 열어 인형을 놓는다.
  // 배출구 중심으로 위치를 강제로 맞추지 않고, 그 순간 진자가 흔들리는 속도를
  // 초기 수평 속도로 이어받아 자연스럽게 떨어진다.
  function releaseDoll() {
    const d = state.carrying;
    if (!d) return;
    const c = state.carry;
    const L = c ? Math.max(0.3, c.hangLen) : 0.4;
    const svx = c ? Math.cos(c.swingX) * c.swingVX * L : 0;
    const svz = c ? Math.cos(c.swingZ) * c.swingVZ * L : 0;
    state.carrying = null;
    state.carry = null;
    state.holdT = 0;
    state.releasedDoll = d;
    d.grabbed = false;
    d.falling = true;
    d.bounce = 0;
    d.vy = -0.05;
    d.vx = clamp(svx * 0.55 + (crane.vx || 0) * 0.12, -0.4, 0.4);
    d.vz = clamp(svz * 0.55 + (crane.vz || 0) * 0.12, -0.4, 0.4);
    // 검수용: 놓는 순간의 흔들림과 초기 속도 기록
    state.relInfo = {
      svx: +svx.toFixed(3), svz: +svz.toFixed(3),
      cvx: +(crane.vx || 0).toFixed(3), cvz: +(crane.vz || 0).toFixed(3),
      vx: +d.vx.toFixed(3), vz: +d.vz.toFixed(3), hold: +(state.holdT || 0).toFixed(2),
      sx: +c.swingX.toFixed(3), sz: +c.swingZ.toFixed(3),
    };
    d.spin = (Math.random() > 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.8);
    if (d.shadow) d.shadow.visible = false;
    crane.openTarget = 1;
    Sound.close();
    setPhase('release');
  }

  /* ════════════════════════════════════════════
     13. 상태 기계
     ════════════════════════════════════════════ */
  let moveTween = null;

  function startMove(tx, tz, dur) {
    moveTween = {
      x0: crane.x, z0: crane.z, x1: tx, z1: tz,
      t: 0, dur: Math.max(0.3, dur),
    };
    state.moving = true;
  }

  function updateCrane(dt) {
    // 손가락 각도
    crane.open = lerp(crane.open, crane.openTarget, Math.min(1, dt * 12));
    crane.fingers.forEach((pivot) => {
      pivot.userData.arm.rotation.z = 0.05 + crane.open * 0.62;
    });

    // 이동 트윈
    if (moveTween) {
      moveTween.t += dt;
      const k = clamp(moveTween.t / moveTween.dur, 0, 1);
      const e = easeInOut(k);
      crane.x = lerp(moveTween.x0, moveTween.x1, e);
      crane.z = lerp(moveTween.z0, moveTween.z1, e);
      if (k >= 1) { moveTween = null; state.moving = false; }
    }

    // 집게 위치 반영
    crane.beam.position.z = crane.z;
    crane.carriage.position.x = crane.x;
    crane.hub.position.x = crane.x;
    crane.hub.position.z = crane.z;
    crane.hub.position.y = crane.hubY;

    const topY = 2.245;
    const len = Math.max(0.02, topY - crane.hubY);
    crane.cable.scale.y = len;
    crane.cable.position.set(crane.x, topY - len / 2, crane.z);

    // 집게의 속도·가속도 (진자 흔들림과 미끄러지는 방향에 쓰인다)
    const safeDt = Math.max(dt, 1e-4);
    const vx = (crane.x - crane.px) / safeDt;
    const vz = (crane.z - crane.pz) / safeDt;
    const axx = clamp((vx - (crane.pvx || 0)) / safeDt, -16, 16);
    const axz = clamp((vz - (crane.pvz || 0)) / safeDt, -16, 16);
    crane.vx = vx; crane.vz = vz;
    crane.px = crane.x; crane.pz = crane.z;
    crane.pvx = vx; crane.pvz = vz;

    // 매달린 인형 — 줄에 매달린 진자처럼 무게중심이 흔들리고,
    // 약하게 물리면 발톱 사이에서 바깥쪽으로 서서히 흘러내린다.
    if (state.carrying && state.phase !== 'release') {
      const d = state.carrying;
      const c = state.carry;
      if (c) {
        const L = Math.max(0.3, c.hangLen);
        const g = 9.8;
        // 프레임이 느려도 진자가 터지지 않게 잘게 나눠 적분한다
        let rem = Math.min(dt, 0.2);
        while (rem > 1e-4) {
          const h = Math.min(1 / 120, rem);
          c.swingVX += (-(g / L) * c.swingX - 1.7 * c.swingVX - (axx * 0.9) / L) * h;
          c.swingVZ += (-(g / L) * c.swingZ - 1.7 * c.swingVZ - (axz * 0.9) / L) * h;
          c.swingX = clamp(c.swingX + c.swingVX * h, -0.26, 0.26);
          c.swingZ = clamp(c.swingZ + c.swingVZ * h, -0.26, 0.26);
          rem -= h;
        }
        // 중심으로 빨려 들던 감쇠를 없애고, 약하게 물릴수록 바깥쪽으로 서서히 흘러내린다.
        const weak = clamp(1 - c.grip, 0, 1);
        if (weak > 0.03) {
          let dl = Math.hypot(c.dx, c.dz);
          if (dl < 0.004) {
            if (c.driftA == null) c.driftA = Math.random() * TAU;
            c.dx = Math.cos(c.driftA) * 0.004;
            c.dz = Math.sin(c.driftA) * 0.004;
            dl = 0.004;
          }
          if (dl < 0.16) {
            const grow = (0.05 + 0.11 * dl) * weak;
            c.dx += (c.dx / dl) * grow * dt;
            c.dz += (c.dz / dl) * grow * dt;
          }
        }
        // 배출구 위에 도착하면 발톱이 멈추면서 인형도 무게가 가라앉듯 빠르게 잦아든다.
        if (state.phase === 'toChute' && !moveTween) {
          const k = 1 - Math.exp(-dt * 8);
          c.swingX *= 1 - k; c.swingZ *= 1 - k;
          c.swingVX *= 1 - k; c.swingVZ *= 1 - k;
        }
        const sx = Math.sin(c.swingX) * L;
        const sz = Math.sin(c.swingZ) * L;
        d.group.position.x = crane.x + c.dx + sx;
        d.group.position.z = crane.z + c.dz + sz;
        d.group.position.y = crane.hubY - c.hangLen;
        // X로 흔들리면 Z축 회전, Z로 흔들리면 X축 회전 — 축을 바로잡는다.
        // 인형은 발밑이 원점이라, 매달린 줄 쪽으로 머리가 기울도록 부호를 잡는다.
        d.group.rotation.z = c.baseRotZ - c.swingX * 0.92;
        d.group.rotation.x = c.baseRotX - c.swingZ * 0.80;
        d.group.rotation.y += dt * 0.22;
      }
    }

    switch (state.phase) {
      case 'descend': {
        state.phaseT += dt;
        const t = clamp(state.phaseT / TIMING.descend, 0, 1);
        crane.hubY = lerp(CFG.clawHome, state.descentTarget ?? CFG.clawLow, easeInOut(t));
        if (t >= 1) { beginClose(); setPhase('close'); }
        break;
      }
      case 'close': {
        state.phaseT += dt;
        if (state.phaseT >= TIMING.close) {
          const g = state.grab;
          if (g && (g.type === 'solid' || g.type === 'loose')) {
            attachDoll(g.doll, g.grip);
            Sound.grab();
            if (g.type === 'loose') toast('발톱에 살짝 걸렸어요 — 조심조심', 1500);
          } else if (g && g.type === 'touch') {
            Sound.thud();
            toast('인형을 스치기만 했어요 — 가운데를 노려 보세요', 1700);
          } else {
            Sound.thud();
            toast('빈 집게가 내려갔어요 — 인형 위로 조준해 보세요', 1600);
          }
          setPhase('lift');
        }
        break;
      }
      case 'lift': {
        state.phaseT += dt;
        const t = clamp(state.phaseT / TIMING.lift, 0, 1);
        const from = state.descentTarget ?? CFG.clawLow;
        crane.hubY = lerp(from, CFG.clawHome, easeInOut(t));
        const c = state.carry;
        if (c && c.slip && c.slip.phase === 'lift' && t >= c.slip.at) slipDoll();
        if (t >= 1) {
          if (state.carrying) {
            startMove(CFG.chute.x, CFG.chute.z, 1.15);
            state.holdT = 0;
            setPhase('toChute');
            Sound.motorLevel(0.7);
          } else {
            state.lastResult = state.lastResult || { ok: false, reason: 'empty' };
            startMove(0, 0, 0.8);
            setPhase('home');
          }
        }
        break;
      }
      case 'toChute': {
        state.phaseT += dt;
        const c = state.carry;
        if (c && c.slip && c.slip.phase === 'toChute' && moveTween && moveTween.t / moveTween.dur >= c.slip.at) {
          slipDoll();
        }
        if (!moveTween) {
          if (state.carrying) {
            // 배출구 위에서 진자가 잦아들기를 잠깐 기다린 뒤, 그 순간의 흔들림 그대로 놓는다.
            // (예전처럼 인형을 배출구 중심으로 순간이동시키지 않는다)
            state.holdT = (state.holdT || 0) + dt;
            const disp = c ? Math.hypot(Math.sin(c.swingX) * c.hangLen, Math.sin(c.swingZ) * c.hangLen) : 1;
            const sspd = c ? Math.hypot(Math.cos(c.swingX) * c.swingVX, Math.cos(c.swingZ) * c.swingVZ) * c.hangLen : 1;
            const still = disp < 0.035 && sspd < 0.1 && Math.hypot(crane.vx || 0, crane.vz || 0) < 0.12;
            if ((state.holdT > 0.18 && still) || state.holdT > 0.7) releaseDoll();
          } else {
            // 이동 중에 미끄러져 내려놓을 것이 없으면 복귀
            startMove(0, 0, 0.8);
            setPhase('home');
          }
        }
        break;
      }
      case 'release': {
        state.phaseT += dt;
        const rd = state.releasedDoll;
        if (!state.carrying && state.phaseT > 0.3 && (!rd || (!rd.falling && !rd.landing))) {
          startMove(0, 0, 0.8);
          setPhase('home');
        }
        break;
      }
      case 'celebrate': {
        state.phaseT += dt;
        break;
      }
      case 'home': {
        state.phaseT += dt;
        if (!moveTween) {
          crane.openTarget = 1;
          if (state.phaseT > 0.35) {
            afterAttempt();
          }
        }
        break;
      }
      case 'idle': {
        updateAim(dt);
        break;
      }
    }
  }

  function afterAttempt() {
    if (state.attempts <= 0) {
      setPhase('roundOver');
      endRound();
    } else {
      setPhase('idle');
    }
  }

  // 키보드 탭 한 번에도 집게가 조금씩 움직이도록 (누르고 있으면 연속 이동)
  function stepCrane(ix, iz) {
    const len = Math.hypot(ix, iz);
    if (!len) return;
    const rx = Math.cos(cam.az), rz = -Math.sin(cam.az);
    const fx = -Math.sin(cam.az), fz = -Math.cos(cam.az);
    const nx = ix / len, nz = iz / len;
    const step = 0.13;
    crane.x = clamp(crane.x + (rx * nx + fx * nz) * step, -CFG.playX, CFG.playX);
    crane.z = clamp(crane.z + (rz * nx + fz * nz) * step, -CFG.playZ, CFG.playZ);
    startAimTimer();
  }

  function updateAim(dt) {
    let ix = 0, iz = 0;
    const moveKeys = {
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
      arrowup: [0, 1], w: [0, 1],
      arrowdown: [0, -1], s: [0, -1],
    };
    if (input.stickActive) { ix = input.stickX; iz = -input.stickY; }
    else {
      for (const k of input.keys) {
        const v = moveKeys[k];
        if (v) { ix += v[0]; iz += v[1]; }
      }
    }
    const inputLength = Math.hypot(ix, iz);
    const mag = Math.min(1, inputLength);
    if (mag > 0.06) {
      // 화면에 보이는 방향 기준 (카메라 방위각 반영)
      const rx = Math.cos(cam.az), rz = -Math.sin(cam.az);
      const fx = -Math.sin(cam.az), fz = -Math.cos(cam.az);
      const nx = ix / inputLength, nz = iz / inputLength;
      const dx = rx * nx + fx * nz;
      const dz = rz * nx + fz * nz;
      const sp = CFG.wheelSpeed * mag * dt;
      crane.x = clamp(crane.x + dx * sp, -CFG.playX, CFG.playX);
      crane.z = clamp(crane.z + dz * sp, -CFG.playZ, CFG.playZ);
      Sound.motorLevel(mag * 0.9);
      startAimTimer();
    } else {
      Sound.motorLevel(0);
    }
  }

  /* ════════════════════════════════════════════
     14. 낙하 애니메이션
     ════════════════════════════════════════════ */
  function updateFalling(dt) {
    dolls.forEach((d) => {
      if (d.landing) { advanceLanding(d, dt); return; }
      if (!d.falling) return;
      d.vy -= 9.8 * dt;
      d.group.position.y += d.vy * dt;
      d.group.position.x += (d.vx || 0) * dt;
      d.group.position.z += (d.vz || 0) * dt;
      d.group.rotation.z += d.spin * dt;
      d.group.rotation.x += d.spin * 0.4 * dt;
      d.vx *= Math.max(0, 1 - 0.8 * dt);
      d.vz *= Math.max(0, 1 - 0.8 * dt);

      // 낙하 중 다른 인형과 부딪히면 겹친 채 통과하지 않고 옆으로 튕겨 나간다.
      // (높이가 겹칠 때만 — 머리 위를 지나가는 동안은 스치지 않는다.
      //  배출구 구멍 위로 떨어지는 중이면 옆 인형과 부딪히지 않고 구멍으로 들어간다)
      const cc = dollCenter(d);
      const overChute = Math.hypot(cc.x - CFG.chute.x, cc.z - CFG.chute.z) <= CFG.chute.r + 0.015;
      const yLo = d.group.position.y + d.bottomLocal;
      const yHi = d.group.position.y + d.topLocal;
      for (let i = 0; i < dolls.length && !(d === state.releasedDoll && overChute); i++) {
        const o = dolls[i];
        if (o === d || o.caught || o.grabbed) continue;
        const oLo = o.group.position.y + o.bottomLocal;
        const oHi = o.group.position.y + o.topLocal;
        if (yLo > oHi || yHi < oLo) continue;
        const h = obbHit(d, o, 0.01);
        if (!h) continue;
        // 한 프레임에 MTV를 통째로 밀면 팍 튀어 보인다 — 조금씩 밀고 속도로 내보낸다
        const push = Math.min(h.overlap * 0.5 + 0.002, 0.022);
        d.group.position.x += h.ax * push;
        d.group.position.z += h.az * push;
        const kick = Math.max(0.35, Math.hypot(d.vx || 0, d.vz || 0) * 0.7 + 0.3);
        d.vx = h.ax * kick;
        d.vz = h.az * kick;
        d.spin = (Math.random() > 0.5 ? 1 : -1) * (0.8 + Math.random());
        Sound.thud();
        break;
      }

      const c = dollCenter(d);
      const bottom = d.group.position.y + d.bottomLocal;
      const inChute = Math.hypot(c.x - CFG.chute.x, c.z - CFG.chute.z) <= CFG.chute.r + 0.015;
      // 배출구로 떨어뜨린 인형 — 바닥에 닿기 전에 구멍으로 들어가 획득된다
      if (d === state.releasedDoll && inChute && d.vy < 0 && bottom <= CFG.floorY + 0.04) {
        d.caught = true; d.falling = false; d.grabbed = false;
        d.group.visible = false;
        if (d.shadow) d.shadow.visible = false;
        state.carrying = null; state.carry = null; state.releasedDoll = null;
        Sound.success(); registerCatch(d); setPhase('celebrate'); showWin(d);
        return;
      }
      if (bottom <= CFG.floorY) {
        const speed = Math.hypot(d.vx || 0, d.vz || 0);
        // 한두 번 튕기며 굴러간 뒤에 멈춘다
        if ((d.bounce || 0) < 2 && (d.vy < -0.7 || speed > 0.3)) {
          d.bounce = (d.bounce || 0) + 1;
          d.vy = Math.abs(d.vy) * 0.24;
          d.vx *= 0.82; d.vz *= 0.82;
          d.spin *= 0.55;
          d.group.position.y = CFG.floorY - d.bottomLocal + 0.002;
          measureDoll(d);
          Sound.thud();
          return;
        }
        beginLanding(d);
      }
    });
  }

  // 착지 처리 — 겹침 분리 결과를 한 프레임에 튕겨 적용하지 않고,
  // 0.18초 동안 부드럽게 밀려나 안착시킨다.
  function beginLanding(d) {
    d.falling = false;
    d.bounce = 0;
    d.vy = 0;
    const from = {
      x: d.group.position.x, z: d.group.position.z,
      rz: d.group.rotation.z, rx: d.group.rotation.x,
    };
    // 한 바퀴 넘게 돈 자세는 ±1.45로 천천히 되돌린다 (구르다 뚝 멈추지 않게)
    const toRz = clamp(from.rz, -1.45, 1.45);
    const toRx = clamp(from.rx, -1.45, 1.45);
    d.vx = 0; d.vz = 0;
    d.group.rotation.z = toRz;
    d.group.rotation.x = toRx;
    measureDoll(d);
    d.group.position.y = CFG.floorY + 0.002 - d.bottomLocal;
    measureDoll(d);
    keepInPlay(d);
    // 다른 인형과 겹친다면 가장 가까운 빈 자리를 목표로 잡고, 지금 자리에서 그 자리로 보간한다
    const bx = d.group.position.x, bz = d.group.position.z;
    const spot = nearestFreeSpot(d);
    d.group.position.x = spot.x;
    d.group.position.z = spot.z;
    measureDoll(d);
    d.group.position.y = CFG.floorY + 0.002 - d.bottomLocal;
    keepInPlay(d);
    measureDoll(d);
    const toX = d.group.position.x, toZ = d.group.position.z;
    d.group.position.x = bx; d.group.position.z = bz;
    d.group.rotation.z = from.rz; d.group.rotation.x = from.rx;
    const shifted = Math.hypot(toX - bx, toZ - bz) > 0.002;
    const turning = Math.abs(toRz - from.rz) > 0.02 || Math.abs(toRx - from.rx) > 0.02;
    if (!shifted && !turning) {
      d.group.rotation.z = toRz; d.group.rotation.x = toRx;
      measureDoll(d); keepInPlay(d); settle(d);
    } else {
      const dist = Math.hypot(toX - bx, toZ - bz);
      d.landing = { t: 0, dur: clamp(0.14 + dist * 0.5, 0.16, 0.3), from, toX, toZ, rz: toRz, rx: toRx };
    }
    // 놓아준 인형이 배출구를 벗어나 바닥에 내려앉은 경우
    if (d === state.releasedDoll) {
      state.releasedDoll = null;
      if (!state.lastResult || !state.lastResult.ok) {
        state.lastResult = { ok: false, reason: 'missed', id: d.def.id, name: d.def.name };
        toast('아깝다! 배출구를 살짝 벗어났어요', 1700);
      }
    }
    dolls.forEach((x) => { if (!x.caught && !x.falling && !x.landing) settle(x); });
    Sound.thud();
    updateExposure();
  }

  function advanceLanding(d, dt) {
    const l = d.landing;
    l.t += dt;
    const k = clamp(l.t / l.dur, 0, 1);
    const e = easeInOut(k);
    d.group.position.x = lerp(l.from.x, l.toX, e);
    d.group.position.z = lerp(l.from.z, l.toZ, e);
    d.group.rotation.z = lerp(l.from.rz, l.rz, e);
    d.group.rotation.x = lerp(l.from.rx, l.rx, e);
    measureDoll(d);
    d.group.position.y = CFG.floorY + 0.002 - d.bottomLocal;
    if (k >= 1) {
      d.landing = null;
      d.group.position.x = l.toX; d.group.position.z = l.toZ;
      d.group.rotation.z = l.rz; d.group.rotation.x = l.rx;
      measureDoll(d);
      keepInPlay(d);
      settle(d);
      if (d === state.releasedDoll) state.releasedDoll = null;
      // 아직 겹침이 남았으면 한 번 더 짧게 밀어낸다 (한 프레임에 팍 튕기지 않게)
      if (boxGapNow().penetration > 0) {
        const x0 = d.group.position.x, z0 = d.group.position.z;
        const rz0 = d.group.rotation.z, rx0 = d.group.rotation.x;
        const y0 = d.group.position.y;
        const spot = nearestFreeSpot(d, 0.16);
        d.group.position.set(x0, y0, z0);
        if (Math.hypot(spot.x - x0, spot.z - z0) > 0.004) {
          d.landing = { t: 0, dur: 0.12, from: { x: x0, z: z0, rz: rz0, rx: rx0 }, toX: spot.x, toZ: spot.z, rz: rz0, rx: rx0 };
        }
      }
      updateExposure();
    }
  }

  /* ════════════════════════════════════════════
     15. 수집 · UI
     ════════════════════════════════════════════ */
  function registerCatch(d) {
    const id = d.def.id;
    const isNew = !collection[id];
    collection[id] = (collection[id] || 0) + 1;
    if (isNew) state.newIds.add(id);
    writeStore(CFG.store.collection, JSON.stringify(collection));
    state.caught += 1;
    state.lastResult = { ok: true, id, name: d.def.name, isNew };
    updateHUD();
    renderBook();
    renderOverBook();
  }

  function updateHUD() {
    dom.tries.textContent = state.attempts;
    if (dom.dots.childElementCount !== CFG.attempts) {
      dom.dots.innerHTML = '';
      for (let i = 0; i < CFG.attempts; i++) dom.dots.appendChild(document.createElement('i'));
    }
    Array.from(dom.dots.children).forEach((el, i) => {
      el.classList.toggle('off', i >= state.attempts);
    });
    dom.caught.textContent = state.caught;
    const kinds = DOLLS.filter((d) => collection[d.id]).length;
    dom.bookCount.textContent = kinds + '/' + DOLLS.length;
    dom.bookSum.textContent = kinds;
  }

  function updateTimerUI() {
    const v = Math.max(0, state.timeLeft);
    dom.timeLeft.textContent = Math.ceil(v);
    const frac = clamp(v / CFG.aimSeconds, 0, 1);
    dom.ring.style.strokeDashoffset = (113.1 * (1 - frac)).toFixed(2);
    dom.timer.classList.toggle('urgent', v <= 8 && state.timerOn);
    dom.timer.classList.toggle('idle', !state.timerOn);
    dom.timerNote.textContent = state.timerOn ? '남은 시간' : '첫 조작부터 30초';
  }

  let toastTimer = 0;
  function toast(msg, ms = 2300) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), ms);
  }

  function buildBookGrid() {
    dom.bookGrid.innerHTML = '';
    DOLLS.forEach((def) => {
      const item = document.createElement('div');
      item.className = 'book-item';
      item.dataset.id = def.id;
      const img = document.createElement('img');
      img.src = PORTRAITS[def.id] || '';
      img.alt = def.name + ' 인형';
      const name = document.createElement('b');
      name.textContent = def.name;
      const count = document.createElement('small');
      item.appendChild(img);
      item.appendChild(name);
      item.appendChild(count);
      dom.bookGrid.appendChild(item);
    });
    renderBook();
  }

  function renderBook() {
    if (!dom.bookGrid.children.length) return;
    DOLLS.forEach((def) => {
      const item = dom.bookGrid.querySelector('[data-id="' + def.id + '"]');
      if (!item) return;
      const n = collection[def.id] || 0;
      item.classList.toggle('locked', n === 0);
      const small = item.querySelector('small');
      small.textContent = n > 0 ? n + '마리' : '미획득';
      let badge = item.querySelector('.badge-new');
      if (n > 0 && state.newIds.has(def.id) && !badge) {
        badge = document.createElement('span');
        badge.className = 'badge-new';
        badge.textContent = 'NEW';
        item.appendChild(badge);
      } else if ((n === 0 || !state.newIds.has(def.id)) && badge) {
        badge.remove();
      }
    });
    const kinds = DOLLS.filter((d) => collection[d.id]).length;
    dom.bookSum.textContent = kinds;
  }

  function renderOverBook() {
    dom.overBook.innerHTML = '';
    DOLLS.forEach((def) => {
      const img = document.createElement('img');
      img.src = PORTRAITS[def.id] || '';
      img.alt = def.name;
      if (!collection[def.id]) img.classList.add('locked');
      dom.overBook.appendChild(img);
    });
  }

  /* ── 오버레이 ── */
  const SCREENS = ['startScreen', 'bookScreen', 'winScreen', 'overScreen', 'helpScreen','graphicsScreen'];
  const returnFocus = new Map();
  function anyScreenOpen() {
    return SCREENS.some((id) => !dom[id].hidden);
  }
  function openScreen(id) {
    clearInputs();
    returnFocus.set(id,document.activeElement);
    dom[id].hidden=false;
    dom[id].querySelector('button')?.focus({preventScroll:true});
  }
  function closeScreen(id) {
    dom[id].hidden=true;
    const back=returnFocus.get(id);
    returnFocus.delete(id);
    if(back instanceof HTMLElement && !back.closest('[hidden]') && !back.disabled)
      back.focus({preventScroll:true});
  }
  function dismissInfo(id) {
    if(!['bookScreen','helpScreen'].includes(id))return;
    closeScreen(id);
    if(id==='bookScreen' && state.returnToOver){
      state.returnToOver=false;
      openScreen('overScreen');
      dom.overClose.focus({preventScroll:true});
    }
  }

  function showWin(d) {
    const isNew = state.lastResult && state.lastResult.isNew;
    dom.winEyebrow.textContent = isNew ? 'NEW! 도감에 등록' : '도감에 또 등록!';
    dom.winImg.src = PORTRAITS[d.def.id] || '';
    dom.winImg.alt = d.def.name + ' 인형';
    dom.winTitle.textContent = d.def.name;
    dom.winJob.textContent = d.def.job;
    const kinds = DOLLS.filter((x) => collection[x.id]).length;
    dom.winNote.textContent = '이번 판 ' + state.caught + '마리 · 도감 ' + kinds + '/' + DOLLS.length + '종' +
      (isNew ? ' · 새 인형!' : ' · 이미 있던 인형이에요');
    dom.winNext.textContent = state.attempts > 0 ? '계속 뽑기' : '결과 보기';
    openScreen('winScreen');
    setTimeout(() => dom.winNext.focus({ preventScroll: true }), 60);
  }

  function closeWin() {
    closeScreen('winScreen');
    if (state.attempts <= 0) {
      endRound();
    } else {
      startMove(0, 0, 0.7);
      setPhase('home');
      crane.openTarget = 1;
    }
  }

  function endRound() {
    state.roundActive = false;
    setPhase('roundOver');
    dom.overCaught.textContent = state.caught;
    dom.overEyebrow.textContent = '시도 ' + state.dropsUsed + '회를 모두 썼어요';
    dom.overMsg.textContent = state.caught === 0
      ? '이번엔 인형이 도망갔어요. 집게 중심을 인형 가운데에 맞춰 다시 도전해 보세요.'
      : '뽑은 인형은 도감에 그대로 남아요. 새 판에서는 시도 횟수와 기계 안 인형만 새로 채워요.';
    renderOverBook();
    openScreen('overScreen');
    setTimeout(() => dom.retryBtn.focus({ preventScroll: true }), 60);
  }

  function startRound() {
    Sound.init();
    Sound.resume();
    state.roundActive = true;
    state.attempts = CFG.attempts;
    state.dropsUsed = 0;
    state.autoDropPending = false;
    state.caught = 0;
    state.carrying = null;
    state.carry = null;
    state.releasedDoll = null;
    state.holdT = 0;
    state.grab = null;
    state.slipped = false;
    state.lastResult = null;
    layoutDolls();
    crane.x = 0; crane.z = 0; crane.hubY = CFG.clawHome;
    crane.open = 1; crane.openTarget = 1;
    moveTween = null;
    updateHUD();
    closeScreen('startScreen');
    document.body.classList.remove('prestart');
    setPhase('idle');
    cam.tShiftX = 0;
    state.timeLeft = CFG.aimSeconds;
    updateTimerUI();
    setTimeout(() => toast('조이스틱으로 집게를 옮겨 보세요. 첫 조작부터 30초!', 2600), 350);
    BGM.play();
  }

  function retryRound() {
    closeScreen('overScreen');
    closeScreen('winScreen');
    startRound();
  }

  /* ════════════════════════════════════════════
     16. 카메라
     ════════════════════════════════════════════ */
  const cam = {
    az: 0, el: 0.16, dist: 4.6,
    tAz: 0, tEl: 0.16, tDist: 4.6,
    baseDist: 4.6, baseEl: 0.16, targetY: 1.4,
    shiftX: 0, tShiftX: 0,
    view: 'front', zoom: false, dragging: false, pointerId:null, lastX: 0, lastY: 0,
  };

  function fitCamera() {
    const w = window.innerWidth, h = window.innerHeight;
    const aspect = w / h;
    const portrait = aspect < 0.92;
    renderer.setSize(w,h,false);
    camera.aspect = aspect;
    camera.fov = portrait ? 52 : 45;
    camera.updateProjectionMatrix();

    const tan = Math.tan((camera.fov * Math.PI) / 180 / 2);
    const usable = portrait ? 0.6 : 0.78;
    const needH = 3.5;
    const needW = portrait ? 2.72 : 3.0;
    const dH = (needH / 2) / (tan * usable);
    const dW = (needW / 2) / (tan * aspect * 0.94);
    cam.baseDist = Math.max(dH, dW, 3.2);
    cam.baseEl = portrait ? 0.42 : 0.16;
    cam.targetY = portrait ? 1.58 : 1.52;
    cam.tShiftX = (portrait || state.roundActive) ? 0 : -0.42;

    if(cam.view==='free'){
      cam.tDist=cam.baseDist*(cam.zoom?.75:1);
    }else applyView(cam.view,true);
  }

  // 탑뷰에서는 지붕을 열어 인형 더미가 위에서 보이게 한다
  function setRoofVisible(v) {
    if (!machine) return;
    (machine.userData.roofParts || []).forEach((m) => { m.visible = v; });
  }

  function applyView(name, instant) {
    cam.view = name;
    updateHintText();
    setRoofVisible(name !== 'top');
    const presets = {
      front: { az: 0, zoom: 1, elMul: 1 },
      left: { az: -0.88, zoom: 1, elMul: 1.05 },
      right: { az: 0.88, zoom: 1, elMul: 1.05 },
      top: { az: 0, zoom: 1, el: 1.22, distMul: 1.12 },
    };
    const p = presets[name] || presets.front;
    cam.tAz = p.az;
    cam.tEl = p.el ?? cam.baseEl * p.elMul;
    cam.tDist = cam.baseDist * (p.distMul || 1) * (cam.zoom ? .75 : 1);
    if (instant) { cam.az = cam.tAz; cam.el = cam.tEl; cam.dist = cam.tDist; cam.shiftX = cam.tShiftX; }
    document.querySelectorAll('.seg [data-view]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.view === name));
    });
  }

  function toggleZoom(){
    cam.zoom=!cam.zoom;
    cam.tDist=cam.baseDist*(cam.zoom?.75:1);
    dom.zoom.textContent=cam.zoom?'축소':'확대';
    dom.zoom.setAttribute('aria-label',cam.zoom?'화면 축소':'화면 확대');
    dom.zoom.setAttribute('aria-pressed',String(cam.zoom));
  }

  function updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 6.5);
    cam.az = lerp(cam.az, cam.tAz, k);
    cam.el = lerp(cam.el, cam.tEl, k);
    cam.dist = lerp(cam.dist, cam.tDist, k);
    cam.shiftX = lerp(cam.shiftX, cam.tShiftX, k);
    const cy = Math.cos(cam.el), sy = Math.sin(cam.el);
    camera.position.set(
      cam.shiftX + Math.sin(cam.az) * cy * cam.dist,
      cam.targetY + sy * cam.dist,
      Math.cos(cam.az) * cy * cam.dist
    );
    camera.lookAt(cam.shiftX, cam.targetY, 0);
  }

  /* ════════════════════════════════════════════
     17. 입력 연결
     ════════════════════════════════════════════ */
  function bindInput() {
    // 조이스틱
    const stickRect = () => dom.stick.getBoundingClientRect();
    const setStick = (clientX, clientY) => {
      const r = stickRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const max = r.width * 0.33;
      let dx = clientX - cx, dy = clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      // 작은 움직임도 크게 반응하도록 감도 곡선 적용
      const boost = (v) => Math.sign(v) * Math.min(1, Math.abs(v) * 1.5);
      input.stickX = boost(dx / max);
      input.stickY = boost(dy / max);
      dom.knob.style.transform = 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px))';
    };
    const endStick = () => {
      input.stickActive = false;
      input.stickX = 0; input.stickY = 0;
      input.pointerId = null;
      dom.stick.classList.remove('active');
      dom.knob.style.transform = 'translate(-50%, -50%)';
      Sound.motorLevel(0);
    };
    dom.stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state.paused || anyScreenOpen() || state.phase!=='idle' || input.pointerId!==null || e.button!==0) return;
      Sound.init(); Sound.resume();
      input.stickActive = true;
      input.pointerId = e.pointerId;
      dom.stick.classList.add('active');
      try { dom.stick.setPointerCapture(e.pointerId); } catch (err) {}
      setStick(e.clientX, e.clientY);
    });
    dom.stick.addEventListener('pointermove', (e) => {
      if (!input.stickActive || e.pointerId !== input.pointerId) return;
      e.preventDefault();
      setStick(e.clientX, e.clientY);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => {
      dom.stick.addEventListener(ev, (e) => {
        if (e.pointerId !== undefined && input.pointerId !== null && e.pointerId !== input.pointerId) return;
        endStick();
      });
    });

    // 캔버스 드래그 = 카메라 회전
    dom.canvas.addEventListener('pointerdown', (e) => {
      if (state.paused || anyScreenOpen() || cam.pointerId!==null || input.stickActive || e.button!==0) return;
      cam.dragging = true;
      cam.pointerId=e.pointerId;
      cam.lastX = e.clientX; cam.lastY = e.clientY;
      dom.canvas.classList.add('dragging');
      try { dom.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    dom.canvas.addEventListener('pointermove', (e) => {
      if (!cam.dragging || cam.pointerId!==e.pointerId) return;
      cam.view='free';
      updateHintText();
      setRoofVisible(true);
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      cam.lastX = e.clientX; cam.lastY = e.clientY;
      cam.tAz = clamp(cam.tAz - dx * 0.006, -1.45, 1.45);
      cam.tEl = clamp(cam.tEl + dy * 0.004, 0.03, 0.62);
      document.querySelectorAll('.seg [data-view]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    });
    const endDrag = (e) => {
      if(e.pointerId!==cam.pointerId)return;
      cam.pointerId=null;
      cam.dragging = false;
      dom.canvas.classList.remove('dragging');
    };
    ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach((ev) => {
      dom.canvas.addEventListener(ev, endDrag);
    });

    // 키보드
    window.addEventListener('keydown', (e) => {
      const k=e.key.toLowerCase();
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      const open=SCREENS.find(id=>!dom[id].hidden);
      if(open){
        if(k==='escape'){e.preventDefault();dismissInfo(open);}
        if(k==='tab'){
          const available=[...dom[open].querySelectorAll('button:not(:disabled),a[href]')];
          if(available.length){
            const index=available.indexOf(document.activeElement);
            if(index<0 || (e.shiftKey?index===0:index===available.length-1)){
              e.preventDefault();available[e.shiftKey?available.length-1:0].focus();
            }
          }
        }
        return;
      }
      if(k===' '||k==='spacebar'){
        if(e.target.closest?.('button,input,select,textarea,a,[contenteditable]'))return;
        e.preventDefault();if(!e.repeat)drop(false);return;
      }
      if(k==='m'&&!e.repeat){toggleSound();return;}
      if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k)){
        e.preventDefault();
        if(state.phase==='idle' && state.roundActive && !anyScreenOpen()){
          input.keys.add(k);
          if(!e.repeat){
            const v={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,1],w:[0,1],arrowdown:[0,-1],s:[0,-1]}[k];
            if(v)stepCrane(v[0],v[1]);
          }
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      input.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        state.hidden = true;
        clearInputs();
        BGM.pause();
      } else {
        state.hidden = false;
        BGM.resume();
      }
    });
    // Safari 제스처 등
    window.addEventListener('pagehide', clearInputs);
  }

  function clearInputs() {
    const stickId=input.pointerId, camId=cam.pointerId;
    input.keys.clear();
    input.stickActive = false;
    input.stickX = 0; input.stickY = 0;
    input.pointerId = null;
    cam.dragging = false; cam.pointerId=null;
    if(stickId!==null && dom.stick.hasPointerCapture(stickId))dom.stick.releasePointerCapture(stickId);
    if(camId!==null && dom.canvas.hasPointerCapture(camId))dom.canvas.releasePointerCapture(camId);
    dom.canvas.classList.remove('dragging');
    dom.stick.classList.remove('active');
    dom.knob.style.transform = 'translate(-50%, -50%)';
    Sound.motorLevel(0);
  }

  function toggleSound() {
    Sound.init();
    Sound.resume();
    Sound.setOn(!soundOn);
    dom.soundBtn.setAttribute('aria-pressed', String(soundOn));
    dom.soundBtn.setAttribute('aria-label', soundOn ? '소리 끄기' : '소리 켜기');
    BGM.apply();
    if (soundOn) Sound.click();
  }

  /* ════════════════════════════════════════════
     18. 초상화 렌더
     ════════════════════════════════════════════ */
  function renderPortraits() {
    const out = {};
    try {
      const size = 200;
      const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      r2.setSize(size, size);
      r2.setPixelRatio(1);
      r2.outputColorSpace = THREE.SRGBColorSpace;
      r2.toneMapping = THREE.ACESFilmicToneMapping;
      r2.toneMappingExposure = 1.05;
      r2.setClearAlpha(0);
      r2.shadowMap.enabled = false;

      const s2 = new THREE.Scene();
      const cam2 = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
      cam2.position.set(0, 0.62, 1.3);
      cam2.lookAt(0, 0.25, 0);
      s2.add(new THREE.HemisphereLight(0xfff6e6, 0xc9a877, 2.4));
      const k1 = new THREE.DirectionalLight(0xfff2da, 3.2); k1.position.set(1.4, 2.2, 1.8); s2.add(k1);
      const k2 = new THREE.DirectionalLight(0xffd9a2, 1.7); k2.position.set(-1.6, 1.1, -1.0); s2.add(k2);

      DOLLS.forEach((def) => {
        const d = buildDoll(def);
        d.position.set(0, -0.02, 0);
        d.rotation.set(0, -0.2, 0);
        s2.add(d);
        r2.render(s2, cam2);
        out[def.id] = r2.domElement.toDataURL('image/png');
        s2.remove(d);
      });
      r2.dispose();
      if (r2.forceContextLoss) r2.forceContextLoss();
    } catch (e) {
      DOLLS.forEach((def) => { if (!out[def.id]) out[def.id] = ''; });
    }
    return out;
  }

  /* ════════════════════════════════════════════
     19. 이벤트 연결 · 시작
     ════════════════════════════════════════════ */
  function bindUI() {
    dom.startBtn.addEventListener('click', () => { startRound(); dom.startBtn.blur(); });
    // A second finger may not synthesize a click while the joystick is captured.
    dom.dropBtn.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch'||e.button!==0)return;
      e.preventDefault();
      drop(false);
    },{passive:false});
    dom.dropBtn.addEventListener('click', () => {
      Sound.init(); Sound.resume();
      drop(false);
    });
    dom.bookBtn.addEventListener('click', () => { Sound.click(); renderBook(); openScreen('bookScreen'); });
    dom.helpBtn.addEventListener('click', () => { Sound.click(); openScreen('helpScreen'); });
    dom.soundBtn.addEventListener('click', toggleSound);
    dom.winNext.addEventListener('click', () => { Sound.click(); closeWin(); });
    dom.retryBtn.addEventListener('click', () => { Sound.click(); retryRound(); });
    dom.overClose.addEventListener('click', () => {
      state.returnToOver = true;
      closeScreen('overScreen');
      renderBook();
      openScreen('bookScreen');
    });
    document.querySelectorAll('[data-close]').forEach(btn=>{
      btn.addEventListener('click',()=>dismissInfo(btn.dataset.close));
    });
    document.querySelectorAll('.seg [data-view]').forEach(btn=>{
      btn.addEventListener('click',()=>{Sound.click();applyView(btn.dataset.view,false);btn.blur();});
    });
    dom.zoom.addEventListener('click',()=>{Sound.click();toggleZoom();dom.zoom.blur();});
    [dom.bookScreen,dom.helpScreen].forEach(screen=>{
      screen.addEventListener('click',e=>{if(e.target===screen)dismissInfo(screen.id);});
    });
    window.addEventListener('resize', () => { fitCamera(); });
    window.addEventListener('orientationchange', () => setTimeout(fitCamera, 120));
  }

  function updateTimer(dt) {
    if (anyScreenOpen()) return;
    // 타이머 만료 낙하가 한 번 막혔다면(화면 전환 등) 조준 상태로 돌아오는 대로 다시 내려간다.
    // 막힌 채로 두면 타이머가 0초에서 멈춰 무료로 조준만 계속할 수 있게 된다.
    if (state.autoDropPending && state.roundActive && state.phase === 'idle' && !state.hidden) {
      if (state.attempts <= 0) { state.autoDropPending = false; return; }
      drop(true);
      return;
    }
    if (state.roundActive && state.phase === 'idle' && state.timerOn && !state.hidden) {
      const before = Math.ceil(state.timeLeft);
      state.timeLeft -= dt;
      const after = Math.ceil(state.timeLeft);
      // 8초 이하로 남으면 매 초 째깍 소리로 알린다
      if (after < before && after > 0 && after <= 8) Sound.tick();
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.timerOn = false;
        updateTimerUI();
        state.autoDropPending = true;
        drop(true);
        return;
      }
      updateTimerUI();
    }
  }

  let lastFrame = 0;
  let timeScale = 1;
  function loop(now) {
    const rawDt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    const dt = rawDt * timeScale;
    lastFrame = now;
    if(state.hidden || state.paused)return requestAnimationFrame(loop);
    updateCamera(dt);
    if (!state.paused && !anyScreenOpen()) {
      updateCrane(dt);
      updateFalling(dt);
      updateTimer(dt);
      if (spotLight) {
        const flicker = 1 + Math.sin(now * 0.0013) * 0.02;
        spotLight.intensity = 0.85 * flicker;
      }
      if (goldenGlows.length) {
        const go = 0.20 + 0.09 * Math.sin(now * 0.004);
        goldenGlows.forEach((m) => { if (m.parent) m.material.opacity = go; });
      }
    }
    updateGuide();
    const hintHidden=!state.roundActive||state.phase!=='idle'||anyScreenOpen()||state.timerOn||state.attempts<CFG.attempts||dom.toast.classList.contains('show');
    if(dom.hint.hidden!==hintHidden)dom.hint.hidden=hintHidden;
    renderer.render(scene,camera);
    requestAnimationFrame(loop);
  }

  function graphicsError(lost){
    state.paused=true;
    if(lost)clearInputs();
    for(const id of SCREENS)dom[id].hidden=true;
    document.body.classList.add('prestart');
    if(lost)$('#graphicsNote').textContent='그래픽 연결이 끊겼어요. 다시 시도하면 새 판으로 시작하고 저장된 도감은 그대로 남아요.';
    dom.graphicsScreen.hidden=false;
    $('#graphicsRetry').focus({preventScroll:true});
  }

  function boot() {
    $('#graphicsRetry').addEventListener('click',()=>location.reload());
    try {
      renderer = new THREE.WebGLRenderer({
        canvas:dom.canvas,antialias:true,powerPreference:'high-performance'
      });
    }catch(e){
      try {
        renderer=new THREE.WebGLRenderer({canvas:dom.canvas,antialias:false,powerPreference:'default'});
      }catch(_){graphicsError(false);return;}
    }
    dom.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();graphicsError(true);});
    renderer.setPixelRatio(Math.min(matchMedia('(pointer:coarse)').matches?1.5:2,window.devicePixelRatio||1));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    initGeo();
    buildScene();
    fitCamera();
    PORTRAITS = renderPortraits();
    buildBookGrid();
    renderOverBook();
    layoutDolls();

    bindInput();
    bindUI();

    dom.soundBtn.setAttribute('aria-pressed', String(soundOn));
    dom.soundBtn.setAttribute('aria-label', soundOn ? '소리 끄기' : '소리 켜기');
    updateHUD();
    updateTimerUI();
    renderBook();
    setPhase('ready');
    state.phase = 'ready';
    dom.dropBtn.disabled = true;

    lastFrame = performance.now();
    requestAnimationFrame(loop);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { /* 한글 폰트 로드 후 캔버스 텍스처는 이미 그려짐 */ });
    }
  }

  // 개발·검수용 핸들 (주소에 ?debug=1을 붙였을 때만) — 학생 화면에서는 동작에 영향이 없다
  if (/[?&]debug=1/.test(location.search)) {
    window.__claw = {
      CFG, state, cam, BGM, Sound,
      get crane() { return crane; },
      get dolls() { return dolls; },
      get layoutLog() { return LAYOUT_LOG; },
      dollCenter, clawOffset, evaluateGrab, planDescent, drop, applyView,
      startRound, endRound, setPhase, settle, separateDolls, layoutDolls, updateExposure,
      slipPlan, slipDoll, releaseDoll, beginLanding,
      setSpeed(v) { timeScale = clamp(v, 0.1, 6); },
      boxGap: boxGapNow,
      snapshot() {
        return dolls.map((d) => ({
          id: d.def.id,
          x: +d.group.position.x.toFixed(4), y: +d.group.position.y.toFixed(4), z: +d.group.position.z.toFixed(4),
          hx: +d.hx.toFixed(4), hz: +d.hz.toFixed(4), topY: +d.topY.toFixed(4),
          tilt: +d.tilt01.toFixed(3), exposure: +d.exposure.toFixed(3),
          caught: d.caught, falling: d.falling, grabbed: d.grabbed,
        }));
      },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
