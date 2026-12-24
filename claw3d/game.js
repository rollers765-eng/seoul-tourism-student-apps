/* 왔다가게 인형뽑기 3D · 학생용 v8 (2026-12-11: 슬림 집게·2층 더미·천천히 이동·기계음)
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
    clawLow: 1.50,          // 빈 집게가 내려가는 한계(physics MACHINE.claw.lowY 와 같은 값)
    clawReach: 0.47,        // 허브 중심에서 닫힌 발톱 끝까지의 아래 방향 길이 (physics MACHINE.claw 와 같은 값)
    wheelSpeed: 0.42,        // 조이스틱 최고 이동 속도 (0.8 → 0.42: 천천히 부드럽게)
    dollScale: 0.82,
    dollCount: 29,
    gap: 0.05,              // 인형끼리 최소 간격 — 서로 닿지 않고 또렷하게 보이도록
    store: {
      collection: 'sgclaw3d.v1.collection',
      sound: 'sgclaw3d.v1.sound',
    },
    // 물리 조절값 — 이 한 곳만 고치면 된다 (?debug=1 조절 패널도 이 값을 쓴다)
    physics: {
      gravity: -9.82,
      timeStep: 1 / 60,
      maxStepsPerFrame: 3,
      dollCount: 29,          // 인형 수 (29마리 — 뒤 3층 더미·오른쪽 끝·앞줄까지 채운다)
      dollDensity: 28,       // 인형 밀도 (가벼울수록 잘 밀림)
      dollFriction: 1.2,     // 인형 마찰
      dollRestitution: 0.02, // 인형 튕김 (거의 0)
      dollLinearDamping: 0.05,
      dollAngularDamping: 0.32,
      floorFriction: 0.85,
      fingerFriction: 1.9,   // 발톱 마찰
      fingerDensity: 360,    // 발톱 밀도 — 반지름 50% 축소로 줄어든 질량을 4배 밀도로 보충
      clawForce: 2.6,        // 집게 힘 — 발톱 모터 최대 토크(N·m)
      clawForceLeft: 0.95,   // 다 올라간 뒤 남는 힘 비율
      motorStiffness: 130,   // 발톱 모터 스프링 강성
      motorDamping: 3.6,     // 발톱 모터 감쇠 — 찰랑거림 억제
      clawCloseSpeed: 2.2,   // 닫는 속도(rad/s)
      clawOpenSpeed: 3.2,
      closeAngle: 0.10,      // 다 닫힌 발톱 각(고리가 안쪽까지 말림)
      openAngle: 0.46,       // 최대 열린 발톱 각
      cableDamping: 4.2,     // 케이블 흔들림 감쇠 (출발·정지 때 찰랑거림 억제)
      hubUpright: 0,         // 허브 수평 복원 토크(끔 — 켜면 발톱이 인형을 밀어낸다)
      carriageAccel: 1.9,    // 캐리지 가속 (천천히 출발·정지)
      carriageSpeed: 0.45,   // 최고 이동 속도 (0.80 → 0.45)
      descendSpeed: 0.5,
      liftSpeed: 0.55,       // 올리는 속도
      topJerk: 0.18,         // 맨 위 정지 충격
      descendPush: 0.25,     // 인형에 닿은 뒤 더 내려가는 깊이(m) — 발톱이 몸통 옆까지 들어가면 선다
      guardHeight: 0.20,     // 배출구 아크릴 가림막 높이 (인형 한 층은 넘어오지 못한다)
      settleSeconds: 3.0,    // 정착 시간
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
      fur: '#ffd3e4', belly: '#fff3f8', earInner: '#f7a8c6', nose: '#d2688f',
      outfit: '#fff6fb', apron: '#ffc2da', trim: '#e8639a',
      hat: 'toque', hatColor: '#fff7fc', prop: 'pan',
    },
    {
      id: 'baker', name: '제빵사', species: 'bear', pose: 'sit',
      job: '반죽을 치대고 구워 매일 아침 갓 나온 빵을 만드는 사람이에요.',
      fur: '#ffe9a3', belly: '#fffae6', earInner: '#f2c96a', nose: '#9a7136',
      outfit: '#fffdf2', apron: '#ffd76e', trim: '#e0a93a',
      hat: 'baker', hatColor: '#fff3cf', prop: 'baguette',
    },
    {
      id: 'pastry', name: '파티시에', species: 'cat', pose: 'tummy',
      job: '케이크와 디저트를 만들어 기념일을 달콤하게 만드는 사람이에요.',
      fur: '#ffc9b0', belly: '#fff4ee', earInner: '#ffb59b', nose: '#c97a63',
      outfit: '#fff6f1', apron: '#ffab8e', trim: '#e8805f',
      hat: 'toque', hatColor: '#ffb59b', prop: 'cake',
    },
    {
      id: 'hotelier', name: '호텔리어', species: 'penguin', pose: 'sit',
      job: '호텔 로비에서 손님을 맞고 머무는 동안 필요한 일을 챙기는 사람이에요.',
      fur: '#b3dcff', belly: '#f7fcff', earInner: '#8fc6f0', nose: '#f0a94f',
      outfit: '#f2f9ff', apron: '#8dc4ef', trim: '#4a8ed0',
      hat: 'cap', hatColor: '#74b2e6', prop: 'bell',
    },
    {
      id: 'crewMint', name: '승무원 · 민트', species: 'puppy', pose: 'sit',
      job: '비행기 안에서 손님의 안전과 편안한 여행을 책임지는 사람이에요.',
      fur: '#b0f0da', belly: '#f5fffb', earInner: '#7fd6ba', nose: '#5c7f74',
      outfit: '#f5fffb', apron: '#8fe6c9', trim: '#3fbf9e',
      hat: 'pillbox', hatColor: '#8fe6c9', prop: 'wings',
    },
    {
      id: 'crewWine', name: '승무원 · 라벤더', species: 'fox', pose: 'sit',
      job: '장거리 노선에서 손님의 식사와 휴식을 세심하게 챙기는 사람이에요.',
      fur: '#dcc9ff', belly: '#f8f4ff', earInner: '#c0a6f5', nose: '#7d6aa8',
      outfit: '#faf7ff', apron: '#b9a3f2', trim: '#8b74d6',
      hat: 'pillbox', hatColor: '#b9a3f2', prop: 'wings',
    },
    {
      id: 'bartender', name: '바텐더', species: 'bear', pose: 'snooze',
      job: '무알코올 칵테일을 섞으며 손님의 이야기를 들어 주는 사람이에요.',
      fur: '#fff0d2', belly: '#fffbf0', earInner: '#f0d6a8', nose: '#a98f6a',
      outfit: '#fffdf6', apron: '#c9ecd4', trim: '#6fbf8f',
      hat: 'none', hatColor: '#f6ead2', prop: 'shaker',
    },
    {
      id: 'dealer', name: '카지노 딜러', species: 'raccoon', pose: 'sit',
      job: '게임 규칙을 정확히 진행하며 손님이 즐겁게 머물도록 돕는 사람이에요.',
      fur: '#cdf0bf', belly: '#f6fff1', earInner: '#a8d99a', nose: '#5f7a55',
      outfit: '#f8fff4', apron: '#a2e08e', trim: '#5fb64a',
      hat: 'visor', hatColor: '#8fd47c', prop: 'cards',
    },
    {
      id: 'barista', name: '바리스타', species: 'cat', pose: 'sit',
      job: '커피를 내리고 손님에게 따뜻한 한 잔을 건네는 사람이에요.',
      fur: '#ffc6d9', belly: '#fff4f8', earInner: '#f59fbd', nose: '#b3657f',
      outfit: '#fff8fb', apron: '#ffd0a8', trim: '#e79a5c',
      hat: 'cap', hatColor: '#ffd0a8', prop: 'cup',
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
  const ENCYCLOPEDIA_FANFARE_KEY = 'sgclaw3d.v1.encyclopediaFanfare';

  /* ════════════════════════════════════════════
     4. 사운드 — Web Audio 합성
     ════════════════════════════════════════════ */
  const Sound = {
    ctx: null, master: null, ready: false,
    // 이동 모터(서보) — 조이스틱/키보드로 집게가 움직일 때
    moveGain: null, moveFilter: null, moveOsc: [],
    // 케이블(윈치) — 집게가 내려가고 올라갈 때
    cableGain: null, cableFilter: null, cableOsc: [], cableNoise: null,
    init() {
      if (this.ready) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        // 효과음·모터음을 배경음악(0.15)보다 앞에 두기 위해 마스터를 올린다
        this.master.gain.value = soundOn ? 0.9 : 0;
        this.master.connect(this.ctx.destination);

        // ── 이동 모터: 톱니 두 개를 살짝 어긋나게 겹친 서보 울림 ──
        const mf = this.ctx.createBiquadFilter();
        mf.type = 'bandpass'; mf.frequency.value = 340; mf.Q.value = 0.9;
        const mg = this.ctx.createGain(); mg.gain.value = 0;
        mf.connect(mg).connect(this.master);
        [106, 159].forEach((f, i) => {
          const o = this.ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f;
          o.detune.value = i ? 9 : -7;
          o.connect(mf);
          o.start();
          this.moveOsc.push(o);
        });
        this.moveFilter = mf; this.moveGain = mg;

        // ── 케이블(윈치): 낮게 우는 모터 + 와이어가 쓸리는 소리 ──
        const cf = this.ctx.createBiquadFilter();
        cf.type = 'lowpass'; cf.frequency.value = 700; cf.Q.value = 1.4;
        const cg = this.ctx.createGain(); cg.gain.value = 0;
        cf.connect(cg).connect(this.master);
        [58, 92].forEach((f) => {
          const o = this.ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f;
          o.connect(cf); o.start();
          this.cableOsc.push(o);
        });
        // 와이어 쓸림 — 짧은 잡음을 반복 재생
        const len = Math.floor(this.ctx.sampleRate * 0.5);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
        const src = this.ctx.createBufferSource();
        src.buffer = buf; src.loop = true;
        const nf = this.ctx.createBiquadFilter();
        nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = 1.8;
        const ng = this.ctx.createGain(); ng.gain.value = 0.25;
        src.connect(nf).connect(ng).connect(cf);
        src.start();
        this.cableNoise = ng; this.cableFilter = cf; this.cableGain = cg;
        this.ready = true;
      } catch (e) { /* 소리 없이 계속 */ }
    },
    resume() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },
    setOn(v) {
      soundOn = v;
      writeStore(CFG.store.sound, v ? 'on' : 'off');
      if (this.master) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.02);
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
    // 집게가 옆으로 움직일 때 — v: 0~1 (속도)
    motorLevel(v) {
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      const lv = soundOn ? Math.max(0, Math.min(1, v)) : 0;
      this.moveGain.gain.setTargetAtTime(lv * 0.13, t, 0.05);
      this.moveFilter.frequency.setTargetAtTime(240 + lv * 340, t, 0.08);
      this.moveOsc[0].frequency.setTargetAtTime(96 + lv * 30, t, 0.08);
      this.moveOsc[1].frequency.setTargetAtTime(150 + lv * 46, t, 0.08);
    },
    // 케이블을 감거나 풀 때 — dir: -1 내려감, +1 올라감, 0 정지
    cable(dir, v) {
      if (!this.ready) return;
      const t = this.ctx.currentTime;
      const d = Math.sign(dir || 0);
      const lv = soundOn ? Math.max(0, Math.min(1, v == null ? 1 : v)) : 0;
      this.cableGain.gain.setTargetAtTime(d ? lv * 0.16 : 0, t, 0.06);
      this.cableNoise.gain.setTargetAtTime(d ? lv * 0.35 : 0, t, 0.08);
      this.cableFilter.frequency.setTargetAtTime(d < 0 ? 620 : 900, t, 0.12);
      this.cableOsc[0].frequency.setTargetAtTime(d < 0 ? 50 : 64, t, 0.12);
      this.cableOsc[1].frequency.setTargetAtTime(d < 0 ? 78 : 101, t, 0.12);
    },
    // 내려가기 시작할 때 '위이잉' 하고 감기는 소리
    reel() {
      this.tone(320, 0.55, { type: 'triangle', gain: 0.05, slide: 120 });
      this.noise(0.4, { gain: 0.04, freq: 700 });
    },
    close() { this.noise(0.09, { gain: 0.1, freq: 1300 }); this.tone(210, 0.14, { type: 'square', gain: 0.045, slide: 120 }); },
    grab() { this.tone(420, 0.1, { gain: 0.07, slide: 620 }); this.noise(0.06, { gain: 0.05, freq: 700 }); },
    thud() { this.tone(105, 0.16, { gain: 0.12, slide: 62 }); this.noise(0.08, { gain: 0.05, freq: 240 }); },
    slip() { this.tone(560, 0.22, { gain: 0.07, slide: 180 }); this.noise(0.12, { gain: 0.05, freq: 500 }); },
    success() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', gain: 0.11, delay: i * 0.085 }));
      this.noise(0.3, { gain: 0.03, freq: 2600, delay: 0.05 });
    },
    // 게임 종료 카운트다운 — 기존 880Hz tick과 겹치지 않는 하행 음정
    countdown(seconds) {
      const freqs = { 5: 740, 3: 622.25, 1: 493.88 };
      const freq = freqs[seconds];
      if (freq) this.tone(freq, 0.12, { type: 'sine', gain: 0.055, slide: freq * 0.96 });
    },
    // 성공 화음 위에 얹는 0.4초 이하의 짧은 보너스 레이어
    fanfare(kind) {
      const notes = kind === 'golden' ? [1046.5, 1318.5] : [392, 523.25, 659.25];
      notes.forEach((f, i) => this.tone(f, 0.30, { type: 'triangle', gain: 0.055, delay: i * 0.045 }));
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
        this.softenOnIos();
      } catch (e) { this.el = null; }
      return this.el;
    },
    // 아이폰은 음악 요소의 크기 조절을 따르지 않아 100%로 나온다. 그런 기기에서만 볼륨 장치를 거치게 한다.
    softenOnIos() {
      const el = this.el, ctx = Sound.ctx;
      if (!ctx || this.routed || Math.abs(el.volume - this.VOLUME) < 0.02) return;
      try {
        const gain = ctx.createGain();
        gain.gain.value = this.VOLUME;
        ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
        this.routed = true;
      } catch (_) {}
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
    pendingWins: [],
    carrying: null,
    releasedDoll: null,
    holdT: 0,
    slipped: false,
    edgeRolled: false,
    lastResult: null,
    carried: new Set(),   // 배출구 위까지 물고 온 인형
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
    overTotal: $('#overTotal'),
    overRankBtn: $('#overRankBtn'),
    overNickRow: $('#overNickRow'),
    overNickname: $('#overNickname'),
    overNickSave: $('#overNickSave'),
    overRankNote: $('#overRankNote'),
    retryBtn: $('#retryBtn'),
    overClose: $('#overClose'),
    rankScreen: $('#rankScreen'),
    rankBtn: $('#rankBtn'),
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
      g.fillText('인형뽑기', w / 2, 236);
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

    // 배출구를 둘러싼 투명 아크릴 가림막 — 인형이 수북해도 이 높이를 넘어온 것만 배출구로 떨어진다.
    // (높이는 물리 콜라이더 CFG.physics.guardHeight 와 정확히 같다)
    {
      const gh = CFG.physics.guardHeight;
      const side = 0.5, thick = 0.026, half = side / 2;
      const acrylic = new THREE.MeshStandardMaterial({
        color: 0xe4f2fb, roughness: 0.04, metalness: 0.02, transparent: true, opacity: 0.26,
        side: THREE.DoubleSide, depthWrite: false,
      });
      const paneY = 0.982 + gh / 2;
      // 4면 유리 (구멍 한쪽은 열어 두지 않는다 — 위에서만 들어온다)
      [[0, half, side, thick], [0, -half, side, thick], [half, 0, thick, side], [-half, 0, thick, side]].forEach((w, k) => {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(w[2], gh, w[3]), acrylic);
        pane.position.set(CFG.chute.x + w[0], paneY, CFG.chute.z + w[1]);
        pane.renderOrder = 2;
        machine.add(pane);
      });
      // 금색 모서리 기둥 + 위 테두리 — 유리 칸막이의 윤곽을 또렷하게
      const railMat = mat(gold, { roughness: 0.32, metalness: 0.65 });
      [[half, half], [half, -half], [-half, half], [-half, -half]].forEach((c) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.034, gh, 0.034), railMat);
        post.position.set(CFG.chute.x + c[0], 0.982 + gh / 2, CFG.chute.z + c[1]);
        post.castShadow = true;
        machine.add(post);
      });
      [[0, half], [0, -half], [half, 0], [-half, 0]].forEach((c) => {
        const horiz = c[0] === 0;
        const top = new THREE.Mesh(new THREE.BoxGeometry(horiz ? side : 0.03, 0.022, horiz ? 0.03 : side), railMat);
        top.position.set(CFG.chute.x + c[0], 0.982 + gh, CFG.chute.z + c[1]);
        top.castShadow = true;
        machine.add(top);
      });
      // 바닥 테두리도 같은 높이의 안쪽 선으로 마감
      [[0, half], [0, -half], [half, 0], [-half, 0]].forEach((c) => {
        const horiz = c[0] === 0;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(horiz ? side : 0.03, 0.016, horiz ? 0.03 : side), railMat);
        foot.position.set(CFG.chute.x + c[0], 0.994, CFG.chute.z + c[1]);
        machine.add(foot);
      });
    }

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

  // 집게 발톱 형상 — claw3d/physics.js 의 MACHINE.claw 와 같은 값을 쓴다.
  // (물리가 없을 때만 쓰는 대비값. 보이는 메쉬와 콤라이더가 1:1 로 겹친다)
  const CLAW_RIG_FALLBACK = {
    pivot: { r: 0.085, y: -0.030 },
    arm: [
      { a: [0.000, 0.000], b: [0.017, -0.065], r: 0.0114 },
      { a: [0.017, -0.065], b: [0.023, -0.135], r: 0.01095 },
      { a: [0.023, -0.135], b: [0.007, -0.190], r: 0.01045 },
      { a: [0.007, -0.190], b: [-0.015, -0.228], r: 0.0100 },
      { a: [-0.015, -0.228], b: [-0.030, -0.242], r: 0.00905 },
      { a: [-0.030, -0.242], b: [-0.043, -0.228], r: 0.0081 },
    ],
  };
  function clawRig() {
    const m = window.ClawPhysics && window.ClawPhysics.MACHINE;
    return (m && m.claw && m.claw.arm) ? m.claw : CLAW_RIG_FALLBACK;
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

    // 집게 몸통 — 은색(크롬) 돔 캡 + 스틸 마운트 링
    const hub = new THREE.Group();
    // 몸통은 작은 모터 하우징, 아래는 발톱이 달리는 넓은 스틸 마운트 링
    // 2026-12-11 v4: 슬림해진 발톱에 맞춰 돔·하우징을 25~30% 줄였다
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.060, 22, 12, 0, TAU, 0, Math.PI / 2), mat('#e4e9ef', { roughness: 0.16, metalness: 0.95 }));
    dome.position.y = 0.028;
    dome.castShadow = true;
    hub.add(dome);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.068, 0.044, 20), mat('#c2c9d2', { roughness: 0.24, metalness: 0.9 }));
    collar.position.y = 0.004;
    collar.castShadow = true;
    hub.add(collar);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.086, 0.032, 22), mat('#b4bcc6', { roughness: 0.3, metalness: 0.92 }));
    band.position.y = -0.026;
    band.castShadow = true;
    hub.add(band);
    const bandRim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.007, 8, 24), mat('#cfd6de', { roughness: 0.22, metalness: 0.95 }));
    bandRim.rotation.x = Math.PI / 2;
    bandRim.position.y = -0.043;
    hub.add(bandRim);
    // 마운트 링 아래에서 발톱 관절이 나온다
    const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.028, 16), mat('#6e757d', { roughness: 0.42, metalness: 0.75 }));
    hubCore.position.y = -0.048;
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

    // 손가락 3개 — 실제 아케이드 집게처럼 허브 아래 둘레의 관절에서 시작해
    // 바깥으로 벌어졌다가 무릎에서 안쪽으로 꺾이고, 끝은 안쪽으로 말리는 갈고리(고리).
    // 형상 값은 physics.js 의 MACHINE.claw 와 같은 것을 그대로 읽어 쓴다(물리 콜라이더와 1:1).
    const rig = clawRig();
    const pv = rig.pivot || { r: 0.078, y: -0.038 };
    // 발톱은 은색(크롬). 마디(관절)와 끝 고무 팁만 조금 진한 톤으로 나눈다
    const silverMatBody = mat('#eef2f7', { roughness: 0.16, metalness: 0.95 });
    // 관절 마디는 광택을 죽인 진회색 — 가는 발톱에서도 어깨·팔꿈치·손목 마디가 눈에 띈다
    const steelMatJoint = mat('#6b7683', { roughness: 0.5, metalness: 0.55 });
    const rubberMat = mat('#3a3038', { roughness: 0.85, metalness: 0.05 });
    const upVec = new THREE.Vector3(0, 1, 0);
    const steelJoints = new Set([1, 3]);         // 팔꿈치·손목 관절만 진한 스틸
    const nodeMats = (si, atEnd) => {
      if (si === 0 && !atEnd) return steelMatJoint;             // 어깨 관절
      if (atEnd && si === rig.arm.length - 1) return rubberMat; // 고리 끝 고무 팁
      if (atEnd && steelJoints.has(si)) return steelMatJoint;
      return silverMatBody;                                     // 나머지는 막대와 같은 색(마디가 안 보이게)
    };
    for (let i = 0; i < 3; i++) {
      const yaw = (i / 3) * TAU;
      const pivot = new THREE.Group();
      pivot.rotation.y = yaw;
      // 관절 자리는 허브 아래 둘레에 120° 간격으로 — 허브 로컬 좌표에서 yaw 만큼 돌린 위치
      pivot.position.set(pv.r * Math.cos(yaw), pv.y, -pv.r * Math.sin(yaw));
      const arm = new THREE.Group();
      rig.arm.forEach((seg, si) => {
        const a = new THREE.Vector3(seg.a[0], seg.a[1], 0);
        const b = new THREE.Vector3(seg.b[0], seg.b[1], 0);
        const dir = b.clone().sub(a);
        const len = dir.length();
        // 캡슐의 원기둥 부분
        const rod = new THREE.Mesh(
          new THREE.CylinderGeometry(seg.r, seg.r, len, 12, 1, false),
          silverMatBody
        );
        rod.position.copy(a).add(b).multiplyScalar(0.5);
        rod.quaternion.setFromUnitVectors(upVec, dir.clone().normalize());
        rod.castShadow = true;
        arm.add(rod);
        // 캡슐의 양끝 반구 — 물리 캡슐과 똑같은 구
        [[a, false], [b, true]].forEach(([p, atEnd]) => {
          const knob = new THREE.Mesh(GEO.sphere, nodeMats(si, atEnd));
          knob.scale.setScalar(seg.r);
          knob.position.copy(p);
          knob.castShadow = true;
          arm.add(knob);
        });
      });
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
     11. 물리 연동 · 인형 배치
     ════════════════════════════════════════════ */
  let dolls = [];
  let goldenGlows = [];
  let phys = null;
  const SEED_FIXED = /[?&]seed=(\d+)/.exec(location.search);
  const newSeed = () => (SEED_FIXED ? Number(SEED_FIXED[1]) : Math.floor(Math.random() * 100000));
  let roundSeed = newSeed();   // 「다시 도전」마다 새로 정한다 — 인형 종류 자리와 황금 교표 추첨
  const PH = () => (phys ? phys.machine.claw : { homeY: 2.04, lowY: 1.5 });

  function initPhysicsWorld() {
    if (!window.ClawPhysics || !window.RAPIER) return false;
    phys = window.ClawPhysics.create({ RAPIER: window.RAPIER, config: CFG.physics, seed: roundSeed });
    return true;
  }

  function clearDolls() {
    goldenGlows = [];
    dolls.forEach((d) => {
      dollRoot.remove(d.group);
      if (d.shadow) { dollRoot.remove(d.shadow); d.shadow.geometry.dispose(); d.shadow.material.dispose(); d.shadow = null; }
    });
    dolls = [];
  }

  function pickDollIds() {
    const rnd = mulberry32((roundSeed ^ 0x9e3779b9) >>> 0);
    const goldenIn = rnd() < 0.4;
    const pool = ['chef', 'baker', 'pastry', 'hotelier', 'crewMint', 'crewWine', 'bartender', 'dealer', 'barista',
      goldenIn ? 'golden' : 'chef'];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    const n = clamp(Math.round(CFG.physics.dollCount), 1, 34);
    const out = [];
    for (let i = 0; i < n; i++) out.push(pool[i % pool.length]);   // 28~34마리는 중복 허용
    return out;
  }

  // 판 시작: 물리가 인형을 공중에서 떨어뜨려 더미를 만들고, 그 자리에 겉모양을 세운다
  function layoutDolls() {
    clearDolls();
    const ids = pickDollIds();
    // 같은 종류가 여러 마리라 번호를 붙인다. 뽑힌 한 마리만 정확히 찾기 위해서다.
    const uids = ids.map((id, i) => id + '#' + i);
    phys.resetDolls(uids);
    ids.forEach((id, i) => {
      const def = DOLL_BY_ID[id];
      const group = buildDoll(def);
      group.scale.setScalar(CFG.dollScale);
      group.position.set(0, -5, 0);
      dollRoot.add(group);
      const d = { uid: uids[i], def, group, caught: false, shadow: null };
      dolls.push(d);
      placeShadow(d);
    });
    syncDollsState(phys.readState());
  }

  const _shadowSize = 0.34;
  function placeShadow(d) {
    if (!d.shadow) {
      d.shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(_shadowSize, _shadowSize),
        new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, opacity: 0.75 })
      );
      d.shadow.rotation.x = -Math.PI / 2;
      d.shadow.renderOrder = 3;
      dollRoot.add(d.shadow);
    }
    d.shadow.visible = !d.caught;
  }

  function moveShadow(d) {
    if (!d.shadow || d.caught) return;
    const lift = clamp((d.group.position.y - CFG.floorY) / 0.7, 0, 1);
    d.shadow.position.set(d.group.position.x, CFG.floorY + 0.005, d.group.position.z);
    d.shadow.material.opacity = 0.75 * (1 - lift * 0.75);
    d.shadow.scale.setScalar(1 + lift * 0.4);
  }

  // 물리 상태 → 메시 (game.js 가 하는 일은 이것뿐)
  function syncDollsState(st) {
    if (!phys || !st) return;
    for (let i = 0; i < dolls.length; i++) {
      const s = st.dolls[i];
      const d = dolls[i];
      if (!s) continue;
      if (s.caught && !d.caught) { d.caught = true; d.group.visible = false; if (d.shadow) d.shadow.visible = false; continue; }
      if (d.caught) { d.group.visible = false; continue; }
      d.group.position.set(s.x, s.y, s.z);
      d.group.quaternion.set(s.qx, s.qy, s.qz, s.qw);
      moveShadow(d);
    }
  }

  /* ════════════════════════════════════════════
     12. 집게 조작 · 시도
     ════════════════════════════════════════════ */
  const input = { keys: new Set(), stickActive: false, stickX: 0, stickY: 0, pointerId: null, sx: 0, sy: 0 };
  const clawState = { x: CFG.chute.x, z: CFG.chute.z, y: CFG.clawHome, tx: CFG.chute.x, tz: CFG.chute.z, angle: CFG.physics.openAngle };

  function updateGuide() {
    const aim = state.phase === 'idle' && state.roundActive && !anyScreenOpen();
    crane.guide.visible = aim;
    crane.shadowDisc.visible = aim;
    crane.dropLine.visible = aim;
    crane.depthLine.visible = aim;
    if (!aim) return;
    const topView = cam.view === 'top';
    crane.guideRing.visible = !topView;
    crane.guideBacking.visible = !topView;
    crane.guideSweet.visible = !topView;
    if (crane.guideDotMat) crane.guideDotMat.opacity = topView ? 0.32 : 0.9;
    crane.shadowDisc.material.opacity = topView ? 0.28 : 0.45;
    // 안내는 실제 집게(허브) 위치를 따라간다 — 캐리지 목표가 아니라
    const gx = clawState.x, gz = clawState.z;
    crane.guide.position.set(gx, CFG.floorY + 0.018, gz);
    crane.guideDots.forEach((dot, i) => {
      dot.position.y = (clawState.y - CFG.floorY - 0.28) * (i + 1) / (crane.guideDots.length + 1);
    });
    const pulse = 1 + 0.07 * Math.sin(performance.now() * 0.005);
    crane.guideRing.scale.setScalar(pulse);
    crane.shadowDisc.position.set(gx, CFG.floorY + 0.012, gz);
    crane.dropLine.position.set(gx, CFG.floorY + 0.02, gz);
    crane.dropLine.scale.y = Math.max(0.05, clawState.y - CFG.floorY - 0.02);
    crane.depthLine.position.set(gx, CFG.floorY + 0.015, 0.70);
    crane.depthLine.scale.z = Math.max(0.02, 0.70 - gz);
  }

  // 시점별 안내 문구
  const HINTS = {
    front: '조이스틱 오른쪽=오른쪽, 위=안쪽이에요 · 바닥 금선 길이로 깊이를 맞춰요',
    left: '옆에서 보면 앞뒤 깊이가 보여요 · 조이스틱 방향은 그대로(오른쪽=오른쪽)',
    right: '옆에서 보면 앞뒤 깊이가 보여요 · 조이스틱 방향은 그대로(오른쪽=오른쪽)',
    top: '위에서는 인형 사이 빈자리를 보고, 앞·옆 시점에서 깊이를 확인해요',
    free: '시점을 돌려도 조이스틱은 기계 기준 그대로예요',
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
    // 단계에 들어설 때 한 번만 내리는 기계 명령.
    // (예전에는 `state.phaseT === dt` 로 첫 프레임을 찾았는데, 첫 프레임 dt 가 아주 작거나
    //  setPhase 뒤에 phaseT 가 먼저 늘어나면 이 명령이 아예 실행되지 않아 발톱이 닫히지
    //  않거나 사출구로 가지 않는 일이 생겼다. 이제 진입 시점에 확실히 한 번 실행한다.)
    if (phys) {
      if (p === 'close') phys.setClawTarget(CFG.physics.closeAngle);
      else if (p === 'lift') { phys.setWinchTarget(PH().homeY); phys.setClawPower(CFG.physics.clawForceLeft); }
      else if (p === 'toChute') phys.setCarriageTarget(CFG.chute.x, CFG.chute.z);
      else if (p === 'release') { phys.setClawTarget(CFG.physics.openAngle); Sound.close(); }
      else if (p === 'home') { phys.setCarriageTarget(CFG.chute.x, CFG.chute.z); phys.setWinchTarget(PH().homeY); phys.setClawTarget(CFG.physics.openAngle); }
    }
    // 단계마다 다른 기계 소리 — 옆 이동(서보) / 케이블 감기·풀기(윈치)
    if (p === 'descend') {
      Sound.motorLevel(0.22); Sound.cable(-1, 0.9); Sound.reel();
    } else if (p === 'lift') {
      Sound.motorLevel(0.20); Sound.cable(1, 0.8);
    } else if (p === 'toChute' || p === 'home') {
      Sound.motorLevel(0.5); Sound.cable(0);
    } else if (p === 'close' || p === 'release') {
      Sound.motorLevel(0); Sound.cable(0);
    } else if (p === 'idle' || p === 'roundOver' || p === 'celebrate') {
      Sound.motorLevel(0); Sound.cable(0);
    }
    const dropLabel = dom.dropBtn.querySelector('.drop-main');
    dropLabel.textContent = ({
      idle: '집게 내리기', descend: '내려가는 중', close: '인형 집는 중', lift: '올리는 중',
      toChute: '배출구로 이동', release: '인형 내려놓기', home: '복귀 중',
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

  function drop(auto) {
    if (!state.roundActive || state.paused || state.hidden || anyScreenOpen()) return false;
    if (state.phase !== 'idle' || state.attempts <= 0) return false;

    clearInputs();
    state.dropsUsed += 1;
    state.autoDropPending = false;
    state.attempts -= 1;
    state.timerOn = false;
    state.slipped = false;
    state.lastResult = null;
    state.carried.clear();
    state.stallT = 0;
    state.contactTopY = null;
    state.lastHubY = clawState.y;
    // 배출구 위에서 내리면 투명 가림막을 뚫지 않도록 가림막 위까지만 내려간다
    const guardTop = CFG.floorY + CFG.physics.guardHeight;
    const overGuard = Math.abs(clawState.tx - CFG.chute.x) < 0.30 && Math.abs(clawState.tz - CFG.chute.z) < 0.30;
    state.descendTo = overGuard
      ? Math.max(PH().lowY, guardTop + CFG.clawReach + 0.05)
      : PH().lowY;
    state.overGuard = overGuard;
    updateHUD();
    Sound.resume();
    Sound.init();
    Sound.click();
    dom.dropBtn.classList.add('pressed');
    setTimeout(() => dom.dropBtn.classList.remove('pressed'), 130);

    if (auto) toast('시간 종료! 집게가 그 자리에서 내려갑니다');
    doubleCatchFanfarePlayed = false;
    phys.beginAttempt();
    phys.setClawPower(1);
    phys.setClawTarget(CFG.physics.openAngle);
    phys.setWinchTarget(state.descendTo);
    setPhase('descend');
    return true;
  }

  function afterAttempt() {
    // 사출구 위에서 집게를 벌리고 복귀까지 마친 뒤에 결과 화면을 띄운다
    // (한 번에 두 마리 이상 뽑으면 한 마리씩 차례로 보여 준다)
    if (state.pendingWins.length) {
      setPhase('celebrate');
      showNextWin();
      return;
    }
    if (state.attempts <= 0) {
      setPhase('roundOver');
      endRound();
    } else {
      setPhase('idle');
    }
  }

  function showNextWin() {
    const w = state.pendingWins.shift();
    if (w) showWin(w.doll, w.isNew);
  }

  // 키보드 탭 한 번에도 집게가 조금씩 움직이도록
  // 조이스틱은 어떤 시점(앞·왼쪽·오른쪽·위·자유 회전)에서도 기계 정면 기준으로 고정한다.
  //   오른쪽 = +X, 왼쪽 = -X, 위 = -Z(안쪽), 아래 = +Z(앞쪽)
  // (예전에는 입력을 cam.az 로 돌려 카메라 시점에 맞췄는데, 시점을 바꾸면 같은 조작이
  //  대각선으로 가고 시점이 움직이는 동안 방향이 계속 돌아 '계속 오른쪽으로 흘러가는'
  //  것처럼 느껴졌다. 이제 시점과 조작을 분리한다.)
  function stepCrane(ix, iz) {
    const len = Math.hypot(ix, iz);
    if (!len) return;
    const nx = ix / len, nz = iz / len;
    const step = 0.05;   // 키 한 번 톡 — 예전 0.13 은 너무 크게 튀었다
    // ix: 오른쪽 + / iz: 위(안쪽) + → 월드: x + / z − (기계 정면 기준 고정)
    clawState.tx = clamp(clawState.tx + nx * step, -CFG.playX, CFG.playX);
    clawState.tz = clamp(clawState.tz - nz * step, -CFG.playZ, CFG.playZ);
    phys.setCarriageTarget(clawState.tx, clawState.tz);
    startAimTimer();
  }

  function updateAim(dt) {
    // 조이스틱 입력은 한 프레임에 확 튀지 않게 0.10초 램프로 눌러 준다.
    // 손을 떼면 같은 곡선으로 0 으로 돌아가고, 캐리지 감속(1.9 m/s²)과 겹쳐 천천히 선다.
    const k = 1 - Math.exp(-Math.max(0, dt) / (input.stickActive ? 0.10 : 0.07));
    const tx = input.stickActive ? input.stickX : 0;
    const ty = input.stickActive ? input.stickY : 0;
    input.sx += (tx - input.sx) * k;
    input.sy += (ty - input.sy) * k;
    if (Math.abs(input.sx) < 0.002) input.sx = 0;
    if (Math.abs(input.sy) < 0.002) input.sy = 0;

    let ix = 0, iz = 0;
    const moveKeys = {
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
      arrowup: [0, 1], w: [0, 1],
      arrowdown: [0, -1], s: [0, -1],
    };
    if (input.stickActive) { ix = input.sx; iz = -input.sy; }
    else {
      for (const k2 of input.keys) {
        const v = moveKeys[k2];
        if (v) { ix += v[0]; iz += v[1]; }
      }
      // 키를 오래 누를수록 서서히 빨라진다 — 톡 누르면 미세 조정, 계속 누르면 최고 속도
      input.keyT = (ix || iz) ? (input.keyT || 0) + dt : 0;
      const ramp = 0.38 + 0.62 * Math.min(1, (input.keyT || 0) / 0.55);
      ix *= ramp; iz *= ramp;
    }
    const inputLength = Math.hypot(ix, iz);
    const mag = Math.min(1, inputLength);
    if (mag > 0.012) {
      const nx = ix / inputLength, nz = iz / inputLength;
      const sp = CFG.wheelSpeed * mag * dt;
      // ix: 오른쪽 + / iz: 위(안쪽) + → 월드: x + / z − (시점과 상관없이 기계 기준)
      clawState.tx = clamp(clawState.tx + nx * sp, -CFG.playX, CFG.playX);
      clawState.tz = clamp(clawState.tz - nz * sp, -CFG.playZ, CFG.playZ);
      phys.setCarriageTarget(clawState.tx, clawState.tz);
      Sound.motorLevel(Math.min(1, mag * 0.95));
      startAimTimer();
    } else {
      Sound.motorLevel(0);
    }
  }

  /* 시도 상태 기계 — 모든 판정은 물리 접촉 결과에서만 나온다 */
  function updateClawLogic(dt, stIn) {
    if (!phys || !(dt > 0)) return;
    const st = stIn || phys.readState();
    pollEvents(st);

    const M = PH();
    switch (state.phase) {
      case 'descend': {
        state.phaseT += dt;
        // 목표 깊이는 drop() 이 정한 값(사출구 위에서는 가림막 위) — 예전에는 늘 lowY 와
        // 비교해서 사출구 위로 내릴 때 목표에 닿지 못한 채 서 있었다.
        const targetY = state.descendTo != null ? state.descendTo : M.lowY;
        const moved = state.lastHubY - st.hub.y;      // 이번에 실제로 내려간 거리
        const speed = moved / dt;                     // 프레임에 돈 스텝 수와 무관한 하강 속도
        state.lastHubY = st.hub.y;
        const arrived = st.hub.y <= targetY + 0.004;
        // 인형에 처음 닿은 높이를 기억해 둔다. 발톱이 인형 몸통 옆까지 내려가도록 그 자리에서
        // '조금만' 더 들어가고 케이블을 세운다(실제 집게도 더미를 40cm씩 파고들지 않는다).
        const touching = st.dolls.some((d) => !d.caught && d.contact > 0);
        if (touching && state.contactTopY == null) state.contactTopY = st.hub.y;
        const pushLimit = CFG.physics.descendPush || 0.12;
        const deepEnough = state.contactTopY != null && st.hub.y <= state.contactTopY - pushLimit;
        // 목표에 닿지 않았는데 한 스텝에 0.4mm 도 못 내려가는 상태가 0.30초 넘게 이어질 때만
        // '더 못 내려간다'로 본다 — 스침·한 스텝 정체로는 멈추지 않는다.
        state.stallT = (!arrived && speed < 0.025) ? (state.stallT || 0) + dt : 0;
        if (arrived || deepEnough || state.stallT > 0.30 || state.phaseT > 6.0) {
          // 목표까지 조금 남았으면 마저 내리고, 정말 막혔으면 그 높이에서 케이블을 세운다
          phys.setWinchTarget(Math.max(M.lowY, Math.max(targetY, st.hub.y - 0.01)));
          Sound.thud();
          setPhase('close');
        }
        break;
      }
      case 'close': {
        state.phaseT += dt;
        if (state.phaseT > 0.62) {
          if (st.events.touched.length) {
            Sound.grab();
            const n = st.dolls.filter((x) => x.contact > 0).length;
            if (n >= 2) toast('발톱이 인형을 물었어요 — 조심조심', 1400);
            else toast('발톱이 살짝 걸렸어요 — 흔들리면 떨어질지도', 1600);
          } else if (state.overGuard) {
            // 사출구 위로 내리면 투명 가림막에 막혀 여기까지만 내려간다 — 왜 멈췄는지 알려 준다
            Sound.thud();
            toast('앗, 거긴 배출구 위 가림막이에요\n인형 더미 쪽으로 옮겨서 다시 노려 봐요', 2400);
          } else {
            Sound.thud();
            toast('빈 집게예요 — 살짝 빗나갔어요\n시점을 돌려 금색 원을 몸통 가운데에 맞춰 봐요', 2400);
          }
          state.holdT = 0;
          setPhase('lift');
        }
        break;
      }
      case 'lift': {
        state.phaseT += dt;
        if (st.hub.y >= M.homeY - 0.03 || state.phaseT > 4.0) {
          // 맨 위에서 덜컥 멈추고, 그 충격만큼 흔들린다
          phys.jerkTop(CFG.physics.topJerk);
          state.holdT = 0;
          setPhase('toChute');
          break;
        }
        break;
      }
      case 'toChute': {
        state.phaseT += dt;
        const at = Math.abs(st.carriage.x - CFG.chute.x) < 0.01 && Math.abs(st.carriage.z - CFG.chute.z) < 0.01 && !st.moving;
        state.holdT = (state.holdT || 0) + dt;
        // 사출구에 닿으면 발톱을 연다. 12초가 지나도 못 닿으면(캐리지가 어딘가 막힘)
        // 판이 그대로 멈춰 서지 않도록 그 자리에서 열고 마무리한다.
        if ((at && state.holdT > 0.35) || state.phaseT > 12) {
          st.dolls.forEach((s) => { if (!s.caught && s.contact > 0) state.carried.add(s.id); });
          setPhase('release');
        }
        break;
      }
      case 'release': {
        state.phaseT += dt;
        if (state.phaseT > 1.0) setPhase('home');
        break;
      }
      case 'home': {
        state.phaseT += dt;
        if (state.phaseT > 0.6) afterAttempt();
        break;
      }
      case 'idle': {
        updateAim(dt);
        break;
      }
    }
  }

  // 물리 → 집게 메시 (매 프레임)
  function syncClawFrame(stIn) {
    if (!phys) return;
    // st 를 넘겨받으면 그대로 쓴다 (한 프레임에 readState 를 두 번 읽지 않게).
    // 이때 접촉 사건은 바로 앞의 updateClawLogic 이 같은 st 로 이미 처리했다.
    const st = stIn || phys.readState();
    clawState.x = st.hub.x;
    clawState.y = st.hub.y;
    clawState.z = st.hub.z;
    clawState.angle = st.clawAngle;
    crane.beam.position.z = st.carriage.z;
    crane.carriage.position.set(st.carriage.x, 2.29, st.carriage.z);
    crane.hub.position.set(st.hub.x, st.hub.y, st.hub.z);
    crane.hub.quaternion.set(st.hub.qx, st.hub.qy, st.hub.qz, st.hub.qw);
    crane.fingers.forEach((pivot, i) => {
      if (st.fingers[i] != null) pivot.userData.arm.rotation.z = st.fingers[i];
    });
    const topY = 2.245;
    const dx = st.hub.x - st.carriage.x, dy = st.hub.y + 0.2 - topY, dz = st.hub.z - st.carriage.z;
    const len = Math.max(0.02, Math.hypot(dx, dy, dz));
    crane.cable.position.set(st.carriage.x + dx / 2, topY + dy / 2, st.carriage.z + dz / 2);
    crane.cable.scale.y = len;
    crane.cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
    syncDollsState(st);
    if (!stIn) pollEvents(st);
  }

  let lastSlipToast = 0;
  let doubleCatchFanfarePlayed = false;
  function pollEvents(st) {
    if (!st || !st.events) return;
    st.events.caught.forEach((uid) => {
      const d = dolls.find((x) => x.uid === uid && !x.caught);
      if (!d) return;
      d.caught = true;
      d.group.visible = false;
      if (d.shadow) d.shadow.visible = false;
      registerCatch(d);
      Sound.success();
      if (d.def.id === 'golden') Sound.fanfare('golden');
      // 잡았다고 해서 시도를 끊지 않는다 — 집게는 늘 사출구로 가서 벌린 뒤에
      // 축하 화면을 띄운다 (사출구 복귀·집게 벌리기 루틴이 예외 없이 실행되도록)
      state.pendingWins.push({ doll: d, isNew: !!(state.lastResult && state.lastResult.id === d.def.id && state.lastResult.isNew) });
      if (state.phase === 'release' || state.phase === 'home') toast(d.def.name + ' 인형을 뽑았어요!', 1500);
    });
    if (st.events.caught.length >= 2 && !doubleCatchFanfarePlayed) {
      doubleCatchFanfarePlayed = true;
      Sound.fanfare('double');
    }
    const now = performance.now();
    st.events.slipped.forEach((uid) => {
      // 배출구로 들어간 인형과, 배출구 위에서 일부러 놓는 순간의 낙하는 '놓침'이 아니다
      if (st.events.caught.includes(uid)) return;
      if (state.phase === 'release' || state.phase === 'celebrate' || state.phase === 'home') return;
      if (now - lastSlipToast < 900) return;
      lastSlipToast = now;
      state.slipped = true;
      const d = dolls.find((x) => x.uid === uid);
      if (d) state.lastResult = { ok: false, reason: 'slip', id: d.def.id, name: d.def.name };
      Sound.slip();
      toast('올라오다 스르르 떨어졌어요\n머리 말고 몸통 가운데, 무게중심을 물어 봐요', 2400);
    });
    // 아깝게 빗나간 인형 — 집게가 배출구 위까지 물고 온 인형만 본다 (구멍 옆에 원래 놓인 인형은 제외)
    st.dolls.forEach((s) => {
      if (s.caught || !state.carried.has(s.id)) return;
      const d = dolls.find((x) => x.uid === s.id);
      if (!d || d.missed) return;
      if (state.phase !== 'release' && state.phase !== 'home') return;
      const near = Math.abs(s.x - CFG.chute.x) < 0.42 && Math.abs(s.z - CFG.chute.z) < 0.42;
      const settled = s.y < CFG.floorY + 0.30;
      if (near && settled && !s.caught) {
        d.missed = true;
        if (!state.lastResult || !state.lastResult.ok) {
          state.lastResult = { ok: false, reason: 'missed', id: d.def.id, name: d.def.name };
          toast('아깝다! 배출구를 살짝 벗어났어요', 1700);
        }
      }
    });
  }

  // 인형에서 집게가 노려야 하는 자리 — 몸통과 머리 사이(허리).
  // 몸통 원점은 누워 있는 인형에서 발끝 쪽이라, 조준·안내는 이 자리를 쓴다.
  const WAIST_LOCAL = 0.19;   // 스케일 전 몸통(0.148)과 머리(0.325) 사이
  function dollCenter(d, y) {
    if (!d || !d.group) return { x: 0, z: 0 };
    const v = new THREE.Vector3(0, WAIST_LOCAL, 0).multiplyScalar(CFG.dollScale).applyQuaternion(d.group.quaternion);
    return { x: d.group.position.x + v.x, y: d.group.position.y + v.y, z: d.group.position.z + v.z };
  }


  /* ════════════════════════════════════════════
     15. 수집 · UI  /* ════════════════════════════════════════════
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
  const SCREENS = ['startScreen', 'bookScreen', 'winScreen', 'overScreen', 'helpScreen','rankScreen','graphicsScreen'];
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
  function openRank() {
    // 누적 기록 화면 — 이 기기의 누적은 늘 있고, 별명을 정했으면 서버에서 순위도 받아 온다
    if (window.ClawRank) { window.ClawRank.render(); window.ClawRank.refresh(); }
    openScreen('rankScreen');
    // 마우스·키보드에서는 바로 입력할 수 있게 커서를 준다(터치 기기에서는 키보드가 올라오지 않게 두다)
    if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
      const has = window.ClawRank && window.ClawRank.nickname && window.ClawRank.nickname();
      if (!has) setTimeout(() => { const el = $('#rankNickname'); if (el) el.focus({ preventScroll: true }); }, 80);
    }
  }

  // 결과 화면의 순위 등록 안내 — 별명이 없으면 그 자리에서 바로 정하게 하고,
  // 문구는 실제 전송 상태(전송 중·등록 완료·재시도 대기·미등록 등)를 그대로 보여 준다.
  function updateOverRankUi() {
    const rank = window.ClawRank;
    if (!rank || !dom.overNickRow) return;
    const nick = rank.nickname ? rank.nickname() : '';
    const t = rank.totals ? rank.totals() : null;
    const askNow = !nick && state.caught > 0;
    dom.overNickRow.hidden = !askNow;
    const note = rank.resultNote
      ? rank.resultNote()
      : (nick ? '별명 ' + nick + ' 님 · 누적 ' + (t ? t.dolls : 0) + '마리로 순위에 올라가요' : '');
    dom.overRankNote.hidden = !note;
    if (note && dom.overRankNote.textContent !== note) dom.overRankNote.textContent = note;
    if (askNow && dom.overNickname && document.activeElement !== dom.overNickname) dom.overNickname.value = '';
  }

  async function saveOverNickname() {
    if (!window.ClawRank || !dom.overNickname) return;
    const value = dom.overNickname.value;
    const check = window.ClawRank.validateNickname ? window.ClawRank.validateNickname(value) : { ok: false, message: '별명을 저장할 수 없어요.' };
    if (!check.ok) {
      toast(check.message, 2200);
      dom.overNickname.focus({ preventScroll: true });
      return false;
    }
    dom.overNickSave.disabled = true;
    let ok = false;
    try { ok = await window.ClawRank.saveNickname(value); } catch (_) { ok = false; }
    dom.overNickSave.disabled = false;
    if (ok) {
      toast('별명을 저장했어요 — 이 기록부터 누적 순위에 올라가요', 2600);
      dom.overNickname.blur();
      dom.overRankNote.hidden = false;
    } else {
      const why = ($('#rankStatus') || {}).textContent;
      toast(why || '별명을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요', 2400);
    }
    updateOverRankUi();
    return ok;
  }

  function dismissInfo(id) {
    if(!['bookScreen','helpScreen','rankScreen'].includes(id))return;
    closeScreen(id);
    if((id==='bookScreen'||id==='rankScreen') && state.returnToOver){
      state.returnToOver=false;
      openScreen('overScreen');
      updateOverRankUi();
      dom.overClose.focus({preventScroll:true});
    }
  }

  function showWin(d, isNewArg) {
    const isNew = isNewArg != null ? isNewArg : (state.lastResult && state.lastResult.isNew);
    const kindsNow = DOLLS.filter((x) => collection[x.id]).length;
    const isGolden = d.def.id === 'golden';
    if (isNew && kindsNow >= DOLLS.length && readStore(ENCYCLOPEDIA_FANFARE_KEY, 'off') !== 'on') {
      writeStore(ENCYCLOPEDIA_FANFARE_KEY, 'on');
      Sound.fanfare('encyclopedia');
    }
    dom.winEyebrow.textContent = (isNew && kindsNow >= DOLLS.length)
      ? '도감 ' + DOLLS.length + '/' + DOLLS.length + ' 완성! 전종 수집 성공'
      : isGolden
        ? (isNew ? '황금 교표 등장! 첫 도감 등록' : '황금 교표, 또 만났어요!')
        : isNew ? 'NEW! 처음 만난 인형, 도감 등록' : '도감에 또 등록!';
    dom.winImg.src = PORTRAITS[d.def.id] || '';
    dom.winImg.alt = d.def.name + ' 인형';
    dom.winTitle.textContent = d.def.name;
    dom.winJob.textContent = d.def.job;
    const kinds = kindsNow;
    dom.winNote.textContent = '이번 판 ' + state.caught + '마리 · 도감 ' + kinds + '/' + DOLLS.length + '종' +
      ((isNew && kinds >= DOLLS.length)
        ? ' · 열 종 다 모았어요. 이건 자랑해도 돼요!'
        : isGolden
          ? ' · 가끔만 나오는 행운 인형이에요. 오늘 운 제대로예요!'
          : isNew
            ? ' · 처음 만난 얼굴이에요. 친구한테 자랑해요!'
            : ' · 이미 있던 인형이라 더 반가워요');
    dom.winNext.textContent = state.attempts > 0 ? '계속 뽑기' : '결과 보기';
    openScreen('winScreen');
    setTimeout(() => dom.winNext.focus({ preventScroll: true }), 60);
  }

  function closeWin() {
    closeScreen('winScreen');
    // 한 시도에 두 마리 이상 뽑았으면 다음 인형을 이어서 보여 준다
    if (state.pendingWins.length) {
      showNextWin();
      return;
    }
    if (state.attempts <= 0) {
      endRound();
    } else {
      // 집게는 release→home 단계에서 이미 사출구 위로 돌아와 있다 — 여기서 home 을 다시
      // 돌리면 0.6초를 한 번 더 기다리게 된다.
      setPhase('idle');
    }
  }

  function endRound() {
    state.roundActive = false;
    setPhase('roundOver');
    dom.overCaught.textContent = state.caught;
    dom.overEyebrow.textContent = '시도 ' + state.dropsUsed + '회를 모두 썼어요';
    const overKinds = DOLLS.filter((d) => collection[d.id]).length;
    dom.overMsg.textContent = (state.caught === 0
      ? '이번 판은 0마리여도 괜찮아요. 인형들이 오늘은 조금 빠릿했네요.\n다음 판엔 시점을 돌려 몸통 가운데부터 맞춰 봐요.'
      : state.caught <= 2
        ? '좋아요, ' + state.caught + '마리 건졌어요! 손맛이 붙기 시작했네요.\n뽑은 인형은 도감에 남아요. 새 판에선 시도와 인형만 새로 채워요.'
        : '와, ' + state.caught + '마리! 오늘 집게 실력 제대로예요.\n이 정도면 친구들한테 자랑해도 돼요. 뽑은 인형은 도감에 남아요.')
      + (overKinds >= DOLLS.length && state.caught > 0
        ? '\n도감 ' + DOLLS.length + '/' + DOLLS.length + ', 전종 수집 중이에요!'
        : '');
    renderOverBook();
    // 한 판 누적 기록 — 이 기기에 먼저 쌓고, 별명이 있으면 서버에도 올린다
    if (window.ClawRank) {
      const kinds = DOLLS.filter((d) => collection[d.id]).length;
      window.ClawRank.recordRound({ caught: state.caught, attempts: state.dropsUsed, kinds });
    }
    updateOverRankUi();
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
    state.slipped = false;
    state.pendingWins.length = 0;
    state.lastResult = null;
    doubleCatchFanfarePlayed = false;
    state.holdT = 0;
    state.stallT = 0;
    dolls.forEach((d) => { d.missed = false; });
    clawState.tx = CFG.chute.x; clawState.tz = CFG.chute.z;
    phys.setCarriageTarget(CFG.chute.x, CFG.chute.z);
    phys.setWinchTarget(PH().homeY);
    phys.setClawTarget(CFG.physics.openAngle);
    phys.setClawPower(CFG.physics.clawForceLeft);
    layoutDolls();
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
    roundSeed = newSeed();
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
      // 데드존 + 지수 곡선 — 손가락을 조금만 움직이면 아주 조금(미세 조정),
      // 끝까지 밀어야 최고 속도(0.80)에 가까워진다. 손가락 떨림은 DEAD 안에서 무시.
      // (예전 지수 1.8 · 최고 0.92 는 중간만 밀어도 거의 전속이라 '살짝 밀었는데 확' 갔다)
      const DEAD = 0.10;
      const curve = (v) => {
        const a = Math.abs(v);
        if (a <= DEAD) return 0;
        const t = Math.min(1, (a - DEAD) / (1 - DEAD));
        return Math.sign(v) * 0.80 * Math.pow(t, 2.2);
      };
      input.stickX = curve(dx / max);
      input.stickY = curve(dy / max);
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
    window.addEventListener('pointermove', (e) => {
      if (!input.stickActive || e.pointerId !== input.pointerId) return;
      e.preventDefault();
      setStick(e.clientX, e.clientY);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => {
      window.addEventListener(ev, (e) => {
        if (e.pointerId !== input.pointerId) return;
        endStick();
      });
    });
    // 안전망: 조이스틱 밖(창 밖·앱 전환)에서 손을 떼도 입력이 갇혀 오른쪽으로 계속 흐르지 않게.
    // 다른 손가락(집게 내리기 버튼 등)의 pointerup 에는 반응하지 않는다.
    ['pointerup', 'pointercancel'].forEach((ev) => {
      window.addEventListener(ev, (e) => {
        if (!input.stickActive) return;
        if (e && e.pointerId !== undefined && input.pointerId !== null && e.pointerId !== input.pointerId) return;
        endStick();
      }, true);
    });

    // 캔버스 드래그 = 카메라 회전
    dom.canvas.addEventListener('pointerdown', (e) => {
      if (state.paused || anyScreenOpen() || cam.pointerId!==null || input.stickActive || e.button!==0) return;
      e.preventDefault();
      cam.dragging = true;
      cam.pointerId=e.pointerId;
      cam.lastX = e.clientX; cam.lastY = e.clientY;
      dom.canvas.classList.add('dragging');
      try { dom.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    window.addEventListener('pointermove', (e) => {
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
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => {
      window.addEventListener(ev, endDrag, true);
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
    input.sx = 0; input.sy = 0;
    input.keyT = 0;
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
    dom.rankBtn.addEventListener('click', () => { Sound.click(); openRank(); });
    dom.overRankBtn.addEventListener('click', () => { Sound.click(); closeScreen('overScreen'); state.returnToOver = true; openRank(); });
    dom.soundBtn.addEventListener('click', toggleSound);
    // 마우스로 누른 위쪽 버튼에 초점이 남으면 스페이스가 집게 대신 그 버튼을 누른다.
    document.addEventListener('click', (e) => {
      const b = e.detail ? e.target.closest?.('.tools button') : null;
      if (b && !anyScreenOpen()) b.blur();
    });
    dom.winNext.addEventListener('click', () => { Sound.click(); closeWin(); });
    dom.retryBtn.addEventListener('click', () => { Sound.click(); retryRound(); });
    if (window.ClawRank && window.ClawRank.onChange) {
      // 전송이 끝나거나 재시도 대기로 바뀌면 결과 화면의 순위 안내 문구를 다시 그린다
      window.ClawRank.onChange(() => { if (!dom.overScreen.hidden) updateOverRankUi(); });
    }
    if (dom.overNickSave && dom.overNickname) {
      dom.overNickSave.addEventListener('click', () => { Sound.click(); saveOverNickname(); });
      dom.overNickname.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); dom.overNickname.blur(); saveOverNickname(); }
      });
      dom.overNickname.addEventListener('input', () => {
        dom.overNickname.value = dom.overNickname.value.replace(/\s+/g, '').slice(0, 10);
      });
    }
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
      if (after < before && after > 0 && after <= 8) {
        if (after === 5 || after === 3 || after === 1) Sound.countdown(after);
        else Sound.tick();
      }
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
  let loopFrozen = false;          // 검수용: tick() 으로만 시간을 진행시킬 때
  let dbgNoRender = false;         // 검수용: tick() 반복 중 그리기를 건너뛴다(소프트웨어 WebGL 과부하 방지)
  function loop(now) {
    const rawDt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    const dt = rawDt * timeScale;
    lastFrame = now;
    if(state.hidden || state.paused)return requestAnimationFrame(loop);
    updateCamera(dt);
    if (!state.paused && !anyScreenOpen() && !loopFrozen) {
      // 물리가 실제로 진행한 시간을 상태 기계에 넘긴다 (프레임이 느려도 단계가 어긋나지 않게)
      const simDt = phys ? phys.step(dt) : dt;
      // 물리가 실제로 한 스텝도 돌지 않은 프레임(120·144Hz 화면의 1/120초 프레임)에는
      // 단계 시계를 넘기지 않는다. 예전에는 이런 프레임에도 프레임 시간을 넘겨서
      // '허브가 0.35초 동안 안 내려갔다'고 오판해 집게가 공중에서 멈췄다.
      const st = phys ? phys.readState() : null;
      if (simDt > 0) updateClawLogic(simDt, st);
      syncClawFrame(st);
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
    updateDebugWire();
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
    initPhysicsWorld();
    if (/[?&]debug=1/.test(location.search)) initDebugTools();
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
    dom.startBtn.disabled = false;
    dom.startBtn.textContent = '시작하기';

    lastFrame = performance.now();
    requestAnimationFrame(loop);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { /* 한글 폰트 로드 후 캔버스 텍스처는 이미 그려짐 */ });
    }
  }

  /* ════════════════════════════════════════════
     ?debug=1 — 조절 패널 + 충돌체 와이어프레임
     ════════════════════════════════════════════ */
  let dbgWire = null;

  function initDebugTools() {
    const box = document.createElement('div');
    box.id = 'physPanel';
    box.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:60;background:rgba(32,22,14,.88);color:#ffe9c6;' +
      'font:11px/1.55 system-ui,-apple-system,sans-serif;padding:10px 12px;border-radius:10px;width:264px;' +
      'max-height:64vh;overflow:auto;pointer-events:auto;box-shadow:0 6px 20px rgba(0,0,0,.35)';
    const title = document.createElement('div');
    title.textContent = '물리 조절 (?debug=1)';
    title.style.cssText = 'font-weight:700;margin-bottom:6px;color:#ffd47a';
    box.appendChild(title);

    const rows = [
      ['clawForce', '집게 힘', 0.2, 3, 0.05, false],
      ['clawForceLeft', '올린 뒤 힘 비율', 0.2, 1, 0.05, false],
      ['fingerFriction', '발톱 마찰', 0.2, 2, 0.05, false],
      ['dollFriction', '인형 마찰', 0.2, 2, 0.05, false],
      ['closeAngle', '닫힌 각', -0.2, 0.6, 0.01, false],
      ['openAngle', '열린 각', 0.3, 1.0, 0.01, false],
      ['topJerk', '맨 위 정지 충격', 0, 1.5, 0.05, false],
      ['cableDamping', '케이블 감쇠', 0.2, 6, 0.1, false],
      ['descendSpeed', '내리는 속도', 0.2, 1.5, 0.05, false],
      ['liftSpeed', '올리는 속도', 0.2, 1.5, 0.05, false],
      ['dollCount', '인형 수(새 판)', 1, 34, 1, true],
      ['guardHeight', '가림막 높이(새 판)', 0, 0.24, 0.01, true],
    ];
    const inputs = {};
    rows.forEach(([key, label, min, max, step, restart]) => {
      const row = document.createElement('label');
      row.style.cssText = 'display:block;margin:4px 0';
      const name = document.createElement('span');
      name.textContent = label;
      const val = document.createElement('b');
      val.textContent = String(CFG.physics[key]);
      val.style.cssText = 'float:right;color:#ffd47a';
      const input = document.createElement('input');
      input.type = 'range';
      input.min = min; input.max = max; input.step = step;
      input.value = CFG.physics[key];
      input.style.cssText = 'width:100%;margin:2px 0 0';
      input.addEventListener('input', () => {
        const v = Number(input.value);
        CFG.physics[key] = v;
        if (phys) phys.config[key] = v;
        val.textContent = String(v);
        if (restart) name.style.color = '#ff9d6b';
      });
      row.appendChild(name); row.appendChild(val); row.appendChild(input);
      box.appendChild(row);
      inputs[key] = input;
    });

    const wire = document.createElement('label');
    wire.style.cssText = 'display:flex;align-items:center;gap:6px;margin:8px 0 4px';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.addEventListener('change', () => { if (dbgWire) dbgWire.visible = cb.checked; });
    wire.appendChild(cb);
    wire.appendChild(document.createTextNode('충돌체 와이어프레임'));
    box.appendChild(wire);

    const btns = document.createElement('div');
    btns.style.cssText = 'display:flex;gap:6px;margin-top:6px';
    const mk = (text, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.style.cssText = 'flex:1;padding:5px 6px;border-radius:7px;border:0;background:#ffcf6e;color:#3a2a16;font-weight:700;cursor:pointer';
      b.addEventListener('click', fn);
      return b;
    };
    btns.appendChild(mk('새 판', () => { retryRound(); }));
    btns.appendChild(mk('닫기', () => { box.remove(); if (dbgWire) dbgWire.visible = false; }));
    box.appendChild(btns);
    document.body.appendChild(box);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(0), 3));
    dbgWire = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.9 }));
    dbgWire.frustumCulled = false;
    dbgWire.renderOrder = 40;
    dbgWire.visible = false;
    scene.add(dbgWire);
  }

  function updateDebugWire() {
    if (!dbgWire || !dbgWire.visible || !phys) return;
    const out = phys.debugRender();
    const verts = out.vertices;
    const cols = out.colors;
    let maxC = 0;
    for (let i = 0; i < Math.min(cols.length, 128); i++) if (cols[i] > maxC) maxC = cols[i];
    const div = maxC > 1.5 ? 255 : 1;
    const rgb = new Float32Array((cols.length / 4) * 3);
    for (let i = 0, j = 0; i < cols.length; i += 4) {
      rgb[j++] = cols[i] / div;
      rgb[j++] = cols[i + 1] / div;
      rgb[j++] = cols[i + 2] / div;
    }
    dbgWire.geometry.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    dbgWire.geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  }

  // 개발·검수용 핸들 (주소에 ?debug=1을 붙였을 때만) — 학생 화면에서는 동작에 영향이 없다
  if (/[?&]debug=1/.test(location.search)) {
    window.__claw = {
      CFG, state, cam, BGM, Sound,
      get crane() { return crane; },
      get dolls() { return dolls; },
      get phys() { return phys; },
      get clawState() { return clawState; },
      physInfo() {
        if (!phys) return null;
        const s = phys.readState();
        return {
          hub: { x: +s.hub.x.toFixed(3), y: +s.hub.y.toFixed(3), z: +s.hub.z.toFixed(3) },
          carriage: s.carriage, fingers: s.fingers.map((a) => +a.toFixed(3)),
          clawAngle: +s.clawAngle.toFixed(3), events: s.events, stats: s.stats,
          dolls: s.dolls.map((d) => ({ id: d.id, x: +d.x.toFixed(3), y: +d.y.toFixed(3), z: +d.z.toFixed(3), caught: d.caught, asleep: d.asleep, contact: d.contact })),
        };
      },
      dollCenter, drop, applyView, syncClawFrame,
      aimAt(x, z) { clawState.tx = x; clawState.tz = z; phys.setCarriageTarget(x, z); },
      // 검수용: 렌더 프레임과 무관하게 게임 시간을 정해진 만큼 진행시키고 한 번 그린다
      tick(seconds) {
        if (!phys || !renderer) return null;
        const step = 1 / 60;
        const n = Math.max(1, Math.round(seconds / step));
        for (let i = 0; i < n; i++) {
          const simDt = phys.step(step);
          const st = phys.readState();
          if (simDt > 0) updateClawLogic(simDt, st);
          syncClawFrame(st);
          updateTimer(simDt > 0 ? simDt : step);
        }
        updateGuide();
        if (renderer && !dbgNoRender) renderer.render(scene, camera);
        return { phase: state.phase, caught: state.caught, last: state.lastResult };
      },
      // 검수용: 실제 loop() 와 똑같이 '프레임 → 물리 스텝' 순서로 시간을 진행한다.
      // hz 를 120·144 로 주면 물리 스텝이 없는 프레임이 섞이는 고주사율 화면을 재현할 수 있다.
      tickFrames(hz, seconds) {
        if (!phys) return null;
        const frameDt = 1 / Math.max(30, hz || 60);
        const n = Math.max(1, Math.round((seconds || 1) / frameDt));
        for (let i = 0; i < n; i++) {
          const simDt = phys.step(frameDt);
          const st = phys.readState();
          if (simDt > 0) updateClawLogic(simDt, st);
          syncClawFrame(st);
          updateTimer(frameDt);
        }
        if (renderer && !dbgNoRender) renderer.render(scene, camera);
        const s = phys.readState();
        return { phase: state.phase, hubY: +s.hub.y.toFixed(3), carriage: s.carriage, caught: state.caught };
      },
      renderOnce() { if (renderer) renderer.render(scene, camera); },
      freeze(v) { loopFrozen = !!v; },
      noRender(v) { dbgNoRender = !!v; },
      moveTo(x, z) { phys.setCarriageTarget(x, z); },
      startRound, endRound, setPhase, layoutDolls,
      setSpeed(v) { timeScale = clamp(v, 0.1, 6); },
      snapshot() {
        if (!phys) return [];
        return phys.readState().dolls.map((d) => {
          const v = new THREE.Vector3(0, WAIST_LOCAL, 0).multiplyScalar(CFG.dollScale)
            .applyQuaternion(new THREE.Quaternion(d.qx, d.qy, d.qz, d.qw));
          return {
            id: d.id, x: +d.x.toFixed(4), y: +d.y.toFixed(4), z: +d.z.toFixed(4),
            cx: +(d.x + v.x).toFixed(4), cy: +(d.y + v.y).toFixed(4), cz: +(d.z + v.z).toFixed(4),
            caught: d.caught, asleep: d.asleep,
          };
        });
      },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
