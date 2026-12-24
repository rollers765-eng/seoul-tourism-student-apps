/* rank.js — 왔다가게 인형뽑기 3D · 누적 기록(별명) + 서광 오락실 누적 순위
 *
 *  1) 이 기기의 누적 기록은 늘 localStorage 에 먼저 쌓인다(서버가 없어도 게임은 그대로 돈다).
 *  2) 별명을 정하면 판이 끝날 때마다 Supabase(claw3d_submit_round)에 한 판씩 올린다.
 *     올리지 못한 판은 대기열에 남겨 두었다가 다음에 다시 올린다.
 *  3) 순위표는 claw3d_leaderboard 로 읽는다. 서버에 아직 SQL 이 적용되지 않았거나
 *     연결이 안 되면 조용히 '이 기기 기록'으로 돌아간다.
 *
 *  game.js 는 window.ClawRank 의 recordRound()/render()/refresh() 만 부른다.
 */
(function () {
  'use strict';

  const PROJECT = 'https://tstjreubarmklckjhelv.supabase.co';
  const PUBLISHABLE_KEY = 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN';

  const KEY = {
    player: 'sgclaw3d.v1.player',      // { nickname, totals:{dolls,rounds,attempts,best}, updatedAt }
    queue: 'sgclaw3d.v1.pending',      // [{ id, caught, attempts, kinds, at }]
    token: 'sgclaw3d.v1.token',        // 기기 토큰(64자) — 서버에는 해시만 남는다
  };

  const BANNED = [
    '시발', '씨발', '씨팔', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '지랄', 'ㅈㄹ', '개새', '새끼', 'ㅅㄲ',
    '미친', 'ㅁㅊ', '존나', 'ㅈㄴ', '좆', '엿먹', '꺼져', '닥쳐', '뒤져', '죽어', '애미', '애비',
    '창녀', '보지', '자지', '섹스', '야동', 'fuck', 'shit', 'bitch', 'asshole',
    '운영자', '관리자', 'admin', 'system', 'teacher',
  ];

  const $ = (id) => document.getElementById(id);

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function hex(n) {
    return Array.from(n, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function deviceToken() {
    let t = null;
    try { t = localStorage.getItem(KEY.token); } catch (_) {}
    if (/^[a-f0-9]{64}$/.test(t || '')) return t;
    try {
      t = hex(crypto.getRandomValues(new Uint8Array(32)));
      localStorage.setItem(KEY.token, t);
    } catch (_) {
      t = '';
    }
    return t;
  }

  function newRoundId() {
    try {
      if (crypto.randomUUID) return crypto.randomUUID();
    } catch (_) {}
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = hex(b);
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  // 게임 파일을 여는 곳이 서광 오락실(깃허브 페이지)일 때만 서버에 올린다 —
  // 미리보기·로컬에서 연 기록이 순위표에 섞이지 않게 한다.
  // (?rank=remote 는 검수용 스위치)
  function remoteAllowed() {
    if (!PUBLISHABLE_KEY) return false;
    return location.hostname === 'rollers765-eng.github.io' || /[?&]rank=remote\b/.test(location.search);
  }

  /* ── 상태 ── */
  const DATA = (() => {
    const d = readJson(KEY.player, null) || {};
    const t = d.totals || {};
    return {
      nickname: typeof d.nickname === 'string' ? d.nickname : '',
      totals: {
        dolls: Number(t.dolls) || 0,
        rounds: Number(t.rounds) || 0,
        attempts: Number(t.attempts) || 0,
        best: Number(t.best) || 0,
      },
      updatedAt: d.updatedAt || 0,
    };
  })();
  let queue = (readJson(KEY.queue, []) || []).filter((r) => r && r.id);
  // 별명 없이 플레이한 판은 이제 대기열에 쌓지 않는다. 업데이트 전에 남아 있던
  // 별명 없는 대기열은 누구의 판인지 알 수 없으므로 다음에 정한 별명으로 올리지 않는다.
  if (!DATA.nickname && queue.length) {
    queue = [];
    saveQueue();
  }
  let serverPlayer = null;     // claw3d_profile / submit 응답의 player
  let board = null;
  let boardNote = '';
  let busy = false;
  let retryTimer = null;
  const RATE_LIMIT_RETRY_MS = 12_500;
  let statusText = '';
  let lastRoundId = '';         // 결과 화면에 보여 줄 가장 최근 한 판
  let lastRoundOutcome = '';    // 'sent' | 'failed' | ''
  let lastFailReason = '';      // '' | 'token' | 'nickname_in_use' | 'offline' | 'error'
  let heldRound = null;         // 별명 없이 끝난 이번 판 — 결과 화면에서 그 자리 별명을 정할 때만 올린다
  const listeners = [];

  function emit() {
    for (const fn of listeners) {
      try { fn(); } catch (_) {}
    }
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function savePlayer() {
    DATA.updatedAt = Date.now();
    writeJson(KEY.player, DATA);
  }

  function saveQueue() {
    writeJson(KEY.queue, queue.slice(-60));
  }

  function totals() {
    return Object.assign({}, DATA.totals);
  }

  function nickname() {
    return DATA.nickname;
  }

  /* ── 서버 ── */
  async function rpc(fn, args) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;
    try {
      const res = await fetch(`${PROJECT}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: {
          apikey: PUBLISHABLE_KEY,
          Authorization: `Bearer ${PUBLISHABLE_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(args || {}),
        cache: 'no-store',
        ...(ctrl ? { signal: ctrl.signal } : {}),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        const err = new Error(detail.message || `HTTP ${res.status}`);
        err.code = detail.code || String(res.status);
        throw err;
      }
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function applyServerPlayer(p) {
    if (!p || typeof p !== 'object') return;
    serverPlayer = p;
    if (p.nickname && p.nickname !== DATA.nickname) DATA.nickname = p.nickname;
    // 서버에 올라간 값이 이 기기보다 크면 그쪽을 따른다(다른 화면에서 쌓인 기록 등)
    DATA.totals.dolls = Math.max(DATA.totals.dolls, Number(p.dollsTotal) || 0);
    DATA.totals.rounds = Math.max(DATA.totals.rounds, Number(p.rounds) || 0);
    DATA.totals.attempts = Math.max(DATA.totals.attempts, Number(p.attempts) || 0);
    DATA.totals.best = Math.max(DATA.totals.best, Number(p.bestRound) || 0);
    savePlayer();
  }

  function retryAfterRateLimit() {
    if (retryTimer !== null) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      flush().then((completed) => {
        render();
        if (completed) loadBoard();
      });
    }, RATE_LIMIT_RETRY_MS);
  }

  async function flush() {
    if (busy || retryTimer !== null || !DATA.nickname || !remoteAllowed() || !queue.length) return false;
    const token = deviceToken();
    if (!token) {
      lastFailReason = 'token';
      statusText = '이 브라우저에서는 서버에 올릴 수 없어요. 기록은 이 기기에만 남길게요.';
      return false;
    }
    busy = true;
    lastFailReason = '';
    let sent = 0;
    try {
      while (queue.length) {
        const r = queue[0];
        const out = await rpc('claw3d_submit_round', {
          p_token: token,
          p_round_id: r.id,
          p_nickname: DATA.nickname,
          p_caught: r.caught,
          p_attempts: r.attempts,
          p_kinds: r.kinds,
        });
        // 서버가 거절하면 HTTP 200 + { ok:false } 로 답한다 — 성공으로 보고 대기열에서
        // 지우면 그 판의 누적이 영영 서버에 남지 않는다.
        if (!out || out.ok !== true) {
          const reason = out && out.reason;
          if (reason === 'too_fast') {
            statusText = '기록을 차례대로 올리고 있어요.';
            retryAfterRateLimit();
            return false;
          }
          if (reason === 'nickname_in_use') {
            lastFailReason = 'nickname_in_use';
            statusText = '다른 친구가 쓰는 별명이라 기록을 올리지 못했어요. 별명을 바꿔 주세요.';
            return false;
          }
          if (reason === 'invalid_round' || reason === 'invalid_token' || reason === 'invalid_nickname') {
            // 다시 올려도 결과가 같은 기록만 대기열에서 버린다(무한 재시도 방지)
            queue.shift();
            saveQueue();
            if (r.id === lastRoundId) lastRoundOutcome = 'failed';
            statusText = '확인할 수 없는 판 하나는 올리지 않고 넘어갔어요.';
            continue;
          }
          lastFailReason = 'error';
          statusText = '서버가 기록을 받지 못했어요. 다음에 다시 올려 볼게요.';
          return false;
        }
        if (out.player) applyServerPlayer(out.player);
        queue.shift();
        saveQueue();
        if (r.id === lastRoundId) lastRoundOutcome = 'sent';
        sent += 1;
      }
      return true;
    } catch (e) {
      // 서버에 함수가 아직 없으면(PGRST202) 순위표 쪽 안내가 같은 말을 이미 한다 —
      // 상태 줄에 또 쓰지 않고, 그 밖의 연결 실패만 알려 준다.
      lastFailReason = e && e.code === 'PGRST202' ? 'error' : 'offline';
      if (lastFailReason === 'offline') {
        statusText = '서버에 연결하지 못했어요. 기록은 이 기기에 남아 있다가 다음에 올라가요.';
      }
      return false;
    } finally {
      busy = false;
      if (sent && !queue.length) statusText = '';
    }
  }

  /* ── 별명 ── */
  function validateNickname(raw) {
    const value = String(raw || '').trim();
    if (value.length < 2 || value.length > 10) return { ok: false, message: '별명은 2~10자로 정해 주세요.' };
    if (/\s/.test(value)) return { ok: false, message: '별명에 띄어쓰기는 쓸 수 없어요.' };
    if (!/^[가-힣a-zA-Z0-9]+$/.test(value)) return { ok: false, message: '한글·영문·숫자만 쓸 수 있어요.' };
    const lower = value.toLowerCase();
    for (const word of BANNED) {
      if (lower.includes(word)) return { ok: false, message: '사용할 수 없는 단어가 들어 있어요.' };
    }
    return { ok: true, value };
  }

  async function saveNickname(raw, opts) {
    // 결과 화면(game.js)에서 부른 경우에는 방금 끝난 별명 없는 한 판만 이 별명으로 올린다.
    // 순위 화면에서 부르면 앞선 익명 판은 버리고 다음 판부터 올린다.
    const includeHeld = opts == null ? true : !!(opts && opts.includeHeld);
    const v = validateNickname(raw);
    if (!v.ok) {
      statusText = v.message;
      render();
      return false;
    }
    const prev = DATA.nickname;
    DATA.nickname = v.value;
    savePlayer();
    statusText = '별명을 저장했어요.';
    const claimHeldRound = () => {
      const claimed = includeHeld ? heldRound : null;
      heldRound = null;
      if (!claimed) return;
      lastRoundId = claimed.id;
      lastRoundOutcome = '';
      lastFailReason = '';
      queue.push(claimed);
      saveQueue();
    };
    if (remoteAllowed()) {
      const token = deviceToken();
      if (!token) {
        claimHeldRound();
        statusText = '이 브라우저에서는 서버에 올릴 수 없어요. 별명은 이 기기에만 저장했어요.';
        render();
        return true;
      }
      try {
        const out = await rpc('claw3d_profile', { p_token: token, p_nickname: DATA.nickname });
        if (out && out.ok) {
          applyServerPlayer(out.player);
          statusText = '별명을 저장했어요. 누적 기록이 서버에 남아요.';
        } else {
          // 서버가 거절한 별명은 이 기기에도 남기지 않는다
          DATA.nickname = prev;
          savePlayer();
          statusText = out && out.reason === 'nickname_in_use'
            ? '다른 친구가 쓰고 있는 별명이에요. 다른 별명으로 정해 주세요.'
            : out && out.reason === 'invalid_nickname'
              ? '한글·영문·숫자 2~10자로 정해 주세요.'
              : '별명을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
          render();
          return false;
        }
      } catch (_) {
        statusText = '별명은 이 기기에 저장했어요. 서버에 연결되면 다시 올려 볼게요.';
      }
    } else {
      statusText = '별명을 이 기기에 저장했어요.';
    }
    claimHeldRound();
    await flush();
    render();
    loadBoard();
    return true;
  }

  /* ── 한 판 기록 ── */
  function recordRound(info) {
    const caught = Math.max(0, Math.min(99, Math.round(Number(info && info.caught) || 0)));
    const attempts = Math.max(1, Math.min(99, Math.round(Number(info && info.attempts) || 1)));
    const kinds = Math.max(0, Math.min(20, Math.round(Number(info && info.kinds) || 0)));
    DATA.totals.dolls += caught;
    DATA.totals.rounds += 1;
    DATA.totals.attempts += attempts;
    DATA.totals.best = Math.max(DATA.totals.best, caught);
    savePlayer();
    const round = { id: newRoundId(), caught, attempts, kinds, at: Date.now() };
    lastRoundId = round.id;
    lastRoundOutcome = '';
    lastFailReason = '';
    if (DATA.nickname) {
      heldRound = null;
      queue.push(round);
      saveQueue();
      const pending = flush();
      render();
      pending.then(() => render());
    } else {
      // 별명이 없으면 대기열에 올리지 않는다 — 공용 태블릿에서 나중에 정한 별명으로
      // 앞선 다른 학생의 판이 함께 올라가지 않게. 이번 판은 결과 화면에서 그 자리
      // 별명을 정할 때만 그 한 판을 올린다(기억에만 두므로 새로고침하면 사라진다).
      heldRound = round;
      render();
    }
    return totals();
  }

  /* ── 그리기 ── */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtDate(iso) {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    } catch (_) {
      return '';
    }
  }

  /* ── 결과 화면 문구 — 실제 전송 상태를 그대로 보여 준다 ── */
  function roundState() {
    if (!DATA.nickname) return 'no-nickname';
    if (!remoteAllowed()) return 'local';
    if (!lastRoundId) return 'idle';
    if (lastRoundOutcome === 'sent') return 'sent';
    if (lastRoundOutcome === 'failed') return 'failed';
    if (!queue.some((r) => r.id === lastRoundId)) return 'idle';
    if (retryTimer !== null) return 'retry';
    if (busy) return 'sending';
    if (lastFailReason === 'nickname_in_use') return 'nickname_in_use';
    if (lastFailReason === 'token') return 'local';
    if (lastFailReason === 'offline') return 'offline';
    if (lastFailReason === 'error') return 'error';
    return 'pending';
  }

  function resultNote() {
    const st = roundState();
    if (st === 'no-nickname') {
      return heldRound && heldRound.caught > 0
        ? '별명을 정하고 「기록 올리기」를 누르면 이번 판부터 누적 순위에 올라가요'
        : '';
    }
    const nick = DATA.nickname;
    if (st === 'local') {
      return nick ? '지금은 이 기기에만 남아요. 서광 오락실에서 열면 누적 순위에 올라가요' : '';
    }
    if (!nick) return '';
    const sDolls = serverPlayer && Number.isFinite(Number(serverPlayer.dollsTotal)) ? Number(serverPlayer.dollsTotal) : null;
    const lDolls = DATA.totals.dolls;
    switch (st) {
      case 'sending':
        return `별명 ${nick} 님 · 누적 기록을 순위 서버에 올리는 중이에요`;
      case 'sent': {
        const rank = serverPlayer && Number(serverPlayer.rank) ? ` (현재 ${Number(serverPlayer.rank)}위)` : '';
        return `별명 ${nick} 님 · 누적 ${sDolls != null ? sDolls : lDolls}마리로 누적 순위에 등록했어요${rank}`;
      }
      case 'retry':
        return `별명 ${nick} 님 · 기록을 차례대로 올리고 있어요. 잠시 뒤 누적 순위에 반영돼요`;
      case 'pending':
        return `별명 ${nick} 님 · 이번 판은 전송 대기 중이에요. 연결되면 누적 순위에 올라가요`;
      case 'offline':
        return `별명 ${nick} 님 · 지금은 서버에 연결하지 못해 이 기기에 남아 있어요. 다음에 연결되면 누적 순위에 올라가요`;
      case 'nickname_in_use':
        return `별명 ${nick} 님 · 다른 친구가 쓰는 별명이라 이번 판은 누적 순위에 올리지 못했어요`;
      case 'error':
        return `별명 ${nick} 님 · 서버가 기록을 받지 못해 이 기기에 남아 있어요. 다음에 다시 올려 볼게요`;
      case 'failed':
        return `별명 ${nick} 님 · 이번 판은 기록 형식이 맞지 않아 누적 순위에 올리지 못했어요`;
      default:
        return `별명 ${nick} 님 · 누적 ${lDolls}마리 기록이 이 기기에 남아 있어요`;
    }
  }

  function render() {
    const t = DATA.totals;
    const mine = serverPlayer && serverPlayer.rank ? `${serverPlayer.rank}위` : '';
    const set = (id, text) => { const el = $(id); if (el && el.textContent !== text) el.textContent = text; };

    set('myTotal', String(t.dolls));
    set('myRounds', String(t.rounds));
    set('myBest', String(t.best));
    set('myRankBadge', mine);
    set('overTotal', String(t.dolls));

    const nameInput = $('rankNickname');
    if (nameInput && document.activeElement !== nameInput && nameInput.value !== DATA.nickname) {
      nameInput.value = DATA.nickname;
    }
    set('rankWho', DATA.nickname ? DATA.nickname + ' 님' : '별명 없음');
    set('rankStatus', statusText);

    const list = $('rankList');
    if (list) {
      if (board && board.length) {
        list.innerHTML = board.map((row) => {
          const isMe = DATA.nickname && String(row.nickname).toLowerCase() === DATA.nickname.toLowerCase();
          return `<li class="rank-row${isMe ? ' is-me' : ''}">
            <span class="rank-no">${Number(row.rnk) || ''}</span>
            <span class="rank-name">${esc(row.nickname)}</span>
            <span class="rank-dolls"><b>${Number(row.dolls_total) || 0}</b>마리</span>
            <span class="rank-meta">최고 ${Number(row.best_round) || 0}마리 · ${Number(row.rounds_played) || 0}판${row.updated_at ? ' · ' + fmtDate(row.updated_at) : ''}</span>
          </li>`;
        }).join('');
      } else {
        const empty = boardNote || (DATA.nickname
          ? '아직 순위에 오른 친구가 없어요. 이번 판부터 올라갑니다!'
          : '별명을 정하면 누적 기록이 순위표에 올라가요.');
        list.innerHTML = `<li class="rank-empty">${esc(empty)}</li>`;
      }
    }
    emit();
  }

  async function loadBoard() {
    if (!remoteAllowed()) {
      board = null;
      boardNote = '이 기기 기록만 보여요. 서광 오락실에서 열면 친구들과 순위를 견줄 수 있어요.';
      render();
      return;
    }
    try {
      const rows = await rpc('claw3d_leaderboard', { p_limit: 20 });
      board = Array.isArray(rows) ? rows : null;
      boardNote = board ? '' : '순위를 읽지 못했어요. 잠시 뒤 다시 열어 보세요.';
    } catch (e) {
      board = null;
      boardNote = e && e.code === 'PGRST202'
        ? '누적 순위 서버가 아직 준비되지 않았어요. 기록은 이 기기에 쌓이고 있어요.'
        : '순위를 불러오지 못했어요. 기록은 이 기기에 남아 있어요.';
    }
    render();
  }

  function refresh() {
    render();
    if (!remoteAllowed()) { loadBoard(); return; }
    if (DATA.nickname && deviceToken()) {
      rpc('claw3d_my_record', { p_token: deviceToken() })
        .then((out) => { if (out && out.ok) applyServerPlayer(out.player); render(); })
        .catch(() => {});
    }
    flush().then(() => loadBoard());
  }

  /* ── 화면 연결 ── */
  function bind() {
    const input = $('rankNickname');
    const save = $('rankSave');
    if (save && input) {
      const submit = () => {
        save.disabled = true;
        saveNickname(input.value, { includeHeld: false }).finally(() => { save.disabled = false; });
      };
      save.addEventListener('click', submit);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); input.blur(); submit(); }
      });
      input.addEventListener('input', () => {
        input.value = input.value.replace(/\s+/g, '').slice(0, 10);
      });
    }
  }

  window.ClawRank = {
    recordRound,
    render,
    refresh,
    nickname,
    totals,
    validateNickname,
    saveNickname,          // 결과 화면에서도 같은 규칙으로 별명을 저장한다(검수판 v11)
    remoteAllowed,
    roundState,            // 결과 화면 전송 상태: no-nickname·local·sending·sent·retry·pending·offline·error·failed
    resultNote,            // 결과 화면 순위 안내 문구(실제 전송 상태 반영)
    onChange,              // 전송 상태가 바뀔 때 결과 화면 문구를 다시 그리게 알린다
  };

  // 연결이 끊겨 남은 판은 게임을 열 때와 인터넷이 돌아왔을 때 바로 올린다.
  function sendWaiting() {
    if (queue.length) flush().then(render).catch(() => {});
  }
  function begin() {
    bind();
    render();
    sendWaiting();
    window.addEventListener?.('online', sendWaiting);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin);
  else begin();
})();
