/* rank.js — 서광 붕어빵 타이쿤 · 10일 장사 / 무한 장사 전교생 공동 순위표
 *
 *  1) 이 기기의 개인 기록(localStorage)은 game.js가 먼저 저장한다(서버가 없어도 게임은 그대로 돈다).
 *  2) 별명을 정해 저장하면 이 파일이 Supabase(bungeoppang_submit_score)에 기기 토큰별 최고 매출을 올린다.
 *     올리지 못한 기록은 대기열에 남겨 두었다가 다음에 다시 올린다.
 *  3) 순위표는 bungeoppang_leaderboard(모드별 TOP 20), 내 순위는 bungeoppang_my_rank로 읽는다.
 */
(function (root) {
  'use strict';

  const PROJECT = 'https://tstjreubarmklckjhelv.supabase.co';
  const API_KEY = 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN';
  const TOKEN_KEY = 'seogwang.bungeoppang.rank.token.v1';
  const QUEUE_KEY = 'seogwang.bungeoppang.rank.queue.v1';
  const REJECTED = ['invalid_token', 'invalid_nickname', 'invalid_score', 'invalid_mode'];
  const memory = {};
  let memoryToken = '';
  let activeFlush = null;

  function readJson(key, fallback) {
    try {
      const raw = root.localStorage ? root.localStorage.getItem(key) : null;
      if (raw != null) return JSON.parse(raw);
    } catch (_) {}
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
  }

  function writeJson(key, value) {
    memory[key] = value;
    try {
      if (root.localStorage) root.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function allowed() {
    try {
      const loc = root.location || {};
      return loc.hostname === 'rollers765-eng.github.io' || /[?&]rank=remote\b/.test(loc.search || '');
    } catch (_) {
      return false;
    }
  }

  function deviceToken() {
    const saved = readJson(TOKEN_KEY, '');
    if (typeof saved === 'string' && /^[a-f0-9]{64}$/.test(saved)) return saved;
    if (/^[a-f0-9]{64}$/.test(memoryToken)) return memoryToken;
    try {
      const bytes = new Uint8Array(32);
      if (root.crypto && typeof root.crypto.getRandomValues === 'function') root.crypto.getRandomValues(bytes);
      else for (let i = 0; i < 32; i++) bytes[i] = Math.floor(Math.random() * 256);
      memoryToken = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    } catch (_) {
      return '';
    }
    writeJson(TOKEN_KEY, memoryToken);
    return memoryToken;
  }

  function validRecord(record) {
    if (!record || typeof record !== 'object') return null;
    const mode = record.mode === 'endless' ? 'endless' : 'tenDay';
    const nickname = (String(record.nickname == null ? '' : record.nickname).trim() || '서광사장님').slice(0, 12);
    const sales = Math.max(0, Math.round(Number(record.sales) || 0));
    const days = Math.max(1, Math.round(Number(record.days) || (mode === 'tenDay' ? 10 : 1)));
    const served = Math.max(0, Math.round(Number(record.served) || 0));
    const maxCombo = Math.max(0, Math.round(Number(record.maxCombo) || 0));
    return { mode, nickname, sales, days, served, maxCombo };
  }

  function pendingQueue() {
    const q = readJson(QUEUE_KEY, []);
    return Array.isArray(q) ? q.filter(item => item && typeof item === 'object') : [];
  }

  function saveQueue(q) {
    writeJson(QUEUE_KEY, q.slice(-30));
  }

  async function rpc(fn, body, timeout) {
    if (!root.fetch) throw Object.assign(new Error('offline'), { code: 'offline' });
    const AC = root.AbortController || (typeof AbortController === 'function' ? AbortController : null);
    const setT = root.setTimeout || (typeof setTimeout === 'function' ? setTimeout : null);
    const clearT = root.clearTimeout || (typeof clearTimeout === 'function' ? clearTimeout : null);
    const controller = AC ? new AC() : null;
    const timer = controller && setT ? setT(() => controller.abort(), timeout || 7000) : null;
    try {
      const res = await root.fetch(PROJECT + '/rest/v1/rpc/' + fn, {
        method: 'POST',
        headers: { apikey: API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
        cache: 'no-store',
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        const err = new Error(detail.message || ('HTTP ' + res.status));
        err.code = detail.code || String(res.status);
        throw err;
      }
      return await res.json();
    } finally {
      if (timer && clearT) clearT(timer);
    }
  }

  async function flush() {
    if (activeFlush) {
      await activeFlush;
      return flush();
    }
    if (!allowed()) return { ok: false, state: 'local', queued: pendingQueue().length };
    const token = deviceToken();
    if (!token) return { ok: false, state: 'local', queued: pendingQueue().length };
    activeFlush = (async () => {
      let last = { ok: false, state: 'idle' };
      for (;;) {
        const q = pendingQueue();
        if (!q.length) break;
        const item = q[0];
        if (!item.mode || !(Number(item.sales) > 0)) {
          q.shift();
          saveQueue(q);
          continue;
        }
        try {
          const out = await rpc('bungeoppang_submit_score', {
            p_token: token,
            p_mode: item.mode,
            p_nickname: item.nickname,
            p_sales: item.sales,
            p_days: item.days,
            p_served: item.served,
            p_max_combo: item.maxCombo
          });
          if (out && out.ok === true) {
            q.shift();
            saveQueue(q);
            last = { ok: true, state: 'sent', mode: out.mode, nickname: out.nickname, sales: out.sales, place: out.place };
            continue;
          }
          const reason = out && out.reason;
          if (REJECTED.indexOf(reason) !== -1) {
            q.shift();
            saveQueue(q);
            last = { ok: false, state: 'rejected', reason };
            continue;
          }
          last = { ok: false, state: 'error', reason: reason || 'error' };
          break;
        } catch (e) {
          last = { ok: false, state: 'offline', reason: e && e.code === 'PGRST202' ? 'not_ready' : 'offline' };
          break;
        }
      }
      return last;
    })();
    try {
      return await activeFlush;
    } finally {
      activeFlush = null;
    }
  }

  async function submitRecord(record) {
    const item = validRecord(record);
    if (!item) return { ok: false, state: 'rejected', reason: 'invalid_record' };
    if (!allowed()) return { ok: false, state: 'local', item };
    if (!(item.sales > 0)) return { ok: false, state: 'empty', item, reason: 'zero_score' };
    const q = pendingQueue();
    q.push({ ...item, at: Date.now() });
    saveQueue(q);
    const out = await flush();
    return { ...out, item };
  }

  async function loadBoard(mode, limit) {
    const m = mode === 'endless' ? 'endless' : 'tenDay';
    if (!allowed()) return { ok: false, state: 'local', rows: [] };
    try {
      const rows = await rpc('bungeoppang_leaderboard', { p_mode: m, p_limit: limit || 20 });
      if (!Array.isArray(rows)) throw Object.assign(new Error('invalid response'), { code: 'invalid' });
      return { ok: true, state: 'ready', rows };
    } catch (e) {
      return { ok: false, state: e && e.code === 'PGRST202' ? 'not_ready' : 'offline', rows: [] };
    }
  }

  async function myRank() {
    if (!allowed()) return { ok: false, state: 'local', ranks: {} };
    const token = deviceToken();
    if (!token) return { ok: false, state: 'local', ranks: {} };
    try {
      const rows = await rpc('bungeoppang_my_rank', { p_token: token });
      const ranks = {};
      if (Array.isArray(rows)) for (const row of rows) if (row && row.mode) ranks[row.mode] = row;
      return { ok: true, state: 'ready', ranks };
    } catch (e) {
      return { ok: false, state: e && e.code === 'PGRST202' ? 'not_ready' : 'offline', ranks: {} };
    }
  }

  const api = {
    PROJECT,
    API_KEY,
    allowed,
    deviceToken,
    validRecord,
    submitRecord,
    flush,
    loadBoard,
    myRank,
    pending: pendingQueue
  };
  root.BungeoRank = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
