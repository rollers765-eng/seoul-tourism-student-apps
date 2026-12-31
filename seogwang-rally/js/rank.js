/* 타임어택 누적 순위와 역대 「베스트랩 5」 등록. 출발할 때 서버 확인(ticket)을 받고, 완주한 뒤 별명과 함께 한 번 보낸다.
   연결이 끊기면 기기에 보관했다가 30분 안에 다시 보낸다. 화면은 app.js가 맡는다. (16번 block-trio/js/rank.js와 같은 방식) */
(function (root) {
  'use strict';
  const EXPIRE = 30 * 60e3, ENDPOINT = 'https://tstjreubarmklckjhelv.supabase.co/rest/v1/rpc/', API_KEY = 'sb_publishable_F3v2CpBvmOtrrHJkWe-fRw_Ia6hc1cN';
  // 코스 번호 순서. 길이나 운전감을 바꾸면 서버와 함께 판 번호를 올린다.
  const COURSES = ['school-v1', 'alley-v1', 'grand-v1', 'meadow-v1', 'skyport-v1', 'store-v1', 'jeju-v1'];
  const fmt = ms => { const c = Math.floor(ms / 10); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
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
  // 랩타임(ms)이 코스 전체에서 몇 위인지. gap은 바로 위 기록까지 남은 시간, of는 나까지 더한 인원이다.
  // all은 서버의 seogwang_rally_places 한 코스. 없으면(서버가 옛 판) 다섯 명 목록으로 세고, 그 밖이면 place가 0이다
  function standing(list, ms, name, all) {
    if (!(ms > 0) || !(all || Array.isArray(list))) return null;
    const times = all ? all.times : list.filter(r => r.nickname !== name).map(r => r.ms), over = times.filter(t => t <= ms).length;
    const out = all ? over === times.length && all.others > over : over >= 5 || (list.length >= 5 && ms > list[4].ms), next = out && !all ? list[4].ms : times[over - 1];
    return {place: out ? 0 : over + 1, up: out && !all ? 5 : over, gap: next ? Math.floor(ms / 10) - Math.floor(next / 10) : 0, of: all ? all.others + 1 : 0};
  }
  function say(r) {
    if (r.ok && r.lap) return `「${r.nickname}」 ${r.place > 5 ? '종합' : '베스트랩 5'} ${r.place}위! 내 베스트랩 ${fmt(r.best)}`;
    if (r.ok) return `「${r.nickname}」 누적 ${r.place}위! 내 최고 기록 ${fmt(r.best)}`;
    return {not_top: '그사이 더 빠른 랩타임이 올라와 다섯 명 안에 들지 못했어요.', no_ticket: '온라인으로 출발하지 못한 기록이라 기기에만 남겼어요.',
      kept: '연결이 끊겨 기록을 보관했어요. 출발하고 30분 안에 연결되면 자동으로 올려요.',
      nickname_in_use: '이미 쓰는 별명이에요. 기록은 그대로 있으니 별명만 바꿔 주세요.',
      nickname_invalid: r.message || '다른 별명을 써 주세요. 실명과 학번은 쓰지 마세요.'}[r.reason] || '이 기록은 순위에 올리지 못했어요. 기기 기록은 그대로 있어요.';
  }
  const renamed = r => !!r && (r.reason === 'nickname_in_use' || r.reason === 'nickname_invalid');

  function create({rpc, load, save, now = () => Date.now(), wait = ms => new Promise(done => setTimeout(done, ms))}) {
    let memory = null, flushing = null; const busy = new Set();
    // save가 false를 돌려주면(저장소가 막힌 기기) 화면을 닫을 때까지만 기억한다.
    const read = () => memory || (Array.isArray(load('pending')) ? load('pending').filter(i => i && i.ticket) : []);
    const write = list => { memory = save('pending', list.slice(-20)) === false ? list.slice(-20) : null; };
    // 한 판의 ticket으로 타임어택 기록과 랩타임을 따로 보낸다
    const key = i => i.ticket + (i.lap ? ':lap' : ''), keep = item => write([...read().filter(i => key(i) !== key(item)), item]), drop = item => write(read().filter(i => key(i) !== key(item)));
    let owner = load('owner'); if (!/^[a-f0-9]{64}$/.test(owner)) { owner = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join(''); save('owner', owner); }
    async function issue(run) {
      for (const pause of [0, 700, 2000, 4000]) {
        if (pause) await wait(pause);
        const asked = now();
        try { const r = await rpc('seogwang_rally_start', {p_owner: owner, p_course: run.course}); if (!r || !r.ok) return null; run.at = asked; run.id = r.ticket; return r.ticket; } catch (error) { if (error && error.noRetry) return null; }
      }
      return null;
    }
    const send = i => rpc(i.lap ? 'seogwang_rally_lap' : 'seogwang_rally_submit', {p_owner: owner, p_ticket: i.ticket, p_nickname: i.nickname, p_car: i.car, p_ms: i.ms});
    const needName = () => read().filter(i => i.rename).length;
    async function deliver(run, nickname, seconds) {
      const ticket = await run.ticket; if (!ticket) return {ok: false, reason: 'no_ticket'};
      // 보내는 동안 화면을 닫아도 남도록 먼저 보관하고, 답이 확실할 때만 지운다.
      // 화면처럼 내림해야 보이는 기록과 순위의 기록이 같다.
      const item = {ticket, at: run.at, nickname, car: run.car, ms: Math.floor(seconds * 1000 + 1e-6)}; if (run.lap) item.lap = true; keep(item); busy.add(key(item));
      try {
        const r = await send(item); if (r && r.ok) run.result = r;
        if (renamed(r)) keep(Object.assign({}, item, {rename: true})); else drop(item);
        return r && (r.ok || r.reason) ? r : {ok: false, reason: 'invalid_round'};
      } catch (error) {
        if (error && error.noRetry) { drop(item); return {ok: false, reason: 'unavailable'}; }
        return {ok: false, reason: 'kept'};
      } finally { busy.delete(key(item)); }
    }
    async function drain(nickname) {
      const done = [];
      const queue = read();
      // 첫 요청부터 실패해도 뒤에 있는 보관 기록까지 새 별명으로 남긴다.
      if (nickname) {
        for (const item of queue) if (!busy.has(key(item))) {
          item.nickname = nickname;
          delete item.rename;
        }
        if (queue.length) write(queue);
      }
      for (const item of queue) {
        if (busy.has(key(item))) continue;
        if (now() - item.at >= EXPIRE) { drop(item); continue; }
        if (item.rename) continue;
        try { const r = await send(item); if (r && r.ok) done.push({ticket: item.ticket, lap: !!item.lap, result: r}); if (renamed(r)) keep(Object.assign({}, item, {rename: true})); else drop(item); }
        catch (error) { if (error && error.noRetry) { drop(item); continue; } break; }
      }
      return {done, needName: needName(), left: read().length};
    }
    return {
      begin(course, car) { const run = {course, car, id: '', at: 0, ticket: null, result: null, busy: null}; run.ticket = issue(run); return run; },
      // 같은 판의 랩타임. 확인값은 함께 쓰고 결과만 따로 둔다
      lapOf: run => Object.assign(Object.create(run), {lap: true, result: null, busy: null}),
      laps: () => rpc('seogwang_rally_laps', {}), places: () => rpc('seogwang_rally_places', {p_owner: owner}),
      submit(run, nickname, seconds) {
        const message = nameProblem(nickname); if (message) return Promise.resolve({ok: false, reason: 'nickname_invalid', message});
        if (run.result) return Promise.resolve(run.result);
        if (!run.busy) run.busy = deliver(run, nickname, seconds).finally(() => { run.busy = null; });
        return run.busy;
      },
      flush(nickname) {
        // 자동 전송과 겹친 별명 변경은 앞 작업이 끝난 뒤 최신 목록에 적용한다.
        if (flushing && !nickname) return flushing;
        const job = flushing ? flushing.then(() => drain(nickname)) : drain(nickname);
        const current = job.finally(() => { if (flushing === current) flushing = null; });
        flushing = current; return current;
      },
      pending: () => read().length, needName, board: course => rpc('seogwang_rally_board', {p_course: course}),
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
  const live = place => place.hostname === 'rollers765-eng.github.io' && place.pathname.startsWith('/seoul-tourism-student-apps/seogwang-rally/');
  const offline = async () => { throw Object.assign(new Error('preview'), {noRetry: true}); };
  root.RallyRank = {create, fmt, COURSES, nameProblem, standing, say, BANNED, EXPIRE, live, online, offline};
})(globalThis);
