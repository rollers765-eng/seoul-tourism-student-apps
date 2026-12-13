// 챔피언십 순위 서버(Supabase) 연결. 별명과 점수만 보낸다.
(function (root) {
  'use strict';
  const TIMEOUT = 8000;

  function createBoard(config, fetchFn) {
    const url = config && config.url ? String(config.url).replace(/\/+$/, '') : '';
    const key = (config && config.key) || '';
    const online = Boolean(url && key && fetchFn);

    // 성공하면 { data }, 실패하면 null
    async function call(name, body) {
      if (!online) return null;
      const abort = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = abort ? setTimeout(() => abort.abort(), TIMEOUT) : null;
      const headers = { apikey: key, 'Content-Type': 'application/json' };
      if (key.indexOf('eyJ') === 0) headers.Authorization = 'Bearer ' + key;
      try {
        const reply = await fetchFn(`${url}/rest/v1/rpc/${name}`, {
          method: 'POST', headers, body: JSON.stringify(body), signal: abort ? abort.signal : undefined,
        });
        if (!reply.ok) return null;
        return { data: await reply.json().catch(() => null) };
      } catch (e) {
        return null;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    return {
      online,
      async top() {
        const out = await call('moa_champ_leaderboard', {});
        if (!out || !Array.isArray(out.data)) return null;
        return out.data.filter((r) => r && typeof r.name === 'string' && Number.isFinite(r.score)).slice(0, 20);
      },
      // game: 'sled'면 눈썰매, 아니면 눈싸움 점수
      async submit(name, score, game) {
        const fn = game === 'sled' ? 'moa_champ_submit_sled' : 'moa_champ_submit';
        return Boolean(await call(fn, { p_name: name, p_score: score }));
      },
    };
  }

  const api = { createBoard };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaServer = api;
})(this);
