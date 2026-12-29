/* DJ서광비트Gem — js/game.js
 * 상태기계 · 화면 · 입력 · 판정 · FEVER · 캔버스 렌더 · 결과 · 설정 · 커스텀 곡(Suno)
 * 전역: window.GEM_APP
 */
(function () {
  'use strict';

  var CHARTS = window.GEM_CHARTS, AUDIO = window.GEM_AUDIO, ALBUM = window.GEM_ALBUM, SYNC = window.GEM_SYNC;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var STORAGE_KEY = 'dj_seogwang_gem_preview_v1';
  /* 검증용 훅(GEM_APP.debug·_internal)은 주소에 ?debug=1이 있거나 테스트가 window.GEM_DEBUG=true를
   * 먼저 넣었을 때만 만듭니다. 디버그 훅을 한 번이라도 쓴 판은 기록으로 저장하지 않습니다. */
  var DEBUG_ON = (function () {
    try { return window.GEM_DEBUG === true || /(?:^|[?&])debug=1(?:&|$)/.test((window.location && window.location.search) || ''); }
    catch (e) { return false; }
  })();
  var LANE_COLORS = ['#ff4f7b', '#ffb23e', '#ffe66d', '#6df2a5', '#47c7ff', '#b36bff'];
  var MODE_KEYS = {
    '4B': ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
    '5B': ['KeyD', 'KeyF', 'KeyG', 'KeyJ', 'KeyK'],
    '6B': ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL']
  };
  var MODE_LABELS = {
    '4B': ['D', 'F', 'J', 'K'],
    '5B': ['D', 'F', 'G', 'J', 'K'],
    '6B': ['S', 'D', 'F', 'J', 'K', 'L']
  };
  var JUDGE_VALUES = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 1];
  var JUDGE_THRESH = [0.0416, 0.055, 0.068, 0.081, 0.094, 0.108, 0.122, 0.136, 0.152, 0.170, 0.190];
  var CODE_TO_MODE = {}; // e.code -> 'lane:0' etc
  Object.keys(MODE_KEYS).forEach(function (m) {
    CODE_TO_MODE[m] = {};
    MODE_KEYS[m].forEach(function (code, i) { CODE_TO_MODE[m][code] = i; });
  });

  /* ---------------- 상태 ---------------- */
  var paceLevel = 0, pace = window.GEM_PACE ? window.GEM_PACE.create() : null; /* 장식의 속도 조절(js/pace.js) */
  var bga = null, show = null; /* show: FEVER·하이라이트 무대 쇼(js/showtime.js) */
  var settings = {
    bgaOn: true, lyricsOn: true, showOn: true,
    speed: 4.0, offsetMs: 0, gearOpacity: 25, gearClear: false, bgBrightness: 0.85,
    volume: 0.8, keySfx: true, sfx: true, showFastSlow: true, showSideAlarm: true, haptic: false,
    muted: false, easySide: true, reduceMotion: false, previewOn: true, hitShape: 'gem', keySwitch: 'drum'
  };
  var headphoneSync = SYNC ? SYNC.createSession() : null;
  var syncMeter = SYNC ? SYNC.createMeter() : null, syncBeats = null, syncRequest = 0, sinkContext = null;
  var best = {};          // key -> {score, rate, rank, maxCombo, breaks, fc, pp, playCount, maxFever}
  var customSongs = [];   // 세션 내 커스텀 곡 (오디오 버퍼 포함)
  var screenName = 'title';
  var lobby = { songId: (CHARTS.SONGS[0] || {}).id || 'first-greeting-b', mode: '4B', diff: 'NORMAL' };
  var paused = false;
  var customDraft = { buffer: null, title: '', artist: 'Suno AI', bpm: 0, durationSec: 0, charts: null, songMeta: null, jsonCharts: null, fileName: '' };
  var customAudioRequest = 0, customJsonRequest = 0, customChartRequest = 0;

  var play = null; // 게임 진행 상태
  var pointerKeys = {}; // pointerId -> key string
  var pointerCounts = {}; // key -> count
  var pressCounts = {};   // key -> count (keyboard + pointer)

  /* 저장 보호: 학생 기록은 계속 쌓이기만 합니다.
   * - 읽기에 실패하면 원문을 dj_seogwang_gem_v1_backup_<시각>에 먼저 복사하고, 복사가 확인된 뒤에만 덮어씁니다.
   * - 복사에 실패하면 이 세션에서는 저장하지 않습니다(원문 보존).
   * - 저장할 때 모르는 최상위 필드·설정 필드는 그대로 둡니다. */
  var storeOriginal = null;   // 마지막으로 읽은(파싱된) 원본 객체
  var saveBlocked = false;    // true면 이 세션은 저장하지 않음
  var storeNotice = '';       // init 후 한 번 보여 줄 안내
  var backedUpRaw = null;     // 이미 백업한 원문(같은 원문을 두 번 백업하지 않음)
  function backupRawStore(raw) {
    if (backedUpRaw !== null && raw === backedUpRaw) return true;
    var key = STORAGE_KEY + '_backup_' + Date.now();
    try {
      for (var n = 2; localStorage.getItem(key) !== null; n++) key = STORAGE_KEY + '_backup_' + Date.now() + '_' + n; /* 기존 백업은 덮어쓰지 않음 */
      localStorage.setItem(key, raw);
      if (localStorage.getItem(key) !== raw) throw new Error('backup mismatch');
      backedUpRaw = raw;
      return key;
    } catch (e) { return null; }
  }
  function loadStore() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return; /* 저장소를 쓸 수 없으면 기본값으로 동작 */ }
    if (!raw) return;
    var data = null;
    try { data = JSON.parse(raw); } catch (e) { data = null; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      if (backupRawStore(raw)) storeNotice = '저장 기록을 읽지 못해 원본을 따로 백업해 두었어요.';
      else { saveBlocked = true; storeNotice = '저장 기록을 읽지 못해 이번에는 기록을 저장하지 않아요.'; }
      return;
    }
    storeOriginal = data;
    if (data.settings && typeof data.settings === 'object') Object.keys(settings).forEach(function (k) { if (typeof data.settings[k] === typeof settings[k]) settings[k] = data.settings[k]; });
    if (data.best && typeof data.best === 'object' && !Array.isArray(data.best)) best = data.best;
    clearOldGear(data);
  }
  /* 2026-12-29: 노트 판을 투명하게 바꾸며 기본 진하기도 60에서 25로 낮췄다. 예전 기본값이 그대로 저장된 기기만 한 번 새 기본값으로 옮기고, 직접 고른 값은 둔다 */
  function clearOldGear(data) {
    var old = data.settings && typeof data.settings === 'object' ? data.settings : {};
    if (old.gearClear !== true && old.gearOpacity === 60) settings.gearOpacity = 25;
    settings.gearClear = true;
  }
  /* 같은 채보 기록이 두 벌이면(다른 탭) 항목마다 높은 쪽을 남깁니다. 어느 쪽 기록도 낮아지지 않습니다. */
  function mergeBest(mine, theirs) {
    var a = cleanBest(mine), b = cleanBest(theirs);
    if (!b) return mine;
    if (!a) return theirs;
    var out = Object.assign({}, theirs, mine);
    ['score', 'maxCombo', 'maxFever', 'playCount'].forEach(function (f) { if (b[f] > a[f]) out[f] = b[f]; });
    ['fc', 'pp'].forEach(function (f) { if (theirs[f]) out[f] = theirs[f]; });
    if (b.rate > a.rate) { out.rate = theirs.rate; out.rank = b.rank; }
    return out; /* 더 높은 값이 없으면 저장된 모양 그대로 */
  }
  function mergeStoredBest(stored) {
    Object.keys(stored).forEach(function (k) { best[k] = (k in best) ? mergeBest(best[k], stored[k]) : stored[k]; });
  }
  /* 다른 탭이 그 사이 저장한 기록을 가져옵니다(결과 비교 직전에 사용). */
  function pullStoredBest() {
    try {
      var data = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (data && data.best && typeof data.best === 'object' && !Array.isArray(data.best)) mergeStoredBest(data.best);
    } catch (e) { /* 읽지 못하면 지금 가진 기록으로 비교 */ }
  }
  function saveStore() {
    if (saveBlocked) return false;
    try {
      /* 저장 직전에 다시 읽어, 그 사이 다른 탭·새 버전이 쓴 필드와 베스트 항목도 남깁니다. */
      var orig = storeOriginal || {};
      var nowRaw = localStorage.getItem(STORAGE_KEY);
      if (nowRaw) {
        var nowData = null;
        try { nowData = JSON.parse(nowRaw); } catch (e) { nowData = null; }
        if (nowData && typeof nowData === 'object' && !Array.isArray(nowData)) orig = nowData;
        else if (!backupRawStore(nowRaw)) return false;
      }
      var origSettings = (orig.settings && typeof orig.settings === 'object') ? orig.settings : {};
      var origBest = (orig.best && typeof orig.best === 'object' && !Array.isArray(orig.best)) ? orig.best : {};
      mergeStoredBest(origBest);
      var out = Object.assign({}, orig, {
        settings: Object.assign({}, origSettings, settings),
        best: best,
        v: (typeof orig.v === 'number' && orig.v > 1) ? orig.v : 1
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
      storeOriginal = out;
      return true;
    } catch (e) { return false; }
  }
  function toast(msg, ms) {
    var el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, ms || 2200);
  }
  function fmtTime(sec) {
    sec = Math.max(0, sec || 0);
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fmtScore(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  /* HUD용 누적 점수: 지금까지 받은 판정값 합 ÷ 전체 판정 수 × 10,000. 0에서 올라가 마지막에
   * 결과 SCORE(finishSong: round(sum/total×10000))와 정확히 같아집니다. 최종 계산은 바꾸지 않음. */
  function runningScore(sum, totalJudge) {
    if (!(totalJudge > 0)) return 0;
    var rate = Math.max(0, Math.min(100, sum / totalJudge));
    return Math.round(rate * 10000);
  }

  /* ---------------- 화면 전환 ---------------- */
  function showScreen(name) {
    if (screenName !== name) { packagedLoadToken++; previewDuringLoad=false; loadingSongId=null; }
    if (ALBUM && name !== 'lobby') ALBUM.preview.stop();
    if (SYNC && name !== 'lobby') closeSyncCalibration(false);
    if (bga && name !== 'play') bga.stop();
    if (show && name !== 'play') show.stop();
    if (name !== 'play') clearFeverVisual();
    screenName = name;
    ['title', 'lobby', 'play', 'result'].forEach(function (n) {
      var el = $('#screen-' + n);
      if (!el) return;
      var on = (n === name);
      el.hidden = !on;
      el.classList.toggle('is-active', on);
    });
    document.body.dataset.screen = name;
    if (name === 'lobby') { renderLobby(); refreshPreview(); }
    if (name === 'title') { /* 타이틀 */ }
  }

  /* ======================================================================
   * 배경 BGA 캔버스
   * ==================================================================== */
  var bgCanvas = null, bgCtx = null, bgParticles = [], bgW = 0, bgH = 0, bgLast = 0;
  var bgHue = 270, bgPulseHue = 310;
  /* 움직임 줄이기: 기기 설정(prefers-reduced-motion) 또는 게임 설정(reduceMotion)이 켜져 있으면
   * 배경 광선 회전·보석 파티클·박자 맥동을 멈추고, CSS 애니메이션도 body.reduce-motion으로 줄입니다. */
  var reduceMotionMQ = null;
  function motionReduced() { return !!settings.reduceMotion || !!(reduceMotionMQ && reduceMotionMQ.matches); }
  function applyMotionClass() {
    if (bga) bga.configure(settings, motionReduced());
    if (show) show.configure({ on: settings.showOn, reduced: motionReduced() });
    if (document.body && document.body.classList) document.body.classList.toggle('reduce-motion', motionReduced());
  }
  function initBg() {
    try { reduceMotionMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { reduceMotionMQ = null; }
    if (reduceMotionMQ) {
      if (reduceMotionMQ.addEventListener) reduceMotionMQ.addEventListener('change', applyMotionClass);
      else if (reduceMotionMQ.addListener) reduceMotionMQ.addListener(applyMotionClass);
    }
    bgCanvas = $('#bg-canvas'); if (!bgCanvas) return;
    bgCtx = bgCanvas.getContext('2d');
    resizeBg();
    bgParticles = [];
    var rnd = Math.random;
    for (var i = 0; i < 26; i++) bgParticles.push(makeBgParticle(rnd));
    window.addEventListener('resize', resizeBg);
    requestAnimationFrame(bgLoop);
  }
  function makeBgParticle(rnd) {
    var cols = ['#38e8ff', '#ff4fd8', '#ffd166', '#b36bff', '#6df2a5'];
    return {
      x: rnd(), y: rnd(), size: 6 + rnd() * 16, speed: 0.012 + rnd() * 0.03,
      rot: rnd() * Math.PI, vr: (rnd() - 0.5) * 0.8, col: cols[Math.floor(rnd() * cols.length)], alpha: 0.16 + rnd() * 0.3
    };
  }
  function resizeBg() {
    if (bga) bga.resize();
    if (show) show.resize();
    if (!bgCanvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    bgW = window.innerWidth; bgH = window.innerHeight;
    bgCanvas.width = Math.round(bgW * dpr); bgCanvas.height = Math.round(bgH * dpr);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function bgLoop(ts) {
    requestAnimationFrame(bgLoop);
    if (!bgCtx || document.hidden) return;
    /* 장식은 번갈아 그리고, 기기가 느리면 단계를 낮춘다. 노트(mainLoop)는 늘 매 프레임 그대로다 */
    var turn = null;
    if (pace && play && play.playing && !paused) {
      turn = pace.frame(ts);
      if (paceLevel !== pace.level()) { paceLevel = pace.level(); document.body.classList.toggle('light-fx', paceLevel > 0); if (show) show.setLevel(paceLevel); if (bga) bga.setLevel(paceLevel); }
    } else if (pace) pace.rest();
    if (show && (!turn || turn.show)) show.tick(ts / 1000);
    if (bga && bga.tick(turn)) {
      if (bgCanvas.style.visibility !== 'hidden') bgCanvas.style.visibility = 'hidden';
      return;
    }
    if (bgCanvas.style.visibility === 'hidden') bgCanvas.style.visibility = '';
    var dt = Math.min(0.05, (ts - bgLast) / 1000 || 0.016); bgLast = ts;
    var t = ts / 1000;
    var bright = settings.bgBrightness;
    var feverLv = (play && play.playing) ? play.feverLevel : 1;
    var still = motionReduced();
    var pulse = 0;
    if (play && play.playing && !still) {
      var beatHz = (play.song ? play.song.bpm : 120) / 60;
      pulse = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2 * beatHz), 3) * (0.3 + (feverLv - 1) * 0.22);
    }
    var g = bgCtx.createRadialGradient(bgW * 0.5, bgH * 0.08, 10, bgW * 0.5, bgH * 0.3, Math.max(bgW, bgH) * 0.9);
    g.addColorStop(0, 'rgba(56,30,110,' + (0.85 * bright + pulse * 0.1).toFixed(3) + ')');
    g.addColorStop(0.45, 'rgba(16,9,38,' + (0.9 * bright).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(5,3,14,' + (0.98 * bright).toFixed(3) + ')');
    bgCtx.fillStyle = '#05030e'; bgCtx.fillRect(0, 0, bgW, bgH);
    bgCtx.fillStyle = g; bgCtx.fillRect(0, 0, bgW, bgH);
    /* 중앙 광선 */
    bgCtx.save();
    bgCtx.globalAlpha = (0.10 + pulse * 0.18) * bright;
    bgCtx.translate(bgW * 0.5, bgH * 0.62);
    bgCtx.rotate(still ? 0 : t * 0.12);
    for (var r = 0; r < 6; r++) {
      bgCtx.rotate(Math.PI / 3);
      var rg = bgCtx.createLinearGradient(0, 0, 0, -Math.max(bgW, bgH) * 0.6);
      rg.addColorStop(0, 'rgba(120,90,255,0.8)'); rg.addColorStop(1, 'rgba(120,90,255,0)');
      bgCtx.fillStyle = rg;
      bgCtx.beginPath(); bgCtx.moveTo(-10, 0); bgCtx.lineTo(10, 0); bgCtx.lineTo(40, -Math.max(bgW, bgH) * 0.6); bgCtx.lineTo(-40, -Math.max(bgW, bgH) * 0.6); bgCtx.closePath(); bgCtx.fill();
    }
    bgCtx.restore();
    /* 보석 파티클 */
    var count = Math.min(bgParticles.length, feverLv >= 4 ? bgParticles.length : 20);
    for (var i = 0; i < count; i++) {
      var p = bgParticles[i];
      if (!still) {
        p.y -= p.speed * dt * (1 + (feverLv - 1) * 0.3);
        if (p.y < -0.06) { p.y = 1.06; p.x = Math.random(); }
        p.rot += p.vr * dt;
      }
      var px = p.x * bgW, py = p.y * bgH, s = p.size;
      bgCtx.save();
      bgCtx.translate(px, py); bgCtx.rotate(p.rot);
      bgCtx.globalAlpha = p.alpha * (0.5 + bright * 0.5);
      bgCtx.fillStyle = p.col;
      bgCtx.beginPath(); bgCtx.moveTo(0, -s); bgCtx.lineTo(s * 0.62, 0); bgCtx.lineTo(0, s); bgCtx.lineTo(-s * 0.62, 0); bgCtx.closePath(); bgCtx.fill();
      bgCtx.restore();
    }
  }

  /* ======================================================================
   * 로비 렌더링
   * ==================================================================== */
  function allSongs() { return CHARTS.SONGS.concat(customSongs); }
  function findSong(id) {
    var arr = allSongs();
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }
  function legacyBestKey(songId, mode, diff) { return songId + '|' + mode + '|' + diff; }
  function bestKey(songId, mode, diff) {
    var key = legacyBestKey(songId, mode, diff);
    var song = findSong(songId), chart = song && CHARTS.getChart(song, mode, diff);
    if (chart && chart.notes.some(function (n) { return !!n.side; })) key += '|pair1';
    return song && song.chartRev > 1 ? key + '|c' + song.chartRev : key; /* 채보를 새로 만든 곡은 기록도 새 칸에 */
  }
  function finiteOr(v, d) { var n = Number(v); return (v !== null && v !== '' && isFinite(n)) ? n : d; }
  /* 저장된 베스트 한 항목을 화면용으로 정리. rate가 숫자가 아니면 기록 없음(null). 원본은 바꾸지 않음. */
  function cleanBest(e) {
    if (!e || typeof e !== 'object') return null;
    var rate = finiteOr(e.rate, NaN);
    if (!isFinite(rate)) return null;
    rate = Math.max(0, Math.min(100, rate));
    var out = Object.assign({}, e);
    out.rate = rate;
    out.score = finiteOr(e.score, Math.round(rate * 10000));
    out.rank = (e.rank === 'S' || e.rank === 'A' || e.rank === 'B' || e.rank === 'C') ? e.rank : rankForRate(rate);
    out.playCount = Math.max(0, Math.floor(finiteOr(e.playCount, 0)));
    out.maxCombo = finiteOr(e.maxCombo, 0);
    out.maxFever = finiteOr(e.maxFever, 1);
    return out;
  }
  function rankForRate(rate) { return rate >= 97 ? 'S' : rate >= 90 ? 'A' : rate >= 80 ? 'B' : 'C'; }
  function getBest(songId, mode, diff) {
    var key = bestKey(songId, mode, diff), oldKey = legacyBestKey(songId, mode, diff);
    /* 표시 전용: 옛 키(|pair1 없음)와 새 키 중 높은 기록을 보여 주고, 플레이 횟수는 합쳐서 보여 줍니다.
     * 저장 데이터는 합치거나 다시 계산하지 않습니다. */
    var cur = cleanBest(best[key]);
    var old = null, plays = cur ? cur.playCount : 0;
    var olds = key.indexOf('|c') > 0 ? [oldKey, oldKey + '|pair1'] : [oldKey], revSong = findSong(songId);
    for (var rev = 2; revSong && rev < revSong.chartRev; rev++) olds.push(oldKey + '|c' + rev, oldKey + '|pair1|c' + rev);
    olds.forEach(function (k) {
      var o = k !== key ? cleanBest(best[k]) : null; if (!o) return;
      plays += o.playCount;
      if (!old || o.rate > old.rate || (o.rate === old.rate && o.score > old.score)) old = o;
    });
    if (!old) return cur;
    var useOld = !cur || old.rate > cur.rate || (old.rate === cur.rate && old.score > cur.score);
    var shown = useOld ? Object.assign(old, { previousRules: true }) : cur;
    shown.playCount = plays;
    return shown;
  }

  // 카드에는 모든 지원 모드·난이도를 통틀어 최고 기록을 표시한다.
  // 선택한 차트의 상세 기록과 원본 저장 데이터는 그대로 보존한다.
  function getSongBest(song) {
    var shown = null;
    (song.charts || []).forEach(function (chart) {
      var record = getBest(song.id, chart.mode, chart.difficulty);
      if (!record) return;
      if (!shown || record.rate > shown.rate || (record.rate === shown.rate && record.score > shown.score)) {
        shown = Object.assign({}, record, { mode: chart.mode, difficulty: chart.difficulty });
      }
    });
    return shown;
  }

  function renderLobby() {
    renderSongList();
    syncLobbySelection();
    renderDetail();
  }
  function renderSongList() {
    var wrap = $('#song-list'); if (!wrap) return;
    var section = wrap.parentElement, oldTop = section ? section.scrollTop : 0;
    wrap.innerHTML = '';
    var songs = allSongs();
    songs.forEach(function (song) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'song-card' + (song.id === lobby.songId ? ' is-active' : '');
      btn.setAttribute('data-testid', 'song-card-' + song.id);
      btn.setAttribute('data-song-id', song.id);
      btn.setAttribute('role', 'option'); btn.setAttribute('aria-selected', song.id === lobby.songId ? 'true' : 'false');
      btn.style.setProperty('--card-hue', song.hue || '#b36bff');
      /* 카드 베스트는 곡 전체, 세부 기록은 선택한 모드·난이도 기준. */
      var b = getSongBest(song);
      var modes = {};
      (song.charts || []).forEach(function (c) { modes[c.mode] = true; });
      var modeTxt = Object.keys(modes).join('·');
      btn.innerHTML =
        '<span class="sc-gem" aria-hidden="true">◆</span>' +
        '<span class="sc-info"><span class="sc-title">' + escapeHtml(song.title) + (song.custom ? ' <span class="sc-custom-tag">SUNO</span>' : '') + '</span>' +
        '<span class="sc-sub">' + escapeHtml(song.artist || '') + ' · ' + song.bpm + ' BPM · ' + modeTxt + '</span></span>' +
        '<span class="sc-best"' + (b ? ' title="곡 최고 기록 · ' + escapeHtml(b.mode + ' ' + b.difficulty) + '"' : '') + '>' + (b ? '<span class="rank">' + b.rank + '</span> ' + escapeHtml(b.mode) + '<br>' + b.rate.toFixed(2) + '%' + (b.previousRules ? ' · 이전 채보' : '') : '<span class="first">첫 도전!</span><br>기록을 남겨 보세요') + '</span>';
      if (ALBUM) ALBUM.coverElement(btn.querySelector('.sc-gem'), song);
      btn.addEventListener('click', function () { selectAlbumSong(song.id, true); });
      wrap.appendChild(btn);
    });
    if (section) section.scrollTop = oldTop;
  }
  function selectAlbumSong(id, fromClick) {
    if (screenName !== 'lobby' || !findSong(id)) return;
    if (lobby.songId !== id) {
      packagedLoadToken++; previewDuringLoad=false; loadingSongId=null; lobby.songId = id; syncLobbySelection();
      $$('.song-card').forEach(function(el){ var active=el.getAttribute('data-song-id')===id; el.classList.toggle('is-active',active);el.setAttribute('aria-selected',active?'true':'false'); });
      renderDetail();
      if (fromClick) AUDIO.playSfx('ui');
    }
    refreshPreview();
  }
  function refreshPreview() {
    if (!ALBUM) return;
    var btn = $('#btn-preview'); if (btn) { btn.setAttribute('aria-pressed',settings.previewOn?'true':'false');btn.textContent=settings.previewOn?'♫ 미리듣기 ON':'♫ 미리듣기 OFF'; }
    if (screenName !== 'lobby' || previewDuringLoad || document.hidden || !$('#settings-modal').hidden || !$('#custom-modal').hidden || (SYNC && !$('#sync-cal-modal').hidden)) { ALBUM.preview.stop(); return; }
    ALBUM.preview.start(findSong(lobby.songId), {enabled:settings.previewOn, muted:settings.muted, volume:settings.volume});
    ALBUM.preview.setVolume(settings.volume);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }
  function chartsFor(song, mode) {
    return (song.charts || []).filter(function (c) { return c.mode === mode; });
  }
  function syncLobbySelection() {
    var song = findSong(lobby.songId);
    if (!song) song = allSongs()[0];
    if (!song) { toast('곡 목록을 불러오지 못했어요. 새로고침해 주세요.', 4000); return; } /* 곡 파일이 하나도 안 온 경우 */
    lobby.songId = song.id;
    var modes = ['4B', '5B', '6B'].filter(function (m) { return chartsFor(song, m).length > 0; });
    if (modes.indexOf(lobby.mode) === -1) lobby.mode = modes[0] || '4B';
    var diffs = chartsFor(song, lobby.mode).map(function (c) { return c.difficulty; });
    if (diffs.indexOf(lobby.diff) === -1) lobby.diff = diffs[0] || 'NORMAL';
  }
  function renderDetail() {
    var song = findSong(lobby.songId); if (!song) return;
    var chart = CHARTS.getChart(song, lobby.mode, lobby.diff);
    $('#detail-title').textContent = song.title;
    $('#detail-artist').textContent = song.artist || '';
    $('#detail-bpm').textContent = song.bpm;
    $('#detail-duration').textContent = fmtTime(song.durationSec);
    $('#detail-level').textContent = chart ? chart.level : '-';
    $('#detail-gem').style.setProperty('--detail-hue', song.hue || '#b36bff');
    if (ALBUM) ALBUM.coverElement($('#detail-gem'), song);
    $('#detail-custom-badge').hidden = !song.custom;
    var b = getBest(song.id, lobby.mode, lobby.diff);
    $('#detail-best-rank').textContent = b ? b.rank : '-';
    $('#detail-best-rate').textContent = b ? b.rate.toFixed(2) + '%' : '기록 없음';
    $('#detail-best-score').textContent = b ? fmtScore(b.score) : '-';
    var playsEl = $('#detail-best-plays'); if (playsEl) playsEl.textContent = b && b.playCount ? b.playCount + '회 플레이' : '';
    var prevEl = $('#detail-best-prev'); if (prevEl) prevEl.hidden = !(b && b.previousRules);
    /* 모드 버튼 */
    $$('.mode-tab').forEach(function (el) {
      var m = el.getAttribute('data-mode');
      var has = chartsFor(song, m).length > 0;
      el.disabled = !has;
      el.classList.toggle('is-active', m === lobby.mode);
      el.setAttribute('aria-selected', m === lobby.mode ? 'true' : 'false');
      el.style.opacity = has ? '' : '';
    });
    /* 난이도 버튼 */
    $$('.diff-tab').forEach(function (el) {
      var d = el.getAttribute('data-diff');
      var c = CHARTS.getChart(song, lobby.mode, d);
      el.disabled = !c;
      el.classList.toggle('is-active', d === lobby.diff);
      el.setAttribute('aria-selected', d === lobby.diff ? 'true' : 'false');
      var lv = $('#diff-lv-' + d); if (lv) lv.textContent = c ? ('Lv.' + c.level) : '-';
    });
    $('#btn-play').disabled = !chart;
    syncQuickControls();
  }
  function syncQuickControls() {
    setRange('#quick-speed', '#quick-speed-val', settings.speed, function (v) { return Number(v).toFixed(1); });
    setRange('#quick-offset', '#quick-offset-val', effectiveOffset(), offsetLabel);
    setRange('#quick-opacity', '#quick-opacity-val', settings.gearOpacity, function (v) { return Math.round(v) + '%'; });
    setRange('#quick-brightness', '#quick-brightness-val', settings.bgBrightness * 100, function (v) { return Math.round(v) + '%'; });
    setRange('#set-speed', '#set-speed-val', settings.speed, function (v) { return Number(v).toFixed(1); });
    setRange('#set-offset', '#set-offset-val', effectiveOffset(), offsetLabel);
    setRange('#set-opacity', '#set-opacity-val', settings.gearOpacity, function (v) { return Math.round(v) + '%'; });
    setRange('#set-brightness', '#set-brightness-val', settings.bgBrightness * 100, function (v) { return Math.round(v) + '%'; });
    setRange('#set-volume', '#set-volume-val', settings.volume * 100, function (v) { return Math.round(v) + '%'; });
    var setCheck = function (sel, val) { var e = $(sel); if (e) e.checked = !!val; };
    setCheck('#set-sfx', settings.sfx); setCheck('#set-keysfx', settings.keySfx);
    var keySwitchEl = $('#set-keyswitch'); if (keySwitchEl) keySwitchEl.value = keySwitchOf();
    setCheck('#set-fastslow', settings.showFastSlow); setCheck('#set-sidealarm', settings.showSideAlarm); setCheck('#set-haptic', settings.haptic);
    var hitShapeEl = $('#set-hitshape'); if (hitShapeEl) hitShapeEl.value = GEM_LOOKS[settings.hitShape] ? settings.hitShape : 'gem';
    setCheck('#set-easyside', settings.easySide);
    setCheck('#set-show', settings.showOn);
    setCheck('#set-bga', settings.bgaOn); setCheck('#set-lyrics', settings.lyricsOn);
    setCheck('#set-reducemotion', settings.reduceMotion);
    if (SYNC) syncTemporaryLabel();
    var mute = $('#btn-mute'); if (mute) { mute.textContent = settings.muted ? '🔇' : '🔊'; mute.setAttribute('aria-pressed', settings.muted ? 'true' : 'false'); }
  }
  /* 0은 '자동': 브라우저가 알려 주는 스피커 지연을 스스로 뺀다. 다른 값은 직접 맞춘 것 */
  function offsetLabel(v) { v = Math.round(v); return v === 0 ? '자동' : (v > 0 ? '+' : '') + v + 'ms'; }
  function setRange(sel, valSel, val, fmt) {
    var el = $(sel), lab = $(valSel);
    if (el && Number(el.value) !== Number(val)) el.value = val;
    if (lab) lab.textContent = fmt(val);
  }
  function updateGlass(stage) {
    var level = settings.gearOpacity / 100;
    stage.style.setProperty('--base-glass', 'rgba(12,7,30,' + (.14 + level * .72).toFixed(2) + ')');
    /* 배경 그림 위의 판: 위(가사와 노트가 오는 곳)는 조금 진하게, 아래는 옅게. 진하기 설정이 그대로 먹는다(0이면 판 없음) */
    [['--veil-top', .9], ['--veil-mid', .8], ['--veil-low', .55], ['--veil-end', .5]].forEach(function (v) { stage.style.setProperty(v[0], (level * v[1]).toFixed(3)); });
  }
  function applySettings() {
    if (AUDIO.setKeyKind) AUDIO.setKeyKind(keySwitchOf());
    AUDIO.setVolumes({ master: settings.muted ? 0 : settings.volume, sfx: 1, keySfx: 0.72, sfxOn: settings.sfx, keySfxOn: settings.keySfx });
    applyMotionClass();
    if (gearStageEl) updateGlass(gearStageEl);
    saveStore();
    if (ALBUM && screenName === 'lobby') refreshPreview();
  }

  /* ======================================================================
   * 플레이 상태
   * ==================================================================== */
  var gearStageEl = null, gearCanvas = null, gctx = null;
  var geom = { w: 300, h: 400, judgeY: judgeLineY(400), dpr: 1 };
  var effects = []; // {type, lane|side, t0, col}
  var flash = { t0: 0, lane: -1 };
  var sideAlarmL = false, sideAlarmR = false;
  var popupTimer = null, fastTimer = null, slowTimer = null, bannerTimer = null, msTimer = null, comboPopTimer = null;

  /* Reserve the whole playfield during two-key holds, including hit windows. */
  function reserveChordChart(notes) {
    var range = 0.38;
    var ordered = notes.slice().sort(function (a,b) { return a.t - b.t; });
    var sides = [];
    ordered.forEach(function (n) {
      if (!n.side) return;
      var prev = sides[sides.length - 1];
      if (!prev || n.t > prev.t + prev.hold + range) sides.push(n);
    });
    var next = 0;
    return ordered.filter(function (n) {
      if (n.side) return sides.indexOf(n) !== -1;
      while (next < sides.length && sides[next].t + sides[next].hold + range < n.t) next++;
      return next === sides.length || n.t + (n.hold || 0) + range < sides[next].t;
    });
  }

  function pairLanes(side, n) {
    return side === 'L' ? [0, 1] : [n - 2, n - 1];
  }
  function heldKey(id) {
    return (pressCounts[id] || 0) + (pointerCounts[id] || 0) > 0;
  }
  /* 키보드·두 손가락 SIDE: 짝 키가 이미 눌려 있는 상태에서 다른 짝 키를 누르면 SIDE 입력.
   * 어느 쪽을 먼저 눌렀는지, 간격이 얼마인지는 따지지 않습니다(판정은 두 번째 키를 누른 시각, pressSide가 판정창 검사). */
  function pairOnLaneDown(lane, now) {
    var side = lane < 2 ? 'L' : lane >= play.laneCount - 2 ? 'R' : null;
    if (side === null) return false;
    var pair = pairLanes(side, play.laneCount);
    var other = pair[0] === lane ? pair[1] : pair[0];
    if (!heldKey('L' + other)) return false;
    var key = keyIdSide(side);
    if (reclaimHold(key, now)) { keySound({ kind: 'side' }); return true; }
    return pressSide(side, now);
  }

  /* 터치 SIDE 쉬운 입력(settings.easySide): 손가락 하나로 그 쪽 짝 레인(=기어의 SIDE 바 영역) 중
   * 한 칸만 눌러도, SIDE 머리가 판정창 안이면 SIDE 입력으로 씁니다. 이때 같은 누름으로 레인 판정은 하지 않습니다. */
  function sideOfLane(lane, n) { return lane < 2 ? 'L' : lane >= n - 2 ? 'R' : null; }
  function easySidePress(lane, now) {
    var side = sideOfLane(lane, play.laneCount);
    if (!side) return false;
    if (reclaimHold(keyIdSide(side), now)) { keySound({ kind: 'side' }); return true; }
    return pressSide(side, now);
  }

  function holdBodyBottom(note, headY, judgeY, now, pps) {
    if (note.state !== 'holding') return headY;
    return Math.min(headY, judgeY + (note.recoverUntil == null ? 0 : Math.max(0, now - note.recoverAt) * pps));
  }

  var packagedLoadToken = 0, previewDuringLoad = false;
  function loadPackagedAudio(song) {
    if (song.audioBuffer) return Promise.resolve(song.audioBuffer);
    if (song.audioLoading) return song.audioLoading;
    var controller = new AbortController(), timeout = null;
    /* 전체 시간이 아니라 '새로 오는 데이터가 없는 시간'으로만 끊습니다. 느려도 계속 받으면 끝까지 받습니다. */
    function alive() { clearTimeout(timeout); timeout = setTimeout(function () { controller.abort(); }, 12000); }
    alive();
    song.audioLoading = fetch(song.audio, { signal: controller.signal }).then(function (response) {
      if (!response.ok) throw new Error('음원 HTTP ' + response.status);
      return readTrackBlob(response, alive, function (percent) { song.audioPercent = percent; showTrackPercent(song); });
    }).then(function (blob) {
      clearTimeout(timeout);
      return AUDIO.decodeFile(blob);
    }).then(function (buffer) {
      if (!buffer || Math.abs(buffer.duration - song.durationSec) > 0.35) throw new Error('음원 길이가 채보와 다릅니다');
      song.audioBuffer = buffer;
      keepRecentTracks(song);
      return buffer;
    }).finally(function () { clearTimeout(timeout); song.audioLoading = null; song.audioPercent = 0; });
    return song.audioLoading;
  }

  function readTrackBlob(response, alive, onPercent) {
    if (!response.body || !response.body.getReader) return response.blob();
    var total = Number(response.headers && response.headers.get('content-length')) || 0;
    var reader = response.body.getReader(), parts = [], size = 0;
    function next() {
      return reader.read().then(function (step) {
        if (step.done) return new Blob(parts, { type: 'audio/mpeg' });
        alive(); parts.push(step.value); size += step.value.length;
        if (total >= size) onPercent(Math.floor(size / total * 100));
        return next();
      });
    }
    return next();
  }
  var loadingSongId = null;
  function showTrackPercent(song) {
    if (loadingSongId === song.id && song.audioPercent > 0) toast('음원 불러오는 중… ' + song.audioPercent + '%', 2500);
  }
  /* 풀어 놓은 소리는 곡당 약 50MB라, 지금 곡과 바로 전 곡만 남깁니다(다시 고르면 다시 받음). */
  var recentTracks = [];
  function keepRecentTracks(song) {
    recentTracks = [song].concat(recentTracks.filter(function (s) { return s !== song; }));
    recentTracks.splice(2).forEach(function (s) { s.audioBuffer = null; });
  }

  /* 곡마다 잰 [한 박(초), 첫 박(초)]. 시작 전 드럼스틱 네 박자를 노래의 박에 맞추는 데만 쓴다(채보·판정과 무관) */
  var SONG_BEATS = {
    'first-greeting-b': [0.3908, 0.32], 'first-train-a': [0.3189, 0.221], 'one-kind-word-b': [0.4479, 0.138],
    'smokefree-a': [0.3518, 0.213], 'today-cup-smile': [0.5326, 0.34], 'first-travel': [0.3243, 0.018],
    'chef-rap': [0.3001, 0.107], 'dream-checkpoint': [0.321, 0.159]
  };
  function countInPlan(song) {
    if (typeof COUNT_IN === 'undefined' || !COUNT_IN) return null;
    var b = SONG_BEATS[song.id] || [60 / (Number(song.bpm) || 120), 0];
    return COUNT_IN.plan(b[0], b[1]);
  }
  var countView = null;
  function drawCountIn(now) {
    if (!play || !play.countIn) return;
    if (!countView) countView = COUNT_IN.view($('.gear-overlay'), 'READY');
    countView.show(play.countIn, now, motionReduced());
    if (now >= play.countIn.first) play.countIn = null;
  }
  function hideCountIn() { if (countView) countView.hide(); }

  function startPlay(songId, mode, diff) {
    var song = findSong(songId);
    if (!song) { toast('곡을 찾을 수 없습니다.'); return; }
    var chart = CHARTS.getChart(song, mode, diff);
    if (!chart) { toast('해당 모드/난이도 채보가 없습니다.'); return; }
    if (ALBUM) ALBUM.preview.stop();
    var loadToken = ++packagedLoadToken;
    loadingSongId = null;
    if (song.audio && !song.audioBuffer) {
      loadingSongId = songId;
      previewDuringLoad=true;
      // Unlock audio while still in the user's click gesture (iOS Safari).
      AUDIO.resume();
      var originScreen = screenName;
      var btn = $('#btn-play'); if (btn) btn.disabled = true;
      toast('음원 불러오는 중…', 2500);
      loadPackagedAudio(song).then(function () {
        if (loadToken !== packagedLoadToken || screenName !== originScreen ||
            (screenName === 'lobby' && (lobby.songId !== songId || lobby.mode !== mode || lobby.diff !== diff))) return;
        previewDuringLoad=false; if (btn) btn.disabled = false;
        startPlay(songId, mode, diff);
      }).catch(function () {
        if (loadToken !== packagedLoadToken || screenName !== originScreen) return;
        previewDuringLoad=false; if (btn) btn.disabled = false;
        refreshPreview();
        loadingSongId = null;
        toast('음원을 불러오지 못했습니다. 연결을 확인하고 다시 시작해 주세요.', 3500);
      });
      return;
    }
    var countIn = countInPlan(song);
    var transport = AUDIO.createTransport(song, {
      countIn: countIn,
      offsetMs: (Number(song.offsetMs) || 0) + effectiveOffset(),
      volume: 1,
      autoLatency: effectiveOffset() === 0, /* 직접 맞춘 값이 없을 때만 기기의 소리 지연을 자동으로 뺀다 */
      onended: function () { if (play && play.playing) finishSong(); }
    });
    if (!transport) { toast('이 브라우저에서 Web Audio를 사용할 수 없어 곡을 시작하지 못했습니다.'); return; }
    stopTransport();
    paused = false; $('#pause-overlay').hidden = true;
    hideModal('#settings-modal'); hideModal('#custom-modal');
    var laneCount = CHARTS.LANE_COUNT[mode];
    /* 판정 가능 큐 구성 */
    var lanes = [], sides = [];
    for (var i = 0; i < laneCount; i++) lanes.push([]);
    var playableNotes = reserveChordChart(chart.notes);
    playableNotes.forEach(function (n) {
      if (n.side) {
        sides.push({ type: 'side', side: n.side, t: n.t, end: n.t + n.hold, state: 'pending', headVal: 0, nextTick: 0 });
      } else if (n.hold && n.hold > 0) {
        lanes[n.lane].push({ type: 'hold', lane: n.lane, t: n.t, end: n.t + n.hold, d: n.d, state: 'pending', headVal: 0, nextTick: 0 });
      } else {
        lanes[n.lane].push({ type: 'tap', lane: n.lane, t: n.t, end: n.t, d: n.d, state: 'pending', headVal: 0, nextTick: 0 });
      }
    });
    var totalJudge = 0;
    lanes.forEach(function (q) { q.forEach(function (it) { totalJudge += (it.type === 'hold') ? 2 : 1; }); });
    sides.forEach(function () { totalJudge += 2; });

    play = {
      song: song, chart: chart, mode: mode, diff: diff, level: chart.level, laneCount: laneCount,
      lanes: lanes, sides: sides, totalJudge: totalJudge, judged: 0, sum: 0, score: 0, rate: 100,
      combo: 0, maxCombo: 0, maxFever: 1, feverLevel: 1, feverGauge: 0,
      counts: zeroCounts(), fast: 0, slow: 0, breaks: 0, offSum: 0, offN: 0, offsetAtStart: effectiveOffset(), sessionOffsetAtStart: !!(headphoneSync && headphoneSync.active()),
      countIn: countIn, transport: transport, playing: false, time: 0, lastJudgment: '', lastJudgeAt: 0,
      trackNotes: playableNotes, scheduled: {}, autoTimers: []
    };
    /* UI 초기화 */
    $('#hud-title').textContent = song.title;
    $('#hud-sub').textContent = mode + ' · ' + diff;
    $('#side-title').textContent = song.title; $('#side-artist').textContent = song.artist || '';
    $('#side-mode').textContent = mode; $('#side-diff').textContent = diff + ' Lv.' + chart.level;
    $('#side-bpm').textContent = song.bpm + ' BPM';
    $('#side-keyguide').textContent = MODE_LABELS[mode].join(' · ') + ' / SIDE: 그쪽 끝 두 키 함께';
    $('#hud-combo').textContent = '0'; $('#hud-rate').textContent = '100.00%'; $('#hud-score').textContent = '0';
    $('#hud-combo').classList.remove('is-break');
    $('#judge-popup').classList.remove('show'); $('#judge-popup').textContent = '';
    resetSideAlarmVisual();
    $('#fever-banner').classList.remove('show'); $('#combo-ms').classList.remove('show');
    $('#judge-fast').classList.remove('show'); $('#judge-slow').classList.remove('show');
    effects = []; flash = { t0: 0, lane: -1 };
    if (typeof HITFEEL !== 'undefined' && HITFEEL) HITFEEL.reset();
    $('#play-progress-fill').style.width = '0%';
    /* 패드 구성 */
    var pad = $('#touch-pad'); pad.setAttribute('data-mode', mode);
    for (var k = 0; k < 6; k++) {
      var kb = $('#key-' + k);
      if (!kb) continue;
      if (k < laneCount) { kb.hidden = false; kb.classList.remove('is-down'); var kl = $('.kl', kb); if (kl) kl.textContent = MODE_LABELS[mode][k]; }
      else { kb.hidden = true; kb.classList.remove('is-down'); }
    }
    $('#side-L').classList.remove('is-down'); $('#side-R').classList.remove('is-down');
    $('#quick-speed-val').textContent = Number(settings.speed).toFixed(1); $('#mini-speed').textContent = Number(settings.speed).toFixed(1); $('#side-speed').textContent = Number(settings.speed).toFixed(1);
    $('#mini-fever').textContent = '×1'; $('#side-fever').textContent = '×1'; $('#mini-breaks').textContent = '0'; $('#side-breaks').textContent = '0';
    $('#side-maxcombo').textContent = '0';
    applyFeverVisual();
    updateGlass($('#gear-stage'));
    updateLiveCounts();
    var note = $('#toast'); if (note) note.classList.remove('show'); /* '음원 불러오는 중' 안내가 세는 동안 남지 않게 */
    showScreen('play');
    requestAnimationFrame(function () { resizeGear(); });
    /* 오디오 잠금 해제가 완료된 뒤 판정 시계를 시작합니다. */
    var startingPlay = play;
    function failAudioStart() {
      if (play !== startingPlay) return;
      stopTransport();
      paused = false; $('#pause-overlay').hidden = true;
      showScreen('lobby');
      toast('오디오를 시작하지 못했습니다. 브라우저에서 소리 재생을 허용한 뒤 다시 시도해 주세요.');
    }
    transport.play(0).then(function (started) {
      if (play !== startingPlay || startingPlay.transport !== transport) { transport.stop(); return; }
      if (!started) { failAudioStart(); return; }
      startingPlay.playing = true;
      startingPlay.startWall = performance.now();
      if (bga) {
        bga.start(song, function () {
          return window.GEM_BGA.rawTime(transport.time(), song, effectiveOffset());
        });
        resizeGear();
      }
      if (pace) pace.song(performance.now());
      if (show) show.start(song, function () { return Math.max(0, transport.time() + ((Number(song.offsetMs) || 0) + effectiveOffset()) / 1000); });
      if (document.hidden) pauseGame(); /* 시작을 기다리는 사이 화면을 떠났으면 혼자 흘러가지 않게 */
    }).catch(failAudioStart);
  }
  function stopTransport() {
    if (bga) bga.stop();
    if (show) show.stop();
    if (play && play.transport) { try { play.transport.stop(); } catch (e) {} play.transport = null; }
    if (play && play.playing) play.playing = false;
    hideCountIn();
    if (play && play.autoTimers) { play.autoTimers.forEach(clearTimeout); play.autoTimers = []; }
    resetSideAlarmVisual();
    if (AUDIO.getContext && AUDIO.getContext() && AUDIO.getContext().state === 'suspended') AUDIO.resume();
  }
  function zeroCounts() {
    var o = {}; JUDGE_VALUES.forEach(function (v) { o[String(v)] = 0; }); o['BREAK'] = 0; return o;
  }
  function pickKey(v) { if (v === 0) return 'BREAK'; if (v === 1) return '1'; return String(v); }

  /* ---------------- 판정 창 ---------------- */
  function valueForDt(sec) {
    var a = Math.abs(sec);
    for (var i = 0; i < JUDGE_THRESH.length; i++) if (a <= JUDGE_THRESH[i]) return JUDGE_VALUES[i];
    return 0; // 190ms 초과 = BREAK
  }
  function judgeLabel(v) { return v === 0 ? 'BREAK' : ('MAX ' + v + '%'); }

  /* ---------------- 판정 적용 ---------------- */
  function applyJudge(value, dt, opts) {
    if (!play) return;
    opts = opts || {};
    var silent = !!opts.silent;
    var isBreak = value === 0;
    play.sum += value; play.judged += 1;
    play.counts[pickKey(value)] = (play.counts[pickKey(value)] || 0) + 1;
    play.rate = play.judged ? (play.sum / play.judged) : 100;
    play.score = Math.round(play.rate * 10000);

    if (isBreak) {
      play.breaks += 1; play.combo = 0;
      play.feverLevel = 1; play.feverGauge = Math.max(0, play.feverGauge - 25);
    } else {
      play.combo += play.feverLevel;
      if (play.combo > play.maxCombo) play.maxCombo = play.combo;
      if (value >= 60) {
        play.feverGauge += ((value - 50) / 50) * 4.5;
        if (play.feverGauge >= 100) {
          play.feverGauge = 0;
          if (play.feverLevel < 5) {
            play.feverLevel += 1;
            if (play.feverLevel > play.maxFever) play.maxFever = play.feverLevel;
            showFeverBanner('FEVER ×' + play.feverLevel + '!');
            AUDIO.playSfx(play.feverLevel >= 3 ? 'feverUp' : 'fever');
          } else {
            play.feverGauge = 100;
          }
        }
      }
    }
    /* 판정 보정 도우미용: 실제로 누른 판정(탭·롱노트 머리·SIDE 머리)의 시각 차이만 모읍니다. */
    if (opts.hit && !isBreak && typeof dt === 'number' && isFinite(dt)) { play.offSum += dt; play.offN += 1; }
    /* FAST / SLOW */
    if (!isBreak && value < 90 && typeof dt === 'number' && dt !== 0) {
      if (dt < 0) { play.fast += 1; if (settings.showFastSlow) showTimingTag('fast'); }
      else { play.slow += 1; if (settings.showFastSlow) showTimingTag('slow'); }
    }
    play.lastJudgment = judgeLabel(value);
    play.lastJudgeAt = Date.now();
    if (!silent) {
      showJudgePopup(value);
      if (isBreak) AUDIO.playSfx('break'); /* 맞힌 소리는 누른 순간의 타격음(keySound)이 맡음 */
      if (isBreak) vibrate(60);
      popCombo(isBreak);
      if (typeof HITFEEL !== 'undefined' && HITFEEL) HITFEEL.judge(value, play.combo);
    }
    updateLiveCounts();
  }

  function showJudgePopup(value) {
    var el = $('#judge-popup'); if (!el) return;
    el.textContent = judgeLabel(value);
    el.className = 'judge-popup ' + (value === 0 ? 'vbreak' : value === 100 ? 'v100' : value >= 60 ? 'vmid' : 'vlow');
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(popupTimer);
    popupTimer = setTimeout(function () { el.classList.remove('show'); }, 430);
  }
  function showTimingTag(which) {
    var el = $(which === 'fast' ? '#judge-fast' : '#judge-slow'); if (!el) return;
    el.classList.add('show');
    if (which === 'fast') { clearTimeout(fastTimer); fastTimer = setTimeout(function () { el.classList.remove('show'); }, 350); }
    else { clearTimeout(slowTimer); slowTimer = setTimeout(function () { el.classList.remove('show'); }, 350); }
  }
  function showFeverBanner(txt) {
    var el = $('#fever-banner'); if (!el) return;
    el.textContent = txt; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(function () { el.classList.remove('show'); }, 950);
  }
  function showComboMilestone(txt) {
    var el = $('#combo-ms'); if (!el) return;
    el.textContent = txt; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(msTimer); msTimer = setTimeout(function () { el.classList.remove('show'); }, 750);
  }
  var COMBO_MILESTONES = [50, 100, 500, 1000, 2000, 5000];
  function popCombo(isBreak) {
    var el = $('#hud-combo'); if (!el) return;
    el.textContent = play.combo;
    el.classList.toggle('is-break', isBreak);
    el.classList.remove('pop'); void el.offsetWidth; if (!isBreak) el.classList.add('pop');
    clearTimeout(comboPopTimer); comboPopTimer = setTimeout(function () { el.classList.remove('pop'); }, 90);
    if (!isBreak) {
      /* FEVER에서는 콤보가 2~5씩 늘어 딱 그 숫자를 건너뛰므로 '넘어갔는지'로 봅니다. */
      var passed = COMBO_MILESTONES.filter(function (m) { return (play.comboShown || 0) < m && play.combo >= m; }).pop();
      if (passed) showComboMilestone(passed + ' COMBO!');
    }
    play.comboShown = play.combo;
  }
  /* 플레이 화면을 떠나면 화면 테두리 빛·기어 옷·배경 색을 모두 끕니다(결과의 최대 FEVER 숫자는 그대로). */
  function clearFeverVisual() {
    var glow = $('#fever-glow'); if (glow) glow.className = 'fever-glow';
    if (typeof HITFEEL !== 'undefined' && HITFEEL) HITFEEL.fever(1);
  }
  function applyFeverVisual() {
    var lv = play ? play.feverLevel : 1;
    var box = $('#hud-fever'); if (box) {
      box.className = 'hud-fever' + (lv > 1 ? ' is-fever lv-' + lv : '');
      $('#fever-badge').textContent = '×' + lv;
      var fill = $('#fever-fill'); if (fill) fill.style.width = Math.max(0, Math.min(100, play ? play.feverGauge : 0)) + '%';
    }
    var glow = $('#fever-glow'); if (glow) glow.className = 'fever-glow' + (lv > 1 ? ' lv-' + lv : '');
    var mf = $('#mini-fever'), sf = $('#side-fever');
    if (mf) mf.textContent = '×' + lv; if (sf) sf.textContent = '×' + lv;
    if (typeof HITFEEL !== 'undefined' && HITFEEL) HITFEEL.fever(lv);
    if (typeof show !== 'undefined' && show) show.fever(lv);
  }
  function vibrate(ms) { if (settings.haptic && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }
  /* 1차 손맛(js/hitfeel.js, 클로드 듀엣): 판정이 난 뒤의 반응만 맡고 판정·점수는 건드리지 않음.
   * 파일을 못 불러와도 게임은 그대로 돌도록 빈 동작으로 대신함. */
  var HITFEEL = (typeof window !== 'undefined' && window.GemHitFeel && window.GemHitFeel.create) ? window.GemHitFeel.create({
    $: function (s) { return $(s); },
    vibrate: function (p) { if (settings.haptic && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } },
    reduced: function () { return motionReduced(); }
  }) : { judge: function () {}, syncCombo: function () {}, holdEnd: function () {}, side: function () {}, fever: function () {}, intro: function () {}, result: function () {}, reset: function () {} };

  function updateLiveCounts() {
    if (!play) return;
    for (var i = 0; i < JUDGE_VALUES.length; i++) {
      var el = $('#live-' + JUDGE_VALUES[i]); if (el) el.textContent = play.counts[String(JUDGE_VALUES[i])] || 0;
    }
    var b = $('#live-break'); if (b) b.textContent = play.counts['BREAK'] || 0;
    var f = $('#live-fast'); if (f) f.textContent = play.fast;
    var s = $('#live-slow'); if (s) s.textContent = play.slow;
    var mb = $('#mini-breaks'); if (mb) mb.textContent = play.breaks;
    var sb = $('#side-breaks'); if (sb) sb.textContent = play.breaks;
    var sm = $('#side-maxcombo'); if (sm) sm.textContent = play.maxCombo;
  }

  /* ---------------- 입력: 누름/뗌 ---------------- */
  function keyIdForLane(lane) { return 'L' + lane; }
  function keyIdSide(side) { return side === 'L' ? 'SL' : 'SR'; }

  // A system pause forgets physical presses. Allow only the interrupted
  // holds to be re-grabbed; no score or hold ticks accrue while unclaimed.
  function armHoldRecovery(currentPlay) {
    var at = currentPlay.transport.time();
    var armed = false;
    currentPlay.lanes.concat([currentPlay.sides]).forEach(function (q) {
      q.forEach(function (it) {
        if (it.state !== 'holding') return;
        if (it.recoverUntil == null) it.recoverAt = at;
        it.recoverUntil = Math.min(it.recoverAt + 0.45, it.end + 0.17);
        armed = true;
      });
    });
    if (armed) toast('누르던 롱노트·SIDE를 다시 눌러 이어가세요.');
  }
  function holdRecoveryPending(it, now) {
    if (it.recoverUntil == null) return false;
    if (now > it.recoverUntil) {
      var at = it.recoverAt;
      it.recoverUntil = null;
      if (it.type === 'side') releaseSide(it.side, at);
      else releaseLane(it.lane, at);
    }
    return true;
  }
  function reclaimHold(keyId, now) {
    var side = keyId === 'SL' ? 'L' : keyId === 'SR' ? 'R' : null;
    var q = side ? play.sides : play.lanes[Number(keyId.slice(1))];
    if (!q) return false;
    for (var i = 0; i < q.length; i++) {
      var it = q[i];
      if (it.state !== 'holding' || it.recoverUntil == null || (side && it.side !== side)) continue;
      if (now > it.recoverUntil) { holdRecoveryPending(it, now); return false; }
      it.recoverUntil = null;
      it.nextTick = Math.max(it.nextTick, now + 0.25);
      return true;
    }
    return false;
  }
  function pressKey(keyId, src) {
    if (!play || !play.playing) return;
    if (paused) { setPadDown(keyId, true); return; } /* 3-2-1을 세는 동안은 누른 표시만 */
    var now = play.transport ? play.transport.time() : 0;
    play.time = now;
    var isSide = keyId === 'SL' || keyId === 'SR';
    /* 패드/키 발광 */
    setPadDown(keyId, true);
    if (reclaimHold(keyId, now)) { keySound(isSide ? { kind: 'side' } : { lane: Number(keyId.slice(1)), value: 90 }); return; }
    if (isSide) {
      pressSide(keyId === 'SL' ? 'L' : 'R', now);
      return;
    }
    var lane = Number(keyId.slice(1));
    if (src === 'pointer' && settings.easySide && easySidePress(lane, now)) return;
    if (!pairOnLaneDown(lane, now)) pressLane(lane, now);
  }
  function releaseKey(keyId) {
    if (!play) { setPadDown(keyId, false); return; }
    setPadDown(keyId, false);
    if (!play.playing || paused) return;
    var now = play.transport ? play.transport.time() : 0;
    var isSide = keyId === 'SL' || keyId === 'SR';
    play.saidRelease = false;
    if (isSide) releaseSide(keyId === 'SL' ? 'L' : 'R', now);
    else {
      var lane = Number(keyId.slice(1));
      /* SIDE는 짝 레인이 둘 다 떨어졌을 때만 뗀 것으로 봅니다. */
      var side = lane < 2 ? 'L' : lane >= play.laneCount - 2 ? 'R' : null;
      if (side) {
        var other = side === 'L' ? 1 - lane : (lane === play.laneCount - 1 ? lane - 1 : lane + 1);
        var otherId = 'L' + other;
        if (!((pressCounts[otherId] || 0) + (pointerCounts[otherId] || 0))) releaseSide(side, now);
      }
      releaseLane(lane, now);
    }
    /* 손을 뗄 때의 작은 소리. 롱노트 끝을 맞혔으면 그 소리로 대신한다 */
    if (!play.saidRelease) keySound(isSide ? { kind: 'sideUp' } : { kind: 'up', lane: Number(keyId.slice(1)) });
  }
  function setPadDown(keyId, down) {
    var el = null;
    if (keyId === 'SL') el = $('#side-L'); else if (keyId === 'SR') el = $('#side-R'); else el = $('#key-' + keyId.slice(1));
    if (el) el.classList.toggle('is-down', !!down);
    if (!play) return;
    var lights = play.lights || (play.lights = {});
    if (down) lights[keyId] = { down: true };
    else if (lights[keyId]) {
      lights[keyId].down = false;
      lights[keyId].releasedAt = performance.now() / 1000;
    }
  }

  /* 드럼 | 청축 | 디딤돌축. 없어진 '노래 소리'(song)와 '기본 소리'(basic)를 쓰던 기기는 드럼으로 */
  function keySwitchOf() { return settings.keySwitch === 'stone' || settings.keySwitch === 'blue' ? settings.keySwitch : 'drum'; }
  /* 타건음(js/keysound.js). 판정·점수와 무관한 소리만 담당 */
  function keySound(hit) {
    if (typeof AUDIO === 'undefined' || !AUDIO.playKey) return;
    if (play) hit.laneCount = play.laneCount;
    AUDIO.playKey(hit);
  }
  function pressLane(lane, now) {
    var q = play.lanes[lane]; if (!q) return;
    /* 가장 가까운 미판정 노트 */
    for (var i = 0; i < q.length; i++) {
      var it = q[i];
      if (it.state === 'done' || it.state === 'holding') continue;
      if (it.t > now + 0.191) break;
      if (it.t < now - 0.191) continue; // 지나간 노트는 update에서 처리됨
      var dt = now - it.t;
      var val = valueForDt(dt);
      if (val === 0) continue;
      if (it.type === 'tap') {
        it.state = 'done';
        keySound({ lane: lane, value: val, d: it.d }); /* 화면 계산보다 먼저: 누른 순간과 소리 사이를 줄임 */
        applyJudge(val, dt, { hit: true });
        addHitEffect('tap', lane, val, play.combo);
        return;
      }
      if (it.type === 'hold') {
        it.state = 'holding'; it.headVal = val; it.nextTick = now + 0.25; it.dt = dt;
        keySound({ lane: lane, value: val, d: it.d });
        applyJudge(val, dt, { hit: true });
        addHitEffect('tap', lane, val, play.combo);
        return;
      }
    }
    /* 판정 없음: 작은 '톡'만 */
    keySound({ lane: lane, value: 0 });
  }
  /* 롱노트·SIDE를 끝까지 잡아 성공했을 때: 가장 큰 터짐 + 기어 반동 + 톡톡 진동 (판정 값은 이미 정해진 뒤) */
  function finishHoldFx(kind, laneOrSide, val) {
    if (!(val > 0) || !play) return;
    keySound({ kind: 'holdEnd' }); play.saidRelease = true;
    if (typeof HITFEEL !== 'undefined' && HITFEEL) HITFEEL.holdEnd();
    /* 터짐 크기는 콤보 400 이상일 때와 같은 최대 크기 */
    if (typeof addHitEffect === 'function') { var h = addHitEffect(kind === 'side' ? 'side' : 'tap', laneOrSide, val, Math.max(play.combo, 400)); if (h) h.val = val; }
  }
  function releaseLane(lane, now) {
    var q = play.lanes[lane]; if (!q) return;
    for (var i = 0; i < q.length; i++) {
      var it = q[i];
      if (it.state !== 'holding') continue;
      if (it.recoverUntil != null) return;
      if (now <= it.end + 0.17) {
        if (now >= it.end - 0.17) {
          it.state = 'done';
          /* 끝 판정은 머리 값만 다시 씀. FAST/SLOW는 머리에서 이미 셌으므로 오프셋(dt)을 넘기지 않음 */
          applyJudge(it.headVal, 0, { silent: true });
          finishHoldFx('lane', lane, it.headVal);
        } else {
          /* 너무 일찍 뗌 → BREAK */
          it.state = 'done';
          applyJudge(0, 0, {});
          flash = { t0: performance.now() / 1000, lane: lane };
        }
      }
      return;
    }
  }
  function pressSide(side, now) {
    var arr = play.sides;
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (it.state !== 'pending') continue;
      if (it.side !== side) { if (it.t > now + 0.2) break; continue; }
      if (it.t > now + 0.191) break;
      if (it.t < now - 0.191) continue;
      var dt = now - it.t;
      var val = valueForDt(dt);
      if (val === 0) continue;
      it.state = 'holding'; it.headVal = val; it.nextTick = now + 0.25; it.dt = dt;
      keySound({ kind: 'side' });
      applyJudge(val, dt, { hit: true });
      addHitEffect('side', side, val, play.combo).val = val;
      if (typeof HITFEEL !== 'undefined' && HITFEEL) HITFEEL.side(side);
      return true;
    }
    return false;
  }
  function releaseSide(side, now) {
    var arr = play.sides;
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (it.state !== 'holding' || it.side !== side) continue;
      if (it.recoverUntil != null) return;
      it.state = 'done';
      if (now >= it.end - 0.17 && now <= it.end + 0.17) {
        applyJudge(it.headVal, 0, { silent: true }); /* FAST/SLOW는 머리에서 한 번만 */
        finishHoldFx('side', side, it.headVal);
      } else {
        /* 사이드는 뗌/놓침 모두 MAX 1% */
        applyJudge(1, 0, {});
      }
      return;
    }
  }

  function addHitEffect(kind, laneOrSide, val, combo) {
    var t0 = performance.now() / 1000;
    var hit = kind === 'side' ? { type: 'side', side: laneOrSide, t0: t0 }
      : { type: 'flare', lane: laneOrSide, t0: t0, val: val };
    hit.combo = Number(combo) || 0;
    hit.calm = calmHit(play.calm || (play.calm = { rush: 0, at: -1e9, calm: 1 }), t0);
    effects.push(hit);
    if (kind !== 'side') effects.push({ type: 'beam', lane: laneOrSide, t0: t0, col: LANE_COLORS[laneOrSide], val: val, calm: hit.calm });
    if (effects.length > 60) effects.splice(0, effects.length - 60);
    return hit;
  }

  /* 빠르게 이어 칠수록 번쩍임의 세기만 낮춘다(1 → 최저 HIT_CALM_MIN). 띄엄띄엄 치면 원래 세기 그대로다.
   * 화면 빛에만 쓰며 판정·점수·콤보와는 관계없다. */
  var HIT_CALM_MIN = .28;
  function calmHit(st, t0) {
    var dt = t0 - st.at;
    if (dt > .03) {                       // 동시치기는 한 번으로 센다
      st.rush *= Math.exp(-dt / .5);
      st.calm = Math.max(HIT_CALM_MIN, 1 / (1 + 1.4 * Math.max(0, st.rush - .3)));
      st.rush += 1; st.at = t0;
    }
    return st.calm;
  }

  /* ---------------- 프레임 업데이트 ---------------- */
  function updatePlay(dtSec) {
    if (!play || !play.playing || paused) return;
    var tr = play.transport; if (!tr) return;
    var now = tr.time(); /* 네 박자를 세는 동안은 음수: 노트가 그만큼 위에서 내려온다 */
    play.time = now;

    /* 자동 놓침 / 롱노트 홀드 틱 / 자동 마감 */
    for (var lane = 0; lane < play.lanes.length; lane++) {
      var q = play.lanes[lane];
      for (var i = 0; i < q.length; i++) {
        var it = q[i];
        if (it.state === 'done') continue;
        if (it.state === 'pending') {
          if (now - it.t > 0.190) {
            if (it.type === 'tap') { it.state = 'done'; applyJudge(0, 0, {}); flash = { t0: performance.now() / 1000, lane: lane }; }
            else { it.state = 'done'; applyJudge(0, 0, {}); applyJudge(0, 0, { silent: true }); flash = { t0: performance.now() / 1000, lane: lane }; }
          } else if (it.t > now + 0.2) break;
        } else if (it.state === 'holding') {
          if (holdRecoveryPending(it, now)) continue;
          while (now >= it.nextTick && now < it.end) { play.combo += play.feverLevel; if (play.combo > play.maxCombo) play.maxCombo = play.combo; it.nextTick += 0.25; }
          if (now >= it.end + 0.17) {
            it.state = 'done';
            applyJudge(1, 0, {}); /* 너무 늦게 뗀 것을 글자로 알려 줌(점수는 전과 같음) */
            if (settings.showFastSlow) showTimingTag('slow');
          }
        }
      }
    }
    for (var si = 0; si < play.sides.length; si++) {
      var sn = play.sides[si];
      if (sn.state === 'done') continue;
      if (sn.state === 'pending') {
        if (now - sn.t > 0.190) { sn.state = 'done'; applyJudge(1, 0, {}); applyJudge(1, 0, { silent: true }); }
        else if (sn.t > now + 0.3) break;
      } else if (sn.state === 'holding') {
        if (holdRecoveryPending(sn, now)) continue;
        while (now >= sn.nextTick && now < sn.end) { play.combo += play.feverLevel; if (play.combo > play.maxCombo) play.maxCombo = play.combo; sn.nextTick += 0.25; }
        if (now >= sn.end + 0.17) { sn.state = 'done'; applyJudge(1, 0, {}); if (settings.showFastSlow) showTimingTag('slow'); }
      }
    }

    /* SIDE 경고등 */
    updateSideAlarm(now);
    /* HUD 텍스트 */
    var comboEl = $('#hud-combo');
    if (comboEl && comboEl.textContent !== String(play.combo) && !comboEl.classList.contains('pop')) comboEl.textContent = play.combo;
    if (typeof HITFEEL !== 'undefined' && HITFEEL) HITFEEL.syncCombo(play.combo);
    // 새 판마다 lastHud를 비운다. 표시값이 같으면 텍스트 노드를 유지한다.
    var lastHud = play.hudCache || (play.hudCache = {});
    if (lastHud.rate !== play.rate) {
      lastHud.rate = play.rate;
      var rateEl = $('#hud-rate'), rateText = play.rate.toFixed(2) + '%';
      if (rateEl && rateEl.textContent !== rateText) rateEl.textContent = rateText;
    }
    if (lastHud.sum !== play.sum || lastHud.total !== play.totalJudge) {
      lastHud.sum = play.sum; lastHud.total = play.totalJudge;
      var scoreEl = $('#hud-score'), scoreText = fmtScore(runningScore(play.sum, play.totalJudge));
      if (scoreEl && scoreEl.textContent !== scoreText) scoreEl.textContent = scoreText;
    }
    if (lastHud.gauge !== play.feverGauge) {
      lastHud.gauge = play.feverGauge;
      var fill = $('#fever-fill'); if (fill) fill.style.width = Math.max(0, Math.min(100, play.feverGauge)) + '%';
    }
    var badge = $('#fever-badge'); var lvTxt = '×' + play.feverLevel;
    if (badge && badge.textContent !== lvTxt) { applyFeverVisual(); }
    var railTxt = 'COMBO ×' + play.feverLevel + ' · COMBO ×' + play.feverLevel + ' · COMBO ×' + play.feverLevel;
    var rl = $('#rail-left'), rr = $('#rail-right');
    if (rl && rl.textContent !== railTxt) { rl.textContent = railTxt; if (rr) rr.textContent = railTxt; }
    /* 진행률 */
    var dur = tr.duration() || 1; var prog = Math.max(0, Math.min(100, (now / dur) * 100));
    var pf = $('#play-progress-fill'); if (pf) pf.style.width = prog.toFixed(2) + '%';
    var st = $('#side-time'); var stTxt = fmtTime(Math.max(0, now)) + ' / ' + fmtTime(dur);
    if (st && st.textContent !== stTxt) st.textContent = stTxt;

    if (now >= dur - 0.02) { finishSong(); }
  }

  function updateSideAlarm(now) {
    var showL = false, showR = false;
    if (settings.showSideAlarm && play) {
      for (var i = 0; i < play.sides.length; i++) {
        var sn = play.sides[i];
        if (sn.state === 'done') continue;
        var ahead = sn.t - now;
        if (ahead <= 1.2 && ahead > -0.25) { if (sn.side === 'L') showL = true; else showR = true; }
        if (sn.t > now + 1.3) break;
      }
    }
    var activated = (showL && !sideAlarmL) || (showR && !sideAlarmR);
    sideAlarmL = showL; sideAlarmR = showR;
    if (activated) AUDIO.playSfx('sideWarning');
    var elL = $('#side-alarm-L'), elR = $('#side-alarm-R');
    if (elL) elL.classList.toggle('is-on', showL);
    if (elR) elR.classList.toggle('is-on', showR);
    for (var k = 0; k < play.laneCount; k++) {
      $('#key-' + k).classList.toggle('is-armed', (k < 2 && showL) || (k >= play.laneCount - 2 && showR));
    }
  }

  function resetSideAlarmVisual() {
    sideAlarmL = false; sideAlarmR = false;
    var elL = $('#side-alarm-L'), elR = $('#side-alarm-R');
    if (elL) elL.classList.remove('is-on');
    if (elR) elR.classList.remove('is-on');
    for (var k = 0; k < 6; k++) { var pad = $('#key-' + k); if (pad) pad.classList.remove('is-armed'); }
  }

  /* ======================================================================
   * 캔버스 렌더 (기어)
   * ==================================================================== */
  // Screenshot guide: 91.5% down the gear, with room for the lane arrows on short screens.
  function judgeLineY(height) {
    return Math.round(Math.min(height * .915, height - 28));
  }
  function resizeGear() {
    gearStageEl = $('#gear-stage'); gearCanvas = $('#gear-canvas');
    if (!gearStageEl || !gearCanvas) return;
    gctx = gearCanvas.getContext('2d');
    var rect = gearStageEl.getBoundingClientRect();
    var w = Math.max(80, rect.width), h = Math.max(80, rect.height);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    gearCanvas.width = Math.round(w * dpr); gearCanvas.height = Math.round(h * dpr);
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    geom = { w: w, h: h, judgeY: judgeLineY(h), dpr: dpr };
  }
  function getPxPerSec() {
    return (geom.judgeY * 0.92) * (Number(settings.speed || 4) / 4.0);
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function hexToRgba(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  /* 판정 기준점(하나로 통일): 탭 노트·롱노트 머리·SIDE 머리 모두 "노트 그림의 세로 중심"이
   * 판정선(judgeY)에 닿는 순간이 MAX 100%입니다. 노트 시각 t의 기준 y는 noteRefY, 그림 사각형은 noteHeadRect. */
  function noteRefY(t, now, judgeY, pps) { return judgeY - (t - now) * pps; }
  function noteHeadRect(kind, yRef, laneW) {
    var h = Math.min(25, laneW * 0.575);
    return { y: yRef - h / 2, h: h };
  }
  function tapHighlightY(y, nh) { return y - nh / 2 + 2; }
  // 노트보다 먼저 그려서 밝은 빔 위에서도 다음 헤드가 보인다.
  var SPARK_LIMIT = 90, BEAM_RELEASE = .16, HIT_LIFE = .32;
  /* 터짐 모양(설정 「터짐 모양」, 꾸미기라 판정·기록과 무관). gem은 원래 모양 그대로. */
  var GEM_LOOKS = {
    gem: { colors: ['#fff', '#ffd35a', '#49eeff'], starEvery: 4, spikes: 4, rise: 0 },
    fire: { colors: ['#fff3b0', '#ffb546', '#ff6a3d'], starEvery: 0, spikes: 4, rise: .55 },
    star: { colors: ['#fff6c8', '#ffd35a', '#ff8de1'], starEvery: 1, spikes: 5, rise: 0 }
  };
  function gemLook() {
    var k = (typeof settings !== 'undefined' && settings && settings.hitShape) || 'gem';
    return Object.prototype.hasOwnProperty.call(GEM_LOOKS, k) ? GEM_LOOKS[k] : GEM_LOOKS.gem;
  }
  // Local light only: smoothly strengthens with consecutive hits; no full-screen strobe.
  function comboFxScale(combo, reduced) {
    if (reduced) return 1;
    var c = Math.max(0, Number(combo) || 0);
    return 1 + Math.min(.88, Math.log2(1 + c / 20) * .21);
  }
  function activeHold(note) { return note.state === 'holding' && note.recoverUntil == null; }

  function calmNow(st, wall) {            // 치는 손이 멈추면 1초 안에 원래 세기로 돌아온다
    if (!st) return 1;
    var back = Math.max(0, Math.min(1, (wall - st.at - .4) / .6));
    return st.calm + (1 - st.calm) * back;
  }

  function drawBeams(wall, w, y, n, reduced) {
    var lights = play.lights || (play.lights = {});
    for (var i = 0; i < n + 2; i++) {
      var side = i >= n, id = side ? (i === n ? 'SL' : 'SR') : 'L' + i;
      var light = lights[id];
      var hold = side ? play.sides.find(function (it) {
        return activeHold(it) && it.side === id[1];
      }) : light && play.lanes[i].find(activeHold);
      if (!light && !hold) continue;
      if (!light) light = lights[id] = { down: false };
      light.holding = !!hold;
      if (hold || light.down) light.releasedAt = wall;
      var fade = Math.min(1, 1 - (wall - light.releasedAt) / BEAM_RELEASE);
      if (!(fade > 0) || (reduced && !hold && !light.down)) { delete lights[id]; continue; }
      var width = side ? w / 2 : w / n;
      var x = side ? (i - n) * width : i * width;
      var color = side ? '#52efff' : LANE_COLORS[i];
      var calm = hold || reduced ? 1 : calmNow(play.calm, wall);
      var strength = 1 + (comboFxScale(play.combo, reduced) - 1) * calm;
      var h = y * (reduced ? .12 : Math.min(.78, (hold ? .62 : .43) * Math.sqrt(strength)));
      var beam = gctx.createLinearGradient(0, y, 0, y - h);
      beam.addColorStop(0, hexToRgba(color, Math.min(.94, (hold ? .82 : .64) * Math.sqrt(strength)) * calm));
      beam.addColorStop(.35, hexToRgba(color, (hold ? .36 : .2) * calm));
      beam.addColorStop(1, hexToRgba(color, 0));
      gctx.save();
      gctx.globalAlpha = fade;
      gctx.fillStyle = beam;
      gctx.fillRect(x + 2, y - h, width - 4, h);
      gctx.fillRect(x + 2, y - h, 2, h);
      gctx.fillRect(x + width - 4, y - h, 2, h);
      gctx.fillStyle = '#edffff';
      gctx.fillRect(x + 2, y - 2, width - 4, hold ? 6 : 4);
      gctx.restore();
    }
  }

  function drawCore(x, y, r, color, alpha) {
    var core = gctx.createRadialGradient(x, y, 0, x, y, r);
    core.addColorStop(0, '#fff');
    core.addColorStop(.24, color);
    core.addColorStop(1, hexToRgba(color, 0));
    gctx.globalAlpha = alpha;
    gctx.fillStyle = core;
    gctx.fillRect(x - r, y - r, 2*r, 2*r);
    gctx.fillStyle = '#fff';
    gctx.fillRect(x - r, y - 1.5, 2*r, 3);
  }

  function drawImpacts(wall, w, y, n, reduced) {
    var left = reduced ? 0 : SPARK_LIMIT;
    var look = gemLook();
    var radius = Math.min(62, w / n * .79, y * .18);
    gctx.save();
    gctx.globalCompositeOperation = 'lighter';
    // 홀드 입자는 경과 시간으로 재사용하며 별도 타이머나 DOM을 만들지 않는다.
    for (var i = 0; i < n + 2; i++) {
      var side = i >= n;
      var light = play.lights[side ? (i === n ? 'SL' : 'SR') : 'L' + i];
      if (!light || !light.holding) continue;
      var x = side ? w * (i === n ? .25 : .75) : (i + .5) * w / n;
      var color = side ? '#46eaff' : LANE_COLORS[i];
      var heldScale = comboFxScale(play.combo, reduced);
      drawCore(x, y, radius * .63 * heldScale, color, reduced ? .24 : .75);
      for (var k = 0; k < 5 && left > 0; k++, left--) {
        var t = (wall * 3 + k * .2) % 1;
        gctx.globalAlpha = 1 - t;
        drawStar(gctx, x + Math.sin(k * 9 + i + t) * radius * .55, y - radius*t, 4, 4, 1);
      }
    }
    // 최근 타격부터 입자를 배분한다. 빔 이벤트는 짧은 탭에도 잔광을 남긴다.
    for (var e = effects.length - 1; e >= 0; e--) {
      var fx = effects[e], age = wall - fx.t0, soft = fx.calm == null ? 1 : fx.calm;
      if (age >= (reduced ? .09 : HIT_LIFE)) { effects.splice(e, 1); continue; }
      if (fx.type === 'beam') {
        if (!reduced && age < .11) {
          gctx.globalAlpha = (1 - age / .11) * (fx.val >= 80 ? .42 : .16) * soft;
          gctx.fillStyle = fx.col;
          gctx.fillRect(fx.lane * w/n + 3, y - 7, w/n - 6, 14);
        }
        continue;
      }
      var wide = fx.type === 'side';
      var cx = wide ? w * (fx.side === 'L' ? .25 : .75) : (fx.lane + .5) * w / n;
      var perfect = fx.val === 100, mid = fx.val >= 80;
      var ink = perfect ? '#46efff' : mid ? '#ffb546' : '#b9c4df';
      var p = age / HIT_LIFE, a = 1 - p;
      var strength = 1 + (comboFxScale(fx.combo, reduced) - 1) * soft;
      var r = Math.min(w * .32, y * .25, radius * (perfect ? 1.14 : mid ? .90 : .54) * strength);
      drawCore(cx, y, reduced ? 12 : r * (.53 + .45*a), ink, reduced ? .32 : Math.min(1, a*a*1.25) * soft);
      if (reduced) continue;
      gctx.globalAlpha = a * (mid ? .92 : .55) * (.4 + .6 * soft);
      gctx.strokeStyle = perfect ? '#ffe07c' : ink;
      gctx.lineWidth = 1 + 2.6*a*Math.sqrt(strength);
      gctx.beginPath(); gctx.arc(cx, y, r * (1 - .86*a*a), 0, 2*Math.PI); gctx.stroke();
      // Higher combos intensify the same bounded spark pool, also on rapid rolls.
      if (mid && strength >= 1.4) {
        gctx.globalAlpha = a * .52 * soft;
        gctx.strokeStyle = '#ffffff';
        gctx.lineWidth = 1.5;
        gctx.beginPath(); gctx.arc(cx, y, r * (.36 + .75*p), 0, 2*Math.PI); gctx.stroke();
      }
      var count = (perfect ? 22 : mid ? 12 : 4) + (mid ? Math.round((strength - 1) * 10) : 0);
      for (var j = 0; j < count && left > 0; j++, left--) {
        var angle = j * 2.4 + fx.t0, dx = Math.cos(angle), dy = Math.sin(angle);
        var dist = r * (.12 + (1 - a*a) * (.65 + j%5 * .15));
        var px = cx + dx*dist, py = y + dy*dist - (look.rise ? r * look.rise * (1 - a) : 0);
        gctx.fillStyle = gctx.strokeStyle = !mid ? ink : look.colors[j%3];
        if (look.starEvery && j%look.starEvery === 0) drawStar(gctx, px, py, look.spikes, 7*a*Math.sqrt(strength), 1.8*a);
        else {
          gctx.beginPath(); gctx.moveTo(px,py); gctx.lineTo(px - dx*13*a*Math.sqrt(strength),py - dy*13*a*Math.sqrt(strength)); gctx.stroke();
        }
      }
    }
    gctx.restore();
  }

  /* 노트 머리는 어디서나 이 블록 하나다(짧은 노트, 롱노트 머리, SIDE 머리). 칸 색으로 가득 채우고 윗면 광택과 둘레 빛을 준다.
   * 곡, 키 수, 난이도, 피버, 노트가 촘촘한 정도, 효과를 줄인 단계에 따라 모양을 바꾸지 않는다.
   * 둘레 빛은 매번 그리면 무거우므로 색과 크기마다 한 장으로 그려 두고 붙인다. */
  var SIDE_COLOR = '#4fe3ff', NOTE_PAD = 20;
  var noteSprites = {}, noteSpriteCount = 0;
  function paintNoteBlock(c, col, x, y, w, h) {
    c.save();
    /* 판이 투명해져도 노트가 배경에 묻히지 않게, 빛 바깥에 어두운 그늘을 먼저 깐다 */
    c.shadowColor = 'rgba(8,5,22,0.95)'; c.shadowBlur = 15 * geom.dpr; c.fillStyle = '#0a061a'; roundRect(c, x - 4, y - 4, w + 8, h + 8, 9); c.globalAlpha = 0.62; c.fill(); c.globalAlpha = 1;
    c.shadowColor = col; c.shadowBlur = 10 * geom.dpr; /* 흐림 크기는 확대와 무관해 화면 배율을 곱한다 */
    c.fillStyle = col; roundRect(c, x, y, w, h, 6); c.fill(); c.fill();
    c.shadowColor = 'transparent'; c.shadowBlur = 0;
    c.strokeStyle = 'rgba(16,14,45,0.6)'; c.lineWidth = 3; c.stroke(); /* 같은 색 빛 위에서도 테가 보이게 */
    var face = c.createLinearGradient(0, y, 0, y + h);
    face.addColorStop(0, '#ffffff'); face.addColorStop(0.3, col); face.addColorStop(1, col);
    c.fillStyle = face; c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(x + 3, tapHighlightY(y + h / 2, h), w - 6, 2);
    c.restore();
  }
  function drawNoteBlock(col, x, y, w, h) {
    var key = [col, w.toFixed(2), h.toFixed(2), geom.dpr].join(), s = noteSprites[key];
    if (s === undefined) {
      if (noteSpriteCount >= 24) { noteSprites = {}; noteSpriteCount = 0; } /* 화면 크기가 여러 번 바뀐 뒤 옛 그림을 비운다 */
      s = document.createElement('canvas'); s.width = Math.ceil((w + NOTE_PAD * 2) * geom.dpr); s.height = Math.ceil((h + NOTE_PAD * 2) * geom.dpr);
      var c = s.getContext && s.getContext('2d');
      if (c && gctx.drawImage) { c.setTransform(geom.dpr, 0, 0, geom.dpr, 0, 0); paintNoteBlock(c, col, NOTE_PAD, NOTE_PAD, w, h); } else s = null;
      noteSprites[key] = s; noteSpriteCount++;
    }
    if (s) gctx.drawImage(s, x - NOTE_PAD, y - NOTE_PAD, s.width / geom.dpr, s.height / geom.dpr); else paintNoteBlock(gctx, col, x, y, w, h);
  }


  /* Offline low-frequency attack timestamps (seconds) from the six source MP3s.
   * Only visual lighting uses these; never feed them into judgment or charts. */
  var RAIL_ACCENTS = {"first-greeting-b":[0.509,1.098,1.487,2.09,2.694,3.063,3.637,4.415,5.014,5.592,6.006,6.585,6.989,7.363,8.73,9.314,9.708,10.092,10.481,10.88,11.269,11.668,12.048,12.442,12.831,13.225,13.604,14.003,14.397,14.786,15.18,15.575,15.949,16.348,16.737,17.126,17.505,17.919,18.293,18.688,19.097,19.486,20.054,20.439,21.022,21.411,21.815,22.394,22.778,23.167,23.556,23.941,24.524,24.923,25.502,25.896,26.285,26.674,27.063,27.647,28.031,28.425,28.824,29.214,29.593,30.186,30.76,31.159,31.748,32.137,32.511,33.075,33.469,34.063,34.661,35.045,35.629,36.008,36.402,36.801,37.35,37.769,38.158,38.542,38.932,39.316,39.71,40.089,40.478,40.862,41.261,41.645,42.029,42.414,42.803,43.202,43.581,43.955,44.354,44.728,45.127,45.507,45.901,46.29,46.679,47.078,47.452,47.836,48.23,48.6,48.994,49.378,49.772,50.146,50.545,50.924,51.318,51.698,52.092,52.476,52.865,53.264,53.633,54.042,54.416,54.79,55.185,55.559,56.142,56.721,57.295,57.883,58.273,58.642,59.041,59.415,59.799,60.193,61.54,62.129,62.503,62.897,63.276,63.855,64.244,64.623,65.207,65.586,65.98,66.559,66.938,67.317,67.701,68.295,68.674,69.253,69.637,70.016,70.4,70.794,71.168,71.946,72.326,72.715,73.288,73.688,74.251,74.83,75.414,75.813,76.366,76.766,77.14,77.534,77.908,79.065,80.602,81.335,81.939,82.318,83.655,84.024,84.398,84.807,85.191,85.576,85.955,86.334,86.723,87.112,87.481,87.87,88.254,88.619,89.023,89.382,89.781,90.514,91.113,92.066,92.435,93.004,94.161,94.535,94.929,95.318,95.892,96.376,97.015,97.414,97.803,98.187,98.551,98.945,99.309,99.708,100.073,100.836,101.24,101.624,102.362,102.761,103.121,103.515,103.909,104.278,104.667,105.051,105.43,105.815,106.199,106.573,106.937,107.506,107.915,108.459,108.873,109.421,110.015,110.374,110.783,111.152,111.721,112.275,113.756,114.166,114.55,114.934,115.318,115.707,116.281,116.655,117.049,118.012,118.77,119.144,119.718,120.112],"first-train-a":[0.668,1.482,1.956,2.609,3.248,3.732,4.126,4.749,5.258,5.707,6.131,6.834,7.239,7.598,8.037,8.531,9.0,9.483,10.127,10.601,11.404,11.973,12.347,12.826,13.295,13.794,14.183,14.796,15.235,15.774,16.183,16.647,17.126,17.6,18.239,19.022,19.985,20.783,21.421,22.06,22.663,23.043,23.641,24.265,24.764,25.168,25.557,26.185,26.659,27.143,27.617,28.086,28.879,29.278,29.688,30.241,30.64,31.478,32.017,32.386,32.935,33.509,33.893,34.297,34.781,35.405,35.789,36.362,36.821,37.315,37.769,38.403,38.882,39.52,39.989,40.483,40.952,41.426,41.895,42.374,42.853,43.322,44.12,44.753,45.546,46.015,46.499,46.898,47.592,48.086,48.55,49.029,49.517,49.971,50.455,51.084,51.553,52.191,52.595,52.99,53.359,53.773,54.262,54.726,55.195,55.683,56.147,56.621,57.105,57.584,58.038,58.512,59.001,59.634,60.098,60.722,61.196,61.834,62.618,63.406,63.885,64.269,64.673,65.297,65.785,66.409,67.192,67.681,68.3,68.928,69.402,69.871,70.345,70.809,71.283,71.762,72.236,72.705,73.179,73.643,74.431,74.865,75.224,76.007,76.641,77.249,77.639,78.202,78.681,79.31,79.928,80.352,80.712,81.34,81.829,82.193,82.747,83.171,83.545,83.979,85.047,85.441,90.185,91.148,91.946,92.565,93.034,93.986,94.475,94.959,95.737,96.156,96.84,97.359,97.798,98.277,98.746,99.205,99.678,100.157,100.636,101.11,101.574,102.058,102.532,103.001,103.475,103.949,104.423,104.887,105.351,105.844,106.308,106.777,107.251,107.72,108.199,108.982,109.431,110.07,110.554,111.182,111.796,112.739,113.208,113.682,114.166,115.113,115.727,116.216,116.675,117.463,118.087,118.551,119.039,119.513,119.987,120.436,120.915,121.394,122.127,122.492,122.856,123.27,123.714,124.158],"first-travel":[0.234,0.768,1.621,2.115,2.519,2.923,3.746,4.141,4.55,5.063,5.522,5.981,6.51,6.919,7.318,7.797,8.291,8.76,9.159,9.578,9.937,10.317,10.726,11.369,11.863,12.232,12.666,13.325,13.978,14.617,15.265,15.809,16.263,16.872,17.53,18.034,18.513,19.151,19.536,19.96,20.608,21.092,21.905,22.394,22.933,23.357,24.005,24.654,25.153,25.946,26.595,27.248,27.897,28.385,28.889,29.249,29.683,30.521,31.069,31.459,32.267,32.761,33.564,34.048,34.487,34.846,35.524,35.983,36.647,37.29,37.929,38.582,38.961,39.395,40.114,40.518,41.321,41.81,42.454,42.838,43.292,43.756,44.389,45.038,45.696,46.175,46.644,47.008,47.612,48.106,48.6,49.019,49.547,50.191,50.585,51.009,51.478,51.872,52.441,53.099,53.738,54.122,54.701,55.06,55.649,56.132,56.616,57.205,57.569,58.038,58.542,59.061,59.5,60.133,60.946,61.306,62.064,62.722,63.201,63.835,64.498,64.982,65.436,65.915,66.549,67.048,67.517,68.32,68.978,69.622,70.27,70.879,71.358,72.166,72.969,73.343,73.772,74.132,74.88,75.553,76.197,76.666,77.299,77.773,78.152,78.611,79.065,79.424,80.018,80.527,80.996,81.505,81.944,82.458,82.922,83.545,84.199,84.852,85.326,85.78,86.279,86.917,87.556,87.945,88.693,89.322,89.686,90.27,90.913,91.442,92.2,92.844,93.228,93.642,94.121,94.6,95.079,95.722,96.411,97.074,97.439,97.813,98.287,98.945,99.584,100.217,100.861,101.504,102.008,102.452,102.941,103.415,104.059,104.702,105.351,105.745,106.308,106.797,107.316,107.9,108.538,109.072,109.99,110.634,111.117,111.576,112.23,112.868,113.672,114.121,114.48,114.954,115.323,115.767,116.236,117.353,118.156,118.615,119.114,119.758,120.396,121.04,121.678,122.322,122.956,123.449,124.238,124.886,125.255,125.854,126.353,126.802,127.341,127.785,128.568,129.057,129.571,130.005,130.498,130.977,131.776,132.294,132.893,133.537,134.175],"one-kind-word-b":[1.701,2.629,3.063,3.737,4.185,4.629,5.308,5.742,6.196,6.64,7.318,7.767,8.211,8.66,9.104,9.558,10.002,10.456,10.9,11.349,12.018,12.467,13.13,13.809,14.477,14.916,15.375,15.834,16.263,16.702,17.166,17.595,18.054,18.493,18.947,19.416,19.845,20.279,20.733,21.202,21.626,22.075,22.524,22.973,23.417,23.886,24.315,24.789,25.208,25.677,26.096,26.53,27.203,27.652,28.321,28.76,29.209,29.593,30.336,30.775,31.219,31.668,32.117,32.571,33.229,33.893,34.347,34.776,35.225,35.898,36.552,36.991,37.44,37.914,38.323,38.981,39.43,39.869,40.313,40.982,41.411,41.785,42.304,42.967,43.421,43.85,44.274,44.738,45.172,45.611,46.06,46.504,46.933,47.412,47.816,48.27,48.694,49.148,49.577,50.016,50.495,50.899,51.388,51.782,52.226,52.665,53.104,53.548,53.977,54.636,55.09,55.519,55.963,56.561,57.06,57.679,58.098,58.567,59.265,59.694,60.138,60.577,61.011,61.45,61.884,62.323,62.777,63.206,63.63,64.074,64.508,64.947,65.391,65.83,66.264,66.923,67.576,68.235,68.679,69.098,69.547,69.981,70.664,71.083,71.742,72.116,72.6,73.049,73.478,74.146,74.571,75.224,76.097,76.521,76.96,77.394,78.048,78.492,78.926,79.37,79.794,80.238,80.886,81.535,81.894,82.617,83.051,83.71,84.388,85.007,85.446,85.88,86.359,86.748,87.182,87.621,88.1,88.499,88.923,89.362,90.025,90.659,91.317,91.751,92.185,92.615,93.268,93.702,94.141,94.57,95.004,95.658,96.087,96.526,96.96,97.409,97.843,98.476,98.92,99.339,99.768,100.427,100.861,101.3,101.729,102.372,104.333,104.762,105.196,105.844,106.293,106.707,107.137,107.576,108.005,108.439,108.878,109.307,109.726,110.165,110.599,111.023,111.457,111.896,112.325,112.754,113.183,113.667,114.051,114.485,115.133,115.557,116.011,116.635,117.069,117.498,117.937,118.361,118.795,119.224,119.653,120.082,120.511,121.16,121.813,122.237,122.881,123.524,123.958,124.382,124.811,125.24,125.674,126.098,126.532],"smokefree-a":[0.229,0.743,1.791,3.023,3.552,4.27,4.954,5.682,6.55,6.909,7.608,8.66,9.199,9.863,10.252,11.469,11.998,12.701,13.4,14.298,14.811,15.864,16.408,17.101,17.625,18.154,18.523,19.216,19.93,20.434,20.997,21.501,22.03,22.738,23.442,23.951,24.659,25.018,25.542,26.066,26.764,27.468,27.837,28.366,29.064,29.588,30.276,30.64,31.164,32.212,32.741,33.978,35.015,35.534,36.781,37.305,39.58,40.114,40.633,41.122,41.86,42.384,43.087,43.79,44.494,45.192,45.711,46.415,47.113,47.991,48.699,49.403,49.922,50.8,51.318,52.032,53.069,53.598,54.112,54.995,55.703,56.387,57.09,57.789,58.487,59.18,59.699,60.393,61.076,61.44,61.964,62.563,63.156,63.87,64.384,64.748,65.262,65.626,66.299,66.998,67.522,68.035,68.554,69.068,69.756,70.275,70.794,71.313,72.001,72.52,73.034,73.548,74.057,74.585,75.269,75.778,76.466,77.155,77.843,78.532,79.03,79.464,79.898,80.582,81.27,81.784,82.293,82.802,83.495,84.009,84.523,85.037,85.546,86.234,86.753,88.125,88.718,89.132,89.492,89.995,90.509,90.968,91.362,92.225,92.734,93.253,93.767,94.281,94.974,95.483,96.002,96.516,97.204,97.713,98.401,99.085,99.768,100.457,101.145,101.659,102.682,103.205,103.704,104.403,105.021,105.42,105.949,106.458,107.137,107.835,108.194,108.698,109.192,109.88,110.569,111.247,111.951,112.454,113.143,113.657,114.176,114.679,115.373,116.051,116.914,117.423,118.112,118.8,119.653,120.162,120.676,121.195,121.703,122.217,122.736,123.25,123.749,124.273,124.707,125.131,125.819,126.512,127.186],"today-cup-smile":[0.758,1.157,2.2,2.614,3.018,3.532,3.931,4.615,4.999,5.428,6.605,7.009,7.413,7.797,8.201,8.595,9.124,9.648,10.182,10.91,12.048,12.452,13.115,13.529,14.048,15.116,15.634,16.178,16.707,17.096,17.525,18.049,18.732,19.141,19.905,20.309,20.828,21.242,21.641,22.299,22.723,23.098,23.771,24.454,24.839,25.238,25.906,26.57,26.969,27.637,28.036,28.7,29.094,29.757,30.176,30.83,31.219,31.888,32.302,32.81,33.224,33.594,34.262,34.796,35.185,35.724,36.248,36.657,37.056,37.585,37.979,38.652,40.762,41.815,42.883,43.546,43.95,44.614,44.998,45.402,45.806,46.459,46.854,47.447,48.176,49.253,49.782,50.181,50.864,51.413,51.772,52.161,52.695,53.224,53.753,54.282,54.691,55.09,55.484,55.873,56.551,56.936,57.345,57.998,58.522,59.061,59.46,59.869,60.243,60.777,61.306,61.839,62.229,62.633,63.032,63.685,64.094,64.478,64.878,65.406,66.06,66.464,66.858,67.302,67.836,68.335,68.888,69.412,69.946,70.475,70.999,71.358,71.742,72.161,72.545,72.934,73.328,73.872,74.386,74.91,75.304,75.703,76.102,76.491,77.025,77.419,78.078,78.611,79.005,79.405,79.968,80.497,81.026,81.909,82.572,83.096,83.49,84.154,84.812,85.211,85.87,86.264,86.927,87.322,87.716,88.374,89.033,89.452,89.956,90.479,91.008,91.412,92.076,92.595,93.123,93.652,94.186,94.705,95.234,95.633,96.042,96.431,96.86,97.483,98.142,98.551,99.2,99.594,99.988,100.512,101.04,101.699,102.098,102.482,102.876,103.4,104.183,104.582,105.371,105.899,106.298,106.688,107.351,108.005,108.404,109.052,109.456,110.1,110.554,111.287,111.816,112.34,112.998,113.527,113.926,114.31,114.754,115.113,115.498,115.887,116.42,116.944,117.378,118.002,118.521,118.915,119.578,120.092,120.616,121.06,121.549,121.938,122.457,122.99,123.375,123.903,124.422,124.851,125.25,125.61,126.004,126.522,126.917,127.316,127.705,128.094,128.752,129.146,129.805,130.209,130.723,131.122,131.566,132.09,132.569,132.948,133.611,134.02]};

  function railFrame(song, rawTime, fever, combo, reduced) {
    if (reduced) return {leftHue:190,rightHue:300,intensity:.36,pulse:0,travel:.5,pattern:0};
    var t = Math.max(0, Number(rawTime) || 0), bpm = Math.max(40, Math.min(240, Number(song.bpm) || 120));
    var beat = t * bpm / 60, pattern = Math.floor(beat / 16) % 4;
    var accents = RAIL_ACCENTS[song.id], pulse = 0;
    if (accents && accents.length) {
      var lo = 0, hi = accents.length;
      while (lo < hi) { var mid = (lo + hi) >>> 1; if (accents[mid] <= t) lo = mid + 1; else hi = mid; }
      if (lo > 0) pulse = Math.max(0, 1 - (t - accents[lo-1]) / .21);
      if (lo < accents.length) pulse = Math.max(pulse, Math.max(0, 1 - (accents[lo] - t) / .04));
    } else {
      // Synth demos/custom songs use a BPM grid. Limit the rapid pulse rate.
      var stride = bpm > 180 ? 2 : 1, phase = (beat % stride) * 60 / bpm;
      pulse = Math.max(0, 1 - phase / .21);
      pulse = Math.max(pulse, Math.max(0, 1 - (stride * 60 / bpm - phase) / .04));
    }
    pulse = pulse * pulse * (3 - 2 * pulse);
    var palettes = [[188,310],[115,207],[35,325],[267,52]];
    var f = (beat % 16) / 16, pair = palettes[pattern], next = palettes[(pattern+1)%4];
    function hue(a,b) { var delta = ((b-a+540)%360)-180; var blend = Math.max(0,(f-.78)/.22); return (a + delta*blend + 360 + 14*Math.sin(beat*Math.PI/4))%360; }
    var boost = Math.min(.27, Math.max(0, fever-1)*.045 + Math.log2(1+Math.max(0,combo)/20)*.018);
    return {leftHue:hue(pair[0],next[0]),rightHue:hue(pair[1],next[1]),intensity:Math.min(1,.44+boost+.29*pulse),pulse:pulse,travel:(beat%4)/4,pattern:pattern};
  }

  function drawGearRails(w, h, now, reduced) {
    if (w <= 0 || h <= 0) return;
    var raw = Math.max(0, now + ((Number(play.song.offsetMs)||0) + effectiveOffset())/1000);
    var f = railFrame(play.song, raw, play.feverLevel, play.combo, reduced);
    var width = Math.min(18, w*.044), core = Math.min(3.5, width*.28);
    gctx.save();
    for (var side=0; side<2; side++) {
      var x = side ? w-width : 0, edge = side ? w : 0, inside = side ? w-width : width;
      var hue = side ? f.rightHue : f.leftHue;
      var glow = gctx.createLinearGradient(edge,0,inside,0);
      glow.addColorStop(0, 'hsla('+hue+',100%,65%,'+(f.intensity*.72)+')');
      glow.addColorStop(.32, 'hsla('+hue+',100%,55%,'+(f.intensity*.36)+')');
      glow.addColorStop(1,'hsla('+hue+',100%,50%,0)');
      gctx.fillStyle=glow; gctx.fillRect(x,0,width,h);
      var rail = gctx.createLinearGradient(0,0,0,h);
      rail.addColorStop(0,'hsla('+((hue+25)%360)+',100%,75%,'+f.intensity+')');
      rail.addColorStop(.5,'hsla('+hue+',100%,64%,'+f.intensity+')');
      rail.addColorStop(1,'hsla('+((hue+330)%360)+',100%,80%,'+f.intensity+')');
      gctx.fillStyle=rail; gctx.fillRect(side?w-core:0,0,core,h);
      if (reduced) continue;
      // Four arrangements: paired upward sweep, counterflow, alternating chase, twin crown.
      var p = f.travel;
      if (f.pattern===0) p=1-p;
      else if (f.pattern===1) p=side?1-p:p;
      else if (f.pattern===2) p=(p+side*.5)%1;
      else p=Math.abs(1-2*p);
      var y=p*h, len=h*(.15+.15*f.pulse);
      var flare=gctx.createLinearGradient(0,y-len,0,y+len);
      flare.addColorStop(0,'hsla('+hue+',100%,75%,0)');
      flare.addColorStop(.5,'hsla('+hue+',100%,91%,'+Math.min(.88,f.intensity)+')');
      flare.addColorStop(1,'hsla('+hue+',100%,75%,0)');
      gctx.fillStyle=flare;
      var fw=Math.min(width,core+2+f.pulse*3);
      gctx.fillRect(side?w-fw:0,Math.max(0,y-len),fw,Math.min(h,y+len)-Math.max(0,y-len));
    }
    gctx.restore();
  }

  /* 가사가 비켜 갈 자리: 기어 위에서 bottom까지 떠 있는 노트와 롱노트의 [x, y, 폭, 높이] */
  function notesAbove(bottom) {
    if (!play || !play.playing || !geom.w) return [];
    var n = play.laneCount, laneW = geom.w / n, pps = getPxPerSec(), now = play.transport ? play.transport.time() : play.time || 0, out = [], far = now + (geom.judgeY + 40) / pps, lane, k, q, it, a, b, h;
    for (lane = 0; lane < n; lane++) for (k = 0, q = play.lanes[lane]; k < q.length; k++) {
      it = q[k]; if (it.t > far) break; if (it.state === 'done') continue;
      h = noteHeadRect('tap', 0, laneW).h; a = noteRefY(it.t, now, geom.judgeY, pps); b = it.type === 'hold' ? noteRefY(it.end, now, geom.judgeY, pps) : a;
      if (b - h / 2 > bottom || a + h / 2 < -10) continue;
      b = Math.max(-20, b - h / 2); a = Math.min(bottom + 20, a + h / 2); out.push([(lane + 0.11) * laneW, b, laneW * 0.78, a - b]);
    }
    for (k = 0; k < play.sides.length; k++) {
      it = play.sides[k]; if (it.state === 'done' || it.t > far) continue;
      a = noteRefY(it.t, now, geom.judgeY, pps); b = noteRefY(it.end, now, geom.judgeY, pps); if (b > bottom || a < -10) continue;
      b = Math.max(-20, b); out.push([pairLanes(it.side, n)[0] * laneW + 3, b, 2 * laneW - 6, Math.min(bottom + 20, a) - b]);
    }
    return out;
  }

  /* 기어 바탕(색 막, 칸, 칸 사이 줄, 위쪽 그늘)은 노래하는 동안 변하지 않으므로 한 장으로 그려 두고 붙인다. 보이는 모습은 전과 같다 */
  var gearBase = null, gearBaseKey = '';
  function paintGearBase(c, w, h, n, laneW, overlay) {
    var bgGrad = c.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, overlay ? 'rgba(10,6,26,0)' : 'rgba(10,6,26,0.55)'); /* 배경 그림 위의 어두운 막은 가사 뒤에 깐다(showtime.css .gear-stage::before) */ bgGrad.addColorStop(0.45, overlay ? 'rgba(12,7,32,0)' : 'rgba(15,8,37,0.4)'); bgGrad.addColorStop(0.7, overlay ? 'rgba(18,10,44,0.12)' : 'rgba(18,10,44,0.32)'); bgGrad.addColorStop(1, overlay ? 'rgba(24,14,56,0.28)' : 'rgba(24,14,56,0.5)');
    c.fillStyle = bgGrad; c.fillRect(0, 0, w, h);
    /* 레인 */
    for (var i = 0; i < n; i++) {
      var lx = i * laneW;
      c.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.045)';
      c.fillRect(lx, 0, laneW, h);
      if (i > 0) { c.fillStyle = overlay ? 'rgba(224,245,255,0.36)' : 'rgba(255,255,255,0.08)'; c.fillRect(lx - 0.5, 0, 1, h); }
    }
    /* 판정선 위쪽 페이드 그라데이션 */
    var topFade = c.createLinearGradient(0, 0, 0, 70);
    topFade.addColorStop(0, overlay ? 'rgba(7,5,18,0.2)' : 'rgba(7,5,18,0.85)'); topFade.addColorStop(1, 'rgba(7,5,18,0)');
    c.fillStyle = topFade; c.fillRect(0, 0, w, 70);
  }
  function drawGearBase(w, h, n, laneW, overlay) {
    var key = [gearCanvas.width, gearCanvas.height, n, !!overlay].join();
    if (gearBaseKey !== key) {
      gearBaseKey = key; gearBase = document.createElement('canvas'); gearBase.width = gearCanvas.width; gearBase.height = gearCanvas.height;
      var c = gearBase.getContext && gearBase.getContext('2d');
      if (c && gctx.drawImage) { c.setTransform(geom.dpr, 0, 0, geom.dpr, 0, 0); paintGearBase(c, w, h, n, laneW, overlay); } else gearBase = null;
    }
    if (gearBase) gctx.drawImage(gearBase, 0, 0, w, h); else paintGearBase(gctx, w, h, n, laneW, overlay);
  }

  function renderGear() {
    if (!gctx || !play) return;
    var w = geom.w, h = geom.h, judgeY = geom.judgeY, n = play.laneCount;
    var laneW = w / n;
    var now = play.time || 0;
    var pps = getPxPerSec();
    var wall = performance.now() / 1000;
    var hover = 0; try { hover = play.transport ? play.transport.time() : now; hover = hover - now; } catch (e) { hover = 0; }
    now = play.transport ? play.transport.time() : now;

    gctx.clearRect(0, 0, w, h);
    var bgState = bga && bga.state();
    var overlay = bgState && bgState.active, reduced = motionReduced();
    drawGearBase(w, h, n, laneW, overlay);

    drawGearRails(w, h, now, reduced);
    drawBeams(wall, w, judgeY, n, reduced);
    // Render local flashes beneath upcoming notes, so high combos never cover their heads.
    drawImpacts(wall, w, judgeY, n, reduced);
    /* BREAK 붉은 플래시: 노트보다 먼저 칠해 노트 색이 붉게 물들지 않게 한다 */
    if (wall - flash.t0 < 0.22 && flash.lane >= 0 && flash.lane < n) {
      var fa = 1 - (wall - flash.t0) / 0.22;
      gctx.fillStyle = 'rgba(255,51,85,' + (fa * 0.35).toFixed(3) + ')';
      gctx.fillRect(flash.lane * laneW, 0, laneW, h);
    }
    /* 사이드 노트 */
    for (var s = 0; s < play.sides.length; s++) {
      var sn = play.sides[s];
      if (sn.state === 'done') continue;
      var yHead = noteRefY(sn.t, now, judgeY, pps);
      var yTail = noteRefY(sn.end, now, judgeY, pps);
      if (yTail > h + 20) continue;
      if (yHead < -40) continue;
      var sx = pairLanes(sn.side, n)[0] * laneW + 3;
      var sw = 2 * laneW - 6;
      var top = Math.max(-20, yTail), bot = Math.min(h + 20, holdBodyBottom(sn, yHead, judgeY, now, pps));
      if (bot <= top) continue;
      var holding = sn.state === 'holding';
      gctx.save();
      var sg = gctx.createLinearGradient(sx, top, sx + sw, top);
      sg.addColorStop(0, hexToRgba('#3ce6ff', holding ? 0.55 : 0.30)); sg.addColorStop(0.5, hexToRgba('#7df3ff', holding ? 0.4 : 0.2)); sg.addColorStop(1, hexToRgba('#3ce6ff', holding ? 0.55 : 0.30));
      gctx.fillStyle = sg;
      roundRect(gctx, sx, top, sw, bot - top, 8); gctx.fill();
      gctx.strokeStyle = holding ? '#aef8ff' : 'rgba(120,240,255,0.9)';
      gctx.lineWidth = holding ? 2.5 : 2; gctx.stroke();
      /* 스캔라인 */
      gctx.globalAlpha = 0.35; gctx.strokeStyle = '#d8feff'; gctx.lineWidth = 1;
      for (var ly = top + ((now * 90) % 18); ly < bot; ly += 18) { gctx.beginPath(); gctx.moveTo(sx + 3, ly); gctx.lineTo(sx + sw - 3, ly); gctx.stroke(); }
      gctx.restore();
      /* A visible tail and bridge identify the chord as a two-key hold. */
      gctx.fillStyle = '#bafaff';
      roundRect(gctx, sx, top - 3, sw, 6, 3); gctx.fill();
      var shr = noteHeadRect('side', bot, laneW);
      drawNoteBlock(SIDE_COLOR, sx, shr.y, sw, shr.h);
    }

    /* 일반 노트 + 롱노트 */
    for (var lane = 0; lane < n; lane++) {
      var q = play.lanes[lane];
      var col = LANE_COLORS[lane];
      var cx = lane * laneW;
      var nw = laneW * 0.78, nx = cx + (laneW - nw) / 2;
      for (var k = 0; k < q.length; k++) {
        var it = q[k];
        if (it.state === 'done' && !(it.type === 'hold' && it.end > now && it.end - now <= .17)) continue;
        if (it.type === 'tap') {
          var y = noteRefY(it.t, now, judgeY, pps);
          if (y < -30) continue;
          if (y > h + 30) continue; /* 판정선 아래로 지나간 노트: 뒤 노트는 계속 그림 */
          var tr = noteHeadRect('tap', y, laneW), nh = tr.h;
          drawNoteBlock(col, nx, tr.y, nw, nh);
        } else { /* hold */
          var yH = noteRefY(it.t, now, judgeY, pps);
          var yT = noteRefY(it.end, now, judgeY, pps);
          if (yT > h + 30) continue;
          if (yH < -40 && it.state !== 'holding') continue;
          var bodyTop = Math.max(-10, yT), bodyBot = Math.min(h + 10, holdBodyBottom(it, yH, judgeY, now, pps));
          var holding2 = (it.state === 'holding');
          if (it.state !== 'done' && bodyBot > bodyTop) {
          gctx.save();
          var hg = gctx.createLinearGradient(nx, 0, nx + nw, 0);
          hg.addColorStop(0, hexToRgba(col, holding2 ? 0.55 : 0.26)); hg.addColorStop(0.5, hexToRgba(col, holding2 ? 0.4 : 0.18)); hg.addColorStop(1, hexToRgba(col, holding2 ? 0.55 : 0.26));
          gctx.fillStyle = hg;
          roundRect(gctx, nx, bodyTop, nw, Math.max(1, bodyBot - bodyTop), 6); gctx.fill();
          gctx.strokeStyle = hexToRgba(col, 0.9); gctx.lineWidth = holding2 ? 2.2 : 1.6; gctx.stroke();
          gctx.restore();
          if (it.state === 'pending') { var hhr = noteHeadRect('hold', yH, laneW); drawNoteBlock(col, nx, Math.max(-10, hhr.y), nw, hhr.h); }
          }
          /* 테일 캡 */
          gctx.fillStyle = 'rgba(255,255,255,0.85)'; roundRect(gctx, nx, Math.max(-12, yT - 5), nw, 10, 5); gctx.fill();
        }
      }
    }

    /* 판정선 */
    gctx.save();
    var lineGrad = gctx.createLinearGradient(0, 0, w, 0);
    lineGrad.addColorStop(0, 'rgba(56,232,255,0.9)'); lineGrad.addColorStop(0.5, '#ffffff'); lineGrad.addColorStop(1, 'rgba(255,79,216,0.9)');
    gctx.strokeStyle = lineGrad; gctx.lineWidth = 2.5; gctx.shadowColor = '#8ef2ff'; gctx.shadowBlur = 12;
    gctx.beginPath(); gctx.moveTo(2, judgeY); gctx.lineTo(w - 2, judgeY); gctx.stroke();
    gctx.restore();
    /* 판정선 아래 수용 영역 */
    for (var p = 0; p < n; p++) {
      var pcx = p * laneW + laneW / 2;
      gctx.fillStyle = hexToRgba(LANE_COLORS[p], 0.18);
      gctx.beginPath(); gctx.moveTo(pcx - laneW * 0.2, judgeY + 12); gctx.lineTo(pcx + laneW * 0.2, judgeY + 12); gctx.lineTo(pcx, judgeY + 24); gctx.closePath(); gctx.fill();
    }
  }
  function drawStar(ctx, cx, cy, spikes, outer, inner) {
    var rot = Math.PI / 2 * 3, step = Math.PI / spikes;
    ctx.beginPath(); ctx.moveTo(cx, cy - outer);
    for (var i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer); rot += step;
      ctx.lineTo(cx + Math.cos(rot) * inner, cy + Math.sin(rot) * inner); rot += step;
    }
    ctx.closePath(); ctx.fill();
  }

  /* ---------------- 메인 루프 ---------------- */
  var prevTs = 0;
  function mainLoop(ts) {
    requestAnimationFrame(mainLoop);
    var dt = Math.min(0.05, (ts - prevTs) / 1000 || 0.016); prevTs = ts;
    if (paused || document.hidden) return;
    if (screenName === 'play' && play && play.playing) {
      updatePlay(dt);
      renderGear();
      if (play && play.countIn && play.transport) drawCountIn(play.transport.time());
    }
  }

  /* ---------------- 일시정지 / 종료 ---------------- */
  function pauseGame() {
    if (!play || !play.playing || paused) return;
    var currentPlay = play;
    paused = true;
    if (typeof bga !== 'undefined' && bga) bga.pause();
    if (typeof show !== 'undefined' && show) show.pause();
    var pauseRequest = currentPlay.transport.pause();
    releaseAllKeys();
    $('#pause-overlay').hidden = false;
    pauseRequest.then(function (ok) {
      if (!ok && play === currentPlay && paused) {
        if (typeof bga !== 'undefined' && bga) bga.resume();
        if (typeof show !== 'undefined' && show) show.resume();
        armHoldRecovery(currentPlay);
        paused = false; $('#pause-overlay').hidden = true;
        toast('오디오를 일시정지하지 못했습니다. 다시 시도해 주세요.');
      }
    });
  }
  /* 「계속하기」: 멈춘 화면을 보며 3-2-1 뒤에 이어집니다. 세는 동안 누르고 있던 롱노트·SIDE는 그대로 이어집니다. */
  var resumeTimer = null, resumeDirect = false;
  function cancelResumeCount() {
    clearTimeout(resumeTimer); resumeTimer = null;
    var ov = $('#pause-overlay'); if (ov) ov.classList.remove('counting');
    var num = $('#resume-count'); if (num) num.textContent = '';
  }
  function beginResume() {
    if (!play || !paused || resumeTimer) return;
    /* 네 박자를 세다가 멈췄으면 아직 노래 전이므로 처음부터 다시 센다 */
    if (play.countIn) { startPlay(play.song.id, play.mode, play.diff); return; }
    if (resumeDirect) { resumeDirect = false; resumeGame(); return; } /* 직전에 소리를 못 켰으면 누른 순간 바로 켜기 */
    var current = play, left = 3;
    releaseAllKeys();
    $('#pause-overlay').classList.add('counting');
    (function tick() {
      if (play !== current || !paused) { cancelResumeCount(); return; }
      if (left === 0) { cancelResumeCount(); resumeGame(); return; }
      $('#resume-count').textContent = String(left--);
      resumeTimer = setTimeout(tick, 600);
    })();
  }
  function reclaimHeldKeys(now) {
    for (var lane = 0; lane < play.laneCount; lane++) {
      var id = keyIdForLane(lane);
      if (!heldKey(id) || reclaimHold(id, now)) continue;
      var side = sideOfLane(lane, play.laneCount);
      if (!side) continue;
      var pair = pairLanes(side, play.laneCount);
      var both = heldKey('L' + pair[0]) && heldKey('L' + pair[1]);
      if (both || (settings.easySide && pointerCounts[id])) reclaimHold(keyIdSide(side), now);
    }
  }
  function resumeGame() {
    if (!play || !paused) return;
    var currentPlay = play;
    currentPlay.transport.resume().then(function (ok) {
      if (play !== currentPlay || !paused) return;
      if (!ok) { resumeDirect = true; toast('오디오를 다시 시작하지 못했습니다. 계속 일시정지 상태입니다.'); return; }
      /* 실제 DJMAX 규칙: 일시정지 재개 시 FEVER 해제 */
      currentPlay.feverLevel = 1; currentPlay.feverGauge = 0; applyFeverVisual();
      armHoldRecovery(currentPlay);
      paused = false; resumeDirect = false;
      reclaimHeldKeys(currentPlay.transport.time());
      if (typeof bga !== 'undefined' && bga) bga.resume();
      if (typeof show !== 'undefined' && show) show.resume();
      $('#pause-overlay').hidden = true;
    });
  }
  /* 결과 화면 판정 보정 도우미: 이번 판 평균 시각 차이(ms, +는 늦게=SLOW).
   * |평균| >= 15ms이고 누른 판정이 20개 이상일 때만 오프셋 적용 버튼을 보여 줍니다.
   * 오프셋을 +로 올리면 판정 시계가 늦춰져 늦게 누르는 버릇이 보정됩니다(블루투스 +150ms 프리셋과 같은 방향). */
  function offsetAdvice(sumSec, n, currentMs) {
    var OFFSET_MIN = -400, OFFSET_MAX = 400; /* 설정 슬라이더 범위와 같음 */
    if (!(n > 0)) return { avgMs: 0, n: 0, show: false, delta: 0, next: currentMs };
    var avgMs = Math.round(sumSec / n * 1000);
    var delta = Math.round(avgMs / 5) * 5;
    var next = Math.max(OFFSET_MIN, Math.min(OFFSET_MAX, (Number(currentMs) || 0) + delta));
    return { avgMs: avgMs, n: n, show: Math.abs(avgMs) >= 15 && n >= 20 && next !== currentMs, delta: delta, next: next };
  }
  var lastOffsetAdvice = null;
  function renderOffsetAdvice(adv) {
    lastOffsetAdvice = adv;
    var box = $('#result-offset'), txt = $('#result-offset-text'), btn = $('#btn-apply-offset');
    if (box) box.hidden = !(adv && adv.n > 0);
    if (txt && adv && adv.n > 0) {
      var dir = adv.avgMs > 0 ? '늦게 누르는 편(SLOW)' : adv.avgMs < 0 ? '빨리 누르는 편(FAST)' : '딱 맞음';
      txt.textContent = '평균 타이밍 ' + (adv.avgMs > 0 ? '+' : '') + adv.avgMs + 'ms · ' + dir + ' · ' + adv.n + '타 기준';
    }
    if (btn) {
      btn.hidden = !(adv && adv.show);
      if (adv && adv.show) btn.textContent = '오프셋 ' + (adv.delta > 0 ? '+' : '') + adv.delta + 'ms 적용';
    }
  }
  function applyOffsetAdvice() {
    var adv = lastOffsetAdvice; if (!adv || !adv.show) return;
    if (headphoneSync && (headphoneSync.active() || adv.sessionOnly)) headphoneSync.apply(adv.next);
    else settings.offsetMs = adv.next;
    applySettings(); syncQuickControls();
    lastOffsetAdvice = null;
    var btn = $('#btn-apply-offset'); if (btn) btn.hidden = true;
    toast('판정 오프셋을 ' + (adv.next > 0 ? '+' : '') + adv.next + 'ms로 맞췄어요. 다음 판부터 적용돼요.');
  }
  function finishSong() {
    if (!play || !play.playing) return;
    if (bga) bga.stop();
    play.playing = false;
    var tr = play.transport; if (tr) { play.autoLateMs = tr.latencyMs ? tr.latencyMs() : 0; try { tr.stop(); } catch (e) {} play.transport = null; }
    if (play.autoTimers) { play.autoTimers.forEach(clearTimeout); play.autoTimers = []; }
    releaseAllKeys();
    paused = false; $('#pause-overlay').hidden = true;
    resetSideAlarmVisual();

    var total = play.totalJudge || 1;
    var rate = play.judged ? (play.sum / total) : 0; // 미판정 노트는 0점 처리(각 노트는 100점 만점)
    rate = Math.max(0, Math.min(100, rate));
    var score = Math.round(rate * 10000);
    var rank = rankForRate(rate);
    var pp = (play.breaks === 0 && play.sum === total * 100);
    var fc = (play.breaks === 0 && play.judged === total && total > 0);
    /* 놓친 SIDE·롱노트 끝은 BREAK 대신 MAX 1%로 셉니다. 배지와 기록은 그대로 두고, 「FULL COMBO!」 축하만 하나도 놓치지 않았을 때 띄웁니다. */
    var missed = play.counts['1'] || 0;
    var key = bestKey(play.song.id, play.mode, play.diff);
    pullStoredBest();
    var rawPrev = best[key];
    var prev = cleanBest(rawPrev);
    /* NEW BEST·첫 기록은 옛 채보 기록까지 포함한 표시 기록과 비교합니다. 저장은 새 키에만. */
    var shownPrev = getBest(play.song.id, play.mode, play.diff);
    var debugPlay = !!play.debugPlay;
    var isNew = !debugPlay && (!shownPrev || rate > shownPrev.rate + 0.001 || score > shownPrev.score);
    /* 기존 항목의 모르는 필드는 남기고, 숫자는 큰 값만 올립니다. 디버그 훅을 쓴 판은 저장하지 않음. */
    if (!debugPlay) best[key] = Object.assign({}, (rawPrev && typeof rawPrev === 'object') ? rawPrev : {}, {
      score: Math.max(score, prev ? prev.score : 0),
      rate: Math.max(rate, prev ? prev.rate : 0),
      rank: (prev && prev.rate > rate) ? prev.rank : rank,
      maxCombo: Math.max(play.maxCombo, prev ? prev.maxCombo : 0),
      breaks: play.breaks, fc: !!(fc || (prev && prev.fc)), pp: !!(pp || (prev && prev.pp)),
      maxFever: Math.max(play.maxFever, prev ? prev.maxFever : 1),
      playCount: (prev ? prev.playCount : finiteOr(rawPrev && rawPrev.playCount, 0)) + 1
    });
    var saved = debugPlay ? false : saveStore();

    /* 결과 화면 채우기 */
    $('#res-title').textContent = play.song.title;
    $('#res-meta').textContent = play.mode + ' · ' + play.diff + ' Lv.' + play.level + (play.song.custom ? ' · CUSTOM' : '');
    var rk = $('#result-rank'); rk.textContent = rank; rk.className = 'res-rank rank-' + rank;
    $('#badge-p').hidden = !pp; $('#badge-m').hidden = !fc;
    $('#result-rate').textContent = rate.toFixed(2) + '%';
    $('#result-score').textContent = fmtScore(score);
    $('#result-combo').textContent = play.maxCombo;
    $('#result-breaks').textContent = play.breaks;
    $('#result-fever').textContent = '×' + play.maxFever;
    $('#result-fast').textContent = play.fast;
    $('#result-slow').textContent = play.slow;
    $('#result-newbest').hidden = !isNew;
    var advice=offsetAdvice(play.offSum, play.offN, play.offsetAtStart + (play.autoLateMs || 0)); /* 자동으로 빼고 있던 지연까지 합친 값을 제안 */ advice.sessionOnly=play.sessionOffsetAtStart;
    renderOffsetAdvice(advice);
    /* 다음 목표 한 줄 (표시 전용) */
    var nextEl = $('#result-next');
    if (nextEl) {
      var msg;
      if (pp) msg = 'PERFECT PLAY! 모든 노트 MAX 100%예요. 💎';
      else if (fc && missed) msg = 'BREAK 0이에요! 놓친 SIDE나 롱노트 끝까지 맞히면 FULL COMBO예요.';
      else if (fc && rank === 'S') msg = 'FULL COMBO! 이제 모든 노트를 MAX 100%로 맞혀 보세요.';
      else if (rank === 'S') msg = 'S등급 달성! 이제 BREAK 0으로 MAX COMBO에 도전해 보세요.';
      else {
        var target = rank === 'A' ? 97 : rank === 'B' ? 90 : 80;
        var targetRank = rank === 'A' ? 'S' : rank === 'B' ? 'A' : 'B';
        var gap = target - rate;
        msg = gap < 0.01 ? (targetRank + '등급까지 0.01%도 안 남았어요! 한 번만 더!')
          : (targetRank + '등급까지 ' + gap.toFixed(2) + '% 남았어요.');
      }
      if (debugPlay) msg += ' 디버그 플레이라 기록하지 않았어요.';
      else if (!saved) msg += ' 이 기기에 기록을 저장하지 못했어요.';
      else if (!shownPrev) msg += ' 첫 기록이 이 기기에 저장됐어요.';
      else if (!isNew && shownPrev.previousRules) msg += ' 이전 채보 최고 기록(' + shownPrev.rate.toFixed(2) + '%)은 그대로 남아 있어요.';
      else if (isNew) msg += ' 내 최고 기록을 경신했어요!';
      if (play.fast + play.slow >= 8) {
        if (play.fast >= play.slow * 2) msg += ' 조금 빠르게 누르는 편이에요. 판정선을 보고 한 박자 여유를 둬 보세요.';
        else if (play.slow >= play.fast * 2) msg += ' 조금 늦게 누르는 편이에요. 노트가 닿기 직전에 미리 눌러 보세요.';
      }
      nextEl.textContent = msg;
    }
    var rows = JUDGE_VALUES.map(function (v) {
      return '<div class="res-judge-row' + (v === 100 ? ' j100' : '') + '"><span>MAX ' + v + '%</span><b>' + (play.counts[String(v)] || 0) + '</b></div>';
    });
    rows.push('<div class="res-judge-row jbreak"><span>BREAK</span><b>' + (play.counts['BREAK'] || 0) + '</b></div>');
    rows.push('<div class="res-judge-row"><span>FAST</span><b>' + play.fast + '</b></div>');
    rows.push('<div class="res-judge-row"><span>SLOW</span><b>' + play.slow + '</b></div>');
    $('#result-judges').innerHTML = rows.join('');
    showScreen('result');
    AUDIO.playSfx('result');
    if (typeof HITFEEL !== 'undefined' && HITFEEL) HITFEEL.result({ rank: rank, fc: fc && !missed, pp: pp });
    /* 공유 랭킹(js/rank.js) 기록 제출 훅 — 디버그 판은 null로 요약만 지운다. 오류가 나도 결과 화면·기록 저장은 그대로. */
    try {
      if (window.GEM_RANK && typeof window.GEM_RANK.onFinish === 'function') {
        window.GEM_RANK.onFinish(debugPlay ? null : {
          songId: play.song.id, songTitle: play.song.title, mode: play.mode, difficulty: play.diff,
          score: score, rate: rate, rank: rank, maxCombo: play.maxCombo, fc: fc, pp: pp,
          chartRev: play.song.chartRev || 1
        });
      }
    } catch (e) { /* 랭킹 연결 오류는 게임 진행에 영향을 주지 않는다 */ }
  }

  /* ---------------- 키보드 / 포인터 ---------------- */
  function releaseAllKeys() {
    Object.keys(pressCounts).forEach(function (k) { pressCounts[k] = 0; setPadDown(k, false); });
    Object.keys(pointerCounts).forEach(function (k) { setPadDown(k, false); });
    pointerKeys = {}; pointerCounts = {};
  }
  function interruptInput() {
    if (play && play.playing && !paused) pauseGame();
    else { if (resumeTimer) cancelResumeCount(); releaseAllKeys(); }
  }
  function handleKeyDown(e) {
    if (e.repeat) return;
    if (SYNC && !$('#sync-cal-modal').hidden) { if (e.code==='Escape') { e.preventDefault(); closeSyncCalibration(true); } return; }
    if (e.code === 'Escape') {
      if (!$('#custom-modal').hidden) { hideModal('#custom-modal'); refreshPreview(); return; }
      if (!$('#settings-modal').hidden) { hideModal('#settings-modal'); refreshPreview(); return; }
      if (!$('#pause-overlay').hidden) { if (resumeTimer) cancelResumeCount(); else beginResume(); return; }
      if (screenName === 'play' && play && play.playing) { pauseGame(); e.preventDefault(); }
      return;
    }
    if (screenName === 'title' && (e.code === 'Enter' || e.code === 'NumpadEnter')) {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      e.preventDefault(); goLobby(); return;
    }
    if (screenName !== 'play' || !play || !play.playing || (paused && !resumeTimer)) return;
    var map = CODE_TO_MODE[play.mode] || {};
    var keyId = null;
    if (map[e.code] !== undefined) keyId = 'L' + map[e.code];
    if (keyId === null) return;
    e.preventDefault();
    pressCounts[keyId] = (pressCounts[keyId] || 0) + 1;
    if (pressCounts[keyId] === 1 && !pointerCounts[keyId]) pressKey(keyId);
  }
  function handleKeyUp(e) {
    if (screenName !== 'play' || !play) return;
    var map = CODE_TO_MODE[play.mode] || {};
    var keyId = null;
    if (map[e.code] !== undefined) keyId = 'L' + map[e.code];
    if (keyId === null) return;
    pressCounts[keyId] = Math.max(0, (pressCounts[keyId] || 0) - 1);
    if (!heldKey(keyId)) releaseKey(keyId);
  }

  function bindPadEvents() {
    var pad = $('#touch-pad'); if (!pad) return;
    var padBtns = $$('.pad-btn', pad);
    padBtns.forEach(function (btn) {
      btn.addEventListener('pointerdown', function (e) {
        if (!play || !play.playing || (paused && !resumeTimer)) return;
        e.preventDefault();
        var keyId = btn.id === 'side-L' ? 'SL' : btn.id === 'side-R' ? 'SR' : 'L' + btn.getAttribute('data-lane');
        if (pointerKeys[e.pointerId]) return;
        pointerKeys[e.pointerId] = keyId;
        pointerCounts[keyId] = (pointerCounts[keyId] || 0) + 1;
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        if (pointerCounts[keyId] === 1 && !pressCounts[keyId]) pressKey(keyId, 'pointer');
      });
      var up = function (e) {
        var keyId = pointerKeys[e.pointerId]; if (!keyId) return;
        delete pointerKeys[e.pointerId];
        pointerCounts[keyId] = Math.max(0, (pointerCounts[keyId] || 0) - 1);
        if (!heldKey(keyId)) releaseKey(keyId);
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    /* 기어 터치: 판정선 밴드(하단 26%) + 전체 레인 탭 */
    var gs = $('#gear-stage');
    if (gs) {
      gs.addEventListener('pointerdown', function (e) {
        if (screenName !== 'play' || !play || !play.playing || (paused && !resumeTimer)) return;
        e.preventDefault();
        var rect = gs.getBoundingClientRect();
        var x = e.clientX - rect.left;
        var lane = Math.floor((x / rect.width) * play.laneCount);
        lane = Math.max(0, Math.min(play.laneCount - 1, lane));
        var keyId = 'L' + lane;
        if (pointerKeys[e.pointerId]) return;
        pointerKeys[e.pointerId] = keyId;
        pointerCounts[keyId] = (pointerCounts[keyId] || 0) + 1;
        try { gs.setPointerCapture(e.pointerId); } catch (err) {}
        if (pointerCounts[keyId] === 1 && !pressCounts[keyId]) pressKey(keyId, 'pointer');
      });
      var gup = function (e) {
        var keyId = pointerKeys[e.pointerId]; if (!keyId) return;
        delete pointerKeys[e.pointerId];
        pointerCounts[keyId] = Math.max(0, (pointerCounts[keyId] || 0) - 1);
        if (!heldKey(keyId)) releaseKey(keyId);
      };
      gs.addEventListener('pointerup', gup);
      gs.addEventListener('pointercancel', gup);
      gs.addEventListener('lostpointercapture', gup);
      gs.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
  }

  /* ======================================================================
   * 커스텀 곡 (Suno) 로딩 · 자동 채보 · 내보내기
   * ==================================================================== */
  function hideModal(sel) { var el = $(sel); if (el) el.hidden = true; }
  function showModal(sel) { var el = $(sel); if (el) el.hidden = false; if (ALBUM) ALBUM.preview.stop(); }
  function setCustomStatus(msg, kind) {
    var el = $('#custom-status'); if (!el) return;
    el.textContent = msg; el.className = 'custom-status' + (kind ? ' ' + kind : '');
  }
  function openCustomModal() {
    showModal('#custom-modal');
    setCustomStatus('오디오 파일을 선택하세요.', '');
  }
  function handleCustomAudio(file) {
    if (!file) return;
    var request = ++customAudioRequest;
    customJsonRequest++; customChartRequest++;
    customDraft.fileName = file.name || '';
    customDraft.buffer = null; customDraft.durationSec = 0;
    customDraft.charts = null; customDraft.jsonCharts = null; customDraft.songMeta = null;
    customDraft.title = ''; customDraft.artist = 'Suno AI'; customDraft.bpm = 0;
    var tEl = $('#custom-title'); if (tEl) tEl.value = '';
    var aEl = $('#custom-artist'); if (aEl) aEl.value = 'Suno AI';
    var bEl = $('#custom-bpm'); if (bEl) bEl.value = '';
    setCustomStatus('오디오를 분석하는 중…', '');
    AUDIO.decodeFile(file).then(function (buffer) {
      if (request !== customAudioRequest) return;
      customDraft.buffer = buffer;
      customDraft.durationSec = Math.round(buffer.duration * 100) / 100;
      var base = (file.name || 'SUNO TRACK').replace(/\.[^.]+$/, '');
      var bpmMatch = base.match(/(\d{2,3})\s*bpm/i) || base.match(/bpm\s*(\d{2,3})/i);
      customDraft.bpm = bpmMatch ? Number(bpmMatch[1]) : 0;
      var tEl = $('#custom-title'); if (tEl && !tEl.value.trim()) tEl.value = base.slice(0, 60);
      var bEl = $('#custom-bpm'); if (bEl && !bEl.value && customDraft.bpm) bEl.value = customDraft.bpm;
      customDraft.title = (tEl && tEl.value.trim()) || base;
      setCustomStatus('오디오 준비 완료 · ' + fmtTime(buffer.duration) + ' · ' + (customDraft.bpm || 'BPM 미입력') + (customDraft.bpm ? ' BPM' : '') + '. 자동 채보 생성을 누르세요.', 'ok');
    }).catch(function (err) {
      if (request !== customAudioRequest) return;
      customDraft.buffer = null;
      setCustomStatus('오디오를 읽지 못했습니다: ' + (err && err.message ? err.message : '지원하지 않는 형식'), 'err');
    });
  }
  function handleCustomJson(file) {
    if (!file) return;
    var request = ++customJsonRequest, audioRequest = customAudioRequest;
    customChartRequest++;
    customDraft.jsonCharts = null; customDraft.songMeta = null; customDraft.charts = null;
    var fr = new FileReader();
    fr.onload = function () {
      if (request !== customJsonRequest || audioRequest !== customAudioRequest) return;
      try {
        var json = JSON.parse(String(fr.result));
        var res = CHARTS.validateSunoChart(json);
        if (!res.ok) {
          setCustomStatus('채보 JSON 오류: ' + res.errors.slice(0, 2).join(' / '), 'err');
          return;
        }
        customDraft.jsonCharts = res.charts;
        customDraft.songMeta = res.song;
        customDraft.charts = res.charts;
        if (res.song.bpm) { customDraft.bpm = res.song.bpm; var bEl = $('#custom-bpm'); if (bEl) bEl.value = res.song.bpm; }
        var tEl = $('#custom-title'); if (tEl && !tEl.value.trim()) tEl.value = res.song.title;
        setCustomStatus('채보 JSON 확인 완료: ' + res.charts.length + '개 차트 (' + res.charts.map(function (c) { return c.mode + ' ' + c.difficulty; }).join(', ') + ')', 'ok');
      } catch (err) {
        setCustomStatus('JSON을 해석하지 못했습니다: ' + (err && err.message ? err.message : '형식 오류'), 'err');
      }
    };
    fr.onerror = function () {
      if (request === customJsonRequest && audioRequest === customAudioRequest) setCustomStatus('채보 JSON 파일을 읽지 못했습니다.', 'err');
    };
    fr.readAsText(file);
  }
  function autoBuildCharts(peaks, bpm, durationSec, seed) {
    var step = 60 / bpm / 4;
    var ev = [];
    var lastT = -1;
    peaks.forEach(function (p) {
      if (p.t < 1.5 || p.t > durationSec - 2) return;
      var qStep = Math.round(p.t / step);
      var q = qStep * step;
      if (q <= lastT + step * 0.75) return;
      lastT = q;
      ev.push({ t: Math.round(q * 10000) / 10000, s: p.strength });
    });
    if (ev.length < 12) {
      ev = [];
      var n = Math.floor((durationSec - 3.5) / (step * 2));
      for (var i = 0; i < n; i++) ev.push({ t: Math.round((1.6 + i * step * 2) * 10000) / 10000, s: (i % 4 === 0) ? 0.9 : 0.5 });
    }
    var rnd = CHARTS.mulberry32(seed || 777);
    var charts = [];
    ['4B', '5B', '6B'].forEach(function (mode, mi) {
      var n = CHARTS.LANE_COUNT[mode];
      ['NORMAL', 'HARD'].forEach(function (difficulty) {
        var hard = difficulty === 'HARD';
        var notes = [];
        var motif = Math.floor(rnd() * 8);
        var seq = 0;
        var lastLaneT = {};
        var sideCooldown = 0;
        for (var k = 0; k < ev.length; k++) {
          var e = ev[k];
          if (!hard && (k % 2 === 1) && e.s < 0.72) continue;
          var gapNext = (k + 1 < ev.length) ? (ev[k + 1].t - e.t) : 1;
          /* 사이드 트랙: 가끔, 간격이 충분할 때 */
          if (hard && sideCooldown <= 0 && k > 8 && e.s > 0.8 && gapNext > 0.9 && k % 23 === 0) {
            var side = (notes.filter(function (x) { return x.side; }).length % 2 === 0) ? 'L' : 'R';
            var holdS = Math.min(1.4, Math.max(0.55, gapNext * 0.6));
            notes.push({ t: e.t, side: side, hold: Math.round(holdS * 10000) / 10000 });
            sideCooldown = 1;
            continue;
          }
          sideCooldown = 0;
          var lane = (seq * (1 + (motif % 3)) + Math.floor(seq / 4)) % n;
          if (hard) lane = (seq + motif + Math.floor(seq / 8)) % n; else lane = (seq * 2 + motif) % n;
          seq++;
          if (lastLaneT[lane] !== undefined && e.t - lastLaneT[lane] < 0.09) continue;
          /* 사이드와 같은 절반 겹침 방지 */
          var half = Math.floor(n / 2);
          var blocked = notes.some(function (x) {
            if (!x.side) return false;
            var inHalf = x.side === 'L' ? lane < half : lane >= n - half;
            return inHalf && e.t >= x.t - 0.05 && e.t <= x.t + x.hold + 0.1;
          });
          if (blocked) continue;
          var isHold = (hard && e.s > 0.86 && gapNext > 0.42 && k % 9 === 3) || (!hard && e.s > 0.9 && gapNext > 0.55 && k % 15 === 5);
          if (isHold) {
            var hv = Math.min(0.48, Math.max(0.18, gapNext * 0.45));
            notes.push({ t: e.t, lane: lane, hold: Math.round(hv * 10000) / 10000 });
            lastLaneT[lane] = e.t + hv;
          } else {
            notes.push({ t: e.t, lane: lane });
            lastLaneT[lane] = e.t;
            if (hard && e.s > 0.85 && k % 8 === 0) {
              var l2 = (lane + 2) % n;
              if (!(lastLaneT[l2] !== undefined && e.t - lastLaneT[l2] < 0.09)) {
                notes.push({ t: e.t, lane: l2 }); lastLaneT[l2] = e.t;
              }
            }
          }
        }
        notes.sort(function (a, b) { return a.t - b.t; });
        var level = Math.max(2, Math.min(15, Math.round(notes.length / (durationSec / 15)) + (hard ? 2 : 0)));
        charts.push({ mode: mode, difficulty: difficulty, level: level, notes: notes });
      });
    });
    return charts;
  }
  function runAutoChart() {
    if (!customDraft.buffer) { setCustomStatus('먼저 오디오 파일을 선택하세요.', 'err'); return; }
    var bpmEl = $('#custom-bpm');
    var bpm = Number(bpmEl && bpmEl.value) || customDraft.bpm || 120;
    if (!(bpm >= 40 && bpm <= 300)) { setCustomStatus('BPM은 40~300 사이 숫자여야 합니다.', 'err'); return; }
    customDraft.bpm = bpm;
    var tEl = $('#custom-title'); customDraft.title = (tEl && tEl.value.trim()) || customDraft.fileName.replace(/\.[^.]+$/, '') || 'SUNO TRACK';
    var aEl = $('#custom-artist'); customDraft.artist = (aEl && aEl.value.trim()) || 'Suno AI';
    var request = ++customChartRequest, audioRequest = customAudioRequest;
    var buffer = customDraft.buffer, durationSec = customDraft.durationSec;
    setCustomStatus('온셋을 분석하는 중…', '');
    setTimeout(function () {
      if (request !== customChartRequest || audioRequest !== customAudioRequest) return;
      try {
        var peaks = AUDIO.analyzeOnsets(buffer, bpm);
        var charts = autoBuildCharts(peaks, bpm, durationSec, 4242);
        customDraft.jsonCharts = null; customDraft.songMeta = null;
        customDraft.charts = charts;
        var totalNotes = charts.reduce(function (a, c) { return a + c.notes.length; }, 0);
        setCustomStatus('자동 채보 완성 · 4B/5B/6B NORMAL·HARD · 총 ' + totalNotes + '노트 (온셋 ' + peaks.length + '개). 이 곡 플레이를 누르세요.', 'ok');
      } catch (err) {
        setCustomStatus('자동 채보에 실패했습니다: ' + (err && err.message ? err.message : '오류'), 'err');
      }
    }, 30);
  }
  function registerCustomSong() {
    if (!customDraft.buffer) { setCustomStatus('오디오 파일이 필요합니다.', 'err'); return null; }
    if (!customDraft.charts || !customDraft.charts.length) { setCustomStatus('자동 채보 생성 또는 채보 JSON을 먼저 준비하세요.', 'err'); return null; }
    var tEl = $('#custom-title'); var title = (tEl && tEl.value.trim()) || customDraft.title || 'SUNO TRACK';
    var aEl = $('#custom-artist'); var artist = (aEl && aEl.value.trim()) || 'Suno AI';
    var bpmEl = $('#custom-bpm'); var bpm = Number(bpmEl && bpmEl.value) || customDraft.bpm || 120;
    var meta = customDraft.songMeta || {};
    var id = 'custom-' + (customDraft.fileName || 'track').replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/^-+|-+$/g, '').slice(0, 24) + '-' + Math.floor(customDraft.durationSec);
    /* 한글 파일명은 이름이 지워져 길이가 같은 곡끼리 같은 id가 됩니다. 다른 파일이면 뒤에 번호를 붙여 앞 곡을 밀어내지 않게 합니다. */
    var baseId = id, fileName = customDraft.fileName;
    for (var no = 2; customSongs.some(function (s) { return s.id === id && s.fileName !== fileName; }); no++) id = baseId + '-' + no;
    var hue = meta.hue || '#38e8ff';
    var song = {
      id: id, title: title, artist: artist, bpm: bpm, durationSec: customDraft.durationSec || customDraft.buffer.duration,
      hue: hue, hue2: '#ff4fd8', style: '커스텀 곡 (Suno AI)', custom: true, fileName: fileName, audioBuffer: customDraft.buffer,
      offsetMs: Number(meta.offsetMs) || 0, music: null, charts: JSON.parse(JSON.stringify(customDraft.charts))
    };
    var idx = customSongs.findIndex(function (s) { return s.id === id; });
    if (idx >= 0) customSongs[idx] = song; else customSongs.unshift(song);
    if (customSongs.length > 5) customSongs.length = 5;
    lobby.songId = id;
    var first = song.charts[0]; lobby.mode = first.mode; lobby.diff = first.difficulty;
    return song;
  }
  function exportChartJson() {
    if (!customDraft.charts || !customDraft.charts.length) { setCustomStatus('내보낼 채보가 없습니다. 자동 채보를 생성하세요.', 'err'); return; }
    var tEl = $('#custom-title'); var title = (tEl && tEl.value.trim()) || customDraft.title || 'SUNO TRACK';
    var aEl = $('#custom-artist'); var artist = (aEl && aEl.value.trim()) || 'Suno AI';
    var bpmEl = $('#custom-bpm'); var bpm = Number(bpmEl && bpmEl.value) || customDraft.bpm || 120;
    var payload = {
      schema: CHARTS.SCHEMA_VERSION,
      song: {
        id: 'suno-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24),
        title: title, artist: artist, bpm: bpm, durationSec: customDraft.durationSec || 0,
        audio: 'songs/' + (customDraft.fileName || 'suno-track.mp3'), offsetMs: 0, hue: '#38e8ff'
      },
      charts: customDraft.charts
    };
    try {
      var blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = (title.replace(/[^\w가-힣 -]+/g, '').trim() || 'suno-chart') + '.chart.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      setCustomStatus('채보 JSON을 내보냈습니다 (' + (customDraft.charts.map(function (c) { return c.mode + ' ' + c.difficulty; }).join(', ')) + ').', 'ok');
    } catch (err) {
      setCustomStatus('내보내기에 실패했습니다: ' + (err && err.message ? err.message : '오류'), 'err');
    }
  }

  /* ======================================================================
   * 이벤트 바인딩
   * ==================================================================== */
  function goLobby() {
    AUDIO.resume();
    AUDIO.playSfx('ui');
    showScreen('lobby');
  }
  function bindUI() {
    $('#btn-title-start').addEventListener('click', goLobby);
    if (SYNC) bindSyncCalibration();
    if (ALBUM) {
      var list = $('#song-list'); ALBUM.bindList(list.parentElement,list,function(id){selectAlbumSong(id,false);});
      $('#btn-preview').addEventListener('click',function(){settings.previewOn=!settings.previewOn;AUDIO.resume();saveStore();refreshPreview();});
      window.addEventListener('pagehide',function(){ALBUM.preview.stop();});
      document.addEventListener('visibilitychange',function(){if(document.hidden) ALBUM.preview.stop();else refreshPreview();});
    }
    $$('.mode-tab').forEach(function (el) {
      el.addEventListener('click', function () {
        if (el.disabled) return;
        packagedLoadToken++; previewDuringLoad=false; loadingSongId=null; lobby.mode = el.getAttribute('data-mode'); syncLobbySelection(); renderDetail(); refreshPreview(); AUDIO.playSfx('ui');
      });
    });
    $$('.diff-tab').forEach(function (el) {
      el.addEventListener('click', function () {
        if (el.disabled) return;
        packagedLoadToken++; previewDuringLoad=false; loadingSongId=null; lobby.diff = el.getAttribute('data-diff'); renderDetail(); refreshPreview(); AUDIO.playSfx('ui');
      });
    });
    $('#btn-play').addEventListener('click', function () {
      syncLobbySelection();
      startPlay(lobby.songId, lobby.mode, lobby.diff);
    });
    $('#btn-mute').addEventListener('click', function () {
      settings.muted = !settings.muted; AUDIO.resume(); applySettings(); syncQuickControls(); saveStore();
    });
    $('#btn-settings').addEventListener('click', function () { syncQuickControls(); showModal('#settings-modal'); });
    $('#btn-settings-close').addEventListener('click', function () { hideModal('#settings-modal'); refreshPreview(); });
    $('#btn-custom').addEventListener('click', openCustomModal);
    $('#btn-custom-close').addEventListener('click', function () { hideModal('#custom-modal'); refreshPreview(); });
    $('#custom-audio').addEventListener('change', function (e) { handleCustomAudio(e.target.files && e.target.files[0]); });
    $('#custom-json').addEventListener('change', function (e) { handleCustomJson(e.target.files && e.target.files[0]); });
    $('#btn-auto-chart').addEventListener('click', function () { AUDIO.resume(); runAutoChart(); });
    $('#btn-export-chart').addEventListener('click', exportChartJson);
    $('#btn-custom-play').addEventListener('click', function () {
      var song = registerCustomSong();
      if (!song) return;
      hideModal('#custom-modal');
      renderLobby(); showScreen('lobby');
      toast('커스텀 곡 「' + song.title + '」이(가) 추가되었습니다. PLAY를 누르세요.', 2600);
    });
    /* 빠른 설정/설정 모달 슬라이더 */
    bindRange('#quick-speed', function (v) { settings.speed = Number(v); }, function (v) { return Number(v).toFixed(1); });
    bindRange('#quick-offset', function (v) { setManualOffset(Number(v)); }, function (v) { return (v > 0 ? '+' : '') + Math.round(v) + 'ms'; });
    bindRange('#quick-opacity', function (v) { settings.gearOpacity = Number(v); }, function (v) { return Math.round(v) + '%'; });
    bindRange('#quick-brightness', function (v) { settings.bgBrightness = Number(v) / 100; }, function (v) { return Math.round(v) + '%'; });
    bindRange('#set-speed', function (v) { settings.speed = Number(v); }, function (v) { return Number(v).toFixed(1); });
    bindRange('#set-offset', function (v) { setManualOffset(Number(v)); }, function (v) { return (v > 0 ? '+' : '') + Math.round(v) + 'ms'; });
    bindRange('#set-opacity', function (v) { settings.gearOpacity = Number(v); }, function (v) { return Math.round(v) + '%'; });
    bindRange('#set-brightness', function (v) { settings.bgBrightness = Number(v) / 100; }, function (v) { return Math.round(v) + '%'; });
    bindRange('#set-volume', function (v) { settings.volume = Number(v) / 100; }, function (v) { return Math.round(v) + '%'; });
    var presetBt = $('#btn-preset-bt');
    if (presetBt) presetBt.addEventListener('click', function () {
      if (headphoneSync) headphoneSync.apply(150); else settings.offsetMs = 150; applySettings(); syncQuickControls();
      toast('이어폰 임시 프리셋: +150ms를 이번 접속에 적용했어요.', 2400);
    });
    var presetReset = $('#btn-preset-reset');
    if (presetReset) presetReset.addEventListener('click', function () {
      if(headphoneSync)headphoneSync.clear(); settings.offsetMs = 0; settings.speed = 4.0; applySettings(); syncQuickControls();
      toast('오프셋 0ms · 속도 4.0 기본값으로 되돌렸어요.', 2400);
    });
    bindCheck('#set-sfx', 'sfx'); bindCheck('#set-keysfx', 'keySfx'); bindCheck('#set-fastslow', 'showFastSlow');
    bindCheck('#set-sidealarm', 'showSideAlarm'); bindCheck('#set-haptic', 'haptic');
    var keySwitchSel = $('#set-keyswitch');
    if (keySwitchSel) keySwitchSel.addEventListener('change', function () {
      settings.keySwitch = keySwitchSel.value; settings.keySwitch = keySwitchOf(); applySettings();
      if (AUDIO.playKey) AUDIO.playKey({ lane: 2, value: 100 }); /* 고르면 바로 한 번 들려줌 */
    });
    var hitShapeSel = $('#set-hitshape');
    if (hitShapeSel) hitShapeSel.addEventListener('change', function () { settings.hitShape = GEM_LOOKS[hitShapeSel.value] ? hitShapeSel.value : 'gem'; applySettings(); });
    bindCheck('#set-easyside', 'easySide');
    bindCheck('#set-show', 'showOn');
    bindCheck('#set-bga', 'bgaOn'); bindCheck('#set-lyrics', 'lyricsOn');
    bindCheck('#set-reducemotion', 'reduceMotion');
    /* 플레이 컨트롤 */
    $('#btn-pause').addEventListener('click', pauseGame);
    $('#btn-resume').addEventListener('click', beginResume);
    $('#btn-restart').addEventListener('click', function () {
      if (!play) return; var s = play.song.id, m = play.mode, d = play.diff;
      stopTransport(); paused = false; $('#pause-overlay').hidden = true; startPlay(s, m, d);
    });
    $('#btn-quit').addEventListener('click', function () {
      stopTransport(); paused = false; $('#pause-overlay').hidden = true; showScreen('lobby');
    });
    var applyOff = $('#btn-apply-offset'); if (applyOff) applyOff.addEventListener('click', applyOffsetAdvice);
    $('#btn-retry').addEventListener('click', function () {
      if (play) startPlay(play.song.id, play.mode, play.diff);
    });
    $('#btn-back-lobby').addEventListener('click', function () { showScreen('lobby'); });
    /* 오버레이 바깥 클릭으로 모달 닫기 */
    ['#settings-modal', '#custom-modal'].forEach(function (sel) {
      var el = $(sel);
      el.addEventListener('click', function (e) { if (e.target === el) { el.hidden = true; refreshPreview(); } });
    });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', interruptInput);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) interruptInput();
    });
    window.addEventListener('resize', function () { if (screenName === 'play') resizeGear(); });
    /* 전체화면을 켜고 끄거나 주소창이 접힐 때처럼 노트 판 크기만 바뀌는 경우에도 판정선과 터치 칸을 바로 다시 맞춘다. 노래 시계는 그대로 흐른다 */
    var stageBox = $('#gear-stage');
    if (stageBox && typeof ResizeObserver === 'function') new ResizeObserver(function () {
      if (screenName !== 'play') return;
      var r = stageBox.getBoundingClientRect();
      if (Math.abs(r.width - geom.w) > 0.5 || Math.abs(r.height - geom.h) > 0.5) resizeGear();
    }).observe(stageBox);
    if (typeof window.GemFullscreen !== 'undefined') window.GemFullscreen.create(document, Array.prototype.slice.call(document.querySelectorAll('.btn-full')), toast);
    document.addEventListener('pointerup', function (e) {
      var keyId = pointerKeys[e.pointerId];
      if (keyId) { delete pointerKeys[e.pointerId]; pointerCounts[keyId] = Math.max(0, (pointerCounts[keyId] || 0) - 1); if (!heldKey(keyId)) releaseKey(keyId); }
    });
    bindPadEvents();
    /* iPad 드래그 글자 선택 방지 (입력창 제외) */
    ['selectstart', 'contextmenu'].forEach(function (type) {
      document.addEventListener(type, function (e) {
        var t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
        e.preventDefault();
      });
    });
  }
  /* Separate ephemeral output-specific offset from persisted manual settings. */
  function effectiveOffset() { return headphoneSync ? headphoneSync.effective(settings.offsetMs) : (Number(settings.offsetMs)||0); }
  function setManualOffset(ms) { if(headphoneSync && headphoneSync.active()) headphoneSync.apply(ms); else settings.offsetMs=ms; }
  function syncTemporaryLabel() {
    var on=headphoneSync.active(),clear=$('#btn-sync-clear'),label=$('#sync-session-status');
    if(clear)clear.hidden=!on;
    if(label)label.textContent=on?'임시 '+(effectiveOffset()>0?'+':'')+effectiveOffset()+'ms':'';
  }
  function resetTemporarySync(message) {
    if (!headphoneSync || !headphoneSync.active()) return;
    headphoneSync.clear(); syncQuickControls();
    if (lastOffsetAdvice && lastOffsetAdvice.sessionOnly) { lastOffsetAdvice=null; var advise=$('#btn-apply-offset'); if(advise)advise.hidden=true; }
    if (play && play.playing && play.transport) {
      if (!paused) pauseGame();
      play.transport.setOffsetMs((Number(play.song.offsetMs)||0)+effectiveOffset());
      if (play.transport.setAutoLatency) play.transport.setAutoLatency(effectiveOffset() === 0);
      play.offsetAtStart=effectiveOffset();play.sessionOffsetAtStart=false;play.offSum=0;play.offN=0;
    }
    if (message) toast(message,3200);
  }
  function stopSyncBeats() { ++syncRequest; if(syncBeats){syncBeats.stop();syncBeats=null;} if(syncMeter)syncMeter.clear(); }
  function closeSyncCalibration(resumePreview) {
    if(!SYNC)return;
    var modal=$('#sync-cal-modal'); if(!modal||modal.hidden)return;
    stopSyncBeats();modal.hidden=true; if(resumePreview)refreshPreview();
  }
  function updateCalibration() {
    var result=syncMeter.result();
    $('#sync-cal-count').textContent=result.count+' / 8';
    $('#sync-cal-progress').value=Math.min(8,result.count);
    $('#sync-cal-value').textContent=result.count?(result.ms>0?'+':'')+result.ms+' ms':'— ms';
    $('#sync-cal-apply').disabled=!result.ready;
    $('#sync-cal-hint').textContent=result.ready?'측정 완료! 임시 적용을 누르면 이번 접속에 반영됩니다.':'삑 소리마다 한 번씩 TAP 하세요. Space 또는 Tab도 가능해요.';
  }
  function sinkChanged() {
    if(SYNC && !$('#sync-cal-modal').hidden) closeSyncCalibration(true);
    resetTemporarySync('오디오 기기 변경 감지: 이어폰 보정을 해제했어요.');
  }
  function startCalibration() {
    if (settings.muted || !(settings.volume>0)) { toast('소리와 볼륨을 먼저 켜 주세요.'); return; }
    if (screenName!=='lobby') return;
    hideModal('#settings-modal');
    showModal('#sync-cal-modal');stopSyncBeats();updateCalibration();
    $('#sync-cal-hint').textContent='소리를 기다려 주세요…';
    var token=syncRequest;
    AUDIO.resume().then(function(ok){
      if(token!==syncRequest||$('#sync-cal-modal').hidden)return;
      var ctx=AUDIO.getContext();if(!ok||!ctx){$('#sync-cal-hint').textContent='오디오를 시작하지 못했어요. 다시 측정해 주세요.';return;}
      if(ctx!==sinkContext&&ctx.addEventListener){sinkContext=ctx;ctx.addEventListener('sinkchange',sinkChanged);}
      syncBeats=SYNC.createBeats(ctx,settings.volume,function(){if(token===syncRequest){$('#sync-cal-hint').textContent='소리 연결이 끊겼어요. 다시 측정해 주세요.';$('#sync-cal-apply').disabled=true;syncMeter.clear();}});
      syncMeter.begin(syncBeats.begin());$('#sync-cal-tap').focus();
      $('#sync-cal-hint').textContent='삑 소리가 들릴 때마다 한 번씩 누르세요.';
    });
  }
  function tapCalibration() {
    var ctx=AUDIO.getContext();
    if(ctx&&syncBeats&&syncMeter.tap(ctx.currentTime))updateCalibration();
  }
  function bindSyncCalibration() {
    $('#btn-sync-cal').addEventListener('click',startCalibration);
    $('#btn-settings-cal').addEventListener('click',startCalibration);
    $('#btn-sync-clear').addEventListener('click',function(){resetTemporarySync('이어폰 보정을 해제하고 기존 싱크로 복구했어요.');});
    $('#sync-cal-close').addEventListener('click',function(){closeSyncCalibration(true);});
    $('#sync-cal-retry').addEventListener('click',startCalibration);
    $('#sync-cal-tap').addEventListener('click',tapCalibration);
    $('#sync-cal-tap').addEventListener('keydown',function(e){if(!e.shiftKey&&(e.code==='Tab'||e.code==='Space'||e.code==='Enter')){if(e.code==='Tab'&&syncMeter.result().ready)return;e.preventDefault();if(!e.repeat)tapCalibration();}});
    $('#sync-cal-apply').addEventListener('click',function(){
      var r=syncMeter.result();if(!r.ready)return;
      headphoneSync.apply(r.ms);syncQuickControls();closeSyncCalibration(true);
      toast('이어폰 임시 싱크 '+(r.ms>0?'+':'')+r.ms+'ms 적용',2800);
    });
    $('#sync-cal-modal').addEventListener('click',function(e){if(e.target===this)closeSyncCalibration(true);});
    SYNC.watchDevice(navigator.mediaDevices,sinkChanged);
    window.addEventListener('pagehide',function(){closeSyncCalibration(false);resetTemporarySync();});
    window.addEventListener('pageshow',function(e){if(e.persisted)resetTemporarySync();});
    document.addEventListener('visibilitychange',function(){if(document.hidden)closeSyncCalibration(false);});
  }

  function bindRange(sel, setter, fmt) {
    var el = $(sel); if (!el) return;
    el.addEventListener('input', function () {
      setter(el.value); applySettings(); syncQuickControls();
      if (play) { var sp = $('#mini-speed'), ssp = $('#side-speed'); if (sp) sp.textContent = Number(settings.speed).toFixed(1); if (ssp) ssp.textContent = Number(settings.speed).toFixed(1); }
    });
  }
  function bindCheck(sel, name) {
    var el = $(sel); if (!el) return;
    el.addEventListener('change', function () { settings[name] = !!el.checked; applySettings(); });
  }

  /* ======================================================================
   * 공개 API + 검증용 훅
   * ==================================================================== */
  function getState() {
    var p = play;
    var countsCopy = {};
    if (p) Object.keys(p.counts).forEach(function (k) { countsCopy[k] = p.counts[k]; });
    return {
      bga: bga ? bga.state() : null,
      screen: screenName, playing: !!(p && p.playing && !paused), paused: !!paused,
      songId: p ? p.song.id : null, title: p ? p.song.title : null, mode: p ? p.mode : null, difficulty: p ? p.diff : null,
      time: p && p.transport ? Math.max(0, p.transport.time()) : (p ? p.time : 0),
      duration: p && p.song ? p.song.durationSec : 0,
      judge: p ? {
        combo: p.combo, maxCombo: p.maxCombo, feverLevel: p.feverLevel, feverGauge: Math.round(p.feverGauge * 10) / 10,
        rate: Math.round(p.rate * 100) / 100, score: p.score, breaks: p.breaks, counts: countsCopy,
        fast: p.fast, slow: p.slow, notesTotal: p.totalJudge, notesDone: p.judged, maxFever: p.maxFever
      } : null,
      lastJudgment: p ? p.lastJudgment : null, lastJudgeAt: p ? p.lastJudgeAt : 0,
      settings: { speed: settings.speed, offsetMs: effectiveOffset(), gearOpacity: settings.gearOpacity },
      customSongs: customSongs.map(function (s) { return { id: s.id, title: s.title, bpm: s.bpm, charts: s.charts.map(function (c) { return c.mode + ' ' + c.difficulty; }) }; })
    };
  }

  function markDebugPlay() { if (play) play.debugPlay = true; }
  var debug = {
    keyDown: function (k) {
      markDebugPlay();
      var keyId = (k === 'L' || k === 'R') ? ('S' + k) : ('L' + k);
      pressCounts[keyId] = (pressCounts[keyId] || 0) + 1;
      if (pressCounts[keyId] === 1 && !pointerCounts[keyId]) pressKey(keyId);
    },
    keyUp: function (k) {
      markDebugPlay();
      var keyId = (k === 'L' || k === 'R') ? ('S' + k) : ('L' + k);
      pressCounts[keyId] = Math.max(0, (pressCounts[keyId] || 0) - 1);
      if (!heldKey(keyId)) releaseKey(keyId);
    },
    /* 다가오는 노트들을 실제 타이밍으로 자동 입력(검증용) */
    autoPlay: function (ms) {
      if (!play || !play.playing) return { ok: false };
      markDebugPlay();
      var now = play.transport.time();
      var horizon = now + (ms || 4000) / 1000 + 0.05;
      var count = 0;
      function findPending(laneOrSide, isSide) {
        var q = isSide ? play.sides : play.lanes[laneOrSide];
        for (var i = 0; i < q.length; i++) if (q[i].state === 'pending') return q[i];
        return null;
      }
      for (var lane = 0; lane < play.lanes.length; lane++) {
        var q = play.lanes[lane];
        for (var i = 0; i < q.length && count < 260; i++) {
          var it = q[i];
          if (it.state !== 'pending' || it.t > horizon) break;
          var id = 'L' + lane + '@' + it.t;
          if (play.scheduled[id]) continue; play.scheduled[id] = true;
          var delay = Math.max(0, (it.t - now) * 1000 - 25);
          (function (it2, lane2, delay2) {
            play.autoTimers.push(setTimeout(function () { if (play && play.playing) { pressKey('L' + lane2); if (it2.type === 'hold') { var rel = Math.max(0, (it2.end - it2.t) * 1000); play.autoTimers.push(setTimeout(function () { if (play && play.playing) releaseKey('L' + lane2); }, rel)); } else play.autoTimers.push(setTimeout(function () { if (play && play.playing) releaseKey('L' + lane2); }, 40)); } }, delay2));
          })(it, lane, delay);
          count++;
        }
      }
      play.sides.forEach(function (sn) {
        if (sn.state !== 'pending' || sn.t > horizon) return;
        var id = 'S' + sn.side + '@' + sn.t;
        if (play.scheduled[id]) return; play.scheduled[id] = true;
        var delay = Math.max(0, (sn.t - now) * 1000 - 25);
        play.autoTimers.push(setTimeout(function () { if (play && play.playing) { pressKey('S' + sn.side); var rel = Math.max(0, (sn.end - sn.t) * 1000); play.autoTimers.push(setTimeout(function () { if (play && play.playing) releaseKey('S' + sn.side); }, rel)); } }, delay));
        count++;
      });
      return { ok: true, scheduled: count };
    },
    /* 남은 노트를 지정 판정값으로 일괄 처리 후 결과 화면(검증·데모용) */
    complete: function (value) {
      if (!play || !play.playing) return false;
      markDebugPlay();
      var v = (typeof value === 'number') ? value : 100;
      play.lanes.forEach(function (q) {
        q.forEach(function (it) {
          if (it.state === 'pending') {
            if (it.type === 'tap') { applyJudge(v, 0, { silent: true }); }
            else { applyJudge(v, 0, { silent: true }); applyJudge(v, 0, { silent: true }); }
            it.state = 'done';
          } else if (it.state === 'holding') { applyJudge(v, 0, { silent: true }); it.state = 'done'; }
        });
      });
      play.sides.forEach(function (sn) {
        if (sn.state === 'pending') { applyJudge(v, 0, { silent: true }); applyJudge(v, 0, { silent: true }); sn.state = 'done'; }
        else if (sn.state === 'holding') { applyJudge(v, 0, { silent: true }); sn.state = 'done'; }
      });
      finishSong();
      return true;
    },
    finish: function () { if (play && play.playing) { markDebugPlay(); finishSong(); return true; } return false; },
    hitAt: function (time, laneOrSide) {
      if (!play) return false;
      markDebugPlay();
      var isSide = laneOrSide === 'L' || laneOrSide === 'R';
      var t = Number(time);
      if (isSide) {
        for (var i = 0; i < play.sides.length; i++) {
          var sn = play.sides[i];
          if (sn.state === 'pending' && sn.side === laneOrSide && Math.abs(sn.t - t) <= 0.19) {
            var v = valueForDt(t - sn.t); sn.state = 'holding'; sn.headVal = v; sn.nextTick = t + 0.25; sn.dt = t - sn.t; applyJudge(v, t - sn.t, { hit: true }); return true;
          }
        }
        return false;
      }
      var q = play.lanes[laneOrSide];
      if (!q) return false;
      for (var k = 0; k < q.length; k++) {
        var it = q[k];
        if (it.state !== 'pending') continue;
        if (Math.abs(it.t - t) <= 0.19) { var v2 = valueForDt(t - it.t); if (it.type === 'tap') { it.state = 'done'; applyJudge(v2, t - it.t, { hit: true }); } else { it.state = 'holding'; it.headVal = v2; it.nextTick = t + 0.25; it.dt = t - it.t; applyJudge(v2, t - it.t, { hit: true }); } return true; }
      }
      return false;
    }
  };

  function init() {
    loadStore();
    if (window.GEM_BGA && window.GEM_BGA_SCENES && $('#bga-canvas') && $('#bga-lyrics')) {
      bga = window.GEM_BGA.create($('#bga-canvas'), $('#bga-lyrics'), window.GEM_BGA_SCENES,
        window.GEM_LYRIC_STAGE && $('#lyric-canvas') ? window.GEM_LYRIC_STAGE.create($('#lyric-canvas'), document, { notes: notesAbove }) : null);
    }
    if (window.GEM_SHOW && $('#show-canvas')) {
      show = window.GEM_SHOW.create($('#show-canvas'), { gearRect: function () { var g = $('#gear-stage'); return g ? g.getBoundingClientRect() : null; } });
    }
    initBg();
    bindUI();
    applySettings();
    syncLobbySelection();
    renderLobby();
    showScreen('title');
    if (storeNotice) toast(storeNotice, 3600);
    requestAnimationFrame(mainLoop);
    if (AUDIO.setFlags) AUDIO.setFlags({ sfx: settings.sfx, keySfx: settings.keySfx });
  }

  window.GEM_APP = {
    init: init, getState: getState, showScreen: showScreen,
    startPlay: startPlay, backToLobby: function () { stopTransport(); showScreen('lobby'); }
  };
  if (DEBUG_ON) {
    window.GEM_APP.debug = debug;
    window.GEM_APP._internal = { get play() { return play; }, getSettings: function () { return settings; }, getBest: function () { return best; },
      motionReduced: motionReduced, get bgParticles() { return bgParticles; } };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
