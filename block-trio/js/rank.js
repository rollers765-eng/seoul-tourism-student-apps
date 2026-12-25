/* 순위 등록. 판을 시작할 때 서버 확인(ticket)을 받고, 끝난 뒤 별명과 함께 한 번 보낸다.
   연결이 끊기면 기기에 보관했다가 2시간 안에 다시 보낸다. 화면은 app.js가 맡는다. (15번 turbulence/js/rank.js와 같은 방식) */
(function (BT) {
  'use strict';
  const EXPIRE = 2 * 3600e3, ENDPOINT = 'https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/', API_KEY = 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN';
  // 서버의 목록과 같아야 한다.
  const BANNED = [
    '시발', '씨발', '씨팔', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '지랄', 'ㅈㄹ', '개새', '새끼', 'ㅅㄲ',
    '미친', 'ㅁㅊ', '존나', 'ㅈㄴ', '좆', '엿먹', '꺼져', '닥쳐', '뒤져', '죽어', '애미', '애비',
    '창녀', '보지', '자지', '섹스', '야동', 'fuck', 'shit', 'bitch', 'asshole',
    '운영자', '관리자', 'admin', 'system', 'teacher',
  ];
  function nameProblem(name) {
    if (!/^[가-힣a-zA-Z0-9_-]{2,12}$/.test(name)) return '한글, 영문, 숫자, -, _로 2~12자를 써 주세요.';
    if (/\d{4,}/.test(name)) return '숫자가 네 개 이상 이어지면 학번처럼 보여요. 다른 별명을 써 주세요.';
    if (!/[가-힣a-zA-Z]/.test(name)) return '글자를 하나 이상 넣어 주세요.';
    if (BANNED.some(word => name.toLowerCase().includes(word))) return '쓸 수 없는 말이 들어 있어요. 다른 별명을 써 주세요.';
    return '';
  }
  function say(r) {
    if (r.ok) return `「${r.nickname}」 이번 주 ${r.place}위! 이번 주 최고 ${Number(r.best).toLocaleString('ko-KR')}점`;
    return {no_ticket: '온라인으로 시작하지 못한 판이라 기기 기록만 남겼어요.',
      kept: '연결이 끊겨 기록을 보관했어요. 시작하고 2시간 안에 연결되면 자동으로 올려요.',
      nickname_in_use: '이미 쓰는 별명이에요. 기록은 그대로 있으니 별명만 바꿔 주세요.',
      nickname_invalid: r.message || '다른 별명을 써 주세요. 실명과 학번은 쓰지 마세요.'}[r.reason] || '이 판은 순위에 올리지 못했어요. 기기 기록은 남아 있어요.';
  }
  const renamed = r => !!r && (r.reason === 'nickname_in_use' || r.reason === 'nickname_invalid');

  function create({rpc, load, save, now = () => Date.now(), wait = ms => new Promise(done => setTimeout(done, ms))}) {
    let memory = null, flushing = null; const busy = new Set();
    // save가 false를 돌려주면(저장소가 막힌 기기) 화면을 닫을 때까지만 기억한다.
    const read = () => memory || (Array.isArray(load('pending')) ? load('pending').filter(i => i && i.ticket) : []);
    const write = list => { memory = save('pending', list.slice(-10)) === false ? list.slice(-10) : null; };
    const keep = item => write([...read().filter(i => i.ticket !== item.ticket), item]), drop = ticket => write(read().filter(i => i.ticket !== ticket));
    let owner = load('owner'); if (!/^[a-f0-9]{64}$/.test(owner)) { owner = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''); save('owner', owner); }
    async function issue(run) {
      for (const pause of [0, 700, 2000, 4000]) {
        if (pause) await wait(pause);
        const asked = now();
        try { const r = await rpc('block_trio_start', {p_owner: owner, p_game: run.game}); if (!r || !r.ok) return null; run.at = asked; run.id = r.ticket; return r.ticket; } catch (error) { if (error && error.noRetry) return null; }
      }
      return null;
    }
    const send = i => rpc('block_trio_submit', {p_owner: owner, p_ticket: i.ticket, p_nickname: i.nickname, p_score: i.score});
    const needName = () => read().filter(i => i.rename).length;
    async function deliver(run, nickname, score) {
      const ticket = await run.ticket; if (!ticket) return {ok: false, reason: 'no_ticket'};
      // 보내는 동안 화면을 닫아도 남도록 먼저 보관하고, 답이 확실할 때만 지운다.
      const item = {ticket, at: run.at, nickname, score: Math.round(score)}; keep(item); busy.add(ticket);
      try {
        const r = await send(item); if (r && r.ok) run.result = r;
        if (renamed(r)) keep(Object.assign({}, item, {rename: true})); else drop(ticket);
        return r && (r.ok || r.reason) ? r : {ok: false, reason: 'invalid_round'};
      } catch (error) {
        if (error && error.noRetry) { drop(ticket); return {ok: false, reason: 'unavailable'}; }
        return {ok: false, reason: 'kept'};
      } finally { busy.delete(ticket); }
    }
    async function drain(nickname) {
      const done = [];
      const queue = read();
      // 첫 요청부터 실패해도 뒤에 있는 보관 기록까지 새 별명으로 남긴다.
      if (nickname) {
        for (const item of queue) if (!busy.has(item.ticket)) {
          item.nickname = nickname;
          delete item.rename;
        }
        if (queue.length) write(queue);
      }
      for (const item of queue) {
        if (busy.has(item.ticket)) continue;
        if (now() - item.at >= EXPIRE) { drop(item.ticket); continue; }
        if (item.rename) continue;
        try { const r = await send(item); if (r && r.ok) done.push({ticket: item.ticket, result: r}); if (renamed(r)) keep(Object.assign({}, item, {rename: true})); else drop(item.ticket); }
        catch (error) { if (error && error.noRetry) { drop(item.ticket); continue; } break; }
      }
      return {done, needName: needName(), left: read().length};
    }
    return {
      begin(game) { const run = {game, id: '', at: 0, ticket: null, result: null, busy: null}; run.ticket = issue(run); return run; },
      submit(run, nickname, score) {
        const message = nameProblem(nickname); if (message) return Promise.resolve({ok: false, reason: 'nickname_invalid', message});
        if (run.result) return Promise.resolve(run.result);
        if (!run.busy) run.busy = deliver(run, nickname, score).finally(() => { run.busy = null; });
        return run.busy;
      },
      flush(nickname) {
        // 자동 전송과 겹친 별명 변경은 앞 작업이 끝난 뒤 최신 목록에 적용한다.
        if (flushing && !nickname) return flushing;
        const job = flushing ? flushing.then(() => drain(nickname)) : drain(nickname);
        const current = job.finally(() => { if (flushing === current) flushing = null; });
        flushing = current; return current;
      },
      pending: () => read().length, needName, board: game => rpc('block_trio_board', {p_game: game}), tops: () => rpc('block_trio_tops', {}),
    };
  }
  async function online(name, data) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 7500);
    try {
      const r = await fetch(ENDPOINT + name, {method: 'POST', headers: {apikey: API_KEY, 'Content-Type': 'application/json'}, body: JSON.stringify(data), signal: stop.signal, cache: 'no-store'});
      if (!r.ok) throw Object.assign(new Error('rank'), {noRetry: r.status >= 400 && r.status < 500 && r.status !== 429});
      return await r.json();
    } finally { clearTimeout(timer); }
  }
  // 미리보기에서 연 기록이 실제 순위에 섞이지 않게, 공개 주소에서만 서버에 연결한다.
  const live = place => place.hostname === 'rollers765-eng.github.io' && place.pathname.startsWith('/seoul-tourism-student-apps/block-trio/');
  const offline = async () => { throw Object.assign(new Error('preview'), {noRetry: true}); };
  BT.Rank = {create, nameProblem, say, BANNED, EXPIRE, live, online, offline};
})(globalThis.BT);
