(function () {
  'use strict';
  const BOARD = {
    url: 'https://tstjreubarmklckjhelv.supabase.co',
    key: 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN',
    submit: 'moa_blaster_submit', board: 'moa_blaster_leaderboard', enabled: true
  };
  const key = 'moaBlast.board.v2';
  const retryDelay = 30000;
  let disk = { sent: [], queue: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved?.sent) && Array.isArray(saved.queue)) disk = saved;
  } catch {}
  let status = 'unknown', lastAt = null, cached = [], warned = false;
  let failures = 0, fetching = null, submitting = false, pollTimer, submitTimer, screen, render;
  const persist = () => { try { localStorage.setItem(key, JSON.stringify(disk)); } catch {} };

  const validScore = n => Number.isSafeInteger(n) && n >= 0;
  function validRound(record) {
    return typeof record?.nickname === 'string' && /^[가-힣A-Za-z0-9 ]{2,10}$/.test(record.nickname) &&
      record.nickname.trim().replace(/ +/g, ' ') === record.nickname &&
      !/시발|씨발|좆|병신|개새끼|벙어리/.test(record.nickname.replaceAll(' ', '')) &&
      typeof record.id === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(record.id) &&
      [record.score, record.delta, record.actions, record.cleared, record.combo].every(validScore) &&
      record.delta > 0 && record.delta <= record.score && record.actions > 0 &&
      record.score <= 4000 + 270000 * record.actions && record.cleared <= 160 && record.combo <= 9;
  }

  function offline() {
    status = 'offline';
    if (!warned) { warned = true; console.warn('[Blast] 온라인 랭킹에 연결하지 못해 이 기기 기록을 표시합니다.'); }
  }

  async function rpc(method, body) {
    if (!BOARD.enabled) return null;
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 8000);
    try {
      const result = await fetch(BOARD.url + '/rest/v1/rpc/' + method, {
        method: 'POST', headers: { apikey: BOARD.key, Authorization: 'Bearer ' + BOARD.key,
          'Content-Type': 'application/json' }, signal: abort.signal, body: JSON.stringify(body)
      });
      if (!result.ok) return null;
      return await result.json();
    } catch { return null; }
    finally { clearTimeout(timer); }
  }

  function view() {
    return { mode: status === 'online' ? 'online' : 'local', entries: cached.map(row => ({ ...row })), lastAt };
  }

  function fetchBoard() {
    if (!BOARD.enabled) { status = 'offline'; return Promise.resolve(null); }
    if (fetching) return fetching;
    fetching = rpc(BOARD.board, {}).then(rows => {
      if (!Array.isArray(rows)) { failures++; offline(); return null; }
      status = 'online';
      failures = 0;
      lastAt = Date.now();
      cached = rows.filter(row => typeof row?.nickname === 'string' && validScore(row.total_score) && validScore(row.best_stage)).slice(0, 20);
      return cached.map(row => ({ ...row }));
    }).finally(() => { fetching = null; });
    return fetching;
  }

  async function submit(record) {
    if (!validRound(record)) return false;
    const response = await rpc(BOARD.submit, {
      p_nickname: record.nickname, p_round_id: record.id, p_score_delta: record.delta,
      p_stage_score: record.score, p_actions: record.actions,
      p_cleared_stages: record.cleared, p_best_combo: record.combo
    });
    if (response === null) offline();
    return validScore(response) ? response : false;
  }

  function deferSubmit(delay = 500) {
    clearTimeout(submitTimer);
    submitTimer = setTimeout(() => { submitTimer = undefined; void flush(); }, delay);
  }

  async function flush() {
    if (!BOARD.enabled || submitting || document.visibilityState !== 'visible' || navigator.onLine === false) return;
    const now = Date.now();
    const record = disk.queue.find(row => now >= (row.retryAt || 0));
    if (!record) {
      if (disk.queue.length) deferSubmit(Math.max(500, Math.min(...disk.queue.map(row => row.retryAt - now))));
      return;
    }
    submitting = true;
    const total = await submit(record);
    submitting = false;
    if (total !== false) {
      disk.queue = disk.queue.filter(row => row.id !== record.id);
      window.dispatchEvent(new CustomEvent('blast-score-ack', { detail: { nickname: record.nickname, id: record.id, total } }));
    } else record.retryAt = Date.now() + retryDelay;
    persist();
    if (total !== false && eligible()) void refresh();
    if (disk.queue.length) deferSubmit();
  }

  function schedule(record) {
    if (!BOARD.enabled || !validRound(record) || disk.queue.some(row => row.id === record.id)) return;
    disk.queue.push({ ...record });
    persist();
    deferSubmit();
  }

  function eligible() {
    return BOARD.enabled && document.visibilityState === 'visible' &&
      (screen === 'screen-home' || screen === 'screen-rank');
  }

  let refreshing = false;
  async function refresh() {
    clearTimeout(pollTimer);
    if (!eligible() || refreshing) return;
    refreshing = true;
    await fetchBoard();
    refreshing = false;
    render?.();
    if (eligible()) pollTimer = setTimeout(refresh, failures >= 3 ? 60000 : screen === 'screen-rank' ? 10000 : 15000);
  }

  function activate(next, callback) {
    const returned = screen !== next;
    screen = next;
    render = callback;
    render?.();
    void refresh();
    if (returned && eligible() && disk.queue.length && submitTimer === undefined) deferSubmit();
  }

  function resume() {
    if (document.visibilityState !== 'visible') { clearTimeout(pollTimer); return; }
    void refresh();
    if (eligible() && disk.queue.length && submitTimer === undefined) deferSubmit();
  }
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('online', resume);
  window.BlastBoard = Object.freeze({ submit, fetch: fetchBoard, status: () => status, lastAt: () => lastAt,
    view, schedule, activate, validScore, validRound });
})();
