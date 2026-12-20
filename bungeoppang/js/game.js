/* ==========================================================================
   서광 붕어빵 타이쿤 · js/game.js
   상태기계 · 굽기/뒤집기/회수 · 보온 트레이 · 손님 서빙 · 상점 · 저장 · 테스트 훅
   ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'seogwang_bungeoppang_v1';
  const Audio = global.BungeoAudio || {
    unlock: function () {},
    playBatter: function () {},
    playFilling: function () {},
    setSizzle: function () {},
    stopSizzle: function () {},
    playFlip: function () {},
    playCollect: function () {},
    playServe: function () {},
    playPerfect: function () {},
    playBurn: function () {},
    playMiss: function () {},
    playCombo: function () {},
    playFever: function () {},
    playDayEnd: function () {},
    playBuy: function () {},
    playClick: function () {},
    startBgm: function () {},
    stopBgm: function () {},
    setSfxEnabled: function () {},
    setBgmEnabled: function () {},
    toggleMute: function () { return false; },
    getSettings: function () { return { sfx: true, bgm: true, muted: false }; }
  };

  /* ------------------------------------------------------------------------
     1. 게임 밸런스 및 데이터 테이블
     ------------------------------------------------------------------------ */
  const FILLINGS = {
    redbean:     { id: 'redbean',     name: '팥',     price: 500, cost: 150, color: '#6b2e2e', icon: '#ico-redbean' },
    custard:     { id: 'custard',     name: '슈크림', price: 500, cost: 150, color: '#e6b835', icon: '#ico-custard' },
    sweetpotato: { id: 'sweetpotato', name: '고구마', price: 700, cost: 220, color: '#9b62c6', icon: '#ico-sweetpotato' },
    pizza:       { id: 'pizza',       name: '피자',   price: 800, cost: 280, color: '#e2583e', icon: '#ico-pizza' }
  };
  const FILLING_ORDER = ['redbean', 'custard', 'sweetpotato', 'pizza'];

  const UPGRADES = {
    mold:        { max: 1, costs: [8000],              label: '확장' },
    sweetpotato: { max: 1, costs: [6000],              label: '해금' },
    pizza:       { max: 1, costs: [10000],             label: '해금' },
    heat:        { max: 3, costs: [4000, 7500, 12000], label: '강화' },
    tray:        { max: 2, costs: [3500, 7000],        label: '확장' }
  };

  const CUSTOMER_TYPES = [
    { id: 'student', name: '등교 학생',     patience: 9.5, accent: '#4ea8de', hat: '#1d3557' },
    { id: 'chef',    name: '외식조리과 친구', patience: 8.5, accent: '#f4a261', hat: '#ffffff' },
    { id: 'club',    name: '창업동아리 선배', patience: 8.0, accent: '#e76f51', hat: '#e4572e' },
    { id: 'teacher', name: '지나가던 선생님', patience: 10.5, accent: '#52b788', hat: '#2b3a67' }
  ];

  const MAX_TEN_DAYS = 10;
  const FEVER_DURATION = 8.0;
  const BURN_GRACE_SEC = 1.2;

  /* ------------------------------------------------------------------------
     2. 저장소 (localStorage) 관리
     ------------------------------------------------------------------------ */
  function defaultStore() {
    return {
      settings: { sfx: true, bgm: true, vibe: true },
      best: { tenDay: 0, endless: 0 },
      nickname: '',
      savedTenDay: null,
      records: { tenDay: [], endless: [] }
    };
  }

  function loadStore() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultStore();
      const parsed = JSON.parse(raw);
      const base = defaultStore();
      return {
        settings: Object.assign(base.settings, parsed.settings || {}),
        best: Object.assign(base.best, parsed.best || {}),
        nickname: typeof parsed.nickname === 'string' ? parsed.nickname : '',
        savedTenDay: parsed.savedTenDay || null,
        records: {
          tenDay: Array.isArray(parsed.records && parsed.records.tenDay) ? parsed.records.tenDay : [],
          endless: Array.isArray(parsed.records && parsed.records.endless) ? parsed.records.endless : []
        }
      };
    } catch (e) {
      return defaultStore();
    }
  }

  let store = loadStore();

  function saveStore() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      // 프라이빗 모드 등 저장 불가 환경에서는 조용히 무시
    }
  }

  /* ------------------------------------------------------------------------
     3. 게임 상태
     ------------------------------------------------------------------------ */
  const state = {
    screen: 'title',
    selectedMode: 'tenDay',
    recordsTab: 'tenDay',
    paused: false,
    running: false,

    // 진행(런) 상태
    mode: 'tenDay',
    day: 1,
    wallet: 0,
    totalSales: 0,
    totalServed: 0,
    runMaxCombo: 0,
    hearts: 3,
    upgrades: { mold: 0, sweetpotato: 0, pizza: 0, heat: 0, tray: 0 },
    regularCount: {},

    // 하루 영업 상태
    dayTimeLeft: 60,
    dayGoal: 15000,
    daySales: 0,
    dayTips: 0,
    dayPerfect: 0,
    dayWasteCount: 0,
    dayWasteCost: 0,
    dayMaxCombo: 0,
    dayCleared: false,

    // 실시간 플레이 요소
    selectedFilling: 'redbean',
    combo: 0,
    feverGauge: 0,
    feverLeft: 0,
    molds: [],
    tray: [],
    customers: [],
    nextCustomerId: 1,
    spawnTimer: 1.0,
    recordSavedThisRun: false
  };

  /* ------------------------------------------------------------------------
     4. DOM 참조
     ------------------------------------------------------------------------ */
  const $ = function (id) { return document.getElementById(id); };
  const screens = {
    title:  $('screen-title'),
    shop:   $('screen-shop'),
    play:   $('screen-play'),
    dayEnd: $('screen-day-end'),
    final:  $('screen-final'),
    records:$('screen-records')
  };

  const dom = {
    // 타이틀
    btnTitleRecords: $('btn-title-records'),
    btnTitleMute:    $('btn-title-mute'),
    mode10day:       $('mode-10day'),
    modeEndless:     $('mode-endless'),
    titleBest10day:  $('title-best-10day'),
    titleBestEndless:$('title-best-endless'),
    btnContinue:     $('btn-continue'),
    continueInfo:    $('continue-info'),
    btnStart:        $('btn-start'),

    // 상점
    btnShopTitle:    $('btn-shop-title'),
    shopDayHeading:  $('shop-day-heading'),
    shopGoalPreview: $('shop-goal-preview'),
    shopMoneyVal:    $('shop-money-val'),
    shopTip:         $('shop-tip'),
    shopList:        $('shop-list'),
    btnOpenShop:     $('btn-open-shop'),

    // 영업 HUD & 필드
    hudDay:          $('hud-day'),
    hudTime:         $('hud-time'),
    hudHearts:       $('hud-hearts'),
    hudSales:        $('hud-sales'),
    hudGoal:         $('hud-goal'),
    btnPlayMute:     $('btn-play-mute'),
    btnPause:        $('btn-pause'),
    hudComboText:    $('hud-combo-text'),
    feverFill:       $('fever-fill'),
    feverLabel:      $('fever-label'),
    hudTrayVal:      $('hud-tray-val'),
    moldGrid:        $('mold-grid'),
    toastLayer:      $('toast-layer'),
    fillingBar:      $('filling-bar'),
    traySlots:       $('tray-slots'),
    customerList:    $('customer-list'),

    // 일시정지 모달
    modalPause:      $('modal-pause'),
    toggleSfx:       $('toggle-sfx'),
    toggleSfxState:  $('toggle-sfx-state'),
    toggleBgm:       $('toggle-bgm'),
    toggleBgmState:  $('toggle-bgm-state'),
    toggleVibe:      $('toggle-vibe'),
    toggleVibeState: $('toggle-vibe-state'),
    btnResume:       $('btn-resume'),
    btnPauseTitle:   $('btn-pause-title'),

    // 하루 마감
    dayEndBadge:     $('day-end-badge'),
    dayEndTitle:     $('day-end-title'),
    statDaySales:    $('stat-day-sales'),
    statDayPerfect:  $('stat-day-perfect'),
    statDayCombo:    $('stat-day-combo'),
    statDayTips:     $('stat-day-tips'),
    statDayWaste:    $('stat-day-waste'),
    statTotalWallet: $('stat-total-wallet'),
    btnToShop:       $('btn-to-shop'),
    btnDayRetry:     $('btn-day-retry'),
    btnDayTitle:     $('btn-day-title'),

    // 최종 결과
    finalBadge:      $('final-badge'),
    finalTitle:      $('final-title'),
    finalNewRecord:  $('final-new-record'),
    finalTotalSales: $('final-total-sales'),
    finalDays:       $('final-days'),
    finalServed:     $('final-served'),
    finalMaxCombo:   $('final-max-combo'),
    recordForm:      $('record-form'),
    nicknameInput:   $('nickname-input'),
    btnSaveRecord:   $('btn-save-record'),
    recordSavedMsg:  $('record-saved-msg'),
    btnFinalRestart: $('btn-final-restart'),
    btnFinalRecords: $('btn-final-records'),

    // 로컬 기록
    btnRecordsBack:  $('btn-records-back'),
    tabRec10day:     $('tab-rec-10day'),
    tabRecEndless:   $('tab-rec-endless'),
    recordsList:     $('records-list')
  };

  /* ------------------------------------------------------------------------
     5. 유틸리티
     ------------------------------------------------------------------------ */
  function fmtWon(n) {
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
  }

  function vibrate(ms) {
    if (!store.settings.vibe) return;
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (e) {}
    }
  }

  function getCookTime() {
    return Math.max(2.5, 3.5 - state.upgrades.heat * 0.3);
  }

  function getTrayCapacity() {
    return 8 + state.upgrades.tray * 2;
  }

  function getMoldCount() {
    return state.upgrades.mold > 0 ? 6 : 4;
  }

  function getUnlockedFillings() {
    const list = ['redbean', 'custard'];
    if (state.upgrades.sweetpotato > 0) list.push('sweetpotato');
    if (state.upgrades.pizza > 0) list.push('pizza');
    return list;
  }

  function getDayDuration(day) {
    return Math.min(90, 60 + (day - 1) * 3);
  }

  function getDayGoal(day) {
    // 2026-12-20 피클 1차 보완: 개발서 §7 초안의 1일차 15,000원은 60초·2×2 틀·500원 기준
    // 이론상 최대(약 10,000~12,000원)보다 높아 1일차를 넘길 수 없었음. 실제 도달 가능한 곡선으로 조정.
    // 1일차 6,000원 → 10일차 28,500원 (하루 +2,500원). 닷츠 밸런스 검토 때 재확정.
    return 6000 + (day - 1) * 2500;
  }

  function getBurnThreshold() {
    return 0.90 + (BURN_GRACE_SEC / getCookTime());
  }

  function showToast(text, kind) {
    // 여러 틀이 동시에 완성될 때 토스트가 틀을 가리지 않도록 최대 3개만 유지
    while (dom.toastLayer.children.length >= 3) {
      dom.toastLayer.removeChild(dom.toastLayer.firstChild);
    }
    const el = document.createElement('div');
    el.className = 'toast-msg' + (kind ? ' toast-msg--' + kind : '');
    el.textContent = text;
    dom.toastLayer.appendChild(el);
    global.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 950);
  }

  /* ------------------------------------------------------------------------
     6. 화면 전환 & 저장 동기화
     ------------------------------------------------------------------------ */
  function openScreen(name) {
    state.screen = name;
    Object.keys(screens).forEach(function (k) {
      const el = screens[k];
      if (!el) return;
      const active = k === name;
      el.hidden = !active;
      el.classList.toggle('screen--active', active);
    });

    if (name !== 'play') {
      state.running = false;
      state.paused = false;
      dom.modalPause.hidden = true;
      Audio.stopSizzle();
    }

    if (name === 'title') renderTitle();
    if (name === 'shop') renderShop();
    if (name === 'records') renderRecords();
  }

  function saveTenDayProgress() {
    if (state.mode !== 'tenDay') return;
    store.savedTenDay = {
      day: state.day,
      wallet: state.wallet,
      totalSales: state.totalSales,
      totalServed: state.totalServed,
      runMaxCombo: state.runMaxCombo,
      upgrades: Object.assign({}, state.upgrades)
    };
    saveStore();
  }

  function clearTenDayProgress() {
    store.savedTenDay = null;
    saveStore();
  }

  function syncAudioUI() {
    const muted = Audio.getSettings().muted;
    const iconHref = muted ? '#ico-sound-off' : '#ico-sound-on';
    [dom.btnTitleMute, dom.btnPlayMute].forEach(function (btn) {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(muted));
      const use = btn.querySelector('use');
      if (use) use.setAttribute('href', iconHref);
    });
    dom.toggleSfx.setAttribute('aria-pressed', String(store.settings.sfx));
    dom.toggleSfxState.textContent = store.settings.sfx ? 'ON' : 'OFF';
    dom.toggleBgm.setAttribute('aria-pressed', String(store.settings.bgm));
    dom.toggleBgmState.textContent = store.settings.bgm ? 'ON' : 'OFF';
    dom.toggleVibe.setAttribute('aria-pressed', String(store.settings.vibe));
    dom.toggleVibeState.textContent = store.settings.vibe ? 'ON' : 'OFF';
  }

  /* ------------------------------------------------------------------------
     7. 타이틀 · 상점 · 기록 렌더링
     ------------------------------------------------------------------------ */
  function renderTitle() {
    dom.titleBest10day.textContent = fmtWon(store.best.tenDay);
    dom.titleBestEndless.textContent = fmtWon(store.best.endless);

    const is10 = state.selectedMode === 'tenDay';
    dom.mode10day.classList.toggle('mode-card--selected', is10);
    dom.mode10day.setAttribute('aria-checked', String(is10));
    dom.modeEndless.classList.toggle('mode-card--selected', !is10);
    dom.modeEndless.setAttribute('aria-checked', String(!is10));

    if (store.savedTenDay && store.savedTenDay.day >= 1 && store.savedTenDay.day <= MAX_TEN_DAYS) {
      dom.btnContinue.hidden = false;
      dom.continueInfo.textContent = store.savedTenDay.day + '일차 · ' + fmtWon(store.savedTenDay.wallet);
    } else {
      dom.btnContinue.hidden = true;
    }
    syncAudioUI();
  }

  function startNewRun(mode) {
    state.mode = mode;
    state.day = 1;
    state.wallet = 0;
    state.totalSales = 0;
    state.totalServed = 0;
    state.runMaxCombo = 0;
    state.hearts = 3;
    state.upgrades = { mold: 0, sweetpotato: 0, pizza: 0, heat: 0, tray: 0 };
    state.regularCount = {};
    state.selectedFilling = 'redbean';
    state.recordSavedThisRun = false;

    if (mode === 'tenDay') {
      saveTenDayProgress();
    }
    openScreen('shop');
  }

  function continueTenDayRun() {
    const sv = store.savedTenDay;
    if (!sv) {
      startNewRun('tenDay');
      return;
    }
    state.mode = 'tenDay';
    state.day = sv.day;
    state.wallet = sv.wallet;
    state.totalSales = sv.totalSales;
    state.totalServed = sv.totalServed;
    state.runMaxCombo = sv.runMaxCombo;
    state.hearts = 3;
    state.upgrades = Object.assign({ mold: 0, sweetpotato: 0, pizza: 0, heat: 0, tray: 0 }, sv.upgrades || {});
    state.regularCount = {};
    state.selectedFilling = 'redbean';
    state.recordSavedThisRun = false;
    openScreen('shop');
  }

  function renderShop() {
    dom.shopDayHeading.textContent = state.day + '일차 영업 준비';
    dom.shopGoalPreview.textContent = '오늘 목표 매출 ' + fmtWon(getDayGoal(state.day));
    dom.shopMoneyVal.textContent = fmtWon(state.wallet);
    dom.shopTip.textContent = state.day === 1
      ? '1일차 첫 장사! 기본 2×2 틀과 팥·슈크림으로 노점을 열어 보세요.'
      : '수익으로 틀을 확장하거나 고구마·피자 속을 해금하면 매출이 빠르게 오릅니다.';

    const buttons = dom.shopList.querySelectorAll('[data-buy]');
    buttons.forEach(function (btn) {
      const key = btn.getAttribute('data-buy');
      const cfg = UPGRADES[key];
      const lv = state.upgrades[key] || 0;
      if (!cfg) return;

      if (lv >= cfg.max) {
        btn.disabled = true;
        btn.classList.add('btn-buy--owned');
        btn.textContent = '완료';
      } else {
        const price = cfg.costs[lv];
        btn.classList.remove('btn-buy--owned');
        btn.disabled = state.wallet < price;
        btn.textContent = fmtWon(price);
      }
    });
  }

  function buyUpgrade(key) {
    const cfg = UPGRADES[key];
    if (!cfg) return;
    const lv = state.upgrades[key] || 0;
    if (lv >= cfg.max) return;
    const price = cfg.costs[lv];
    if (state.wallet < price) return;

    state.wallet -= price;
    state.upgrades[key] = lv + 1;
    Audio.playBuy();
    vibrate(20);
    saveTenDayProgress();
    renderShop();
  }

  function renderRecords() {
    const is10 = state.recordsTab === 'tenDay';
    dom.tabRec10day.classList.toggle('tab-btn--active', is10);
    dom.tabRec10day.setAttribute('aria-selected', String(is10));
    dom.tabRecEndless.classList.toggle('tab-btn--active', !is10);
    dom.tabRecEndless.setAttribute('aria-selected', String(!is10));

    const list = store.records[state.recordsTab] || [];
    dom.recordsList.innerHTML = '';

    if (list.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'records-empty';
      empty.textContent = '아직 저장된 영업 기록이 없습니다. 첫 영업을 마쳐 보세요!';
      dom.recordsList.appendChild(empty);
      return;
    }

    list.forEach(function (rec, idx) {
      const li = document.createElement('li');
      li.className = 'record-item';
      li.innerHTML =
        '<span class="record-item__rank num">' + (idx + 1) + '</span>' +
        '<div class="record-item__main">' +
          '<div class="record-item__name"></div>' +
          '<div class="record-item__meta num">' + rec.days + '일차 · 서빙 ' + rec.served + '명 · ' + rec.date + '</div>' +
        '</div>' +
        '<strong class="record-item__score num">' + fmtWon(rec.sales) + '</strong>';
      li.querySelector('.record-item__name').textContent = rec.nickname || '익명 사장님';
      dom.recordsList.appendChild(li);
    });
  }

  /* ------------------------------------------------------------------------
     8. 영업 시작 및 핵심 플레이 루프
     ------------------------------------------------------------------------ */
  function startDayPlay() {
    state.dayTimeLeft = getDayDuration(state.day);
    state.dayGoal = getDayGoal(state.day);
    state.daySales = 0;
    state.dayTips = 0;
    state.dayPerfect = 0;
    state.dayWasteCount = 0;
    state.dayWasteCost = 0;
    state.dayMaxCombo = 0;
    state.dayCleared = false;

    state.combo = 0;
    state.feverGauge = 0;
    state.feverLeft = 0;
    state.tray = [];
    state.customers = [];
    state.spawnTimer = 0.8;
    state.paused = false;
    state.running = true;

    const count = getMoldCount();
    state.molds = [];
    for (let i = 0; i < count; i++) {
      state.molds.push({
        state: 'empty',
        filling: null,
        progress: 0,
        side1Quality: 'good',
        flipped: false
      });
    }

    // 선택 속재료가 잠겨 있으면 팥으로 복귀
    if (getUnlockedFillings().indexOf(state.selectedFilling) === -1) {
      state.selectedFilling = 'redbean';
    }

    openScreen('play');
    screens.play.classList.remove('fever-active');
    buildMoldGrid();
    renderFillingBar();
    renderTray();
    spawnCustomer();
    renderCustomers();
    renderHud();
    Audio.startBgm();
  }

  function buildMoldGrid() {
    const count = state.molds.length;
    dom.moldGrid.className = 'mold-grid ' + (count === 6 ? 'mold-grid--3x2' : 'mold-grid--2x2');
    dom.moldGrid.innerHTML = '';

    for (let i = 0; i < count; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mold-slot mold-slot--empty';
      btn.setAttribute('data-mold-index', String(i));
      btn.setAttribute('data-testid', 'mold-slot-' + i);
      btn.setAttribute('aria-label', (i + 1) + '번 붕어빵 틀');
      btn.innerHTML =
        '<div class="mold-slot__top">' +
          '<span class="mold-slot__badge">빈 틀</span>' +
          '<span class="mold-slot__side"></span>' +
        '</div>' +
        '<div class="mold-slot__art">' +
          '<svg class="mold-fish" aria-hidden="true"><use href="#ico-bungeo"/></svg>' +
        '</div>' +
        '<div class="mold-slot__gauge">' +
          '<div class="mold-gauge__zone"></div>' +
          '<div class="mold-gauge__fill"></div>' +
        '</div>' +
        '<span class="mold-slot__label">탭해 반죽 붓기</span>';
      dom.moldGrid.appendChild(btn);
    }
    renderMolds();
  }

  function renderFillingBar() {
    const unlocked = getUnlockedFillings();
    const btns = dom.fillingBar.querySelectorAll('.filling-btn');
    btns.forEach(function (btn) {
      const id = btn.getAttribute('data-filling');
      const cfg = FILLINGS[id];
      const isOpen = unlocked.indexOf(id) !== -1;
      const isSel = state.selectedFilling === id;

      btn.disabled = !isOpen;
      btn.classList.toggle('filling-btn--locked', !isOpen);
      btn.classList.toggle('filling-btn--selected', isSel);
      btn.setAttribute('aria-checked', String(isSel));

      const priceEl = btn.querySelector('.filling-btn__price');
      if (priceEl && cfg) {
        priceEl.textContent = isOpen ? fmtWon(cfg.price) : '잠금';
      }
    });
  }

  function renderHud() {
    dom.hudDay.textContent = state.day + '일차';
    dom.hudTime.textContent = fmtTime(state.dayTimeLeft);
    dom.hudTime.classList.toggle('hud-time--low', state.dayTimeLeft <= 10);
    dom.hudSales.textContent = fmtWon(state.daySales);
    dom.hudGoal.textContent = fmtWon(state.dayGoal);

    const bonusPct = Math.min(100, state.combo * 5);
    dom.hudComboText.textContent = state.combo + '콤보 (+' + bonusPct + '%)';

    const feverPct = state.feverLeft > 0
      ? Math.round((state.feverLeft / FEVER_DURATION) * 100)
      : Math.min(100, Math.round(state.feverGauge));
    dom.feverFill.style.width = feverPct + '%';
    dom.feverLabel.textContent = state.feverLeft > 0 ? 'FEVER ×2!' : 'FEVER';
    screens.play.classList.toggle('fever-active', state.feverLeft > 0);

    dom.hudTrayVal.textContent = state.tray.length + '/' + getTrayCapacity();

    if (state.mode === 'endless') {
      dom.hudHearts.hidden = false;
      let html = '';
      for (let i = 0; i < 3; i++) {
        html += '<svg class="heart-ico' + (i >= state.hearts ? ' heart-ico--lost' : '') + '" aria-hidden="true"><use href="#ico-heart"/></svg>';
      }
      dom.hudHearts.innerHTML = html;
    } else {
      dom.hudHearts.hidden = true;
    }
  }

  function renderMolds() {
    const slots = dom.moldGrid.children;
    for (let i = 0; i < state.molds.length; i++) {
      const m = state.molds[i];
      const el = slots[i];
      if (!el) continue;

      const badge = el.querySelector('.mold-slot__badge');
      const side = el.querySelector('.mold-slot__side');
      const fish = el.querySelector('.mold-fish');
      const fill = el.querySelector('.mold-gauge__fill');
      const label = el.querySelector('.mold-slot__label');

      let cls = 'mold-slot';
      let fishColor = 'rgba(255,246,229,0.16)';
      let pct = 0;

      if (m.state === 'empty') {
        cls += ' mold-slot--empty';
        badge.textContent = '빈 틀';
        side.textContent = '';
        label.textContent = '탭: 반죽 붓기';
      } else if (m.state === 'batter') {
        cls += ' mold-slot--batter';
        fishColor = '#f6e7c1';
        badge.textContent = '반죽';
        side.textContent = '';
        label.textContent = '탭: ' + FILLINGS[state.selectedFilling].name + ' 넣기';
      } else if (m.state === 'burnt') {
        cls += ' mold-slot--burnt';
        fishColor = '#2b1e17';
        pct = 100;
        badge.textContent = FILLINGS[m.filling].name;
        side.textContent = '탐!';
        label.textContent = '탭: 폐기';
      } else {
        const isGolden = m.progress >= 0.70 && m.progress <= 0.90;
        const isPerfect = m.progress >= 0.82 && m.progress <= 0.88;
        if (m.flipped) cls += ' mold-slot--flipped';
        if (isPerfect) cls += ' mold-slot--perfect';
        else if (isGolden) cls += ' mold-slot--golden';

        pct = Math.min(100, Math.round(m.progress * 100));
        fishColor = m.progress < 0.70 ? '#f6e7c1' : (m.progress <= 0.90 ? '#e8a33d' : '#a85a16');
        badge.textContent = FILLINGS[m.filling].name;
        side.textContent = m.state === 'cooking1' ? '앞면' : '뒷면';

        if (isPerfect) {
          label.textContent = m.state === 'cooking1' ? '완벽! 뒤집기' : '완벽! 꺼내기';
        } else if (isGolden) {
          label.textContent = m.state === 'cooking1' ? '황금빛! 뒤집기' : '황금빛! 꺼내기';
        } else if (m.progress > 0.90) {
          label.textContent = '타기 직전!';
        } else {
          label.textContent = '굽는 중...';
        }
      }

      el.className = cls;
      fish.style.color = fishColor;
      fill.style.width = pct + '%';
    }
  }

  function renderTray() {
    dom.traySlots.innerHTML = '';
    if (state.tray.length === 0) {
      const span = document.createElement('span');
      span.className = 'tray-empty';
      span.textContent = '완성된 붕어빵이 여기에 보관됩니다.';
      dom.traySlots.appendChild(span);
      return;
    }

    const counts = {};
    state.tray.forEach(function (item) {
      counts[item.filling] = (counts[item.filling] || 0) + 1;
    });

    FILLING_ORDER.forEach(function (id) {
      if (!counts[id]) return;
      const cfg = FILLINGS[id];
      const chip = document.createElement('span');
      chip.className = 'tray-chip';
      chip.innerHTML =
        '<span class="tray-chip__dot" style="background:' + cfg.color + '"></span>' +
        '<span>' + cfg.name + ' ×' + counts[id] + '</span>';
      dom.traySlots.appendChild(chip);
    });
  }

  function canFulfillOrder(customer) {
    const counts = {};
    state.tray.forEach(function (item) {
      counts[item.filling] = (counts[item.filling] || 0) + 1;
    });
    return customer.orders.every(function (ord) {
      return (counts[ord.filling] || 0) >= ord.count;
    });
  }

  function buildAvatarSvg(persona) {
    return (
      '<svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">' +
        '<circle cx="18" cy="18" r="16" fill="' + persona.accent + '" opacity="0.22"/>' +
        '<path d="M8 31c1-6 5-9 10-9s9 3 10 9" fill="' + persona.accent + '"/>' +
        '<circle cx="18" cy="15" r="6.5" fill="#ffe1c4"/>' +
        '<path d="M11 13c1-4 4-6 7-6s6 2 7 6z" fill="' + persona.hat + '"/>' +
        '<circle cx="15.8" cy="15.2" r="1" fill="#2a1e18"/>' +
        '<circle cx="20.2" cy="15.2" r="1" fill="#2a1e18"/>' +
      '</svg>'
    );
  }

  function renderCustomers() {
    dom.customerList.innerHTML = '';
    state.customers.forEach(function (c) {
      const ready = canFulfillOrder(c);
      const ratio = Math.max(0, c.patienceLeft / c.patienceMax);
      const urgent = ratio <= 0.3;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'customer-card' +
        (ready ? ' customer-card--ready' : '') +
        (urgent ? ' customer-card--urgent' : '');
      btn.setAttribute('data-customer-id', String(c.id));
      btn.setAttribute('data-testid', 'customer-card-' + c.id);

      const orderHtml = c.orders.map(function (o) {
        const cfg = FILLINGS[o.filling];
        return '<span class="order-pill"><span class="tray-chip__dot" style="background:' + cfg.color + '"></span>' + cfg.name + ' ' + o.count + '개</span>';
      }).join('');

      btn.innerHTML =
        '<div class="customer-avatar">' + buildAvatarSvg(c.persona) + '</div>' +
        '<div class="customer-info">' +
          '<div class="customer-top">' +
            '<span class="customer-name">' + c.persona.name + (c.isRegular ? ' ★단골' : '') + '</span>' +
            '<span class="customer-serve-tag">' + (ready ? '탭해 서빙!' : '준비 중') + '</span>' +
          '</div>' +
          '<div class="customer-orders">' + orderHtml + '</div>' +
          '<div class="customer-patience"><div class="customer-patience__fill" style="width:' + Math.round(ratio * 100) + '%"></div></div>' +
        '</div>';

      dom.customerList.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------------
     9. 플레이 인터랙션 (틀 탭 · 손님 서빙 · 손님 생성)
     ------------------------------------------------------------------------ */
  function evaluateQuality(progress) {
    if (progress >= 0.82 && progress <= 0.88) return 'perfect';
    if (progress >= 0.70 && progress <= 0.90) return 'good';
    return 'under';
  }

  function tapMold(index) {
    if (!state.running || state.paused) return;
    const m = state.molds[index];
    if (!m) return;

    if (m.state === 'empty') {
      m.state = 'batter';
      m.filling = null;
      m.progress = 0;
      m.flipped = false;
      Audio.playBatter();
      vibrate(10);
    } else if (m.state === 'batter') {
      m.state = 'cooking1';
      m.filling = state.selectedFilling;
      m.progress = 0;
      m.flipped = false;
      Audio.playFilling();
      vibrate(12);
    } else if (m.state === 'cooking1') {
      const q = evaluateQuality(m.progress);
      m.side1Quality = q;
      m.state = 'cooking2';
      m.progress = 0;
      m.flipped = true;
      Audio.playFlip();
      vibrate(15);
      if (q === 'perfect') {
        Audio.playPerfect();
        showToast('완벽 뒤집기!', 'good');
      } else if (q === 'under') {
        showToast('조금 일찍 뒤집었어요', '');
      }
    } else if (m.state === 'cooking2') {
      if (state.tray.length >= getTrayCapacity()) {
        showToast('보온 트레이가 가득 찼어요!', 'bad');
        vibrate(25);
        return;
      }
      const q2 = evaluateQuality(m.progress);
      let finalQ = 'good';
      if (m.side1Quality === 'perfect' && q2 === 'perfect') finalQ = 'perfect';
      else if (m.side1Quality === 'under' || q2 === 'under') finalQ = 'under';

      state.tray.push({ filling: m.filling, quality: finalQ });
      m.state = 'empty';
      m.filling = null;
      m.progress = 0;
      m.flipped = false;

      Audio.playCollect();
      if (finalQ === 'perfect') {
        Audio.playPerfect();
        showToast('완벽 황금 붕어빵!', 'good');
      } else if (finalQ === 'under') {
        showToast('덜 익은 붕어빵 (-30%)', '');
      }
      vibrate(15);
      renderTray();
      renderCustomers();
    } else if (m.state === 'burnt') {
      const loss = m.filling ? FILLINGS[m.filling].cost : 150;
      state.dayWasteCount += 1;
      state.dayWasteCost += loss;
      state.wallet = Math.max(0, state.wallet - loss);
      state.combo = 0;
      m.state = 'empty';
      m.filling = null;
      m.progress = 0;
      m.flipped = false;
      Audio.playBurn();
      showToast('타서 폐기 (-' + fmtWon(loss) + ')', 'bad');
      vibrate(35);
    }

    renderMolds();
    renderHud();
  }

  function spawnCustomer() {
    const maxCustomers = state.day >= 5 ? 4 : 3;
    if (state.customers.length >= maxCustomers) return;

    const persona = CUSTOMER_TYPES[Math.floor(Math.random() * CUSTOMER_TYPES.length)];
    const unlocked = getUnlockedFillings();
    const flavor1 = unlocked[Math.floor(Math.random() * unlocked.length)];
    const count1 = Math.random() < Math.min(0.65, 0.25 + state.day * 0.05) ? 2 : 1;
    const orders = [{ filling: flavor1, count: count1 }];

    if (state.day >= 3 && unlocked.length >= 2 && Math.random() < 0.35) {
      const others = unlocked.filter(function (f) { return f !== flavor1; });
      orders.push({ filling: others[Math.floor(Math.random() * others.length)], count: 1 });
    }

    const patience = Math.max(6.0, persona.patience - (state.day - 1) * 0.25);
    const visits = state.regularCount[persona.id] || 0;

    state.customers.push({
      id: state.nextCustomerId++,
      persona: persona,
      orders: orders,
      patienceMax: patience,
      patienceLeft: patience,
      isRegular: visits >= 2
    });
  }

  function serveCustomer(customerId) {
    if (!state.running || state.paused) return;
    const idx = state.customers.findIndex(function (c) { return c.id === customerId; });
    if (idx === -1) return;
    const customer = state.customers[idx];

    if (!canFulfillOrder(customer)) {
      showToast('보온 트레이에 붕어빵이 부족해요!', '');
      Audio.playClick();
      return;
    }

    // 트레이에서 좋은 품질 우선으로 차감
    let baseEarned = 0;
    let allPerfectOrGood = true;
    let hasPerfect = false;

    customer.orders.forEach(function (ord) {
      const rank = { perfect: 3, good: 2, under: 1 };
      for (let k = 0; k < ord.count; k++) {
        let bestIdx = -1;
        let bestScore = -1;
        for (let t = 0; t < state.tray.length; t++) {
          if (state.tray[t].filling === ord.filling && rank[state.tray[t].quality] > bestScore) {
            bestScore = rank[state.tray[t].quality];
            bestIdx = t;
          }
        }
        if (bestIdx !== -1) {
          const item = state.tray.splice(bestIdx, 1)[0];
          const unitPrice = FILLINGS[item.filling].price;
          if (item.quality === 'under') {
            allPerfectOrGood = false;
            baseEarned += Math.round(unitPrice * 0.7);
          } else {
            if (item.quality === 'perfect') hasPerfect = true;
            baseEarned += unitPrice;
          }
        }
      }
    });

    if (allPerfectOrGood) {
      state.combo += 1;
      state.dayMaxCombo = Math.max(state.dayMaxCombo, state.combo);
      state.runMaxCombo = Math.max(state.runMaxCombo, state.combo);
      if (hasPerfect) state.dayPerfect += 1;
      state.feverGauge = Math.min(100, state.feverGauge + (hasPerfect ? 20 : 12));
    } else {
      state.combo = 0;
    }

    const comboMult = 1 + Math.min(1.0, state.combo * 0.05);
    const feverMult = state.feverLeft > 0 ? 2 : 1;
    const tip = customer.isRegular ? 300 : 0;
    const earned = Math.round(baseEarned * comboMult * feverMult) + tip;

    state.daySales += earned;
    state.totalSales += earned;
    state.wallet += earned;
    state.dayTips += tip;
    state.totalServed += 1;
    state.regularCount[customer.persona.id] = (state.regularCount[customer.persona.id] || 0) + 1;

    // 피버 발동 조건: 콤보 10 이상 또는 게이지 100%
    if (state.feverLeft <= 0 && (state.feverGauge >= 100 || (state.combo > 0 && state.combo % 10 === 0))) {
      state.feverLeft = FEVER_DURATION;
      state.feverGauge = 0;
      Audio.playFever();
      showToast('FEVER TIME! 매출 2배!', 'fever');
    } else {
      Audio.playServe();
      if (state.combo >= 2) Audio.playCombo(state.combo);
      showToast('+' + fmtWon(earned) + (tip ? ' (팁 포함)' : ''), 'good');
    }

    state.customers.splice(idx, 1);
    vibrate(18);
    renderTray();
    renderCustomers();
    renderHud();
  }

  /* ------------------------------------------------------------------------
     10. 프레임 업데이트 (tick) & 하루 마감 · 최종 결과
     ------------------------------------------------------------------------ */
  function tick(dt) {
    if (!state.running || state.paused) return;

    // 타이머
    state.dayTimeLeft -= dt;
    if (state.dayTimeLeft <= 0) {
      state.dayTimeLeft = 0;
      finishDay();
      return;
    }

    // 피버 타이머
    if (state.feverLeft > 0) {
      state.feverLeft = Math.max(0, state.feverLeft - dt);
    }

    // 틀 굽기 진행
    const cookTime = getCookTime();
    const burnAt = getBurnThreshold();
    const burnSlow = state.feverLeft > 0 ? 0.65 : 1.0;
    let cookingCount = 0;

    for (let i = 0; i < state.molds.length; i++) {
      const m = state.molds[i];
      if (m.state === 'cooking1' || m.state === 'cooking2') {
        cookingCount++;
        const speed = m.progress > 0.90 ? burnSlow : 1.0;
        m.progress += (dt / cookTime) * speed;
        if (m.progress >= burnAt) {
          m.state = 'burnt';
          m.progress = burnAt;
          Audio.playBurn();
          showToast((i + 1) + '번 틀이 탔어요!', 'bad');
        }
      }
    }
    Audio.setSizzle(cookingCount > 0 ? Math.min(1, cookingCount / state.molds.length) : 0);

    // 손님 생성
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnCustomer();
      state.spawnTimer = Math.max(2.6, 5.2 - state.day * 0.25);
    }

    // 손님 인내심 감소
    let customersChanged = false;
    for (let i = state.customers.length - 1; i >= 0; i--) {
      const c = state.customers[i];
      c.patienceLeft -= dt;
      if (c.patienceLeft <= 0) {
        state.customers.splice(i, 1);
        state.combo = 0;
        customersChanged = true;
        Audio.playMiss();
        showToast(c.persona.name + '이(가) 떠났어요', 'bad');
        if (state.mode === 'endless') {
          state.hearts = Math.max(0, state.hearts - 1);
          if (state.hearts <= 0) {
            finishRun(false);
            return;
          }
        }
      }
    }

    renderMolds();
    renderHud();
    if (customersChanged) {
      renderCustomers();
    } else {
      // 인내심 바만 경량 갱신
      state.customers.forEach(function (c) {
        const card = dom.customerList.querySelector('[data-customer-id="' + c.id + '"]');
        if (!card) return;
        const ratio = Math.max(0, c.patienceLeft / c.patienceMax);
        const fill = card.querySelector('.customer-patience__fill');
        if (fill) fill.style.width = Math.round(ratio * 100) + '%';
        card.classList.toggle('customer-card--urgent', ratio <= 0.3);
      });
    }
  }

  function finishDay() {
    state.running = false;
    Audio.stopSizzle();

    const cleared = state.daySales >= state.dayGoal;
    state.dayCleared = cleared;
    Audio.playDayEnd(cleared);

    // 무한 도전 목표 미달 시 하트 감소
    if (state.mode === 'endless' && !cleared) {
      state.hearts = Math.max(0, state.hearts - 1);
      if (state.hearts <= 0) {
        finishRun(false);
        return;
      }
    }

    // 10일 도전 마지막 날 달성 시 최종 완주
    if (state.mode === 'tenDay' && cleared && state.day >= MAX_TEN_DAYS) {
      finishRun(true);
      return;
    }

    dom.dayEndBadge.textContent = state.day + '일차 마감';
    dom.dayEndTitle.textContent = cleared ? '목표 매출 달성!' : '목표 매출 미달';
    dom.statDaySales.textContent = fmtWon(state.daySales) + ' / ' + fmtWon(state.dayGoal);
    dom.statDayPerfect.textContent = state.dayPerfect + '건';
    dom.statDayCombo.textContent = state.dayMaxCombo + '콤보';
    dom.statDayTips.textContent = fmtWon(state.dayTips);
    dom.statDayWaste.textContent = state.dayWasteCount + '개 (' + fmtWon(state.dayWasteCost) + ')';
    dom.statTotalWallet.textContent = fmtWon(state.wallet);

    if (cleared) {
      state.day += 1;
      saveTenDayProgress();
      dom.btnToShop.hidden = false;
      dom.btnDayRetry.hidden = true;
    } else if (state.mode === 'endless') {
      state.day += 1;
      dom.btnToShop.hidden = false;
      dom.btnDayRetry.hidden = true;
    } else {
      dom.btnToShop.hidden = true;
      dom.btnDayRetry.hidden = false;
    }

    openScreen('dayEnd');
  }

  function finishRun(completedTenDays) {
    state.running = false;
    Audio.stopSizzle();
    Audio.stopBgm();
    Audio.playDayEnd(completedTenDays);

    const modeKey = state.mode;
    const isNewBest = state.totalSales > (store.best[modeKey] || 0);
    if (isNewBest) {
      store.best[modeKey] = state.totalSales;
    }
    if (modeKey === 'tenDay') {
      clearTenDayProgress();
    } else {
      saveStore();
    }

    dom.finalBadge.textContent = modeKey === 'tenDay' ? '10일 도전' : '무한 도전';
    dom.finalTitle.textContent = completedTenDays ? '10일 창업 도전 완주!' : '노점 영업 종료';
    dom.finalNewRecord.hidden = !isNewBest;
    dom.finalTotalSales.textContent = fmtWon(state.totalSales);
    dom.finalDays.textContent = state.day + '일차';
    dom.finalServed.textContent = state.totalServed + '명';
    dom.finalMaxCombo.textContent = state.runMaxCombo + '콤보';

    dom.nicknameInput.value = store.nickname || '';
    dom.recordSavedMsg.textContent = '';
    dom.btnSaveRecord.disabled = false;
    state.recordSavedThisRun = false;

    openScreen('final');
  }

  function saveRunRecord(e) {
    e.preventDefault();
    if (state.recordSavedThisRun) return;
    const nick = (dom.nicknameInput.value || '').trim().slice(0, 10) || '서광사장님';
    store.nickname = nick;

    const now = new Date();
    const dateStr = now.getFullYear() + '-' +
      String(now.getMonth() + 1).padStart(2, '0') + '-' +
      String(now.getDate()).padStart(2, '0');

    const bucket = store.records[state.mode];
    bucket.push({
      nickname: nick,
      sales: state.totalSales,
      days: state.day,
      served: state.totalServed,
      maxCombo: state.runMaxCombo,
      date: dateStr
    });
    bucket.sort(function (a, b) { return b.sales - a.sales; });
    saveStore();

    state.recordSavedThisRun = true;
    dom.btnSaveRecord.disabled = true;
    dom.recordSavedMsg.textContent = '로컬 기록에 저장되었습니다!';
    Audio.playBuy();
  }

  /* ------------------------------------------------------------------------
     11. 메인 RAF 루프
     ------------------------------------------------------------------------ */
  let lastTs = 0;
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    tick(dt);
    global.requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------------
     12. 이벤트 바인딩
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // 타이틀
    dom.mode10day.addEventListener('click', function () {
      state.selectedMode = 'tenDay';
      Audio.playClick();
      renderTitle();
    });
    dom.modeEndless.addEventListener('click', function () {
      state.selectedMode = 'endless';
      Audio.playClick();
      renderTitle();
    });
    dom.btnStart.addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      startNewRun(state.selectedMode);
    });
    dom.btnContinue.addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      continueTenDayRun();
    });
    dom.btnTitleRecords.addEventListener('click', function () {
      Audio.playClick();
      openScreen('records');
    });

    // 음소거 토글
    [dom.btnTitleMute, dom.btnPlayMute].forEach(function (btn) {
      btn.addEventListener('click', function () {
        Audio.unlock();
        Audio.toggleMute();
        syncAudioUI();
      });
    });

    // 상점
    dom.btnShopTitle.addEventListener('click', function () {
      Audio.playClick();
      openScreen('title');
    });
    dom.shopList.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-buy]');
      if (btn) buyUpgrade(btn.getAttribute('data-buy'));
    });
    dom.btnOpenShop.addEventListener('click', function () {
      Audio.unlock();
      Audio.playClick();
      startDayPlay();
    });

    // 영업: 틀 탭
    dom.moldGrid.addEventListener('click', function (e) {
      const slot = e.target.closest('[data-mold-index]');
      if (slot) tapMold(Number(slot.getAttribute('data-mold-index')));
    });

    // 영업: 속재료 선택
    dom.fillingBar.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-filling]');
      if (!btn || btn.disabled) return;
      state.selectedFilling = btn.getAttribute('data-filling');
      Audio.playClick();
      renderFillingBar();
      renderMolds();
    });

    // 영업: 손님 카드 탭 → 자동 서빙
    dom.customerList.addEventListener('click', function (e) {
      const card = e.target.closest('[data-customer-id]');
      if (card) serveCustomer(Number(card.getAttribute('data-customer-id')));
    });

    // 일시정지 모달
    dom.btnPause.addEventListener('click', function () {
      state.paused = true;
      Audio.stopSizzle();
      dom.modalPause.hidden = false;
      syncAudioUI();
    });
    dom.btnResume.addEventListener('click', function () {
      state.paused = false;
      dom.modalPause.hidden = true;
      lastTs = 0;
    });
    dom.btnPauseTitle.addEventListener('click', function () {
      Audio.stopBgm();
      openScreen('title');
    });
    dom.toggleSfx.addEventListener('click', function () {
      store.settings.sfx = !store.settings.sfx;
      Audio.setSfxEnabled(store.settings.sfx);
      saveStore();
      syncAudioUI();
    });
    dom.toggleBgm.addEventListener('click', function () {
      store.settings.bgm = !store.settings.bgm;
      Audio.setBgmEnabled(store.settings.bgm);
      saveStore();
      syncAudioUI();
    });
    dom.toggleVibe.addEventListener('click', function () {
      store.settings.vibe = !store.settings.vibe;
      saveStore();
      syncAudioUI();
    });

    // 하루 마감
    dom.btnToShop.addEventListener('click', function () {
      Audio.playClick();
      openScreen('shop');
    });
    dom.btnDayRetry.addEventListener('click', function () {
      Audio.playClick();
      startDayPlay();
    });
    dom.btnDayTitle.addEventListener('click', function () {
      Audio.stopBgm();
      openScreen('title');
    });

    // 최종 결과
    dom.recordForm.addEventListener('submit', saveRunRecord);
    dom.btnFinalRestart.addEventListener('click', function () {
      Audio.playClick();
      startNewRun(state.mode);
    });
    dom.btnFinalRecords.addEventListener('click', function () {
      state.recordsTab = state.mode;
      openScreen('records');
    });

    // 로컬 기록
    dom.btnRecordsBack.addEventListener('click', function () {
      Audio.playClick();
      openScreen('title');
    });
    dom.tabRec10day.addEventListener('click', function () {
      state.recordsTab = 'tenDay';
      renderRecords();
    });
    dom.tabRecEndless.addEventListener('click', function () {
      state.recordsTab = 'endless';
      renderRecords();
    });

    // 키보드 ESC 일시정지 & 백그라운드 자동 일시정지
    global.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.screen === 'play') {
        state.paused = !state.paused;
        dom.modalPause.hidden = !state.paused;
        if (state.paused) Audio.stopSizzle();
      }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state.screen === 'play' && state.running && !state.paused) {
        state.paused = true;
        dom.modalPause.hidden = false;
        Audio.stopSizzle();
      }
    });
  }

  /* ------------------------------------------------------------------------
     13. 초기화 및 테스트 훅 (window.BUNGEO_APP)
     ------------------------------------------------------------------------ */
  function init() {
    Audio.setSfxEnabled(store.settings.sfx);
    Audio.setBgmEnabled(store.settings.bgm);
    bindEvents();
    openScreen('title');
    global.requestAnimationFrame(frame);
  }

  global.BUNGEO_APP = {
    getState: function () {
      return {
        screen: state.screen,
        mode: state.mode,
        day: state.day,
        wallet: state.wallet,
        daySales: state.daySales,
        dayGoal: state.dayGoal,
        dayTimeLeft: state.dayTimeLeft,
        totalSales: state.totalSales,
        hearts: state.hearts,
        combo: state.combo,
        feverLeft: state.feverLeft,
        selectedFilling: state.selectedFilling,
        upgrades: Object.assign({}, state.upgrades),
        molds: state.molds.map(function (m) { return Object.assign({}, m); }),
        tray: state.tray.slice(),
        customers: state.customers.map(function (c) { return Object.assign({}, c); })
      };
    },
    tick: tick,
    openScreen: openScreen,
    tapMold: tapMold,
    serveCustomer: serveCustomer,
    finishDayNow: finishDay
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);