/* rank-share.js - 자산모아블록모아 블라스트2 별명/순위/자랑하기 카드 */
(() => {
  'use strict';

  const STORAGE_KEY = 'blast2.board.v1';
  const MAX_LOCAL_RECORDS = 50;

  // Supabase 연동 설정 (미설정 시 로컬/명예의 전당 모드로 조용히 동작)
  const SUPABASE_URL = 'https://tstjreubarmklckjhelv.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN';

  // 비속어 및 초성 욕설 필터 목록
  const BANNED_WORDS = [
    '시발', '씨발', '씨팔', '시팔', 'ㅅㅂ', 'ㅆㅂ', 'ㅅㅃ', 'ㅆㅃ',
    '병신', 'ㅂㅅ', 'ㅄ', '지랄', 'ㅈㄹ', '개새', '개새끼', '새끼', 'ㅅㄲ',
    '미친', 'ㅁㅊ', '존나', 'ㅈㄴ', '존니', '좆', 'ㅈ같', '엿먹', '꺼져',
    '닥쳐', '뒤져', '디져', '죽어', '느금', 'ㄴㄱㅁ', '애미', '애비',
    '창녀', '창남', '보지', '자지', '섹스', '야동', 'fuck', 'shit', 'bitch', 'asshole',
    '운영자', '관리자', 'admin', 'system',
  ];

  let activeRankTab = 'all';
  let lastSummary = null;
  let currentShareRecord = null;
  let boundUI = false;
  let gameOverRenderToken = 0;

  /* ================= 스토리지 헬퍼 ================= */

  function readStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function writeStore(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  function makeEditToken() {
    try {
      if (!window.crypto || typeof window.crypto.getRandomValues !== 'function') return null;
      const bytes = new Uint8Array(32);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    } catch (_) {
      return null;
    }
  }

  function hasSupabaseConfig() {
    return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
  }

  function isSupabaseConfigured() {
    // 점수 제출과 전체 순위 화면은 정식 게시 주소에서만 사용한다.
    return window.location.hostname === 'rollers765-eng.github.io' && hasSupabaseConfig();
  }

  async function callSupabaseRpc(fnName, payload) {
    if (!hasSupabaseConfig()) return null;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${fnName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify(payload || {}),
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  /* ================= 별명 유효성 검사 ================= */

  function validateNickname(rawName) {
    const value = String(rawName || '').trim();
    if (value.length < 2 || value.length > 10) {
      return { ok: false, value, message: '별명은 2~10자로 입력해 주세요.' };
    }
    if (/\s/.test(value)) {
      return { ok: false, value, message: '별명에 공백은 사용할 수 없습니다.' };
    }
    if (!/^[가-힣a-zA-Z0-9]+$/.test(value)) {
      return { ok: false, value, message: '한글, 영문, 숫자만 사용할 수 있습니다.' };
    }

    const lower = value.toLowerCase();
    for (let i = 0; i < BANNED_WORDS.length; i++) {
      if (lower.includes(BANNED_WORDS[i])) {
        return { ok: false, value, message: '사용할 수 없는 단어가 포함되어 있습니다.' };
      }
    }

    return { ok: true, value, message: '' };
  }

  /* ================= 점수 저장 & Supabase 훅 ================= */

  async function submitScore(record) {
    if (!record || typeof record.score !== 'number') return { localSaved: false, remoteSaved: null };

    const cleanRecord = {
      nickname: String(record.nickname || '플레이어').trim() || '플레이어',
      dept: String(record.dept || '일반'),
      score: Math.max(0, Math.floor(record.score)),
      maxCombo: Math.max(0, Math.floor(record.maxCombo || 0)),
      lines: Math.max(0, Math.floor(record.lines || 0)),
      date: record.date || new Date().toISOString(),
    };

    const store = readStore();
    const list = Array.isArray(store.records) ? store.records : [];
    const duplicateIndex = list.findIndex((item) => item.date === cleanRecord.date && Number(item.score) === cleanRecord.score);
    const previous = duplicateIndex >= 0 ? list[duplicateIndex] : null;
    const wantsRemote = isSupabaseConfigured() && cleanRecord.score > 0 && cleanRecord.nickname !== '게스트';
    const token = (previous && previous.editToken) || record.editToken || (wantsRemote ? makeEditToken() : null);
    if (token) cleanRecord.editToken = token;
    if (wantsRemote && token) cleanRecord.pending = true; // 서버가 받았다고 답하면 지운다.
    if (duplicateIndex >= 0) list.splice(duplicateIndex, 1);
    list.unshift(cleanRecord);
    store.records = list.slice(0, MAX_LOCAL_RECORDS);
    if (store.lastGame && store.lastGame.date === cleanRecord.date && token) {
      store.lastGame.editToken = token;
    }
    const localSaved = writeStore(store);
    if (!localSaved) return { localSaved: false, remoteSaved: null, reason: 'storage' };

    // 별명을 정하지 않은 게스트 기록은 내 기기에만 보관한다.
    let remoteSaved = null;
    let reason = null;
    if (wantsRemote) {
      if (!token) return { localSaved: true, remoteSaved: false, reason: 'secure_token_unavailable' };
      const result = await sendOwned(cleanRecord);
      remoteSaved = Boolean(result && result.ok === true);
      reason = result && result.reason ? result.reason : remoteSaved ? null : 'network_or_server';
    }
    return { localSaved: true, remoteSaved, reason };
  }

  async function sendOwned(record) {
    const result = await callSupabaseRpc('blast2_submit_owned', {
      p_token: record.editToken,
      p_nickname: record.nickname,
      p_dept: record.dept,
      p_score: record.score,
      p_max_combo: record.maxCombo,
      p_lines: record.lines,
    });
    // 답이 왔으면(등록됐거나 별명이 겹쳐 거절됐으면) 더 보내지 않는다. 답이 없을 때만 남겨 둔다.
    if (result && typeof result.ok === 'boolean') {
      const store = readStore();
      const item = (Array.isArray(store.records) ? store.records : [])
        .find((row) => row.editToken === record.editToken && row.nickname === record.nickname);
      if (item && item.pending) { delete item.pending; writeStore(store); }
    }
    return result;
  }

  // 연결이 끊겨 올라가지 못한 기록을, 다음에 게임을 열 때 같은 비밀 토큰으로 다시 보낸다(같은 판이 두 번 오르지 않는다).
  async function resendPending() {
    if (!isSupabaseConfigured()) return 0;
    const store = readStore();
    const waiting = (Array.isArray(store.records) ? store.records : []).filter((row) => row && row.pending && row.editToken);
    let sent = 0;
    for (const row of waiting) {
      const result = await sendOwned(row);
      if (!result) break;
      if (result.ok === true) sent += 1;
    }
    return sent;
  }

  /* ================= 순위표 렌더링 ================= */

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatShortDate(iso) {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${mm}.${dd}`;
    } catch (_) {
      return '';
    }
  }

  function getLocalTopRecords() {
    const store = readStore();
    const records = Array.isArray(store.records) ? store.records.slice() : [];
    records.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.maxCombo || 0) - (a.maxCombo || 0);
    });
    return records.slice(0, MAX_LOCAL_RECORDS);
  }

  async function renderOpeningTop3() {
    const listEl = document.getElementById('opening-top3');
    if (!listEl) return;

    let rows = null;
    if (hasSupabaseConfig()) {
      rows = await callSupabaseRpc('blast2_leaderboard', { p_limit: 3 });
    }
    if (!Array.isArray(rows) || rows.length === 0) rows = getLocalTopRecords();
    rows = rows.slice().sort((a, b) => {
      if (Number(b.score || 0) !== Number(a.score || 0)) return Number(b.score || 0) - Number(a.score || 0);
      return Number(b.max_combo || b.maxCombo || 0) - Number(a.max_combo || a.maxCombo || 0);
    }).slice(0, 3);

    if (rows.length === 0) {
      listEl.innerHTML = '<li class="opening-rank-empty">아직 기록이 없어요. 첫 TOP 3에 도전해 보세요!</li>';
      return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    listEl.innerHTML = rows.map((item, index) => `
      <li class="opening-rank-row${index === 0 ? ' is-first' : ''}">
        <span class="opening-rank-medal" aria-label="${index + 1}위">${medals[index]}</span>
        <span class="opening-rank-name">${escapeHtml(item.nickname || '플레이어')}</span>
        <strong class="opening-rank-score">${Number(item.score || 0).toLocaleString()}</strong>
      </li>`).join('');
  }

  function renderRankRows(rows, myNickname, modeNotice) {
    const listEl = document.getElementById('rank-list');
    if (!listEl) return;

    if (!rows || rows.length === 0) {
      listEl.innerHTML = `
        <div class="rank-row" style="grid-template-columns:1fr;text-align:center;color:#c6b6ef;padding:20px 12px;">
          아직 기록이 없습니다. 첫 판을 플레이해 명예의 전당에 이름을 올려보세요!
        </div>`;
      return;
    }

    const headerHtml = modeNotice
      ? `<div style="font-size:0.74rem;color:#c6b6ef;text-align:center;padding:2px 0 4px;">${escapeHtml(modeNotice)}</div>`
      : '';

    const rowsHtml = rows
      .slice(0, 20)
      .map((item, idx) => {
        const rank = idx + 1;
        const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : String(rank);
        const isMe = myNickname && item.nickname === myNickname;
        const dateStr = formatShortDate(item.date || item.created_at);
        const combo = item.maxCombo ?? item.max_combo ?? 0;
        const lines = item.lines ?? 0;
        const dept = item.dept || '일반';

        return `
          <div class="rank-row${isMe ? ' is-me' : ''}" role="listitem">
            <span class="rank-num">${medal}</span>
            <div class="rank-info">
              <span class="rank-name">${escapeHtml(item.nickname || '플레이어')}</span>
              <span class="rank-meta">${escapeHtml(dept)} · 🔥${combo}콤보 · ✨${lines}줄${dateStr ? ` · ${dateStr}` : ''}</span>
            </div>
            <strong class="rank-score">${Number(item.score || 0).toLocaleString()}</strong>
          </div>`;
      })
      .join('');

    listEl.innerHTML = headerHtml + rowsHtml;
  }

  async function renderLeaderboard(mySummary) {
    bindUIOnce();
    if (mySummary) lastSummary = mySummary;

    const store = readStore();
    const summary = lastSummary || {
      nickname: store.nickname || '미설정',
      dept: store.dept || '일반',
      bestScore: store.bestScore || 0,
      bestCombo: store.bestCombo || 0,
      bestLines: store.bestLines || 0,
    };

    const elName = document.getElementById('rank-my-name');
    const elDept = document.getElementById('rank-my-dept');
    const elBest = document.getElementById('rank-my-best');
    const elCombo = document.getElementById('rank-my-combo');
    const elLines = document.getElementById('rank-my-lines');

    if (elName) elName.textContent = summary.nickname || '미설정';
    if (elDept) elDept.textContent = summary.dept || '일반';
    if (elBest) elBest.textContent = Number(summary.bestScore || 0).toLocaleString();
    if (elCombo) elCombo.textContent = String(summary.bestCombo || 0);
    if (elLines) elLines.textContent = String(summary.bestLines || 0);

    if (activeRankTab === 'local') {
      renderRankRows(getLocalTopRecords(), summary.nickname, '내 기기 최근 50판 기준 TOP 20');
      return;
    }

    // 전체 순위 탭: Supabase 연결 시 서버 조회, 미연결/실패 시 명예의 전당(내 기기) 폴백
    if (isSupabaseConfigured()) {
      const listEl = document.getElementById('rank-list');
      if (listEl) {
        listEl.innerHTML = `
          <div class="rank-row" style="grid-template-columns:1fr;text-align:center;color:#c6b6ef;padding:18px 12px;">
            순위를 불러오는 중...
          </div>`;
      }
      const remote = await callSupabaseRpc('blast2_leaderboard', { p_limit: 20 });
      if (Array.isArray(remote) && remote.length > 0) {
        renderRankRows(remote, summary.nickname, '서광오락실 전체 TOP 20');
        return;
      }
    }

    renderRankRows(getLocalTopRecords(), summary.nickname, '명예의 전당 (내 기기 모드)');
  }

  function compareRankRecords(a, b) {
    if (Number(b.score || 0) !== Number(a.score || 0)) return Number(b.score || 0) - Number(a.score || 0);
    const comboDiff = Number(b.maxCombo || b.max_combo || 0) - Number(a.maxCombo || a.max_combo || 0);
    if (comboDiff) return comboDiff;
    return String(a.date || a.created_at || '').localeCompare(String(b.date || b.created_at || ''));
  }

  function uniqueRankRecords(rows) {
    const byNickname = new Map();
    (Array.isArray(rows) ? rows : []).forEach((item) => {
      const nickname = String(item.nickname || '플레이어');
      const record = {
        nickname,
        dept: String(item.dept || '일반'),
        score: Number(item.score || 0),
        maxCombo: Number(item.maxCombo ?? item.max_combo ?? 0),
        lines: Number(item.lines || 0),
        date: item.date || item.created_at || '',
      };
      const previous = byNickname.get(nickname);
      if (!previous || compareRankRecords(record, previous) < 0) byNickname.set(nickname, record);
    });
    return Array.from(byNickname.values()).sort(compareRankRecords);
  }

  async function renderGameOverLeaderboard(currentRecord, myNickname, options = {}) {
    const token = ++gameOverRenderToken;
    const nickname = String(myNickname || (currentRecord && currentRecord.nickname) || '게스트');
    const listEl = document.getElementById('over-top10');
    const sourceEl = document.getElementById('over-rank-source');
    const nameEl = document.getElementById('over-my-name');
    const rankEl = document.getElementById('over-my-rank');
    if (nameEl) nameEl.textContent = nickname;
    if (rankEl) rankEl.textContent = '순위 확인 중…';
    if (listEl) listEl.innerHTML = '<li class="over-rank-empty">TOP 10을 불러오는 중…</li>';
    if (sourceEl) sourceEl.textContent = '순위 확인 중…';

    let rows = null;
    let isGlobal = false;
    if (hasSupabaseConfig()) {
      const remote = await callSupabaseRpc('blast2_leaderboard', { p_limit: 50 });
      if (Array.isArray(remote) && remote.length > 0) {
        rows = remote;
        isGlobal = true;
      }
    }
    if (!Array.isArray(rows)) rows = getLocalTopRecords();
    rows = uniqueRankRecords(rows).slice(0, 50);

    if (currentRecord && Number(currentRecord.score || 0) > 0 && nickname !== '게스트') {
      const pending = { ...currentRecord, nickname, date: currentRecord.date || new Date().toISOString() };
      rows = uniqueRankRecords([...rows, pending]).slice(0, 50);
    }

    if (token !== gameOverRenderToken) return { stale: true };

    const myIndex = rows.findIndex((item) => item.nickname === nickname);
    const myRank = myIndex >= 0 ? myIndex + 1 : null;
    const isSubmitted = Boolean(options.submitted);
    if (rankEl) {
      // 게스트 기록은 기기에만 보관되므로 '예상 순위'를 보여주지 않고 별명 설정을 안내한다.
      if (nickname === '게스트' && Number(currentRecord && currentRecord.score || 0) > 0) {
        rankEl.textContent = '별명을 정하면 순위에 등록';
      } else if (myRank) {
        rankEl.textContent = `${myRank}위${isSubmitted ? '' : ' 예상'}`;
      } else {
        rankEl.textContent = Number(currentRecord && currentRecord.score || 0) > 0 ? 'TOP 50 밖' : '기록 없음';
      }
    }
    if (sourceEl) {
      sourceEl.textContent = `${isGlobal ? '전체 TOP 10' : '내 기기 TOP 10'}${isSubmitted ? '' : ' · 예상 포함'}`;
    }

    if (!listEl) return { myRank, isGlobal };
    const topRows = rows.slice(0, 10);
    if (topRows.length === 0) {
      listEl.innerHTML = '<li class="over-rank-empty">아직 기록이 없어요. 첫 TOP 10에 도전해 보세요!</li>';
      return { myRank, isGlobal };
    }

    const medals = ['🥇', '🥈', '🥉'];
    listEl.innerHTML = topRows.map((item, index) => {
      const place = index + 1;
      const rankMark = medals[index] || String(place);
      const isMe = item.nickname === nickname;
      return `<li class="over-rank-row${isMe ? ' is-me' : ''}">
        <span class="over-rank-num">${rankMark}</span>
        <span class="over-rank-name">${escapeHtml(item.nickname)}</span>
        <strong class="over-rank-score">${Number(item.score || 0).toLocaleString()}</strong>
      </li>`;
    }).join('');
    return { myRank, isGlobal };
  }

  /* ================= 자랑하기 Canvas 카드 (800×1000) ================= */

  function drawRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function renderShareCanvas(record) {
    const canvas = document.getElementById('share-canvas');
    if (!canvas) return;
    canvas.width = 800;
    canvas.height = 1000;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 800;
    const H = 1000;
    const fontFamily = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", sans-serif';

    // 배경 그라데이션
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#160b30');
    bg.addColorStop(0.5, '#2b1557');
    bg.addColorStop(1, '#120826');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 은은한 네온 그리드
    ctx.strokeStyle = 'rgba(167, 130, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // 배경 글로우 원
    const glow1 = ctx.createRadialGradient(140, 150, 20, 140, 150, 280);
    glow1.addColorStop(0, 'rgba(34, 230, 255, 0.25)');
    glow1.addColorStop(1, 'rgba(34, 230, 255, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(660, 820, 20, 660, 820, 300);
    glow2.addColorStop(0, 'rgba(255, 92, 168, 0.28)');
    glow2.addColorStop(1, 'rgba(255, 92, 168, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // 외곽 네온 프레임
    ctx.save();
    drawRoundRect(ctx, 36, 36, W - 72, H - 72, 36);
    ctx.fillStyle = 'rgba(29, 16, 62, 0.78)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(182, 148, 255, 0.55)';
    ctx.shadowColor = 'rgba(132, 86, 255, 0.55)';
    ctx.shadowBlur = 24;
    ctx.stroke();
    ctx.restore();

    // 상단 오락실 배지
    ctx.save();
    drawRoundRect(ctx, 210, 78, 380, 52, 26);
    const badgeGrad = ctx.createLinearGradient(210, 78, 590, 130);
    badgeGrad.addColorStop(0, '#ff5ca8');
    badgeGrad.addColorStop(1, '#ff9f43');
    ctx.fillStyle = badgeGrad;
    ctx.shadowColor = 'rgba(255, 92, 168, 0.55)';
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 24px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('서광오락실 #6 Blast 2', W / 2, 105);

    // 타이틀
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 44px ${fontFamily}`;
    ctx.shadowColor = 'rgba(34, 230, 255, 0.65)';
    ctx.shadowBlur = 18;
    ctx.fillText('BLOCK BLAST 2 RECORD', W / 2, 192);
    ctx.restore();

    // 장식용 젤리 블록 6개
    const blockColors = ['#22e6ff', '#ff5c7c', '#ffd43b', '#4da3ff', '#2ee89e', '#b56bff'];
    const startX = W / 2 - (6 * 42 + 5 * 12) / 2;
    blockColors.forEach((col, i) => {
      const bx = startX + i * 54;
      const by = 234;
      drawRoundRect(ctx, bx, by, 42, 42, 10);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      drawRoundRect(ctx, bx + 6, by + 5, 30, 11, 5);
      ctx.fill();
    });

    // 플레이어 별명 & 학과
    const nickname = record.nickname || '플레이어';
    const dept = record.dept || '일반';
    ctx.fillStyle = '#c6b6ef';
    ctx.font = `700 24px ${fontFamily}`;
    ctx.fillText(`${dept}`, W / 2, 332);

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 48px ${fontFamily}`;
    ctx.fillText(nickname, W / 2, 386);

    // 최종 점수 메인 박스
    ctx.save();
    drawRoundRect(ctx, 90, 444, W - 180, 200, 28);
    ctx.fillStyle = 'rgba(14, 7, 34, 0.78)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(34, 230, 255, 0.55)';
    ctx.shadowColor = 'rgba(34, 230, 255, 0.35)';
    ctx.shadowBlur = 22;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#9eeeff';
    ctx.font = `800 24px ${fontFamily}`;
    ctx.fillText('FINAL SCORE', W / 2, 494);

    ctx.save();
    ctx.fillStyle = '#22e6ff';
    ctx.font = `900 92px ${fontFamily}`;
    ctx.shadowColor = 'rgba(34, 230, 255, 0.6)';
    ctx.shadowBlur = 22;
    ctx.fillText(Number(record.score || 0).toLocaleString(), W / 2, 576);
    ctx.restore();

    // 하단 스탯 2칸 (최고 콤보 / 클리어 줄)
    const boxY = 682;
    const boxW = 296;
    const boxH = 136;

    [
      { x: 90, label: '🔥 최고 콤보', value: `${record.maxCombo || 0} COMBO`, color: '#ff9f43' },
      { x: W - 90 - boxW, label: '✨ 클리어 줄', value: `${record.lines || 0} LINES`, color: '#ffd43b' },
    ].forEach((stat) => {
      drawRoundRect(ctx, stat.x, boxY, boxW, boxH, 22);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(196, 168, 255, 0.28)';
      ctx.stroke();

      ctx.fillStyle = '#c6b6ef';
      ctx.font = `800 22px ${fontFamily}`;
      ctx.fillText(stat.label, stat.x + boxW / 2, boxY + 46);

      ctx.fillStyle = stat.color;
      ctx.font = `900 38px ${fontFamily}`;
      ctx.fillText(stat.value, stat.x + boxW / 2, boxY + 96);
    });

    // 날짜 & 푸터
    const d = new Date(record.date || Date.now());
    const dateLabel = Number.isNaN(d.getTime())
      ? ''
      : `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;

    ctx.fillStyle = '#b7a4e6';
    ctx.font = `700 22px ${fontFamily}`;
    ctx.fillText(`PLAYED ON ${dateLabel}`, W / 2, 872);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = `700 20px ${fontFamily}`;
    ctx.fillText('자산모아블록모아 Blast 2 · 도전해 봐!', W / 2, 916);
  }

  function getShareText(record) {
    const score = Number(record.score || 0).toLocaleString();
    const combo = Number(record.maxCombo || 0);
    return `🎮 서광오락실 Blast 2에서 ${score}점(🔥${combo}콤보) 달성! 도전해 봐!`;
  }

  function setShareFeedback(msg) {
    const el = document.getElementById('share-feedback');
    if (!el) return;
    el.textContent = msg;
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.textContent = '';
    }, 2400);
  }

  function prepareShareCard(record) {
    bindUIOnce();
    currentShareRecord = record || {
      nickname: '플레이어',
      dept: '일반',
      score: 0,
      maxCombo: 0,
      lines: 0,
      date: new Date().toISOString(),
    };

    renderShareCanvas(currentShareRecord);
    setShareFeedback('');

    const nativeBtn = document.getElementById('btn-native-share');
    if (nativeBtn) {
      nativeBtn.classList.toggle('hidden', typeof navigator.share !== 'function');
    }
  }

  /* ================= UI 이벤트 바인딩 (1회) ================= */

  function bindUIOnce() {
    if (boundUI) return;
    boundUI = true;

    // 순위 탭 전환
    document.querySelectorAll('.rank-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const nextTab = tabBtn.getAttribute('data-rank-tab') || 'all';
        activeRankTab = nextTab;
        document.querySelectorAll('.rank-tab').forEach((b) => {
          const isActive = b === tabBtn;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', String(isActive));
        });
        renderLeaderboard(lastSummary);
      });
    });

    // PNG 다운로드
    const btnSavePng = document.getElementById('btn-save-png');
    if (btnSavePng) {
      btnSavePng.addEventListener('click', () => {
        const canvas = document.getElementById('share-canvas');
        if (!canvas) return;
        try {
          const link = document.createElement('a');
          const score = currentShareRecord ? currentShareRecord.score : 0;
          link.download = `blast2-record-${score}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
          setShareFeedback('인증샷 이미지가 저장되었습니다!');
        } catch (_) {
          setShareFeedback('이미지 저장을 지원하지 않는 환경입니다.');
        }
      });
    }

    // 텍스트 자랑 복사
    const btnCopyText = document.getElementById('btn-copy-text');
    if (btnCopyText) {
      btnCopyText.addEventListener('click', async () => {
        const text = getShareText(currentShareRecord || {});
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
          } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
          }
          setShareFeedback('자랑 문구가 클립보드에 복사되었습니다!');
        } catch (_) {
          setShareFeedback('복사에 실패했습니다.');
        }
      });
    }

    // 모바일 네이티브 공유
    const btnNativeShare = document.getElementById('btn-native-share');
    if (btnNativeShare) {
      btnNativeShare.addEventListener('click', async () => {
        if (typeof navigator.share !== 'function') return;
        const text = getShareText(currentShareRecord || {});
        const canvas = document.getElementById('share-canvas');
        try {
          if (canvas && navigator.canShare) {
            const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
            if (blob) {
              const file = new File([blob], 'blast2-record.png', { type: 'image/png' });
              if (navigator.canShare({ files: [file] })) {
                await navigator.share({ title: '서광오락실 Blast 2', text, files: [file] });
                return;
              }
            }
          }
          await navigator.share({ title: '서광오락실 Blast 2', text });
        } catch (_) {
          // 사용자가 공유 취소한 경우 조용히 무시
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindUIOnce);
  } else {
    bindUIOnce();
  }

  window.BlastRank = {
    resendPending,
    validateNickname,
    submitScore,
    renderLeaderboard,
    renderGameOverLeaderboard,
    renderOpeningTop3,
    prepareShareCard,
  };
})();
