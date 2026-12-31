/* DJ서광비트Gem — js/rank.js
 * 공유 랭킹보드: Supabase RPC(dj_gem_*) 연동 + 기기 localStorage(dj_seogwang_gem_v1) 폴백.
 *  · 게임 기록 저장소(dj_seogwang_gem_v1)는 읽기만 한다(원본 구조·저장 로직은 js/game.js가 그대로 맡는다).
 *    랭킹 토큰·닉네임 캐시는 별도 키(dj_seogwang_gem_rank_*)에 둔다.
 *  · 서버 SQL이 아직 적용되지 않았거나(404) 오프라인이면, 기기 기록을 읽어 내 곡별 최고기록과
 *    종합 합산 점수(8곡 최고점 합)를 보여 준다.
 *  · 전역: window.GEM_RANK = { onFinish, open, close }
 */
(function () {
  'use strict';

  var RPC_BASE = 'https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/';
  var API_KEY = 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN';
  var GAME_KEY = 'dj_seogwang_gem_v1';
  var TOKEN_KEY = 'dj_seogwang_gem_rank_token_v1';
  var NICK_KEY = 'dj_seogwang_gem_rank_nick_v1';
  var PENDING_KEY = 'dj_seogwang_gem_rank_pending_v1'; // 끝낸 판 가운데 아직 서버에 닿지 못한 기록
  var SONG_IDS = ['chef-rap', 'dream-checkpoint', 'first-greeting-b', 'first-train-a', 'first-travel', 'one-kind-word-b', 'smokefree-a', 'today-cup-smile'];
  /* 차트 파일이 아직 없을 때만 쓰는 기본 제목(실제로는 songs/*.js → js/charts.js의 제목을 쓴다). */
  var FALLBACK_TITLES = {
    'chef-rap': '불꽃 앞의 우리',
    'dream-checkpoint': '꿈의 체크포인트',
    'first-greeting-b': '먼저 인사해',
    'first-train-a': '첫차보다 빠른 발걸음',
    'first-travel': '여행의 첫인사',
    'one-kind-word-b': '뒷말 대신 한마디',
    'smokefree-a': '연기 없이 더 멋져',
    'today-cup-smile': '오늘의 한 잔, 오늘의 미소'
  };
  var MODES = ['4B', '5B', '6B'];
  var DIFFS = ['NORMAL', 'HARD', 'MAXIMUM'];
  var RANKS = ['S', 'A', 'B', 'C'];
  var LIMIT = 50;
  var MODE_LIMIT = 10;              // 곡별 「전체」에서 4B·5B·6B 칸마다 보여 줄 사람 수
  var MAX_TOTAL = 8000000;

  var state = {
    token: null, nickname: null,
    server: 'unknown',            // 'unknown' | 'ok' | 'down'
    profileLoading: false, savingName: false, syncing: false,
    tab: 'total', songId: SONG_IDS[0], mode: '', diff: '',
    modalOpen: false, nameNote: null, resultSongId: null,
    profileReq: 0, totalReq: 0, songReq: 0, resultReq: 0, flushing: false
  };
  var bound = false;

  function by(id) { return document.getElementById(id); }
  function num(v) { return (v === null || v === undefined || v === '') ? NaN : Number(v); }
  function h(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
  function fmt(n) { var v = Math.round(Number(n) || 0); return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fmtRate(r) { return (Number(r) || 0).toFixed(2) + '%'; }
  function rankFor(rate) { return rate >= 97 ? 'S' : rate >= 90 ? 'A' : rate >= 80 ? 'B' : 'C'; }
  function readRaw(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function writeRaw(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* 저장소를 못 쓰면 이번 접속만 */ } }
  function readJson(key, fallback) { var raw = readRaw(key); if (!raw) return fallback; try { var v = JSON.parse(raw); return v === null || v === undefined ? fallback : v; } catch (e) { return fallback; } }

  function songList() {
    var out = [], seen = {};
    var src = (window.GEM_CHARTS && Array.isArray(window.GEM_CHARTS.SONGS)) ? window.GEM_CHARTS.SONGS : [];
    src.forEach(function (s) {
      if (!s || SONG_IDS.indexOf(s.id) < 0 || seen[s.id]) return;
      seen[s.id] = true;
      out.push({ id: s.id, title: s.title || FALLBACK_TITLES[s.id] || s.id });
    });
    SONG_IDS.forEach(function (id) {
      if (seen[id]) return;
      seen[id] = true;
      out.push({ id: id, title: FALLBACK_TITLES[id] || id });
    });
    return out;
  }

  /* ---------------- 토큰 · 닉네임 ---------------- */
  function makeToken() {
    try {
      var a = new Uint8Array(32);
      (window.crypto || window.msCrypto).getRandomValues(a);
      return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    } catch (e) {
      var s = '';
      for (var i = 0; i < 64; i++) s += Math.floor(Math.random() * 16).toString(16);
      return s;
    }
  }
  function getToken(forceNew) {
    if (!forceNew && state.token) return state.token;
    var t = forceNew ? '' : readRaw(TOKEN_KEY);
    if (!/^[a-f0-9]{64}$/.test(t || '')) { t = makeToken(); writeRaw(TOKEN_KEY, t); }
    state.token = t;
    return t;
  }
  function checkNickname(raw) {
    var name = String(raw === null || raw === undefined ? '' : raw).trim();
    var len = Array.from(name).length;
    if (!len) return { ok: false, name: name, message: '닉네임을 입력해 주세요.' };
    if (len > 12) return { ok: false, name: name, message: '닉네임은 12자까지 쓸 수 있어요.' };
    if (/[\u0000-\u001f\u007f]/.test(name)) return { ok: false, name: name, message: '닉네임에 줄바꿈 같은 글자는 넣을 수 없어요.' };
    return { ok: true, name: name, message: '' };
  }
  function cacheNickname(n) { state.nickname = (n && String(n).trim()) ? String(n) : null; if (state.nickname) writeRaw(NICK_KEY, state.nickname); }
  function loadCachedNickname() { var n = readRaw(NICK_KEY); return (n && n.trim()) ? n.trim().slice(0, 12) : null; }

  /* ---------------- RPC ---------------- */
  function callRpc(name, args) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : 0;
    return fetch(RPC_BASE + name, {
      method: 'POST',
      headers: { apikey: API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {}),
      signal: ctrl ? ctrl.signal : undefined,
      cache: 'no-store'
    }).then(function (res) {
      if (!res.ok) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          var err = new Error('rpc ' + name + ' ' + res.status);
          err.status = res.status;
          err.code = body && body.code;
          err.unavailable = res.status === 404 || res.status === 408 || res.status >= 500;
          throw err;
        });
      }
      return res.json().catch(function () { return null; }).then(function (data) {
        if (data === null || data === undefined) {
          var err2 = new Error('rpc ' + name + ' empty');
          err2.unavailable = true;
          throw err2;
        }
        return data;
      });
    }, function () {
      var err3 = new Error('network');
      err3.unavailable = true;
      throw err3;
    }).then(function (data) { if (timer) clearTimeout(timer); return data; }, function (err) { if (timer) clearTimeout(timer); throw err; });
  }

  /* ---------------- 기기 기록(localStorage) 읽기 전용 집계 ---------------- */
  function better(a, b) {
    if (!b) return true;
    if (a.score !== b.score) return a.score > b.score;
    if (a.rate !== b.rate) return a.rate > b.rate;
    if (!!a.fc !== !!b.fc) return !!a.fc;
    if (!!a.pp !== !!b.pp) return !!a.pp;
    return (a.maxCombo || 0) > (b.maxCombo || 0);
  }
  /* dj_seogwang_gem_v1.best의 키: songId|mode|difficulty[|pair1][|c<rev>]
   * 유효한 8곡·모드·난이도만 골라 (곡, 모드, 난이도)마다 가장 높은 기록 하나로 모은다. */
  function collectLocalRecords() {
    var data = readJson(GAME_KEY, null);
    var best = (data && data.best && typeof data.best === 'object' && !Array.isArray(data.best)) ? data.best : {};
    var groups = {};
    Object.keys(best).forEach(function (key) {
      var parts = String(key).split('|');
      if (parts.length < 3) return;
      var songId = parts[0], mode = parts[1], diff = parts[2];
      if (SONG_IDS.indexOf(songId) < 0 || MODES.indexOf(mode) < 0 || DIFFS.indexOf(diff) < 0) return;
      var e = best[key];
      if (!e || typeof e !== 'object') return;
      var rate = num(e.rate);
      if (!isFinite(rate)) return;
      rate = Math.max(0, Math.min(100, rate));
      var score = num(e.score);
      if (!isFinite(score)) score = Math.round(rate * 10000);
      score = Math.max(0, Math.min(1000000, Math.round(score)));
      var rank = RANKS.indexOf(e.rank) >= 0 ? e.rank : rankFor(rate);
      var combo = num(e.maxCombo);
      combo = isFinite(combo) ? Math.max(0, Math.min(1000000, Math.floor(combo))) : 0;
      var rev = 1;
      for (var i = 3; i < parts.length; i++) {
        var m = /^c(\d+)$/.exec(parts[i]);
        if (m) rev = Math.max(1, Math.min(1000, Number(m[1]) || 1));
      }
      var rec = {
        songId: songId, mode: mode, difficulty: diff, score: score,
        rate: Math.round(rate * 100) / 100, rank: rank, maxCombo: combo,
        fc: !!e.fc, pp: !!e.pp, chartRev: rev
      };
      var gk = songId + '|' + mode + '|' + diff;
      if (!groups[gk] || better(rec, groups[gk])) groups[gk] = rec;
    });
    return Object.keys(groups).map(function (k) { return groups[k]; });
  }
  function localSummary(records) {
    var per = {};
    records.forEach(function (r) { if (!per[r.songId] || better(r, per[r.songId])) per[r.songId] = r; });
    var score = 0, songCount = 0, fcCount = 0, ppCount = 0;
    Object.keys(per).forEach(function (k) {
      var r = per[k];
      score += r.score; songCount++;
      if (r.fc) fcCount++;
      if (r.pp) ppCount++;
    });
    return { score: Math.min(MAX_TOTAL, score), songCount: songCount, fcCount: fcCount, ppCount: ppCount };
  }
  function pickLocalSong(records, songId, mode, diff) {
    var best = null;
    records.forEach(function (r) {
      if (r.songId !== songId) return;
      if (mode && r.mode !== mode) return;
      if (diff && r.difficulty !== diff) return;
      if (!best || better(r, best)) best = r;
    });
    return best;
  }

  /* ---------------- 서버 상태 · 공통 UI ---------------- */
  function setServer(s) {
    if (state.server === s) return;
    state.server = s;
    updateServerNote();
    refreshSyncButton();
    updateNameStatus();
  }
  function updateServerNote() {
    var note = by('rank-server-note'), retry = by('rank-retry'), txt = by('rank-server-note-text');
    var down = state.server === 'down';
    if (note) note.hidden = !down;
    if (retry) retry.hidden = !down;
    if (txt && down) txt.textContent = '공유 랭킹 서버 연결 준비 중 — 지금은 내 기기 기록을 보여 드려요';
  }
  function updateNameStatus() {
    var node = by('rank-name-status'); if (!node) return;
    var text = '', kind = '';
    if (state.nameNote) { text = state.nameNote.text; kind = state.nameNote.kind || ''; }
    else if (state.server === 'down') text = '공유 랭킹 서버가 연결되면 닉네임을 저장할 수 있어요.';
    else if (state.profileLoading) text = '닉네임 불러오는 중…';
    else if (state.nickname) text = '저장된 닉네임이에요. 바꿔도 기록은 그대로 남아요.';
    else text = '닉네임을 저장하면 공유 랭킹에 이름이 보여요. 실명·학번 대신 별명을 써 주세요.';
    node.textContent = text;
    node.className = 'rank-status' + (kind ? ' ' + kind : '');
  }
  function syncNameInput() {
    var input = by('rank-nickname'); if (!input) return;
    if (document.activeElement !== input) input.value = state.nickname || '';
  }
  function refreshSyncButton() {
    var btn = by('rank-sync'); if (!btn) return;
    if (state.syncing) { btn.hidden = false; btn.disabled = true; btn.textContent = '⬆ 올리는 중…'; return; }
    btn.disabled = false;
    var count = collectLocalRecords().length;
    var show = state.server === 'ok' && !!state.nickname && count > 0;
    btn.hidden = !show;
    if (show) btn.textContent = '⬆ 내 기록 올리기 (' + count + '개)';
  }
  function setStatus(id, text) { var n = by(id); if (n) n.textContent = text || ''; }

  /* ---------------- 프로필 ---------------- */
  function fetchProfile() {
    var req = ++state.profileReq;
    state.profileLoading = true;
    updateNameStatus();
    return callRpc('dj_gem_profile', { p_token: getToken(), p_nickname: null }).then(function (r) {
      if (req !== state.profileReq) return;
      if (r && r.ok) {
        setServer('ok');
        cacheNickname(r.nickname || null);
        syncNameInput();
      } else if (r && r.reason === 'invalid_token') {
        return callRpc('dj_gem_profile', { p_token: getToken(true), p_nickname: null }).then(function (r2) {
          if (req !== state.profileReq) return;
          if (r2 && r2.ok) { setServer('ok'); cacheNickname(r2.nickname || null); syncNameInput(); }
          else setServer('down');
        });
      } else {
        setServer('down');
      }
    }).catch(function () {
      if (req !== state.profileReq) return;
      setServer('down');
    }).then(function () {
      if (req !== state.profileReq) return;
      state.profileLoading = false;
      updateNameStatus();
      refreshSyncButton();
    });
  }

  function saveName(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var input = by('rank-nickname'); if (!input) return;
    var check = checkNickname(input.value);
    if (!check.ok) { state.nameNote = { text: check.message, kind: 'err' }; updateNameStatus(); return; }
    if (state.server === 'down') {
      state.nameNote = { text: '공유 랭킹 서버가 준비 중이라 지금은 닉네임을 저장할 수 없어요.', kind: 'warn' };
      updateNameStatus(); return;
    }
    if (state.savingName) return;
    state.savingName = true;
    var btn = by('rank-name-save'); if (btn) btn.disabled = true;
    state.nameNote = { text: '닉네임 저장 중…', kind: '' }; updateNameStatus();
    state.profileReq++;
    state.profileLoading = false;
    callRpc('dj_gem_profile', { p_token: getToken(), p_nickname: check.name }).then(function (r) {
      if (r && r.ok) {
        setServer('ok');
        cacheNickname(r.nickname || check.name);
        if (input) input.value = state.nickname || check.name;
        state.nameNote = { text: '닉네임을 저장했어요. 이제 다른 친구들과 순위를 겨룰 수 있어요!', kind: 'ok' };
        updateNameStatus(); refreshSyncButton();
        if (state.modalOpen) { if (state.tab === 'total') loadTotal(); else loadSong(); }
      } else if (r && r.reason === 'nickname_in_use') {
        state.nameNote = { text: '다른 친구가 이미 쓰는 닉네임이에요. 다른 닉네임을 써 주세요.', kind: 'err' }; updateNameStatus();
      } else if (r && r.reason === 'nickname_invalid') {
        state.nameNote = { text: r.message || '닉네임은 1~12자로 써 주세요.', kind: 'err' }; updateNameStatus();
      } else if (r && r.reason === 'invalid_token') {
        getToken(true);
        state.nameNote = { text: '기기 정보를 새로 만들었어요. 한 번 더 저장을 눌러 주세요.', kind: 'warn' }; updateNameStatus();
      } else {
        state.nameNote = { text: '닉네임을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.', kind: 'err' }; updateNameStatus();
      }
    }).catch(function (e) {
      if (e && e.unavailable) {
        setServer('down');
        state.nameNote = { text: '공유 랭킹 서버가 준비 중이라 지금은 닉네임을 저장할 수 없어요.', kind: 'warn' };
      } else {
        state.nameNote = { text: '닉네임을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.', kind: 'err' };
      }
      updateNameStatus();
      if (state.modalOpen && state.server === 'down') renderActive();
    }).then(function () {
      state.savingName = false;
      if (btn) btn.disabled = false;
    });
  }

  function retryServer() {
    var btn = by('rank-retry'); if (btn) btn.disabled = true;
    var txt = by('rank-server-note-text'); if (txt) txt.textContent = '공유 랭킹 서버에 다시 연결하는 중…';
    state.nameNote = null;
    state.profileLoading = false;
    state.profileReq++;
    callRpc('dj_gem_profile', { p_token: getToken(), p_nickname: null }).then(function (r) {
      if (r && r.ok) {
        setServer('ok');
        cacheNickname(r.nickname || null);
        syncNameInput();
        updateNameStatus();
        if (state.modalOpen) loadActive();
      } else {
        setServer('down');
        updateNameStatus();
        if (state.modalOpen) renderActive();
      }
    }).catch(function () {
      setServer('down');
      updateNameStatus();
      if (state.modalOpen) renderActive();
    }).then(function () { if (btn) btn.disabled = false; updateServerNote(); });
  }

  /* ---------------- 기록 올리기(동기화) ---------------- */
  function toSubmitArgs(token, rec) {
    return {
      p_token: token, p_song_id: rec.songId, p_mode: rec.mode, p_difficulty: rec.difficulty,
      p_score: rec.score, p_rate: rec.rate, p_rank: rec.rank, p_max_combo: rec.maxCombo,
      p_fc: !!rec.fc, p_pp: !!rec.pp, p_chart_rev: rec.chartRev || 1
    };
  }
  function normalizePayload(p) {
    if (!p || SONG_IDS.indexOf(p.songId) < 0 || MODES.indexOf(p.mode) < 0 || DIFFS.indexOf(p.difficulty) < 0) return null;
    var rate = num(p.rate); if (!isFinite(rate)) return null;
    rate = Math.max(0, Math.min(100, Math.round(rate * 100) / 100));
    var score = num(p.score); if (!isFinite(score)) score = Math.round(rate * 10000);
    score = Math.max(0, Math.min(1000000, Math.round(score)));
    var rank = RANKS.indexOf(p.rank) >= 0 ? p.rank : rankFor(rate);
    var combo = num(p.maxCombo);
    combo = isFinite(combo) ? Math.max(0, Math.min(1000000, Math.floor(combo))) : 0;
    var rev = num(p.chartRev);
    rev = isFinite(rev) ? Math.max(1, Math.min(1000, Math.floor(rev))) : 1;
    return {
      songId: p.songId, mode: p.mode, difficulty: p.difficulty, score: score, rate: rate,
      rank: rank, maxCombo: combo, fc: !!p.fc, pp: !!p.pp, chartRev: rev
    };
  }
  function doSync() {
    if (state.syncing) return;
    var recs = collectLocalRecords();
    if (!recs.length) return;
    if (!state.nickname) {
      state.nameNote = { text: '먼저 닉네임을 저장해 주세요.', kind: 'err' }; updateNameStatus(); return;
    }
    if (state.server !== 'ok') { state.nameNote = { text: '공유 랭킹 서버가 준비 중이에요.', kind: 'warn' }; updateNameStatus(); return; }
    state.syncing = true;
    state.nameNote = { text: '내 기기 기록을 올리는 중…', kind: '' };
    updateNameStatus(); refreshSyncButton();
    var token = getToken(), okCount = 0, failCount = 0, i = 0;
    function next() {
      if (i >= recs.length) {
        state.syncing = false;
        state.nameNote = failCount
          ? { text: '기기 기록 ' + okCount + '개를 올렸어요. ' + failCount + '개는 올리지 못했어요.', kind: 'warn' }
          : { text: '기기 기록 ' + okCount + '개를 공유 랭킹에 올렸어요!', kind: 'ok' };
        updateNameStatus(); refreshSyncButton();
        if (state.modalOpen) { if (state.server === 'ok') loadActive(); else renderActive(); }
        return;
      }
      var rec = recs[i++];
      state.nameNote = { text: '내 기기 기록 올리는 중… (' + i + '/' + recs.length + ')', kind: '' };
      updateNameStatus();
      callRpc('dj_gem_submit', toSubmitArgs(token, rec)).then(function (r) {
        if (r && r.ok) okCount++; else failCount++;
        next();
      }).catch(function (e) {
        if (e && e.unavailable) { setServer('down'); failCount += (recs.length - i + 1); state.syncing = false; state.nameNote = { text: '연결이 끊겨 ' + okCount + '개만 올렸어요. 잠시 후 다시 시도해 주세요.', kind: 'warn' }; updateNameStatus(); refreshSyncButton(); if (state.modalOpen) renderActive(); return; }
        failCount++; next();
      });
    }
    next();
  }

  /* ---------------- 못 보낸 기록 다시 보내기 ----------------
   * 판이 끝난 순간 통신이 끊기거나 화면을 닫으면 그 기록이 서버에 영영 빠졌다.
   * 보내기 전에 (곡, 모드, 난이도) 칸에 적어 두고, 서버가 답하면 지운다. 남은 것은 다음 기회에 다시 보낸다. */
  function pendingKey(rec) { return rec.songId + '|' + rec.mode + '|' + rec.difficulty; }
  function readPending() {
    var raw = readJson(PENDING_KEY, null), out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (k) { var rec = normalizePayload(raw[k]); if (rec) out[pendingKey(rec)] = rec; });
    return out;
  }
  function addPending(rec) {
    var all = readPending(), k = pendingKey(rec);
    if (!all[k] || better(rec, all[k])) { all[k] = rec; writeRaw(PENDING_KEY, JSON.stringify(all)); }
  }
  function dropPending(rec) {
    var all = readPending(), k = pendingKey(rec);
    if (!all[k] || better(all[k], rec)) return; /* 그 사이 더 좋은 기록이 적혔으면 남겨 둔다 */
    delete all[k];
    writeRaw(PENDING_KEY, JSON.stringify(all));
  }
  /* 서버가 받았거나(더 낮아서 그대로 둔 것 포함) 값이 잘못됐다고 답하면 끝난 것. 토큰 문제면 새 토큰으로 다시 보낸다. */
  function settlePending(rec, r) { if (r && (r.ok || (r.reason && r.reason !== 'invalid_token'))) dropPending(rec); }
  function flushPending() {
    if (state.flushing) return Promise.resolve(0);
    var all = readPending(), recs = Object.keys(all).map(function (k) { return all[k]; }), sent = 0;
    if (!recs.length) return Promise.resolve(0);
    state.flushing = true;
    return recs.reduce(function (p, rec) {
      return p.then(function () {
        return callRpc('dj_gem_submit', toSubmitArgs(getToken(), rec)).then(function (r) { settlePending(rec, r); if (r && r.ok) sent++; });
      });
    }, Promise.resolve()).catch(function () { /* 아직 연결이 안 되면 다음에 다시 */ }).then(function () { state.flushing = false; return sent; });
  }

  /* ---------------- 결과 화면 요약 · 기록 제출 ---------------- */
  function setResultSummary(text, hide) {
    var el = by('result-share-rank'); if (!el) return;
    el.textContent = text || '';
    el.hidden = !!hide || !text;
  }
  function summarizeResult(req, token, songId, mode) {
    return Promise.all([
      callRpc('dj_gem_my_rank', { p_token: token, p_song_id: null, p_mode: null, p_difficulty: null }),
      callRpc('dj_gem_my_rank', { p_token: token, p_song_id: songId, p_mode: mode, p_difficulty: null })
    ]).then(function (rs) {
      if (req !== state.resultReq) return;
      var total = rs[0], song = rs[1];
      if (total && total.ok && total.nickname) cacheNickname(total.nickname);
      else if (song && song.ok && song.nickname) cacheNickname(song.nickname);
      if (!total || !total.ok || !song || !song.ok) { setResultSummary('🏆 공유 랭킹에 기록됐어요'); return; }
      if (!total.ranked && !song.ranked) {
        setResultSummary((total.nickname || song.nickname)
          ? '🏆 공유 랭킹에 기록됐어요 · 랭킹보드에서 순위를 확인해 보세요'
          : '🏆 공유 랭킹에 기록됐어요 · 닉네임을 저장하면 순위가 보여요');
        return;
      }
      var parts = [];
      if (total.ranked) parts.push('종합 ' + total.place + '위 / ' + fmt(total.players) + '명');
      if (song.ranked) parts.push('이 곡 ' + mode + ' ' + song.place + '위 / ' + fmt(song.players) + '명');
      setResultSummary('🏆 공유 랭킹 · ' + parts.join(' · '));
    }).catch(function (e) {
      if (req !== state.resultReq) return;
      if (e && e.unavailable) setServer('down');
      setResultSummary('🏆 공유 랭킹에 기록됐어요');
    });
  }
  function onFinish(p) {
    state.resultSongId = (p && SONG_IDS.indexOf(p.songId) >= 0) ? p.songId : null;
    if (!state.resultSongId) { setResultSummary('', true); return; }
    var rec = normalizePayload(p);
    if (!rec) { setResultSummary('', true); return; }
    var req = ++state.resultReq;
    var token = getToken();
    setResultSummary('🏆 공유 랭킹 기록 저장 중…');
    addPending(rec);
    callRpc('dj_gem_submit', toSubmitArgs(token, rec)).then(function (r) {
      settlePending(rec, r);
      if (r && r.ok) flushPending(); /* 전에 못 보낸 기록도 이참에 */
      if (req !== state.resultReq) return;
      if (!r || !r.ok) {
        if (r && r.reason === 'invalid_token') { getToken(true); setResultSummary(''); return; }
        setResultSummary(''); return; /* 서버가 받지 않은 판은 조용히 숨김(기기 기록은 이미 저장됨) */
      }
      setServer('ok');
      if (!state.nickname) {
        return callRpc('dj_gem_profile', { p_token: token, p_nickname: null }).then(function (pr) {
          if (pr && pr.ok) cacheNickname(pr.nickname || null);
        }).catch(function () {}).then(function () {
          if (req !== state.resultReq) return;
          if (!state.nickname) { setResultSummary('🏆 공유 랭킹에 기록됐어요 · 닉네임을 저장하면 순위가 보여요'); return; }
          return summarizeResult(req, token, rec.songId, rec.mode);
        });
      }
      return summarizeResult(req, token, rec.songId, rec.mode);
    }).catch(function (e) {
      if (req !== state.resultReq) return;
      if (e && e.unavailable) setServer('down');
      setResultSummary('', true); /* 네트워크·404 오류는 결과 화면을 막지 않도록 조용히 숨김 */
    });
  }

  /* ---------------- 랭킹 목록 렌더링 ---------------- */
  function emptyBox(text) { return h('p', 'rank-empty', text); }
  function myCard(opts) {
    var card = h('div', 'rank-my-card');
    var top = h('div', 'rank-my-top');
    top.appendChild(h('span', 'rank-my-label', opts.label));
    if (opts.scoreText) top.appendChild(h('strong', 'rank-my-score num', opts.scoreText));
    card.appendChild(top);
    if (opts.place !== undefined && opts.place !== null) {
      var main = h('div', 'rank-my-main');
      main.appendChild(h('strong', 'num', String(opts.place)));
      main.appendChild(h('span', '', '위 / ' + fmt(opts.players) + '명'));
      card.appendChild(main);
    }
    if (opts.text) card.appendChild(h('div', 'rank-my-meta', opts.text));
    if (opts.meta) card.appendChild(h('div', 'rank-my-meta', opts.meta));
    return card;
  }
  function totalRow(row, isMe, placeText) {
    var top3 = placeText === undefined && row.place >= 1 && row.place <= 3;
    var li = h('li', 'rank-row' + (isMe ? ' is-me' : '') + (top3 ? ' is-top' : ''));
    li.appendChild(h('span', 'rank-place' + (top3 ? ' medal' : ''), top3 ? (row.place === 1 ? '🥇' : row.place === 2 ? '🥈' : '🥉') : (placeText !== undefined ? placeText : String(row.place))));
    var who = h('div', 'rank-who');
    var nick = h('strong', 'rank-nick', row.nickname);
    if (isMe) nick.appendChild(h('em', 'rank-me-tag', '(나)'));
    who.appendChild(nick);
    who.appendChild(h('span', 'rank-sub', (row.song_count || 0) + '곡 · FC ' + (row.fc_count || 0) + ' · PP ' + (row.pp_count || 0)));
    li.appendChild(who);
    var sc = h('div', 'rank-score');
    sc.appendChild(h('strong', 'num', fmt(row.score)));
    sc.appendChild(h('span', '', '/ 8,000,000'));
    li.appendChild(sc);
    return li;
  }
  function songRow(row, isMe, placeText) {
    var place = row.place;
    var top3 = place === 1 || place === 2 || place === 3;
    var li = h('li', 'rank-row' + (isMe ? ' is-me' : '') + (top3 ? ' is-top' : ''));
    li.appendChild(h('span', 'rank-place' + (top3 ? ' medal' : ''), top3 ? (place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉') : (placeText !== undefined ? placeText : String(place))));
    var who = h('div', 'rank-who');
    var nick = h('strong', 'rank-nick', row.nickname);
    if (isMe) nick.appendChild(h('em', 'rank-me-tag', '(나)'));
    who.appendChild(nick);
    var sub = h('span', 'rank-sub');
    if (row.rank) sub.appendChild(h('span', 'rank-grade g-' + row.rank, row.rank));
    if (row.mode && row.difficulty) sub.appendChild(h('span', 'rank-tag md', row.mode + ' · ' + row.difficulty));
    if (row.fc) sub.appendChild(h('span', 'rank-tag fc', 'FC'));
    if (row.pp) sub.appendChild(h('span', 'rank-tag pp', 'PP'));
    who.appendChild(sub);
    li.appendChild(who);
    var sc = h('div', 'rank-score');
    sc.appendChild(h('strong', 'num', fmt(row.score)));
    sc.appendChild(h('span', '', fmtRate(row.rate)));
    li.appendChild(sc);
    return li;
  }

  function renderTotalServer(board, mine) {
    var myBox = by('rank-my-total'), list = by('rank-total-list'), status = by('rank-total-status');
    if (myBox) {
      myBox.innerHTML = '';
      if (mine && mine.ranked) {
        myBox.appendChild(myCard({ label: '내 종합 순위', place: mine.place, players: mine.players, scoreText: fmt(mine.score) + ' / 8,000,000',
          meta: (mine.song_count || 0) + '곡 플레이 · FC ' + (mine.fc_count || 0) + '곡 · PP ' + (mine.pp_count || 0) + '곡 · 참가 ' + fmt(mine.players) + '명' }));
      } else if (mine && mine.nickname) {
        myBox.appendChild(myCard({ label: '내 종합 순위', text: '아직 공유 랭킹 기록이 없어요. 한 곡이라도 플레이하면 종합 순위가 나와요.' }));
      } else {
        myBox.appendChild(myCard({ label: '내 종합 순위', text: '닉네임을 저장하면 내 종합 순위가 보여요.' }));
      }
    }
    var rows = (board && Array.isArray(board.rows)) ? board.rows : [];
    var players = board && typeof board.players === 'number' ? board.players : rows.length;
    if (list) {
      list.innerHTML = '';
      if (!rows.length) list.appendChild(emptyBox('아직 공유 랭킹에 기록이 없어요. 첫 기록의 주인공이 되어 보세요!'));
      else {
        var ul = h('ol', 'rank-list');
        rows.forEach(function (row) {
          var isMe = !!(mine && mine.ranked && mine.nickname && row.nickname === mine.nickname && row.place === mine.place);
          ul.appendChild(totalRow(row, isMe));
        });
        list.appendChild(ul);
      }
    }
    setStatus('rank-total-status', rows.length ? ('참가 ' + fmt(players) + '명 · 상위 ' + rows.length + '명 표시 · 곡마다 4B·5B·6B 중 최고 점수 하나씩 더해요') : '');
  }

  function renderSongServer(board, mine) {
    var myBox = by('rank-my-song'), list = by('rank-song-list');
    var filterTxt = (state.mode || '전체') + ' · ' + (state.diff || '전체');
    if (myBox) {
      myBox.innerHTML = '';
      if (mine && mine.ranked) {
        myBox.appendChild(myCard({ label: '이 곡 내 순위 (' + filterTxt + ')', place: mine.place, players: mine.players,
          scoreText: fmt(mine.score) + '점 · ' + fmtRate(mine.rate),
          meta: '등급 ' + mine.rank + ' · ' + mine.mode + ' · ' + mine.difficulty + (mine.fc ? ' · FC' : '') + (mine.pp ? ' · PP' : '') + ' · 참가 ' + fmt(mine.players) + '명' }));
      } else if (mine && mine.nickname) {
        myBox.appendChild(myCard({ label: '이 곡 내 순위 (' + filterTxt + ')', text: '이 곡·조건의 공유 랭킹 기록이 없어요. 플레이하면 순위가 나와요.' }));
      } else {
        myBox.appendChild(myCard({ label: '이 곡 내 순위', text: '닉네임을 저장하면 이 곡의 내 순위가 보여요.' }));
      }
    }
    var rows = (board && Array.isArray(board.rows)) ? board.rows : [];
    var players = board && typeof board.players === 'number' ? board.players : rows.length;
    if (list) {
      list.innerHTML = '';
      if (!rows.length) list.appendChild(emptyBox('이 곡·조건의 공유 기록이 아직 없어요. 첫 1위에 도전해 보세요!'));
      else {
        var ul = h('ol', 'rank-list');
        rows.forEach(function (row) {
          var isMe = !!(mine && mine.ranked && mine.nickname && row.nickname === mine.nickname && row.place === mine.place);
          ul.appendChild(songRow(row, isMe));
        });
        list.appendChild(ul);
      }
    }
    setStatus('rank-song-status', rows.length ? ('이 곡 ' + fmt(players) + '명 기록 · 상위 ' + rows.length + '명 표시') : '');
  }

  /* 곡별 「전체」: 4B·5B·6B를 한 줄로 합치지 않고 칸을 나눠 각각의 최고 기록과 순위를 보여 준다. */
  function modeCard(label, cells) {
    var card = h('div', 'rank-my-card');
    card.appendChild(h('span', 'rank-my-label', label));
    var grid = h('div', 'rank-mode-grid');
    cells.forEach(function (c) {
      var cell = h('div', 'rank-mode-cell' + (c.rec ? '' : ' is-empty'));
      cell.appendChild(h('b', '', c.mode));
      if (c.rec) {
        cell.appendChild(h('strong', 'num', fmt(c.rec.score)));
        cell.appendChild(h('span', '', (c.place ? c.place + '위 / ' + fmt(c.players) + '명' : fmtRate(c.rec.rate)) ));
        cell.appendChild(h('span', '', c.rec.rank + ' · ' + c.rec.difficulty + (c.rec.pp ? ' · PP' : c.rec.fc ? ' · FC' : '')));
      } else cell.appendChild(h('span', '', '기록 없음'));
      grid.appendChild(cell);
    });
    card.appendChild(grid);
    return card;
  }
  function modeSection(mode, note) {
    var sec = h('section', 'rank-mode-sec');
    var head = h('div', 'rank-mode-head');
    head.appendChild(h('h4', '', mode));
    head.appendChild(h('span', '', note));
    sec.appendChild(head);
    return { sec: sec, head: head };
  }
  function renderSongModes(boards, mines) {
    var myBox = by('rank-my-song'), list = by('rank-song-list');
    var named = mines.some(function (m) { return m && m.nickname; });
    var people = 0;
    if (myBox) {
      myBox.innerHTML = '';
      if (named) {
        myBox.appendChild(modeCard('이 곡 내 최고기록' + (state.diff ? ' (' + state.diff + ')' : ''), MODES.map(function (mode, i) {
          var m = mines[i];
          return { mode: mode, rec: m && m.ranked ? m : null, place: m && m.place, players: m && m.players };
        })));
      } else myBox.appendChild(myCard({ label: '이 곡 내 순위', text: '닉네임을 저장하면 이 곡의 내 순위가 보여요.' }));
    }
    if (list) {
      list.innerHTML = '';
      MODES.forEach(function (mode, i) {
        var board = boards[i], mine = mines[i], rows = Array.isArray(board.rows) ? board.rows : [];
        var players = typeof board.players === 'number' ? board.players : rows.length;
        people += players;
        var part = modeSection(mode, players ? fmt(players) + '명' : '');
        if (rows.length) {
          var ul = h('ol', 'rank-list');
          rows.forEach(function (row) {
            ul.appendChild(songRow(row, !!(mine && mine.ranked && mine.nickname && row.nickname === mine.nickname && row.place === mine.place)));
          });
          part.sec.appendChild(ul);
          if (players > rows.length) {
            var more = h('button', 'rank-mode-more', mode + ' 더 보기');
            more.type = 'button';
            more.addEventListener('click', function () { state.mode = mode; updateFilters(); loadActive(); });
            part.sec.appendChild(more);
          }
        } else part.sec.appendChild(h('p', 'rank-mode-empty', '아직 기록이 없어요.'));
        list.appendChild(part.sec);
      });
    }
    setStatus('rank-song-status', people ? '4B · 5B · 6B 기록은 각각 따로 남아요.' : '');
  }

  function renderTotalFallback() {
    var myBox = by('rank-my-total'), list = by('rank-total-list');
    var recs = collectLocalRecords(), sum = localSummary(recs);
    if (myBox) {
      myBox.innerHTML = '';
      if (recs.length) {
        myBox.appendChild(myCard({ label: '내 기기 기록 · 종합 (공유 전)', scoreText: fmt(sum.score) + ' / 8,000,000',
          meta: sum.songCount + '곡 플레이 · FC ' + sum.fcCount + '곡 · PP ' + sum.ppCount + '곡' }));
      } else {
        myBox.appendChild(myCard({ label: '내 기기 기록 · 종합', text: '이 기기에 저장된 기록이 아직 없어요. 한 판 플레이하면 여기에 쌓여요.' }));
      }
    }
    if (list) {
      list.innerHTML = '';
      if (recs.length) {
        var ul = h('ol', 'rank-list');
        ul.appendChild(totalRow({ nickname: state.nickname || '내 기기', score: sum.score, song_count: sum.songCount, fc_count: sum.fcCount, pp_count: sum.ppCount }, true, '–'));
        list.appendChild(ul);
      } else list.appendChild(emptyBox('기록이 없어요.'));
    }
    setStatus('rank-total-status', '지금은 내 기기 기록만 보여 드려요.');
  }

  function renderSongFallback() {
    var myBox = by('rank-my-song'), list = by('rank-song-list');
    var recs = collectLocalRecords();
    if (!state.mode) {
      var cells = MODES.map(function (mode) { return { mode: mode, rec: pickLocalSong(recs, state.songId, mode, state.diff) }; });
      var any = cells.some(function (c) { return !!c.rec; });
      if (myBox) {
        myBox.innerHTML = '';
        myBox.appendChild(any ? modeCard('내 기기 기록 · 이 곡' + (state.diff ? ' (' + state.diff + ')' : ''), cells)
          : myCard({ label: '내 기기 기록 · 이 곡', text: '이 곡·조건의 기기 기록이 없어요.' }));
      }
      if (list) list.innerHTML = '';
      setStatus('rank-song-status', '지금은 내 기기 기록만 보여 드려요.');
      return;
    }
    var best = pickLocalSong(recs, state.songId, state.mode, state.diff);
    var filterTxt = (state.mode || '전체') + ' · ' + (state.diff || '전체');
    if (myBox) {
      myBox.innerHTML = '';
      if (best) {
        myBox.appendChild(myCard({ label: '내 기기 기록 · 이 곡 (' + filterTxt + ')', scoreText: fmt(best.score) + '점 · ' + fmtRate(best.rate),
          meta: '등급 ' + best.rank + ' · ' + best.mode + ' · ' + best.difficulty + (best.fc ? ' · FC' : '') + (best.pp ? ' · PP' : '') }));
      } else {
        myBox.appendChild(myCard({ label: '내 기기 기록 · 이 곡 (' + filterTxt + ')', text: '이 곡·조건의 기기 기록이 없어요.' }));
      }
    }
    if (list) {
      list.innerHTML = '';
      if (best) {
        var ul = h('ol', 'rank-list');
        ul.appendChild(songRow({ nickname: state.nickname || '내 기기', score: best.score, rate: best.rate, rank: best.rank, mode: best.mode, difficulty: best.difficulty, fc: best.fc, pp: best.pp }, true, '–'));
        list.appendChild(ul);
      } else list.appendChild(emptyBox('기록이 없어요.'));
    }
    setStatus('rank-song-status', '지금은 내 기기 기록만 보여 드려요.');
  }

  /* ---------------- 서버에서 불러오기 ---------------- */
  function loadTotal() {
    if (state.server !== 'ok') { renderTotalFallback(); return; }
    var req = ++state.totalReq;
    setStatus('rank-total-status', '순위 불러오는 중…');
    var token = getToken();
    Promise.all([
      callRpc('dj_gem_board_total', { p_limit: LIMIT }),
      callRpc('dj_gem_my_rank', { p_token: token, p_song_id: null, p_mode: null, p_difficulty: null })
    ]).then(function (rs) {
      if (req !== state.totalReq || !state.modalOpen) return;
      var board = rs[0], mine = rs[1];
      if (!board || board.ok === false) { var e = new Error('board'); e.unavailable = true; throw e; }
      if (!mine || mine.ok === false) mine = null;
      setServer('ok');
      renderTotalServer(board, mine);
    }).catch(function (e) {
      if (req !== state.totalReq) return;
      if (e && e.unavailable) { setServer('down'); renderTotalFallback(); }
      else setStatus('rank-total-status', '순위를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    });
  }
  function loadSong() {
    if (state.server !== 'ok') { renderSongFallback(); return; }
    var req = ++state.songReq;
    setStatus('rank-song-status', '순위 불러오는 중…');
    var token = getToken();
    var modes = state.mode ? [state.mode] : MODES, limit = state.mode ? LIMIT : MODE_LIMIT, diff = state.diff || null;
    Promise.all(modes.map(function (mode) {
      return callRpc('dj_gem_board_song', { p_song_id: state.songId, p_mode: mode, p_difficulty: diff, p_limit: limit });
    }).concat(modes.map(function (mode) {
      return callRpc('dj_gem_my_rank', { p_token: token, p_song_id: state.songId, p_mode: mode, p_difficulty: diff });
    }))).then(function (rs) {
      if (req !== state.songReq || !state.modalOpen) return;
      var boards = rs.slice(0, modes.length);
      var mines = rs.slice(modes.length).map(function (m) { return m && m.ok !== false ? m : null; });
      if (boards.some(function (b) { return !b || b.ok === false; })) { var e = new Error('board'); e.unavailable = true; throw e; }
      setServer('ok');
      if (modes.length === 1) renderSongServer(boards[0], mines[0]); else renderSongModes(boards, mines);
    }).catch(function (e) {
      if (req !== state.songReq) return;
      if (e && e.unavailable) { setServer('down'); renderSongFallback(); }
      else setStatus('rank-song-status', '순위를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    });
  }
  function loadActive() {
    if (!state.modalOpen) return;
    if (state.tab === 'total') loadTotal(); else loadSong();
  }
  function renderActive() {
    if (state.tab === 'total') {
      if (state.server === 'ok') loadTotal(); else renderTotalFallback();
    } else {
      if (state.server === 'ok') loadSong(); else renderSongFallback();
    }
  }

  /* ---------------- 탭 · 필터 ---------------- */
  function updateTabs() {
    var t = by('rank-tab-total'), s = by('rank-tab-song'), pt = by('rank-panel-total'), ps = by('rank-panel-song');
    if (t) { t.classList.toggle('is-active', state.tab === 'total'); t.setAttribute('aria-selected', state.tab === 'total' ? 'true' : 'false'); }
    if (s) { s.classList.toggle('is-active', state.tab === 'song'); s.setAttribute('aria-selected', state.tab === 'song' ? 'true' : 'false'); }
    if (pt) pt.hidden = state.tab !== 'total';
    if (ps) ps.hidden = state.tab !== 'song';
  }
  function updateFilters() {
    var sel = by('rank-song-select'); if (sel) sel.value = state.songId;
    var modes = document.querySelectorAll('#rank-mode-filter .rank-chip');
    Array.prototype.forEach.call(modes, function (b) { var on = (b.getAttribute('data-mode') || '') === state.mode; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var diffs = document.querySelectorAll('#rank-diff-filter .rank-chip');
    Array.prototype.forEach.call(diffs, function (b) { var on = (b.getAttribute('data-diff') || '') === state.diff; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function switchTab(tab) {
    if (tab !== 'total' && tab !== 'song') return;
    if (state.tab === tab) return;
    state.tab = tab; state.nameNote = null;
    updateNameStatus();
    updateTabs();
    loadActive();
  }

  /* ---------------- 모달 열기/닫기 ---------------- */
  function openModal(tab, opts) {
    opts = opts || {};
    var modal = by('rank-modal'); if (!modal) return;
    if (tab === 'total' || tab === 'song') state.tab = tab;
    if (opts.songId && SONG_IDS.indexOf(opts.songId) >= 0) state.songId = opts.songId;
    if (opts.mode !== undefined) state.mode = MODES.indexOf(opts.mode) >= 0 ? opts.mode : '';
    if (opts.diff !== undefined) state.diff = DIFFS.indexOf(opts.diff) >= 0 ? opts.diff : '';
    state.modalOpen = true;
    state.nameNote = null;
    modal.hidden = false;
    document.body.classList.add('rank-open');
    syncNameInput();
    updateTabs(); updateFilters(); updateServerNote(); updateNameStatus(); refreshSyncButton();
    if (state.server === 'down') {
      renderActive();
    } else {
      fetchProfile().then(function () {
        if (!state.modalOpen) return;
        if (state.server !== 'ok') { renderActive(); return; }
        loadActive();
        flushPending().then(function (n) { if (n && state.modalOpen) loadActive(); });
      });
    }
  }
  function closeModal() {
    var modal = by('rank-modal'); if (!modal) return;
    state.modalOpen = false;
    modal.hidden = true;
    document.body.classList.remove('rank-open');
  }

  /* ---------------- 초기화 ---------------- */
  function bind() {
    if (bound) return;
    bound = true;
    var sel = by('rank-song-select');
    if (sel) {
      sel.innerHTML = '';
      songList().forEach(function (s) { var o = document.createElement('option'); o.value = s.id; o.textContent = s.title; sel.appendChild(o); });
      sel.value = state.songId;
      sel.addEventListener('change', function () { state.songId = sel.value; state.nameNote = null; updateNameStatus(); loadActive(); });
    }
    var openBtn = by('btn-rank');
    if (openBtn) openBtn.addEventListener('click', function () { openModal('total'); });
    var resBtn = by('btn-result-rank');
    if (resBtn) resBtn.addEventListener('click', function () { openModal('song', { songId: state.resultSongId || state.songId, mode: '', diff: '' }); });
    var closeBtn = by('rank-close');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    var modal = by('rank-modal');
    if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    var tabT = by('rank-tab-total'), tabS = by('rank-tab-song');
    if (tabT) tabT.addEventListener('click', function () { switchTab('total'); });
    if (tabS) tabS.addEventListener('click', function () { switchTab('song'); });
    var modeWrap = by('rank-mode-filter');
    if (modeWrap) modeWrap.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.rank-chip') : null; if (!b) return;
      state.mode = b.getAttribute('data-mode') || ''; state.nameNote = null; updateNameStatus(); updateFilters(); loadActive();
    });
    var diffWrap = by('rank-diff-filter');
    if (diffWrap) diffWrap.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.rank-chip') : null; if (!b) return;
      state.diff = b.getAttribute('data-diff') || ''; state.nameNote = null; updateNameStatus(); updateFilters(); loadActive();
    });
    var form = by('rank-name-form');
    if (form) form.addEventListener('submit', saveName);
    var retryBtn = by('rank-retry');
    if (retryBtn) retryBtn.addEventListener('click', retryServer);
    var syncBtn = by('rank-sync');
    if (syncBtn) syncBtn.addEventListener('click', doSync);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.modalOpen) { closeModal(); }
    });
  }

  function initRank() {
    state.nickname = loadCachedNickname();
    state.songId = songList()[0].id;
    bind();
    flushPending();
  }

  window.GEM_RANK = {
    onFinish: onFinish,
    open: openModal,
    close: closeModal,
    _internals: {
      collectLocalRecords: collectLocalRecords, localSummary: localSummary, pickLocalSong: pickLocalSong,
      checkNickname: checkNickname, normalizePayload: normalizePayload, better: better, songList: songList,
      readPending: readPending, flushPending: flushPending,
      state: state
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initRank);
  else initRank();
})();
