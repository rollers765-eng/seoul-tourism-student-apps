/* game.js - 자산모아블록모아 블라스트2 코어 엔진 */
(() => {
  'use strict';

  const GRID_SIZE = 8;
  const TOTAL_ROUNDS = 30;
  const LINES_PER_ROUND = 2;
  const MOA_MILESTONES = [5, 10, 20, 30];
  const MOA_MILESTONE_MESSAGES = {
    5: '모아 5조각 완성!',
    10: '모아 10조각! 잘 모았어요!',
    20: '모아 20조각! 조각상이 보여요!',
    30: '모아 조각상 완성!',
  };
  // 기념 조각수마다 조각상이 자라는 모습을 한 줄로 전한다(표시 전용 카피).
  const MOA_MILESTONE_GROWTH_MESSAGES = {
    5: '조각상의 발끝이 반짝여요',
    10: '조각상의 얼굴이 보여요',
    20: '조각상의 모습이 거의 다 보여요',
    30: '조각상이 활짝 완성됐어요',
  };
  // 얼굴처럼 보이는 윤곽 대신 30개의 조각을 가지런한 보관함에 표시한다.
  const MOA_ROUND_MAP = Array(6).fill('11111');
  const ROUND_CELEBRATION_MS = 2700;
  const STORAGE_KEY = 'blast2.board.v1';
  const COLORS = ['c-cyan', 'c-coral', 'c-gold', 'c-sky', 'c-mint', 'c-purple'];
  const COLOR_HEX = {
    'c-cyan': '#58d8d2',
    'c-coral': '#ff8eae',
    'c-gold': '#f6c94f',
    'c-sky': '#78aef5',
    'c-mint': '#6bcf9b',
    'c-purple': '#b78be8',
  };
  const PARTICLE_COLORS = ['#fff5aa', '#ffffff', '#ffb8ce', '#b8f3e8', '#cbb8ff', '#ffe0a6'];

  // 특별 보석 블록(💎): 새 웨이브마다 확률로 1칸에 보석이 박힌 블록이 나온다.
  const GEM_WAVE_CHANCE = 0.3; // 웨이브 1회당 보석 등장 확률
  const GEM_FORCE_AFTER_WAVES = 3; // 3웨이브마다 최소 1개는 보장
  const GEM_TURN_BONUS = 1000; // 보석 1개를 지울 때마다 붙는 보너스
  const GEM_MAX_MULTIPLIER = 4; // 보석을 여러 개 한 번에 지울 때 배율 상한

  // 콤보 강화: 콤보가 길어질수록 배율 가산폭이 커진다(3콤보 ×4, 5콤보 ×7, 8콤보 ×11 …).
  const COMBO_ACCEL_STEPS = [
    { from: 3, bonus: 1 },
    { from: 5, bonus: 2 },
    { from: 8, bonus: 3 },
  ];
  const COMBO_GRACE = 1;
  const COMBO_MILESTONE_BONUS = { 3: 500, 5: 1200, 8: 2500, 12: 5000 };
  const COMBO_MILESTONE_MESSAGES = {
    3: '콤보 불붙었어요!',
    5: '콤보 뜨거워요!',
    8: '콤보 무아지경!',
    12: '콤보 전설!',
  };

  // 표준 블록 퍼즐 조각: 큰 도형을 자주, 좁은 틈용 짧은 막대는 드물게 배정
  const PIECE_POOL = [
    { id: 'line-2-h', label: '짧은 직선', shape: [[1, 1]], weight: 1 },
    { id: 'line-2-v', label: '짧은 직선', shape: [[1], [1]], weight: 1 },
    { id: 'line-3-h', label: '직선', shape: [[1, 1, 1]], weight: 2 },
    { id: 'line-3-v', label: '직선', shape: [[1], [1], [1]], weight: 2 },
    { id: 'line-4-h', label: '긴 직선', shape: [[1, 1, 1, 1]], weight: 3 },
    { id: 'line-4-v', label: '긴 직선', shape: [[1], [1], [1], [1]], weight: 3 },
    { id: 'line-5-h', label: '아주 긴 직선', shape: [[1, 1, 1, 1, 1]], weight: 3 },
    { id: 'line-5-v', label: '아주 긴 직선', shape: [[1], [1], [1], [1], [1]], weight: 3 },
    { id: 'square-2', label: '정사각형', shape: [[1, 1], [1, 1]], weight: 13 },
    { id: 'rectangle-2x3', label: '직사각형', shape: [[1, 1, 1], [1, 1, 1]], weight: 10 },
    { id: 'rectangle-3x2', label: '직사각형', shape: [[1, 1], [1, 1], [1, 1]], weight: 10 },
    { id: 'square-3', label: '큰 정사각형', shape: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], weight: 1 },
    { id: 'corner-3a', label: '작은 꺾임', shape: [[1, 0], [1, 1]], weight: 3 },
    { id: 'corner-3b', label: '작은 꺾임', shape: [[0, 1], [1, 1]], weight: 3 },
    { id: 'corner-3c', label: '작은 꺾임', shape: [[1, 1], [1, 0]], weight: 3 },
    { id: 'corner-3d', label: '작은 꺾임', shape: [[1, 1], [0, 1]], weight: 3 },
    { id: 'L4a', label: 'L자', shape: [[1, 0], [1, 0], [1, 1]], weight: 4 },
    { id: 'L4b', label: 'L자', shape: [[0, 1], [0, 1], [1, 1]], weight: 4 },
    { id: 'L4c', label: 'L자', shape: [[1, 1], [1, 0], [1, 0]], weight: 4 },
    { id: 'L4d', label: 'L자', shape: [[1, 1], [0, 1], [0, 1]], weight: 4 },
    { id: 'L4e', label: 'L자', shape: [[1, 0, 0], [1, 1, 1]], weight: 4 },
    { id: 'L4f', label: 'L자', shape: [[0, 0, 1], [1, 1, 1]], weight: 4 },
    { id: 'L4g', label: 'L자', shape: [[1, 1, 1], [1, 0, 0]], weight: 4 },
    { id: 'L4h', label: 'L자', shape: [[1, 1, 1], [0, 0, 1]], weight: 4 },
    { id: 'T4a', label: 'T자', shape: [[1, 1, 1], [0, 1, 0]], weight: 4 },
    { id: 'T4b', label: 'T자', shape: [[0, 1], [1, 1], [0, 1]], weight: 4 },
    { id: 'T4c', label: 'T자', shape: [[0, 1, 0], [1, 1, 1]], weight: 4 },
    { id: 'T4d', label: 'T자', shape: [[1, 0], [1, 1], [1, 0]], weight: 4 },
    { id: 'Z4-h', label: '계단', shape: [[1, 1, 0], [0, 1, 1]], weight: 4 },
    { id: 'Z4-v', label: '계단', shape: [[0, 1], [1, 1], [1, 0]], weight: 4 },
    { id: 'S4-h', label: '역계단', shape: [[0, 1, 1], [1, 1, 0]], weight: 4 },
    { id: 'S4-v', label: '역계단', shape: [[1, 0], [1, 1], [0, 1]], weight: 4 },
    { id: 'plus-5', label: '십자', shape: [[0, 1, 0], [1, 1, 1], [0, 1, 0]], weight: 3 },
    { id: 'U5', label: 'U자', shape: [[1, 0, 1], [1, 1, 1]], weight: 4 },
    { id: 'P5', label: '모서리', shape: [[1, 1], [1, 1], [1, 0]], weight: 4 },
    { id: 'T5', label: '큰 T자', shape: [[1, 1, 1], [0, 1, 0], [0, 1, 0]], weight: 3 },
  ];

  // DOM 참조
  const dom = {
    boardWrap: document.getElementById('board-wrap'),
    board: document.getElementById('board'),
    fxCanvas: document.getElementById('fx-canvas'),
    dragLayer: document.getElementById('drag-layer'),
    bannerLayer: document.getElementById('banner-layer'),
    tray: document.getElementById('tray'),
    traySlots: Array.from(document.querySelectorAll('.tray-slot')),
    scoreValue: document.getElementById('score-value'),
    comboBadge: document.getElementById('combo-badge'),
    comboCount: document.getElementById('combo-count'),
    bestValue: document.getElementById('best-value'),
    roundValue: document.getElementById('round-value'),
    roundLines: document.getElementById('round-lines'),
    roundBar: document.getElementById('round-bar'),
    missionCount: document.getElementById('mission-count'),
    missionBar: document.getElementById('mission-bar'),
    missionTrack: document.getElementById('mission-track'),
    missionMilestones: Array.from(document.querySelectorAll('.mission-milestone')),
    openingMissionCount: document.getElementById('opening-mission-count'),
    moaMap: document.getElementById('moa-map'),
    btnRank: document.getElementById('btn-rank'),
    btnSound: document.getElementById('btn-sound'),
    btnMusic: document.getElementById('btn-music'),
    // 모달
    modalOpening: document.getElementById('modal-opening'),
    btnStart: document.getElementById('btn-start'),
    inputOpeningNickname: document.getElementById('input-opening-nickname'),
    openingNicknameNote: document.getElementById('opening-nickname-note'),
    modalNickname: document.getElementById('modal-nickname'),
    nicknameForm: document.getElementById('nickname-form'),
    inputNickname: document.getElementById('input-nickname'),
    inputDept: document.getElementById('input-dept'),
    nicknameError: document.getElementById('nickname-error'),
    modalRank: document.getElementById('modal-rank'),
    btnEditNick: document.getElementById('btn-edit-nick'),
    modalGameover: document.getElementById('modal-gameover'),
    overTitle: document.getElementById('over-modal-title'),
    overNewBest: document.getElementById('over-new-best'),
    overScore: document.getElementById('over-score'),
    overRegret: document.getElementById('over-regret'),
    overBest: document.getElementById('over-best'),
    overCombo: document.getElementById('over-combo'),
    overLines: document.getElementById('over-lines'),
    btnOpenShare: document.getElementById('btn-open-share'),
    btnRestart: document.getElementById('btn-restart'),
    btnOverRank: document.getElementById('btn-over-rank'),
    btnOverArcade: document.getElementById('btn-over-arcade'),
    overRankSource: document.getElementById('over-rank-source'),
    overTop10: document.getElementById('over-top10'),
    overMyName: document.getElementById('over-my-name'),
    overMyRank: document.getElementById('over-my-rank'),
    overNicknameForm: document.getElementById('over-nickname-form'),
    overNicknameInput: document.getElementById('input-over-nickname'),
    overNicknameFeedback: document.getElementById('over-nickname-feedback'),
    btnSaveOverNickname: document.getElementById('btn-save-over-nickname'),
    modalShare: document.getElementById('modal-share'),
    roundAnnouncement: document.getElementById('round-announcement'),
  };

  // 보드 셀 캐시
  const cells = [];
  const moaNodes = [];

  // 상태
  const state = {
    grid: createEmptyGrid(),
    tray: [null, null, null],
    score: 0,
    displayScore: 0,
    bestScore: 0,
    bestAtStart: 0,
    bestCombo: 0,
    bestLines: 0,
    combo: 0,
    comboMiss: 0,
    maxComboThisGame: 0,
    linesThisGame: 0,
    gems: createGemGrid(),
    gemsClearedThisGame: 0,
    wavesSinceGem: 0,
    round: 1,
    roundLines: 0,
    moaFragments: 0,
    isWin: false,
    isGameOver: false,
    isAnimating: false,
    profile: {
      nickname: '',
      dept: '일반',
    },
    lastGame: null,
  };

  // 보드 메트릭스 (리사이즈/회전 시 재계산)
  const metrics = {
    wrapRect: null,
    boardRect: null,
    boardOffsetX: 0,
    boardOffsetY: 0,
    cellSize: 40,
    gap: 4,
    step: 44,
  };

  // 드래그 상태
  const drag = {
    active: false,
    pointerId: null,
    slotIndex: -1,
    piece: null,
    el: null,
    isTouch: false,
    snapRow: -1,
    snapCol: -1,
    lastPreviewKey: '',
    moveRaf: 0,
    latestClientX: 0,
    latestClientY: 0,
  };

  // 파티클 시스템
  const fx = {
    ctx: null,
    dpr: 1,
    particles: [],
    rafId: 0,
  };

  let scoreAnimRaf = 0;
  let openingRankNickname = '';
  let gameoverScoreSubmitted = false;
  let gameoverSubmitPromise = null;
  let gameoverSubmitResult = null;
  let gameoverSubmittedNickname = '';
  let scorePopupStack = 0;
  let scorePopupTimestamp = 0;
  let lastComboShown = -1;
  let boardDangerActive = false;
  let gameoverSubmitSoundPlayed = false;

  /* ================= 유틸 & 스토리지 ================= */

  function createEmptyGrid() {
    return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  }

  // 보석이 박힌 칸을 grid와 나란히 기억한다(칸 색은 기존 grid 그대로 유지).
  function createGemGrid() {
    return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));
  }

  function cellClassName(r, c) {
    const color = state.grid[r][c];
    if (!color) return 'cell';
    return state.gems[r][c] ? `cell filled ${color} cell-gem` : `cell filled ${color}`;
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      state.bestScore = Number(data.bestScore) || 0;
      state.bestCombo = Number(data.bestCombo) || 0;
      state.bestLines = Number(data.bestLines) || 0;
      if (data.nickname) state.profile.nickname = String(data.nickname);
      if (data.dept) state.profile.dept = String(data.dept);
      if (data.lastGame) state.lastGame = data.lastGame;
    } catch (_) {
      // ignore storage errors
    }
  }

  function saveStore() {
    try {
      const existing = (() => {
        try {
          return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        } catch (_) {
          return {};
        }
      })();
      const payload = {
        ...existing,
        bestScore: state.bestScore,
        bestCombo: state.bestCombo,
        bestLines: state.bestLines,
        nickname: state.profile.nickname,
        dept: state.profile.dept,
        lastGame: state.lastGame,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // ignore storage errors
    }
  }

  function audioCall(method, ...args) {
    if (window.BlastAudio && typeof window.BlastAudio[method] === 'function') {
      try {
        return window.BlastAudio[method](...args);
      } catch (_) {}
    }
    return undefined;
  }

  // Cue의 audio.js 버전과 무관하게 새 사운드 훅·독립 음소거 API 유무를 확인한다.
  function hasAudioMethod(method) {
    return Boolean(window.BlastAudio && typeof window.BlastAudio[method] === 'function');
  }

  function applySfxButtonState(sfxMuted) {
    const btn = dom.btnSound;
    if (!btn) return;
    btn.textContent = sfxMuted ? '🔇' : '🔊';
    btn.setAttribute('aria-pressed', String(!sfxMuted));
    if (dom.btnMusic) btn.setAttribute('aria-label', sfxMuted ? '효과음 켜기' : '효과음 끄기');
  }

  function applyMusicButtonState(musicMuted) {
    const btn = dom.btnMusic;
    if (!btn) return;
    btn.textContent = musicMuted ? '🎵̸' : '🎵';
    btn.setAttribute('aria-pressed', String(!musicMuted));
    btn.setAttribute('aria-label', musicMuted ? '배경음악 켜기' : '배경음악 끄기');
  }

  // 독립 음소거 API가 없는 audio.js(이전 버전)에서는 두 버튼이 기존 전체 음소거를 함께 토글한다.
  function applyLegacySoundButtonState(muted) {
    applySfxButtonState(muted);
    const btn = dom.btnMusic;
    if (!btn) return;
    btn.textContent = muted ? '🔇' : '🎵';
    btn.setAttribute('aria-pressed', String(!muted));
    btn.setAttribute('aria-label', muted ? '배경음악 켜기' : '배경음악 끄기');
  }

  function haptic(pattern) {
    if (typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(pattern); } catch (_) {}
    }
  }

  function rankCall(method, ...args) {
    if (window.BlastRank && typeof window.BlastRank[method] === 'function') {
      try {
        return window.BlastRank[method](...args);
      } catch (_) {}
    }
    return undefined;
  }

  /* ================= 보드 초기화 & 메트릭 ================= */

  function buildBoardDOM() {
    dom.board.innerHTML = '';
    cells.length = 0;
    const frag = document.createDocumentFragment();
    for (let r = 0; r < GRID_SIZE; r++) {
      cells[r] = [];
      for (let c = 0; c < GRID_SIZE; c++) {
        const div = document.createElement('div');
        div.className = 'cell';
        div.dataset.r = String(r);
        div.dataset.c = String(c);
        div.setAttribute('role', 'gridcell');
        cells[r][c] = div;
        frag.appendChild(div);
      }
    }
    dom.board.appendChild(frag);
  }

  function updateMetrics() {
    const wrapRect = dom.boardWrap.getBoundingClientRect();
    const boardRect = dom.board.getBoundingClientRect();
    const cs = getComputedStyle(dom.board);
    const gap = parseFloat(cs.columnGap || cs.gap) || 4;
    const cellSize = (boardRect.width - gap * (GRID_SIZE - 1)) / GRID_SIZE;

    metrics.wrapRect = wrapRect;
    metrics.boardRect = boardRect;
    metrics.boardOffsetX = boardRect.left - wrapRect.left;
    metrics.boardOffsetY = boardRect.top - wrapRect.top;
    metrics.cellSize = cellSize;
    metrics.gap = gap;
    metrics.step = cellSize + gap;

    resizeFxCanvas();
  }

  function resizeFxCanvas() {
    if (!dom.fxCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.dpr = dpr;
    const w = Math.max(1, Math.round(metrics.wrapRect ? metrics.wrapRect.width : dom.boardWrap.clientWidth));
    const h = Math.max(1, Math.round(metrics.wrapRect ? metrics.wrapRect.height : dom.boardWrap.clientHeight));
    dom.fxCanvas.width = Math.round(w * dpr);
    dom.fxCanvas.height = Math.round(h * dpr);
    fx.ctx = dom.fxCanvas.getContext('2d');
    if (fx.ctx) {
      fx.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  /* ================= 보드 로직 & 스마트 스폰 ================= */

  function canPlace(piece, row, col, grid = state.grid) {
    const { shape } = piece;
    const rows = shape.length;
    const cols = shape[0].length;
    if (row < 0 || col < 0 || row + rows > GRID_SIZE || col + cols > GRID_SIZE) {
      return false;
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (shape[r][c] && grid[row + r][col + c] !== null) {
          return false;
        }
      }
    }
    return true;
  }

  function findValidPlacements(piece, grid = state.grid) {
    const list = [];
    const maxR = GRID_SIZE - piece.shape.length;
    const maxC = GRID_SIZE - piece.shape[0].length;
    for (let r = 0; r <= maxR; r++) {
      for (let c = 0; c <= maxC; c++) {
        if (canPlace(piece, r, c, grid)) {
          list.push({ r, c });
        }
      }
    }
    return list;
  }

  function countFilledCells(grid = state.grid) {
    let count = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (grid[r][c] !== null) count++;
      }
    }
    return count;
  }

  function simulateClearCount(piece, row, col, grid = state.grid) {
    const temp = grid.map((r) => r.slice());
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[0].length; c++) {
        if (piece.shape[r][c]) {
          temp[row + r][col + c] = piece.color || 'x';
        }
      }
    }
    let lines = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (temp[r].every((v) => v !== null)) lines++;
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let full = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (temp[r][c] === null) {
          full = false;
          break;
        }
      }
      if (full) lines++;
    }
    return lines;
  }

  function makePieceInstance(proto, withGem = false) {
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const filled = [];
    for (let r = 0; r < proto.shape.length; r++) {
      for (let c = 0; c < proto.shape[0].length; c++) {
        if (proto.shape[r][c]) filled.push({ r, c });
      }
    }
    const piece = {
      id: proto.id,
      label: proto.label || '',
      shape: proto.shape,
      color,
      cellCount: filled.length,
      gem: null,
    };
    // 보석은 조각 안의 한 칸에만 박힌다. 그 칸이 포함된 줄을 지워야 보석을 캔다.
    if (withGem && filled.length > 0) {
      piece.gem = filled[Math.floor(Math.random() * filled.length)];
    }
    return piece;
  }

  function isGemCell(piece, r, c) {
    return Boolean(piece.gem) && piece.gem.r === r && piece.gem.c === c;
  }

  function weightedPick(items) {
    const total = items.reduce((acc, it) => acc + it.w, 0);
    if (total <= 0) return items[0]?.proto || PIECE_POOL[0];
    let rnd = Math.random() * total;
    for (const it of items) {
      rnd -= it.w;
      if (rnd <= 0) return it.proto;
    }
    return items[items.length - 1].proto;
  }

  function buildSpawnCandidates() {
    const placeable = [];
    const clearing = [];
    for (const proto of PIECE_POOL) {
      const placements = findValidPlacements(proto);
      if (placements.length === 0) continue;
      placeable.push(proto);
      if (placements.some(({ r, c }) => simulateClearCount(proto, r, c) > 0)) {
        clearing.push(proto);
      }
    }
    return { placeable, clearing };
  }

  function pickFromPool(pool) {
    return weightedPick(pool.map((proto) => ({ proto, w: proto.weight })));
  }

  function shuffleSlots() {
    const order = [0, 1, 2];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function spawnTray() {
    // 트레이가 뜨는 순간 놓을 수 없는 조각이 섞이지 않게 한다.
    // 보드가 꽉 막힌 경우에는 게임오버 판정을 위해 전체 풀에서 만든다.
    const { placeable, clearing } = buildSpawnCandidates();
    const pool = placeable.length > 0 ? placeable : PIECE_POOL;

    // 지금 보드에서 바로 줄을 지울 수 있는 조각을 1~2칸에 우선 배치한다.
    // 3칸을 모두 클리어 조각으로 채우면 1~2칸짜리만 나와 단조로워지므로 최대 2칸까지만.
    const aimClearCount = clearing.length === 0 ? 0 : (Math.random() < 0.4 ? 2 : 1);
    const slotOrder = shuffleSlots();
    const aimSlots = new Set(slotOrder.slice(0, aimClearCount));

    // 특별 보석: 확률 등장 + GEM_FORCE_AFTER_WAVES웨이브마다 최소 1개 보장
    const gemWave = state.wavesSinceGem + 1 >= GEM_FORCE_AFTER_WAVES || Math.random() < GEM_WAVE_CHANCE;
    const gemSlot = gemWave ? slotOrder[slotOrder.length - 1] : -1;

    const nextTray = [];
    let gemSpawned = false;
    for (let i = 0; i < 3; i++) {
      const aimPool = aimSlots.has(i) && clearing.length > 0 ? clearing : pool;
      const piece = makePieceInstance(pickFromPool(aimPool), i === gemSlot);
      if (piece.gem) gemSpawned = true;
      nextTray.push(piece);
    }

    state.tray = nextTray;
    state.wavesSinceGem = gemSpawned ? 0 : state.wavesSinceGem + 1;
    renderTray();
    updateComboUI();
    updateMoaMood();
    updateBoardDanger();
    checkGameOver();
  }

  // 놓을 곳이 3곳 이하인 위기만 보드 테두리로 알린다(표시 전용, 판정·점수 무변경).
  function updateBoardDanger() {
    if (!dom.boardWrap) return;
    const activePieces = state.tray.filter(Boolean);
    const placements = state.isGameOver
      ? 0
      : activePieces.reduce((sum, piece) => sum + findValidPlacements(piece).length, 0);
    const danger = placements > 0 && placements <= 3;
    dom.boardWrap.classList.toggle('is-danger', danger);
    // 꺼짐→켜짐 전환 순간에만 한 번 알린다(켜져 있는 동안 매 턴 반복 금지).
    if (danger && !boardDangerActive) audioCall('playDangerWarning');
    boardDangerActive = danger;
  }

  /* ================= 렌더링 ================= */

  function renderBoard() {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        cells[r][c].className = cellClassName(r, c);
      }
    }
  }

  function renderTray() {
    dom.traySlots.forEach((slotEl, idx) => {
      slotEl.innerHTML = '';
      slotEl.classList.remove('is-empty', 'is-dragging', 'is-unplaceable', 'is-clearable');
      const piece = state.tray[idx];
      if (!piece) {
        slotEl.classList.add('is-empty');
        return;
      }

      const rows = piece.shape.length;
      const cols = piece.shape[0].length;
      const mini = document.createElement('div');
      mini.className = 'mini-piece';
      mini.setAttribute('aria-label', `${piece.label || '블록'} 모양 블록`);
      slotEl.setAttribute('aria-label', piece.label ? `${piece.label} 모양 블록` : `블록 ${idx + 1}`);
      mini.style.gridTemplateColumns = `repeat(${cols}, auto)`;
      mini.style.gridTemplateRows = `repeat(${rows}, auto)`;

      // 5칸 긴 블록은 트레이 안에 깔끔히 들어가도록 축소
      if (Math.max(rows, cols) >= 5) {
        mini.style.transform = 'scale(0.88)';
      } else if (Math.max(rows, cols) === 4) {
        mini.style.transform = 'scale(0.92)';
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = document.createElement('div');
          cell.className = piece.shape[r][c]
            ? `mini-cell filled ${piece.color}${isGemCell(piece, r, c) ? ' cell-gem' : ''}`
            : 'mini-cell empty';
          mini.appendChild(cell);
        }
      }

      slotEl.appendChild(mini);

      const placements = findValidPlacements(piece);
      if (placements.length === 0) {
        slotEl.classList.add('is-unplaceable');
      } else if (placements.some(({ r, c }) => simulateClearCount(piece, r, c) > 0)) {
        // 지금 놓으면 줄이 지워지는 조각에 표시를 남겨 콤보 흐름을 잇게 한다.
        slotEl.classList.add('is-clearable');
        slotEl.setAttribute('aria-label', `${piece.label ? `${piece.label} 모양 블록` : `블록 ${idx + 1}`} · 지금 놓으면 줄이 지워져요`);
      }
    });
  }

  function animateScoreTo(target) {
    cancelAnimationFrame(scoreAnimRaf);
    const start = state.displayScore;
    const diff = target - start;
    if (diff === 0) {
      dom.scoreValue.textContent = target.toLocaleString();
      return;
    }
    const duration = Math.min(360, Math.max(140, Math.abs(diff) * 0.4));
    const t0 = performance.now();

    function step(now) {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      state.displayScore = Math.round(start + diff * eased);
      dom.scoreValue.textContent = state.displayScore.toLocaleString();
      if (p < 1) {
        scoreAnimRaf = requestAnimationFrame(step);
      } else {
        state.displayScore = target;
        dom.scoreValue.textContent = target.toLocaleString();
      }
    }
    scoreAnimRaf = requestAnimationFrame(step);
  }

  function updateScoreUI() {
    animateScoreTo(state.score);
    dom.bestValue.textContent = state.bestScore.toLocaleString();
    updateComboUI();
    updateRoundUI();
  }

  function updateRoundUI() {
    dom.roundValue.textContent = String(state.round);
    dom.roundLines.textContent = String(Math.min(state.roundLines, LINES_PER_ROUND));
    dom.roundBar.style.width = `${Math.min(100, state.roundLines / LINES_PER_ROUND * 100)}%`;
    updateMissionUI();
  }

  function renderMoaMap() {
    if (!dom.moaMap) return;
    dom.moaMap.innerHTML = '';
    moaNodes.length = 0;
    let round = 0;
    MOA_ROUND_MAP.forEach((row) => {
      for (const cell of row) {
        const node = document.createElement('span');
        if (cell !== '1') {
          node.className = 'moa-round-gap';
          node.setAttribute('aria-hidden', 'true');
          dom.moaMap.appendChild(node);
          continue;
        }
        round += 1;
        node.className = 'moa-round-node';
        node.dataset.round = String(round);
        node.textContent = String(round);
        node.setAttribute('aria-hidden', 'true');
        node.title = `${round}라운드 조각`;
        moaNodes.push(node);
        dom.moaMap.appendChild(node);
      }
    });
    updateMissionUI();
  }

  function updateMissionUI() {
    const collected = Math.min(TOTAL_ROUNDS, state.moaFragments);
    const percent = (collected / TOTAL_ROUNDS) * 100;
    if (dom.missionCount) dom.missionCount.textContent = String(collected);
    if (dom.openingMissionCount) dom.openingMissionCount.textContent = String(collected);
    if (dom.missionBar) dom.missionBar.style.width = `${percent}%`;
    if (dom.missionTrack) {
      dom.missionTrack.setAttribute('aria-valuenow', String(collected));
      const nextMilestone = MOA_MILESTONES.find((milestone) => milestone > collected);
      dom.missionTrack.setAttribute('aria-valuetext', nextMilestone
        ? `${collected} / ${TOTAL_ROUNDS} 조각, 다음 기념 ${nextMilestone}조각`
        : `${collected} / ${TOTAL_ROUNDS} 조각, 모아 조각상 완성`);
    }
    dom.missionMilestones.forEach((node) => {
      const milestone = Number(node.dataset.milestone);
      node.classList.toggle('is-reached', collected >= milestone);
    });
    moaNodes.forEach((node) => {
      const round = Number(node.dataset.round);
      const isCollected = round <= collected;
      node.classList.toggle('is-collected', isCollected);
      node.classList.toggle('is-current', !isCollected && round === state.round);
    });
  }

  function advanceRounds(clearedLines) {
    const completedRounds = [];
    state.roundLines += clearedLines;
    while (state.roundLines >= LINES_PER_ROUND && !state.isWin) {
      if (state.round === TOTAL_ROUNDS) {
        state.roundLines = LINES_PER_ROUND;
        state.isWin = true;
        state.moaFragments = TOTAL_ROUNDS;
        completedRounds.push(TOTAL_ROUNDS);
      } else {
        completedRounds.push(state.round);
        state.roundLines -= LINES_PER_ROUND;
        state.round += 1;
        state.moaFragments = Math.max(state.moaFragments, state.round - 1);
      }
    }
    updateRoundUI();
    return completedRounds;
  }

  // 콤보가 길어질수록 배율 가산폭이 커진다(3콤보부터 +1, 5콤보 +2, 8콤보 +3).
  function comboMultiplier(combo) {
    const level = Math.floor(Number(combo) || 0);
    if (level <= 0) return 1;
    let bonus = 0;
    for (let i = 0; i < COMBO_ACCEL_STEPS.length; i++) {
      if (level >= COMBO_ACCEL_STEPS[i].from) bonus = COMBO_ACCEL_STEPS[i].bonus;
    }
    return level + bonus;
  }

  function updateComboUI() {
    const active = state.combo > 0;
    const multiplier = comboMultiplier(state.combo);
    // 2콤보부터 색이 붙고, 5·8콤보에서 한 단계씩 더 뜨겁게 만든다.
    const tier = state.combo >= 8 ? 3 : state.combo >= 5 ? 2 : state.combo >= 2 ? 1 : 0;
    if (dom.comboBadge) {
      dom.comboBadge.dataset.active = active ? 'true' : 'false';
      dom.comboBadge.dataset.tier = String(tier);
      dom.comboBadge.dataset.grace = active && state.comboMiss > 0 ? 'true' : 'false';
      dom.comboBadge.setAttribute('aria-label', active
        ? `콤보 ${state.combo}연속 · 점수 ${multiplier}배${state.comboMiss > 0 ? ' · 한 번 더 놓치면 끊겨요' : ''}`
        : '콤보 없음 · 점수 1배');
      if (state.combo !== lastComboShown) {
        lastComboShown = state.combo;
        if (active) {
          dom.comboBadge.classList.remove('is-bumped');
          void dom.comboBadge.offsetWidth;
          dom.comboBadge.classList.add('is-bumped');
        }
      }
    }
    if (dom.comboCount) dom.comboCount.textContent = `×${multiplier}`;
  }

  function updateMoaMood() {
    if (!dom.moaAvatar) return;
    if (state.isGameOver) {
      dom.moaAvatar.dataset.mood = 'over';
      return;
    }
    if (state.combo >= 2) {
      dom.moaAvatar.dataset.mood = 'combo';
      return;
    }
    const fillRatio = countFilledCells() / (GRID_SIZE * GRID_SIZE);
    const unplaceableCount = state.tray.filter(
      (p) => p && findValidPlacements(p).length === 0
    ).length;
    if (fillRatio >= 0.72 || unplaceableCount > 0) {
      dom.moaAvatar.dataset.mood = 'tense';
      return;
    }
    dom.moaAvatar.dataset.mood = 'normal';
  }

  /* ================= 드래그 & 자석 스냅 ================= */

  function clearPreview() {
    if (!drag.lastPreviewKey) return;
    drag.lastPreviewKey = '';
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const el = cells[r][c];
        if (el.classList.contains('ghost') || el.classList.contains('line-preview')) {
          el.className = cellClassName(r, c);
        }
      }
    }
  }

  function findBestSnap(piece, centerXInBoard, centerYInBoard) {
    const rows = piece.shape.length;
    const cols = piece.shape[0].length;
    const pieceW = cols * metrics.cellSize + (cols - 1) * metrics.gap;
    const pieceH = rows * metrics.cellSize + (rows - 1) * metrics.gap;

    const rawCol = (centerXInBoard - pieceW / 2) / metrics.step;
    const rawRow = (centerYInBoard - pieceH / 2) / metrics.step;

    const baseRow = Math.round(rawRow);
    const baseCol = Math.round(rawCol);

    // 보드 바깥으로 크게 벗어나면 스냅 해제
    if (
      rawRow < -1.2 ||
      rawCol < -1.2 ||
      rawRow > GRID_SIZE - rows + 1.2 ||
      rawCol > GRID_SIZE - cols + 1.2
    ) {
      return null;
    }

    if (canPlace(piece, baseRow, baseCol)) {
      return { r: baseRow, c: baseCol };
    }

    // 자석 스냅: 반경 1칸 내 가장 가까운 유효 위치 탐색
    let best = null;
    let bestDist = Infinity;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = baseRow + dr;
        const nc = baseCol + dc;
        if (!canPlace(piece, nr, nc)) continue;
        const dist = Math.hypot(nr - rawRow, nc - rawCol);
        if (dist < bestDist && dist <= 1.25) {
          bestDist = dist;
          best = { r: nr, c: nc };
        }
      }
    }
    return best;
  }

  function applyPreview(piece, row, col) {
    const key = `${row},${col}`;
    if (drag.lastPreviewKey === key) return;
    clearPreview();
    drag.lastPreviewKey = key;

    // 고스트 표시
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[0].length; c++) {
        if (piece.shape[r][c]) {
          cells[row + r][col + c].classList.add('ghost', piece.color);
          // 보석이 박힌 칸은 고스트 프리뷰에서도 반짝이게 보여 준다.
          if (isGemCell(piece, r, c)) cells[row + r][col + c].classList.add('ghost-gem');
        }
      }
    }

    // 완성 예정 줄 계산
    const temp = state.grid.map((r) => r.slice());
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[0].length; c++) {
        if (piece.shape[r][c]) temp[row + r][col + c] = piece.color;
      }
    }

    for (let r = 0; r < GRID_SIZE; r++) {
      if (temp[r].every((v) => v !== null)) {
        for (let c = 0; c < GRID_SIZE; c++) {
          cells[r][c].classList.add('line-preview');
        }
      }
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let full = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (temp[r][c] === null) {
          full = false;
          break;
        }
      }
      if (full) {
        for (let r = 0; r < GRID_SIZE; r++) {
          cells[r][c].classList.add('line-preview');
        }
      }
    }
  }

  function createDragElement(piece) {
    const rows = piece.shape.length;
    const cols = piece.shape[0].length;
    const el = document.createElement('div');
    el.className = 'drag-piece';
    el.style.gridTemplateColumns = `repeat(${cols}, ${metrics.cellSize}px)`;
    el.style.gridTemplateRows = `repeat(${rows}, ${metrics.cellSize}px)`;
    el.style.gap = `${metrics.gap}px`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = document.createElement('div');
        if (piece.shape[r][c]) {
          cell.className = `drag-cell ${piece.color}${isGemCell(piece, r, c) ? ' cell-gem' : ''}`;
        } else {
          cell.style.visibility = 'hidden';
        }
        el.appendChild(cell);
      }
    }
    dom.dragLayer.innerHTML = '';
    dom.dragLayer.appendChild(el);
    return el;
  }

  function positionDragElement(clientX, clientY) {
    if (!drag.el || !drag.piece) return;
    const liftY = drag.isTouch ? 60 : 0;
    const rows = drag.piece.shape.length;
    const cols = drag.piece.shape[0].length;
    const pieceW = cols * metrics.cellSize + (cols - 1) * metrics.gap;
    const pieceH = rows * metrics.cellSize + (rows - 1) * metrics.gap;

    const xInWrap = clientX - metrics.wrapRect.left;
    const yInWrap = clientY - metrics.wrapRect.top - liftY;

    const tx = xInWrap - pieceW / 2;
    const ty = yInWrap - pieceH / 2;
    drag.el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;

    const centerXInBoard = xInWrap - metrics.boardOffsetX;
    const centerYInBoard = yInWrap - metrics.boardOffsetY;
    const snap = findBestSnap(drag.piece, centerXInBoard, centerYInBoard);

    if (snap) {
      drag.snapRow = snap.r;
      drag.snapCol = snap.c;
      applyPreview(drag.piece, snap.r, snap.c);
    } else {
      drag.snapRow = -1;
      drag.snapCol = -1;
      clearPreview();
    }
  }

  function startDrag(e, slotIndex) {
    if (state.isGameOver || state.isAnimating || drag.active) return;
    const piece = state.tray[slotIndex];
    if (!piece) return;

    audioCall('unlock');
    audioCall('playPick');
    updateMetrics();

    drag.active = true;
    drag.pointerId = e.pointerId;
    drag.slotIndex = slotIndex;
    drag.piece = piece;
    drag.isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    drag.snapRow = -1;
    drag.snapCol = -1;
    drag.latestClientX = e.clientX;
    drag.latestClientY = e.clientY;
    drag.el = createDragElement(piece);

    dom.traySlots[slotIndex].classList.add('is-dragging');
    // 포인터가 트레이 밖으로 움직여도 놓기/취소 이벤트를 놓치지 않는다.
    try { dom.traySlots[slotIndex].setPointerCapture(e.pointerId); } catch (_) {}
    positionDragElement(e.clientX, e.clientY);

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: false });
    window.addEventListener('pointercancel', onPointerCancel, { passive: false });
    window.addEventListener('blur', onWindowBlur);
  }

  function onPointerMove(e) {
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    drag.latestClientX = e.clientX;
    drag.latestClientY = e.clientY;
    if (drag.moveRaf) return;
    drag.moveRaf = requestAnimationFrame(() => {
      drag.moveRaf = 0;
      if (drag.active) positionDragElement(drag.latestClientX, drag.latestClientY);
    });
  }

  function onPointerUp(e) {
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    drag.latestClientX = e.clientX;
    drag.latestClientY = e.clientY;
    positionDragElement(e.clientX, e.clientY);
    const { slotIndex, piece, snapRow, snapCol } = drag;
    cleanupDrag();

    if (snapRow >= 0 && snapCol >= 0 && canPlace(piece, snapRow, snapCol)) {
      placePiece(slotIndex, piece, snapRow, snapCol);
    } else {
      // 놓을 수 없는 곳에 놓아 조각이 트레이로 돌아갈 때만 실패음을 낸다(취소·blur는 무음).
      audioCall('playPlaceFailure');
    }
  }

  function onPointerCancel(e) {
    if (!drag.active || (e && e.pointerId !== drag.pointerId)) return;
    cleanupDrag();
  }

  function onWindowBlur() {
    if (drag.active) cleanupDrag();
  }

  function cleanupDrag() {
    const slot = dom.traySlots[drag.slotIndex];
    const pointerId = drag.pointerId;
    // 캡처를 잃었거나 취소되더라도 트레이 데이터는 배치 성공 전까지 그대로 둔다.
    if (slot && pointerId !== null) {
      try { if (slot.hasPointerCapture(pointerId)) slot.releasePointerCapture(pointerId); } catch (_) {}
    }
    if (drag.moveRaf) cancelAnimationFrame(drag.moveRaf);
    drag.moveRaf = 0;
    clearPreview();
    if (drag.slotIndex >= 0 && dom.traySlots[drag.slotIndex]) {
      dom.traySlots[drag.slotIndex].classList.remove('is-dragging');
    }
    dom.dragLayer.innerHTML = '';
    drag.active = false;
    drag.pointerId = null;
    drag.slotIndex = -1;
    drag.piece = null;
    drag.el = null;
    drag.snapRow = -1;
    drag.snapCol = -1;
    drag.latestClientX = 0;
    drag.latestClientY = 0;

    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    window.removeEventListener('blur', onWindowBlur);
  }

  /* ================= 배치 · 줄 클리어 · 콤보 · 연출 ================= */

  function placePiece(slotIndex, piece, row, col) {
    // 보드에 기록
    for (let r = 0; r < piece.shape.length; r++) {
      for (let c = 0; c < piece.shape[0].length; c++) {
        if (piece.shape[r][c]) {
          const gem = isGemCell(piece, r, c);
          state.grid[row + r][col + c] = piece.color;
          if (gem) state.gems[row + r][col + c] = true;
          const cellEl = cells[row + r][col + c];
          cellEl.className = `cell filled ${piece.color} just-placed${gem ? ' cell-gem' : ''}`;
        }
      }
    }

    audioCall('playPlace');
    haptic(10);

    // 트레이에서 제거
    state.tray[slotIndex] = null;
    // 줄이 지워지기 전에는 남은 조각의 배치 가능 여부를 다시 계산하지 않는다.
    const usedSlot = dom.traySlots[slotIndex];
    if (usedSlot) {
      usedSlot.innerHTML = '';
      usedSlot.classList.remove('is-clearable', 'is-unplaceable');
      usedSlot.classList.add('is-empty');
    }

    // 배치 점수 (칸 수 × 10)
    addScore(piece.cellCount * 10);

    // 완성된 줄 탐색
    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      if (state.grid[r].every((v) => v !== null)) fullRows.push(r);
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let full = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (state.grid[r][c] === null) {
          full = false;
          break;
        }
      }
      if (full) fullCols.push(c);
    }

    const totalLines = fullRows.length + fullCols.length;
    if (totalLines > 0) {
      executeLineClear(fullRows, fullCols);
    } else {
      // 한 번은 줄을 못 지워도 콤보가 이어진다. 연달아 두 번이면 끊긴다.
      state.comboMiss += 1;
      if (state.comboMiss > COMBO_GRACE) state.combo = 0;
      updateComboUI();
      afterTurnResolved();
    }
  }

  function executeLineClear(fullRows, fullCols) {
    state.isAnimating = true;
    if (dom.boardWrap) dom.boardWrap.classList.remove('is-danger');
    const totalLines = fullRows.length + fullCols.length;
    state.combo += 1;
    state.comboMiss = 0;
    state.linesThisGame += totalLines;
    const completedRounds = advanceRounds(totalLines);
    if (state.combo > state.maxComboThisGame) state.maxComboThisGame = state.combo;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    if (state.linesThisGame > state.bestLines) state.bestLines = state.linesThisGame;

    // 삭제할 셀 수집
    const toClear = new Map();
    fullRows.forEach((r) => {
      for (let c = 0; c < GRID_SIZE; c++) {
        toClear.set(`${r},${c}`, { r, c, color: state.grid[r][c] });
      }
    });
    fullCols.forEach((c) => {
      for (let r = 0; r < GRID_SIZE; r++) {
        toClear.set(`${r},${c}`, { r, c, color: state.grid[r][c] });
      }
    });

    const clearList = Array.from(toClear.values());
    const gemCells = clearList.filter(({ r, c }) => state.gems[r][c]);
    const gemCount = gemCells.length;
    // 보석 1개 = 그 턴 점수 2배(+1,000), 2개 = 3배, 3개 이상 = 4배까지.
    const gemMultiplier = gemCount > 0 ? Math.min(GEM_MAX_MULTIPLIER, 1 + gemCount) : 1;
    const comboMilestone = COMBO_MILESTONE_BONUS[state.combo] ? state.combo : 0;

    // 줄 클리어 점수: 100 * 줄수² * 콤보배수 (보석을 캤다면 그 턴 점수를 배로)
    const comboMult = comboMultiplier(state.combo);
    const lineScore = 100 * totalLines * totalLines * comboMult * gemMultiplier;
    // 표시 전용: 점수 팝업에 콤보·보석 배율을 함께 보여 준다(점수식 변경 없음).
    const popupDetail = [
      comboMult > 1 ? `콤보×${comboMult}` : '',
      gemCount > 0 ? `💎 보석×${gemMultiplier}` : ''
    ].filter(Boolean).join(' · ');
    if (gemCount > 0) {
      addScore(lineScore, gemMultiplier, 'gem', popupDetail);
      addScore(GEM_TURN_BONUS * gemCount, 1, 'gem-bonus');
      state.gemsClearedThisGame += gemCount;
    } else {
      addScore(lineScore, comboMult, comboMult > 1 ? 'combo' : '', popupDetail);
    }
    if (comboMilestone) {
      addScore(COMBO_MILESTONE_BONUS[comboMilestone], 1, 'combo-bonus');
    }

    audioCall('playClear', totalLines, state.combo);
    // Cue 전용 훅: audio.js에 playGem/playComboMilestone이 구현되면 자동으로 그 소리를 쓰고,
    // 아직 없으면 기존 라운드 클리어음으로 대체한다(Cue는 game.js를 건드리지 않아도 된다).
    if (gemCount > 0) {
      if (hasAudioMethod('playGem')) audioCall('playGem', gemCount);
      else audioCall('playRoundClear', state.combo + gemCount);
    } else if (comboMilestone) {
      if (hasAudioMethod('playComboMilestone')) audioCall('playComboMilestone', state.combo);
      else audioCall('playRoundClear', state.combo);
    }
    haptic(totalLines > 1 ? [20, 20, 35] : [18, 12, 22]);
    if (gemCount > 0) haptic([26, 18, 62]);
    else if (comboMilestone) haptic([32, 24, 48]);

    let announcementsFinished = 0;
    let boardClearReady = false;
    let turnFinished = false;
    const finishTurnIfReady = () => {
      if (turnFinished || !boardClearReady || announcementsFinished < completedRounds.length) return;
      turnFinished = true;
      state.isAnimating = false;
      if (state.isWin) {
        triggerGameOver();
      } else {
        afterTurnResolved();
      }
    };

    // 보석·콤보·일반 클리어 배너는 라운드 완료 여부와 무관하게 즉시 표시한다.
    let hasClearBanner = true;
    if (gemCount > 0) {
      showBanner(
        gemCount === 1 ? '💎 보석 2배!' : `💎 보석 ${gemCount}개 ×${gemMultiplier}!`,
        false,
        'gem-burst'
      );
    } else if (comboMilestone) {
      showBanner(`${COMBO_MILESTONE_MESSAGES[comboMilestone]} ×${comboMult}`, false, 'combo-milestone');
    } else if (totalLines >= 4 || comboMult >= 5) {
      showBanner('UNBELIEVABLE!');
    } else if (totalLines === 3 || state.combo >= 3) {
      showBanner('AMAZING!');
    } else if (totalLines === 2 || state.combo === 2) {
      showBanner('GREAT!');
    } else {
      hasClearBanner = false;
    }

    // 배너나 ALL CLEAR를 먼저 보여 준 뒤 라운드 카드를 띄우도록 카드 시작만 잠깐 미룬다.
    const ROUND_LEAD_MS = 850;
    const willAllClear = countFilledCells() === clearList.length;
    const roundStartDelay = (hasClearBanner || willAllClear) ? ROUND_LEAD_MS : 0;

    // 한 번에 여러 라운드를 달성해도 각 라운드의 성취를 순서대로 보여준다.
    // 화면을 누르거나 다음 조각을 집으면 카드를 바로 닫고 이어서 할 수 있다.
    let cardTimer = 0;
    let cardEl = null;
    let cardShownAt = 0;
    const closeCard = () => {
      if (!cardTimer) return;
      clearTimeout(cardTimer);
      cardTimer = 0;
      if (cardEl) cardEl.remove();
      announcementsFinished += 1;
      if (announcementsFinished < completedRounds.length) showCard(announcementsFinished);
      else document.removeEventListener('pointerdown', skipCard, true);
      finishTurnIfReady();
    };
    const skipCard = () => {
      if (cardTimer && Date.now() - cardShownAt >= 450) closeCard();
    };
    const showCard = (index) => {
        const roundNumber = completedRounds[index];
        const milestone = MOA_MILESTONES.includes(roundNumber);
        // 모아 조각상 기념음은 라운드 카드·playRoundClear보다 먼저(+60ms 이내) 울린다.
        if (milestone) celebrateMoaMilestone(roundNumber);
        cardEl = showRoundCelebration(roundNumber);
        cardShownAt = Date.now();
        spawnRoundClearBurst();
        if (milestone) setTimeout(() => audioCall('playRoundClear', roundNumber), 60);
        else audioCall('playRoundClear', roundNumber);
        speakRoundClear();
        cardTimer = setTimeout(closeCard, ROUND_CELEBRATION_MS);
    };
    if (completedRounds.length) {
      document.addEventListener('pointerdown', skipCard, true);
      setTimeout(() => showCard(0), roundStartDelay);
    }

    // 순차 팝 애니메이션 + 파티클
    clearList.forEach((item, idx) => {
      const delay = Math.min(idx * 14, 140);
      setTimeout(() => {
        const el = cells[item.r][item.c];
        el.classList.add('clearing');
        if (state.gems[item.r][item.c]) el.classList.add('clearing-gem');
        spawnCellParticles(item.r, item.c, item.color);
        if (state.gems[item.r][item.c]) spawnGemBurst(item.r, item.c);
      }, delay);
    });

    // 진동 & 배너
    if (totalLines >= 2 || state.combo >= 3) {
      triggerBoardShake();
    }

    updateComboUI();
    updateMoaMood();

    const clearResolveDelay = 360;
    setTimeout(() => {
      clearList.forEach(({ r, c }) => {
        state.grid[r][c] = null;
        state.gems[r][c] = false;
        cells[r][c].className = 'cell';
      });

      // ALL CLEAR 체크(라운드 완료와 함께여도 배너를 숨기지 않는다)
      if (countFilledCells() === 0) {
        addScore(1500);
        showBanner('ALL CLEAR! +1500', true);
        triggerBoardShake();
        audioCall('playAllClear');
        spawnAllClearBurst();
      }

      boardClearReady = true;
      finishTurnIfReady();
    }, clearResolveDelay);
  }

  function afterTurnResolved() {
    const remainingPieces = state.tray.filter(Boolean).length;
    if (remainingPieces === 0) {
      spawnTray();
    } else {
      renderTray();
      updateComboUI();
      updateMoaMood();
      updateBoardDanger();
      checkGameOver();
    }
    saveStore();
  }

  function addScore(points, multiplier = 1, kind = '', detail = '') {
    state.score += points;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
    }
    updateScoreUI();
    showScorePopup(points, multiplier, kind, detail);
  }

  function showScorePopup(points, multiplier = 1, kind = '', detail = '') {
    const numericPoints = Number(points) || 0;
    if (numericPoints <= 0 || !dom.bannerLayer) return;
    const now = Date.now();
    scorePopupStack = now - scorePopupTimestamp < 260 ? (scorePopupStack + 1) % 3 : 0;
    scorePopupTimestamp = now;
    const el = document.createElement('div');
    const classes = ['score-pop', `score-pop-stack-${scorePopupStack}`];
    if (multiplier > 1) classes.push('has-multiplier');
    if (kind) classes.push(`is-${kind}`);
    el.className = classes.join(' ');
    el.setAttribute('aria-hidden', 'true');
    let suffix = '';
    if (detail) suffix = `  ${detail}`;
    else if (kind === 'gem') suffix = `  💎 ${multiplier}배!`;
    else if (kind === 'gem-bonus') suffix = '  💎 보석 보너스';
    else if (kind === 'combo-bonus') suffix = '  🔥 콤보 보너스';
    else if (multiplier > 1) suffix = `  ×${multiplier} 배수`;
    el.textContent = `+${numericPoints.toLocaleString()}${suffix}`;
    dom.bannerLayer.appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }

  function triggerBoardShake() {
    dom.boardWrap.classList.remove('shake');
    void dom.boardWrap.offsetWidth;
    dom.boardWrap.classList.add('shake');
  }

  // 배너 제거 시각은 실제 CSS 애니메이션 길이에 맞춘다(짧은 980ms에 잘리지 않게).
  const BANNER_FALLBACK_MS = {
    'moa-milestone': 1300,
    'combo-milestone': 1150,
    'gem-burst': 1050,
    'all-clear': 1100,
    default: 950,
  };

  function getBannerDurationMs(el, extraClass = '', isAllClear = false) {
    const reduced = typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return 800;
    let maxMs = 0;
    if (typeof window.getComputedStyle === 'function') {
      try {
        const raw = window.getComputedStyle(el).animationDuration || '';
        maxMs = raw.split(',').reduce((acc, part) => {
          const t = part.trim();
          const val = parseFloat(t);
          if (!Number.isFinite(val) || val <= 0) return acc;
          return Math.max(acc, t.endsWith('ms') ? val : val * 1000);
        }, 0);
      } catch (_) {}
    }
    if (maxMs > 0) return Math.ceil(maxMs) + 40;
    if (extraClass.includes('moa-milestone')) return BANNER_FALLBACK_MS['moa-milestone'];
    if (extraClass.includes('combo-milestone')) return BANNER_FALLBACK_MS['combo-milestone'];
    if (extraClass.includes('gem-burst')) return BANNER_FALLBACK_MS['gem-burst'];
    if (isAllClear) return BANNER_FALLBACK_MS['all-clear'];
    return BANNER_FALLBACK_MS.default;
  }

  function showBanner(text, isAllClear = false, extraClass = '') {
    const el = document.createElement('div');
    el.className = `float-banner${isAllClear ? ' all-clear' : ''}${extraClass ? ` ${extraClass}` : ''}`;
    el.textContent = text;
    dom.bannerLayer.appendChild(el);
    setTimeout(() => el.remove(), getBannerDurationMs(el, extraClass, isAllClear));
  }

  function celebrateMoaMilestone(fragments) {
    const message = MOA_MILESTONE_MESSAGES[fragments];
    if (!message) return;
    audioCall('playMoaMilestone');
    showBanner(message, false, 'moa-milestone');
    triggerBoardShake();
    haptic(fragments === 30 ? [35, 30, 65, 30, 100] : [24, 24, 45]);
  }

  function showRoundCelebration(roundNumber) {
    const card = document.createElement('div');
    card.className = 'round-celebration';
    card.setAttribute('aria-hidden', 'true');
    const title = document.createElement('strong');
    title.className = 'round-celebration-title';
    title.textContent = `${roundNumber}라운드 클리어!`;
    const message = document.createElement('span');
    message.className = 'round-celebration-message';
    message.textContent = '사랑합니다!';
    const next = document.createElement('span');
    next.className = 'round-celebration-next';
    next.textContent = roundNumber === TOTAL_ROUNDS
      ? '모아 조각 30개를 모두 모았어요!'
      : `모아 조각 ${roundNumber}개 획득 · ${roundNumber + 1}라운드로!`;
    card.appendChild(title);
    card.appendChild(message);
    card.appendChild(next);
    // 기념 라운드에만 자라는 조각상 한 줄을 카드 안에 넣어 배너와 겹치지 않게 한다.
    const growthText = MOA_MILESTONE_GROWTH_MESSAGES[roundNumber] || '';
    if (growthText) {
      const growth = document.createElement('span');
      growth.className = 'round-celebration-growth';
      growth.textContent = growthText;
      card.appendChild(growth);
    }
    const skip = document.createElement('span');
    skip.className = 'round-celebration-skip';
    skip.textContent = '화면을 누르면 바로 이어 해요';
    card.appendChild(skip);
    dom.bannerLayer.appendChild(card);
    if (dom.roundAnnouncement) {
      dom.roundAnnouncement.textContent = growthText
        ? `${title.textContent} ${message.textContent} ${next.textContent} ${growthText}.`
        : `${title.textContent} ${message.textContent} ${next.textContent}`;
    }
    return card;
  }

  function speakRoundClear() {
    if (audioCall('isMuted')) return;
    const fallback = () => {
      const synthesis = window.speechSynthesis;
      const Utterance = window.SpeechSynthesisUtterance;
      if (!synthesis || !Utterance || audioCall('isMuted')) return;
      try {
        const utterance = new Utterance('클리어! 사랑합니다!');
        utterance.lang = 'ko-KR';
        utterance.rate = 1;
        utterance.pitch = 1.12;
        synthesis.speak(utterance);
      } catch (_) {}
    };
    const playing = audioCall('playRoundVoice');
    if (!playing) fallback();
    else if (typeof playing.catch === 'function') playing.catch(fallback);
  }

  /* ================= 파티클 엔진 (#fx-canvas) ================= */

  function spawnCellParticles(r, c, colorClass) {
    const cx = metrics.boardOffsetX + c * metrics.step + metrics.cellSize / 2;
    const cy = metrics.boardOffsetY + r * metrics.step + metrics.cellSize / 2;
    const hex = COLOR_HEX[colorClass] || '#ffffff';

    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.8 + Math.random() * 5.4;
      const typeRoll = Math.random();
      fx.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 2.4 + Math.random() * 4.2,
        color: Math.random() < 0.42 ? PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)] : hex,
        type: typeRoll < 0.55 ? 'petal' : typeRoll < 0.78 ? 'pollen' : 'spark',
        rotation: angle,
        spin: (Math.random() - 0.5) * 0.22,
        life: 1,
        decay: 0.017 + Math.random() * 0.012,
      });
    }
    startFxLoop();
  }

  // 보석을 캔 칸에서 금빛 파티클이 크게 터진다.
  function spawnGemBurst(r, c) {
    const cx = metrics.boardOffsetX + c * metrics.step + metrics.cellSize / 2;
    const cy = metrics.boardOffsetY + r * metrics.step + metrics.cellSize / 2;
    const palette = ['#fffbe0', '#ffe066', '#ffd166', '#ffffff'];
    for (let i = 0; i < 26; i++) {
      const angle = (Math.PI * 2 * i) / 26 + Math.random() * 0.3;
      const speed = 3 + Math.random() * 6.5;
      fx.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        size: 3 + Math.random() * 4.6,
        color: palette[i % palette.length],
        type: i % 3 === 0 ? 'spark' : 'pollen',
        rotation: angle,
        spin: (Math.random() - 0.5) * 0.3,
        life: 1,
        decay: 0.016 + Math.random() * 0.012,
      });
    }
    startFxLoop();
  }

  function spawnAllClearBurst() {
    const cx = (metrics.wrapRect ? metrics.wrapRect.width : 320) / 2;
    const cy = (metrics.wrapRect ? metrics.wrapRect.height : 320) / 2;
    const palette = Object.values(COLOR_HEX);
    for (let i = 0; i < 48; i++) {
      const angle = (Math.PI * 2 * i) / 48 + Math.random() * 0.2;
      const speed = 2.5 + Math.random() * 6;
      fx.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4 + Math.random() * 5,
        color: palette[i % palette.length],
        type: i % 3 === 0 ? 'petal' : 'spark',
        rotation: angle,
        spin: (Math.random() - 0.5) * 0.2,
        life: 1,
        decay: 0.018 + Math.random() * 0.015,
      });
    }
    startFxLoop();
  }

  function spawnRoundClearBurst() {
    const cx = (metrics.wrapRect ? metrics.wrapRect.width : 320) / 2;
    const cy = (metrics.wrapRect ? metrics.wrapRect.height : 320) / 2;
    for (let i = 0; i < 56; i++) {
      const angle = (Math.PI * 2 * i) / 56 + Math.random() * 0.18;
      const speed = 2 + Math.random() * 5.2;
      fx.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.1,
        size: 3 + Math.random() * 4.5,
        color: PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)],
        type: i % 4 === 0 ? 'spark' : i % 3 === 0 ? 'pollen' : 'petal',
        rotation: angle,
        spin: (Math.random() - 0.5) * 0.24,
        life: 1,
        decay: 0.02 + Math.random() * 0.012,
      });
    }
    startFxLoop();
  }

  function startFxLoop() {
    if (fx.rafId || !fx.ctx) return;
    let lastTime = 0;
    const tick = (now) => {
      // 60fps(16.667ms/frame) 기준 배수로 보정한다. 첫 프레임과 탭 복귀의 큰 dt는 제한한다.
      let step = 1;
      if (lastTime > 0) {
        const dt = Math.max(0, now - lastTime);
        step = Math.min(dt / 16.667, 3);
      }
      lastTime = now;
      const w = dom.fxCanvas.width / fx.dpr;
      const h = dom.fxCanvas.height / fx.dpr;
      fx.ctx.clearRect(0, 0, w, h);

      const drag = Math.pow(0.992, step);
      for (let i = fx.particles.length - 1; i >= 0; i--) {
        const p = fx.particles[i];
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vx *= drag;
        p.vy += 0.13 * step;
        p.rotation = (p.rotation || 0) + (p.spin || 0) * step;
        p.life -= p.decay * step;
        if (p.life <= 0) {
          fx.particles.splice(i, 1);
          continue;
        }
        fx.ctx.globalAlpha = Math.max(0, p.life);
        fx.ctx.fillStyle = p.color;
        if (p.type === 'petal') {
          fx.ctx.save();
          fx.ctx.translate(p.x, p.y);
          fx.ctx.rotate(p.rotation);
          fx.ctx.beginPath();
          fx.ctx.ellipse(0, 0, p.size * 0.76, p.size * 0.43, 0, 0, Math.PI * 2);
          fx.ctx.fill();
          fx.ctx.restore();
        } else if (p.type === 'pollen') {
          fx.ctx.beginPath();
          fx.ctx.arc(p.x, p.y, p.size * 0.48, 0, Math.PI * 2);
          fx.ctx.fill();
        } else {
          fx.ctx.save();
          fx.ctx.translate(p.x, p.y);
          fx.ctx.rotate(p.rotation);
          fx.ctx.beginPath();
          fx.ctx.moveTo(0, -p.size);
          fx.ctx.lineTo(p.size * 0.48, 0);
          fx.ctx.lineTo(0, p.size);
          fx.ctx.lineTo(-p.size * 0.48, 0);
          fx.ctx.closePath();
          fx.ctx.fill();
          fx.ctx.restore();
        }
      }
      fx.ctx.globalAlpha = 1;

      if (fx.particles.length > 0) {
        fx.rafId = requestAnimationFrame(tick);
      } else {
        fx.rafId = 0;
      }
    };
    fx.rafId = requestAnimationFrame(tick);
  }

  /* ================= 게임 오버 & 재시작 ================= */

  function checkGameOver() {
    const activePieces = state.tray.filter(Boolean);
    if (activePieces.length === 0) return;
    const anyPlaceable = activePieces.some((p) => findValidPlacements(p).length > 0);
    if (!anyPlaceable) {
      triggerGameOver();
    }
  }

  function triggerGameOver() {
    if (state.isGameOver) return;
    state.isGameOver = true;
    if (dom.boardWrap) dom.boardWrap.classList.remove('is-danger');
    boardDangerActive = false;
    updateMoaMood();
    audioCall(state.isWin ? 'playAllClear' : 'playGameOver');

    const prevBest = state.bestAtStart;
    const isNewBest = state.score > 0 && state.score > prevBest;
    if (isNewBest) audioCall('playNewBest');

    // 시작 화면에서 이번 플레이에 동의한 별명만 자동 공개한다.
    const rankNickname = openingRankNickname === state.profile.nickname ? openingRankNickname : '';
    const record = {
      nickname: rankNickname || '게스트',
      dept: state.profile.dept || '일반',
      score: state.score,
      maxCombo: state.maxComboThisGame,
      lines: state.linesThisGame,
      date: new Date().toISOString(),
      prevBest,
    };
    state.lastGame = record;
    gameoverScoreSubmitted = false;
    gameoverSubmitPromise = null;
    gameoverSubmitResult = null;
    gameoverSubmittedNickname = '';
    gameoverSubmitSoundPlayed = false;
    saveStore();

    dom.overTitle.textContent = state.isWin ? '🎉 30라운드 클리어!' : 'GAME OVER';
    // 아깝다 한 줄: 기존 변수만 읽어 표시한다(점수·라운드 계산 무변경).
    if (dom.overRegret) {
      if (state.isWin) {
        dom.overRegret.textContent = '모아 조각 30개를 모두 모았어요 · 조각상 완성!';
      } else {
        const fragments = Math.min(TOTAL_ROUNDS, state.moaFragments);
        const linesNeeded = Math.max(1, LINES_PER_ROUND - state.roundLines);
        dom.overRegret.textContent = `모아 조각 ${fragments}개에서 멈췄어요 · 다음 판 ${linesNeeded}줄이면 ${fragments + 1}개!`;
      }
      dom.overRegret.classList.remove('hidden');
    }
    dom.overScore.textContent = state.score.toLocaleString();
    dom.overBest.textContent = state.bestScore.toLocaleString();
    dom.overCombo.textContent = String(state.maxComboThisGame);
    dom.overLines.textContent = String(state.linesThisGame);
    dom.overNewBest.classList.toggle('hidden', !isNewBest);
    dom.overNicknameInput.value = rankNickname;
    dom.overNicknameFeedback.textContent = rankNickname && record.score > 0 ? '순위 기록을 저장하고 있어요…' : '';
    if (dom.btnSaveOverNickname) dom.btnSaveOverNickname.disabled = false;

    setTimeout(() => {
      if (state.lastGame !== record || !state.isGameOver) return;
      openModal(dom.modalGameover);
      refreshGameOverLeaderboard(gameoverSubmitResult?.remoteSaved === true &&
        gameoverSubmittedNickname === record.nickname);
    }, 380);

    const submittedName = record.nickname;
    const stillCurrent = () => state.lastGame === record && state.isGameOver &&
      record.nickname === submittedName;
    void submitGameoverRecord().then((result) => {
      if (!stillCurrent()) return;
      if (!result?.localSaved) {
        dom.overNicknameFeedback.textContent = '저장하지 못했어요. 다시 시도해 주세요.';
      } else if (result.remoteSaved === true) {
        dom.overNicknameFeedback.textContent = '전체 순위에 기록했어요.';
      } else if (result.remoteSaved === false) {
        dom.overNicknameFeedback.textContent = result.reason === 'nickname_in_use'
          ? '이 별명은 사용 중이에요. 다른 별명으로 다시 저장해 주세요.'
          : '이 기기에는 저장했어요. 전체 순위에는 다시 저장해 주세요.';
      } else {
        dom.overNicknameFeedback.textContent = '이 기기에 기록했어요.';
      }
      if (!dom.modalGameover.classList.contains('hidden')) {
        return refreshGameOverLeaderboard(result?.remoteSaved === true);
      }
    }).catch(() => {
      if (stillCurrent()) dom.overNicknameFeedback.textContent = '저장하지 못했어요. 다시 시도해 주세요.';
    });
  }

  async function submitGameoverRecord() {
    if (!state.lastGame) return null;
    if (gameoverScoreSubmitted && gameoverSubmittedNickname === state.lastGame.nickname) {
      return gameoverSubmitResult || { localSaved: true, remoteSaved: null };
    }
    if (gameoverSubmitPromise) {
      const waitingFor = state.lastGame.date;
      await gameoverSubmitPromise;
      if (!state.lastGame || state.lastGame.date !== waitingFor) return null;
      return submitGameoverRecord();
    }

    const record = { ...state.lastGame };
    const submitPromise = (async () => {
      const result = await rankCall('submitScore', record);
      if (result && result.localSaved && result.remoteSaved !== false && state.lastGame && state.lastGame.date === record.date) {
        gameoverScoreSubmitted = true;
        gameoverSubmittedNickname = record.nickname;
        gameoverSubmitResult = result;
        // 원격 순위 등록 성공만, 판당 한 번만 울린다(기기 저장만·실패·재시도·화면 갱신은 무음).
        if (result.remoteSaved === true && !gameoverSubmitSoundPlayed) {
          gameoverSubmitSoundPlayed = true;
          audioCall('playSubmitSuccess');
        }
      }
      return result;
    })();
    gameoverSubmitPromise = submitPromise;
    try {
      return await submitPromise;
    } finally {
      if (gameoverSubmitPromise === submitPromise) gameoverSubmitPromise = null;
    }
  }

  function refreshGameOverLeaderboard(submitted = gameoverScoreSubmitted) {
    return rankCall('renderGameOverLeaderboard', state.lastGame, state.lastGame?.nickname, { submitted });
  }

  async function saveGameoverNickname(e) {
    e.preventDefault();
    const rawName = dom.overNicknameInput.value.trim();
    const validated = rankCall('validateNickname', rawName);
    if (validated && validated.ok === false) {
      dom.overNicknameFeedback.textContent = validated.message || '올바른 별명을 입력해 주세요.';
      return;
    }
    if (!validated && (rawName.length < 2 || rawName.length > 10)) {
      dom.overNicknameFeedback.textContent = '별명은 2~10자로 입력해 주세요.';
      return;
    }

    const nickname = (validated && validated.value) || rawName;
    state.profile.nickname = nickname;
    openingRankNickname = nickname; // 직접 저장한 별명은 「다시 도전」 뒤에도 이어서 등록한다.
    if (state.lastGame) {
      state.lastGame.nickname = nickname;
      state.lastGame.dept = state.profile.dept || '일반';
    }
    if (dom.overMyName) dom.overMyName.textContent = nickname;
    dom.overNicknameFeedback.textContent = '별명과 기록을 저장하고 있어요…';
    if (dom.btnSaveOverNickname) dom.btnSaveOverNickname.disabled = true;
    saveStore();

    const result = await submitGameoverRecord();
    if (dom.btnSaveOverNickname) dom.btnSaveOverNickname.disabled = false;
    if (!result || !result.localSaved) {
      dom.overNicknameFeedback.textContent = '저장할 수 없었어요. 다시 시도해 주세요.';
      return;
    }

    if (result.remoteSaved === true) {
      dom.overNicknameFeedback.textContent = '별명과 기록을 전체 순위에 저장했어요.';
    } else if (result.reason === 'nickname_in_use') {
      dom.overNicknameFeedback.textContent = '이미 사용 중인 별명이에요. 다른 별명으로 다시 저장해 주세요.';
    } else if (result.remoteSaved === false) {
      dom.overNicknameFeedback.textContent = '기기에는 저장했지만 전체 순위 저장은 실패했어요.';
    } else if (state.lastGame && state.lastGame.score > 0 && nickname !== '게스트') {
      dom.overNicknameFeedback.textContent = '미리보기에서는 별명과 기록이 이 기기에만 저장돼요.';
    } else {
      dom.overNicknameFeedback.textContent = '별명을 저장했어요. 점수를 기록하면 순위에 올라가요.';
    }
    await refreshGameOverLeaderboard(result.remoteSaved === true);
  }

  function startNewGame() {
    cleanupDrag();
    state.grid = createEmptyGrid();
    state.tray = [null, null, null];
    state.bestAtStart = state.bestScore;
    state.score = 0;
    state.displayScore = 0;
    state.combo = 0;
    state.comboMiss = 0;
    state.maxComboThisGame = 0;
    state.linesThisGame = 0;
    state.gems = createGemGrid();
    state.gemsClearedThisGame = 0;
    state.wavesSinceGem = 0;
    state.round = 1;
    state.roundLines = 0;
    state.moaFragments = 0;
    state.isWin = false;
    state.isGameOver = false;
    state.isAnimating = false;
    boardDangerActive = false;
    lastComboShown = -1;

    closeAllModals();
    renderBoard();
    updateScoreUI();
    updateComboUI();
    updateMoaMood();
    updateMetrics();
    spawnTray();
  }

  /* ================= 모달 제어 ================= */

  function openModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.add('hidden');
  }

  function closeAllModals() {
    [dom.modalOpening, dom.modalNickname, dom.modalRank, dom.modalGameover, dom.modalShare].forEach(closeModal);
  }

  function openNicknameModal(prefill = false) {
    if (prefill) {
      dom.inputNickname.value = state.profile.nickname || '';
      dom.inputDept.value = state.profile.dept || '일반';
    }
    dom.nicknameError.textContent = '';
    openModal(dom.modalNickname);
    setTimeout(() => dom.inputNickname.focus(), 60);
  }

  function openRankModal() {
    rankCall('renderLeaderboard', {
      nickname: state.profile.nickname,
      dept: state.profile.dept,
      bestScore: state.bestScore,
      bestCombo: state.bestCombo,
      bestLines: state.bestLines,
    });
    openModal(dom.modalRank);
  }

  function openShareModal() {
    const payload = state.lastGame || {
      nickname: state.profile.nickname || '플레이어',
      dept: state.profile.dept || '일반',
      score: state.score,
      maxCombo: state.maxComboThisGame,
      lines: state.linesThisGame,
      date: new Date().toISOString(),
    };
    rankCall('prepareShareCard', payload);
    openModal(dom.modalShare);
  }

  /* ================= 이벤트 바인딩 ================= */

  function bindEvents() {
    dom.btnStart.addEventListener('click', () => {
      // 오프닝에서 정한 별명은 이번 판부터 서버 순위에 기록된다(비우면 별명 없이 시작).
      if (dom.inputOpeningNickname) {
        const raw = dom.inputOpeningNickname.value.trim();
        if (raw) {
          const validated = rankCall('validateNickname', raw);
          if (validated && validated.ok === false) {
            if (dom.openingNicknameNote) {
              dom.openingNicknameNote.textContent = validated.message || '별명을 다시 확인해 주세요.';
              dom.openingNicknameNote.dataset.state = 'error';
            }
            try { dom.inputOpeningNickname.focus(); } catch (_) {}
            return;
          }
          const nickname = (validated && validated.value) || raw;
          openingRankNickname = nickname;
          if (nickname !== state.profile.nickname) {
            state.profile.nickname = nickname;
            state.profile.dept = '일반'; // 앞 학생의 학과가 새 별명에 붙지 않게 한다.
            saveStore();
          }
        } else {
          openingRankNickname = '';
          // 공용 기기에서 앞 학생 별명이 남아 다음 학생 점수에 붙지 않도록 프로필 별명도 비운다.
          if ((state.profile.nickname && state.profile.nickname !== '게스트') || (state.profile.dept && state.profile.dept !== '일반')) {
            state.profile.nickname = '게스트';
            state.profile.dept = '일반';
            saveStore();
          }
        }
      }
      closeModal(dom.modalOpening);
      audioCall('unlock');
    });

    // 트레이 드래그 시작
    dom.traySlots.forEach((slotEl, idx) => {
      slotEl.addEventListener('lostpointercapture', (e) => {
        if (drag.active && drag.slotIndex === idx && drag.pointerId === e.pointerId && !slotEl.hasPointerCapture(e.pointerId)) cleanupDrag();
      });
      slotEl.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        startDrag(e, idx);
      });
    });

    // 상단바 버튼
    dom.btnRank.addEventListener('click', () => {
      audioCall('unlock');
      openRankModal();
    });

    dom.btnSound.addEventListener('click', () => {
      audioCall('unlock');
      if (hasAudioMethod('toggleSfx')) {
        const sfxMuted = Boolean(audioCall('toggleSfx'));
        if (sfxMuted && window.speechSynthesis) window.speechSynthesis.cancel();
        applySfxButtonState(sfxMuted);
      } else {
        const muted = Boolean(audioCall('toggleMute'));
        if (muted && window.speechSynthesis) window.speechSynthesis.cancel();
        applyLegacySoundButtonState(muted);
      }
    });

    if (dom.btnMusic) {
      dom.btnMusic.addEventListener('click', () => {
        audioCall('unlock');
        if (hasAudioMethod('toggleMusic')) {
          const musicMuted = Boolean(audioCall('toggleMusic'));
          applyMusicButtonState(musicMuted);
        } else {
          // 독립 음악 음소거 API가 없으면 기존 전체 음소거로 동작한다(오류 없이).
          const muted = Boolean(audioCall('toggleMute'));
          if (muted && window.speechSynthesis) window.speechSynthesis.cancel();
          applyLegacySoundButtonState(muted);
        }
      });
    }

    // 별명 폼 제출
    dom.nicknameForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawName = dom.inputNickname.value.trim();
      const dept = dom.inputDept.value || '일반';

      const validated = rankCall('validateNickname', rawName);
      if (validated && validated.ok === false) {
        dom.nicknameError.textContent = validated.message || '올바른 별명을 입력하세요.';
        return;
      }
      if (!validated) {
        if (rawName.length < 2 || rawName.length > 10) {
          dom.nicknameError.textContent = '별명은 2~10자로 입력해 주세요.';
          return;
        }
      }

      state.profile.nickname = (validated && validated.value) || rawName;
      openingRankNickname = state.profile.nickname;
      state.profile.dept = dept;
      if (state.isGameOver && state.lastGame) {
        state.lastGame.nickname = state.profile.nickname;
        state.lastGame.dept = dept;
      }
      saveStore();
      closeModal(dom.modalNickname);
      audioCall('unlock');
      if (state.isGameOver && state.lastGame) {
        const playedAt = state.lastGame.date;
        if (dom.overMyName) dom.overMyName.textContent = state.profile.nickname;
        if (dom.overNicknameInput) dom.overNicknameInput.value = state.profile.nickname;
        dom.overNicknameFeedback.textContent = '별명과 기록을 저장하고 있어요…';
        submitGameoverRecord().then((result) => {
          if (!state.lastGame || state.lastGame.date !== playedAt) return;
          dom.overNicknameFeedback.textContent = !result || !result.localSaved
            ? '저장할 수 없었어요. 다시 시도해 주세요.'
            : result.remoteSaved === true ? '별명과 기록을 전체 순위에 저장했어요.'
              : result.reason === 'nickname_in_use' ? '이미 사용 중인 별명이에요. 다른 별명으로 다시 저장해 주세요.'
                : result.remoteSaved === false ? '기기에는 저장했지만 전체 순위 저장은 실패했어요.'
                  : '이 기기에 기록했어요.';
          refreshGameOverLeaderboard(Boolean(result && result.remoteSaved === true));
        }).catch(() => {});
      }
    });

    dom.overNicknameForm.addEventListener('submit', saveGameoverNickname);

    // 순위 모달 내 별명 변경
    dom.btnEditNick.addEventListener('click', () => {
      closeModal(dom.modalRank);
      openNicknameModal(true);
    });

    // 게임오버 버튼
    dom.btnRestart.addEventListener('click', () => {
      audioCall('unlock');
      submitGameoverRecord();
      startNewGame();
    });
    dom.btnOpenShare.addEventListener('click', () => {
      submitGameoverRecord();
      openShareModal();
    });
    dom.btnOverRank.addEventListener('click', async () => {
      await submitGameoverRecord();
      openRankModal();
    });
    dom.btnOverArcade.addEventListener('click', async (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const target = dom.btnOverArcade.href;
      await Promise.race([submitGameoverRecord().catch(() => null), new Promise((resolve) => setTimeout(resolve, 2000))]);
      window.location.href = target;
    });

    // data-close 공통 닫기
    // 지난번에 연결이 끊겨 못 올린 기록을 조용히 다시 보낸다.
    rankCall('resendPending');
    window.addEventListener('online', () => rankCall('resendPending'));

    document.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', () => {
        const targetId = el.getAttribute('data-close');
        closeModal(document.getElementById(targetId));
      });
    });

    // 리사이즈 / 회전 대응
    let resizeTimer = 0;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        updateMetrics();
        if (drag.active) {
          const rows = drag.piece.shape.length;
          const cols = drag.piece.shape[0].length;
          drag.el.style.gridTemplateColumns = `repeat(${cols}, ${metrics.cellSize}px)`;
          drag.el.style.gridTemplateRows = `repeat(${rows}, ${metrics.cellSize}px)`;
          drag.el.style.gap = `${metrics.gap}px`;
          positionDragElement(drag.latestClientX, drag.latestClientY);
        }
      }, 80);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    // 백그라운드 전환 시 정리
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        cleanupDrag();
        audioCall('pauseBgm');
      } else {
        updateMetrics();
        audioCall('resumeBgm');
      }
    });
  }

  /* ================= 부트스트랩 ================= */

  function init() {
    loadStore();
    state.bestAtStart = state.bestScore;
    if (!state.profile.nickname) {
      state.profile.nickname = '게스트';
      state.profile.dept = '일반';
      saveStore();
    }
    buildBoardDOM();
    renderMoaMap();
    bindEvents();
    updateMetrics();
    updateScoreUI();
    spawnTray();
    openModal(dom.modalOpening);
    // 공용 기기에서 앞 학생 별명이 오프닝 입력칸에 남지 않도록 매번 빈 값으로 시작한다.
    if (dom.inputOpeningNickname) dom.inputOpeningNickname.value = '';
    // 독립 음소거 API가 없는 audio.js면 두 음소거 버튼의 아이콘을 저장 상태에 맞춘다.
    if (!hasAudioMethod('toggleSfx') || !hasAudioMethod('toggleMusic')) {
      applyLegacySoundButtonState(Boolean(audioCall('isMuted')));
    }
    rankCall('renderOpeningTop3');

    // 외부 모듈 연동용 최소 API 노출
    window.BlastGame = {
      restart: startNewGame,
      getState: () => ({
        score: state.score,
        bestScore: state.bestScore,
        bestAtStart: state.bestAtStart,
        combo: state.combo,
        comboMultiplier: comboMultiplier(state.combo),
        maxCombo: state.maxComboThisGame,
        lines: state.linesThisGame,
        gems: state.gemsClearedThisGame,
        round: state.round,
        roundLines: state.roundLines,
        isWin: state.isWin,
        profile: { ...state.profile },
      }),
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

/*
 * ============================================================
 * 외부 모듈 연동 인터페이스 명세 (PART 3 / PART 4 구현 대상)
 * ============================================================
 * 1. audio.js -> window.BlastAudio
 *    - unlock()                         : 첫 사용자 제스처 시 AudioContext.resume() + BGM 시작
 *    - toggleMute() -> boolean          : 음소거 토글, 현재 muted 상태 반환
 *    - playPick()                       : 블록 집기 효과음(pop)
 *    - playPlace()                      : 블록 놓기 효과음(thud)
 *    - playClear(lineCount, combo)      : 줄 클리어 펜타토닉 상승음 + 멀티라인 화음
 *    - playAllClear()                   : ALL CLEAR 축하 팡파레
 *    - playGameOver()                   : 게임오버 하강 효과음
 *    - pauseBgm() / resumeBgm()         : visibilitychange 대응 BGM 일시정지/재개
 *
 * 2. rank-share.js -> window.BlastRank
 *    - validateNickname(name) -> { ok: boolean, value?: string, message?: string }
 *    - submitScore(record)              : 로컬 기록 저장 + Supabase RPC(blast2_submit) 훅
 *    - renderLeaderboard(mySummary)     : #modal-rank 내 내 요약 및 전체/로컬 순위 렌더링
 *    - prepareShareCard(record)         : #share-canvas(800x1000) 렌더링 및 PNG/복사/공유 바인딩
 * ============================================================
 */
