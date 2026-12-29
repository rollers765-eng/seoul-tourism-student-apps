/* 순위 등록. 판을 시작할 때 서버 확인(ticket)을 받고, 끝난 뒤 별명과 함께 한 번 보낸다.
   연결이 끊기면 기기에 보관했다가 30분 안에 다시 보낸다. 화면은 game.js가 맡는다. */
(function (root) {
  'use strict';
  const PENDING = 'turbulence.v1.pending', OWNER = 'turbulence.v1.owner', FULL = 75000, EXPIRE = 30 * 60000;
  const ENDPOINT = 'https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/', API_KEY = 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN';
  const DEPTS = ['관광서비스과', '카페경영과', '외식조리과'];
  // claw3d/rank.js와 서버의 목록과 같아야 한다.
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
    if (r.ok) return `「${r.nickname}」, ${r.dept}로 등록했어요. 전체 ${r.place}위, 최고 ${Number(r.best).toLocaleString('ko-KR')}점`;
    return {no_ticket: '이 판은 온라인으로 시작하지 못해 순위에 올릴 수 없어요. 기기 기록은 남아 있어요.',
      kept: '연결이 끊겨 기록을 보관했어요. 30분 안에 연결되면 자동으로 올려요.',
      nickname_in_use: '이미 쓰는 별명이에요. 기록은 그대로 있으니 별명만 바꿔 주세요.',
      nickname_invalid: r.message || '다른 별명을 써 주세요. 실명과 학번은 쓰지 마세요.'}[r.reason] || '이 판은 순위에 올리지 못했어요. 기기 기록은 남아 있어요.';
  }

  // 별명과 학과가 모두 정해져 있으면 묻지 않고 올린다.
  const ready = s => !nameProblem(s.nickname) && DEPTS.includes(s.dept);
  function create({rpc, storage, now = () => Date.now(), wait = ms => new Promise(done => setTimeout(done, ms))}) {
    let memory = null, flushing = null; const busy = new Set();
    const read = () => { if (memory) return memory; try { const v = JSON.parse(storage.getItem(PENDING)); return Array.isArray(v) ? v.filter(i => i && i.ticket) : []; } catch { return []; } };
    const write = list => { memory = null; try { storage.setItem(PENDING, JSON.stringify(list.slice(-10))); } catch { memory = list.slice(-10); } };
    const keep = item => write([...read().filter(i => i.ticket !== item.ticket), item]);
    const drop = ticket => write(read().filter(i => i.ticket !== ticket));
    let owner = ''; try { owner = storage.getItem(OWNER) || ''; } catch {}
    if (!/^[a-f0-9]{64}$/.test(owner)) {
      owner = Array.from(root.crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
      try { storage.setItem(OWNER, owner); } catch {}
    }
    async function issue(run) {
      for (const pause of [0, 700, 2000, 4000]) {
        if (pause) await wait(pause);
        try { const r = await rpc('turbulence_start', {p_owner: owner, p_venue: run.venue}); if (!r?.ok) return null; run.ticketAt = now(); run.id = r.ticket; return r.ticket; }
        catch (error) { if (error?.noRetry) return null; }
      }
      return null;
    }
    const send = i => rpc('turbulence_submit', {p_owner: owner, p_ticket: i.ticket, p_nickname: i.nickname, p_dept: i.dept, p_score: i.score, p_delivered: i.delivered});

    const renamed = r => r?.reason === 'nickname_in_use' || r?.reason === 'nickname_invalid';
    const needName = () => read().filter(i => i.rename).length;

    async function deliver(run, {nickname, dept, score, delivered}) {
      const ticket = await run.ticket;
      if (!ticket) return {ok: false, reason: 'no_ticket'};
      // 기다리거나 보내는 동안 화면을 닫아도 남도록 먼저 보관하고, 답이 확실할 때만 지운다.
      const item = {ticket, at: run.ticketAt, nickname, dept, score, delivered}; keep(item); busy.add(ticket);
      try {
        // 서버는 발급 뒤 75초가 지나야 받는다. 확인이 늦게 온 만큼만 더 기다린다.
        const rest = FULL - (now() - run.ticketAt); if (rest > 0) await wait(rest);
        let r = await send(item);
        if (r?.reason === 'too_early') { await wait(3000); r = await send(item); }
        if (r?.ok) run.result = r;
        if (renamed(r)) keep({...item, rename: true}); else if (r?.reason === 'too_early') return {ok: false, reason: 'kept'}; else drop(ticket);
        return r?.ok || r?.reason ? r : {ok: false, reason: 'invalid_round'};
      } catch (error) {
        if (error?.noRetry) { drop(ticket); return {ok: false, reason: 'unavailable'}; }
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
        try {
          const r = await send(item);
          if (r?.ok) { done.push({ticket: item.ticket, result: r}); drop(item.ticket); }
          else if (renamed(r)) keep({...item, rename: true});
          else if (r?.reason !== 'too_early') drop(item.ticket);
        } catch { break; }
      }
      return {sent: done.length, done, needName: needName(), left: read().length};
    }
    return {
      begin(venue) { const run = {venue, id: '', ticketAt: null, ticket: null, result: null, busy: null}; run.ticket = issue(run); return run; },
      submit(run, card) {
        const message = nameProblem(card.nickname); if (message) return Promise.resolve({ok: false, reason: 'nickname_invalid', message});
        if (!DEPTS.includes(card.dept)) return Promise.resolve({ok: false, reason: 'dept'});
        if (run.result) return Promise.resolve(run.result);
        run.busy ||= deliver(run, card).finally(() => { run.busy = null; });
        return run.busy;
      },
      flush(nickname) {
        // 자동 전송과 겹친 별명 변경은 앞 작업이 끝난 뒤 최신 목록에 적용한다.
        if (flushing && !nickname) return flushing;
        const job = flushing ? flushing.then(() => drain(nickname)) : drain(nickname);
        const current = job.finally(() => { if (flushing === current) flushing = null; });
        flushing = current; return current;
      },
      pending: () => read().length, needName,
      board: venue => rpc('turbulence_board', {p_venue: venue}), depts: () => rpc('turbulence_depts', {}),
    };
  }
  async function rpc(name, body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 7500);
    try {
      const r = await fetch(ENDPOINT + name, {method: 'POST', headers: {apikey: API_KEY, 'Content-Type': 'application/json'}, body: JSON.stringify(body), signal: stop.signal, cache: 'no-store'});
      if (!r.ok) throw Object.assign(new Error('rank'), {noRetry: r.status >= 400 && r.status < 500 && r.status !== 429});
      return await r.json();
    } finally { clearTimeout(timer); }
  }
  // 미리보기에서 연 기록이 실제 순위에 섞이지 않게, 공개 주소에서만 서버에 연결한다.
  const live = place => place.hostname === 'rollers765-eng.github.io' && place.pathname.startsWith('/seoul-tourism-student-apps/turbulence/');
  const offline = async () => { throw Object.assign(new Error('preview'), {noRetry: true}); };
  const Rank = {create, nameProblem, ready, say, BANNED, DEPTS, rpc, live, offline};
  root.Rank = Rank;
  if (typeof module === 'object') module.exports = Rank;
})(globalThis);
