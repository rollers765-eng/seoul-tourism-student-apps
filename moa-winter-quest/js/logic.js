// 퀘스트 규칙과 기록. 화면을 모른다. 브라우저에서는 window.MoaLogic.
(function (root) {
  'use strict';
  const KEY = 'moaQuest.v1';
  // done: 퀘스트별 진도, wrong: 퀘스트별 오답 기록(누적 횟수·복습 여부·계정과목)
  const emptyState = () => ({ v: 1, done: {}, wrong: {} });
  const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const num = (x) => (typeof x === 'number' && isFinite(x) && x > 0 ? Math.floor(x) : 0);

  // 예전에 저장한 기록에는 wrong이 없다. 없거나 망가졌으면 빈 객체로 채운다.
  function cleanWrong(raw) {
    const out = {};
    if (!isObject(raw)) return out;
    Object.keys(raw).forEach((id) => {
      const w = raw[id];
      if (!isObject(w)) return;
      const n = num(w.n);
      if (!n) return;
      const tags = {};
      if (isObject(w.tags)) {
        Object.keys(w.tags).forEach((name) => {
          const c = num(w.tags[name]);
          if (name && c) tags[name] = c;
        });
      }
      const rec = { n, ok: w.ok === true, at: num(w.at), tags };
      if (typeof w.ver === 'number' && isFinite(w.ver) && w.ver >= 0) rec.ver = Math.floor(w.ver);
      out[id] = rec;
    });
    return out;
  }

  function load(storage) {
    try {
      const s = JSON.parse(storage.getItem(KEY));
      if (!isObject(s) || s.v !== 1 || !isObject(s.done)) return emptyState();
      if (!Object.keys(s.done).every((k) => isObject(s.done[k]))) return emptyState();
      return { v: 1, done: s.done, wrong: cleanWrong(s.wrong) };
    } catch (e) {
      return emptyState();
    }
  }

  function save(storage, state) {
    try {
      storage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  // missed: 한 번이라도 틀림, revealed: 두 번 틀려 정답을 봄
  function finish(state, id, result) {
    const before = state.done[id] || { times: 0, star: false };
    const done = Object.assign({}, state.done);
    done[id] = { times: before.times + 1, star: before.star || !result.missed, again: result.revealed };
    return Object.assign({}, state, { v: 1, done, wrong: state.wrong || {} });
  }

  // 오답 하나를 기록한다. tags는 그 실수와 이어진 계정과목·개념 이름.
  // 누적 횟수(n)는 다시 맞혀도 줄이지 않고, 복습 여부(ok)로 따로 표시한다.
  function recordWrong(state, id, tags, now, ver) {
    const before = (state.wrong && state.wrong[id]) || { n: 0, ok: false, at: 0, tags: {} };
    const counts = Object.assign({}, before.tags);
    (tags || []).forEach((t) => {
      const name = String(t || '').trim();
      if (name) counts[name] = (counts[name] || 0) + 1;
    });
    const wrong = Object.assign({}, state.wrong);
    const rec = { n: before.n + 1, ok: false, at: now || Date.now(), tags: counts };
    // 틀렸던 그 판(버전)을 기억해 두면 오답노트에 같은 문제를 보여 줄 수 있다.
    if (typeof ver === 'number' && ver >= 0) rec.ver = Math.floor(ver);
    else if (typeof before.ver === 'number') rec.ver = before.ver;
    wrong[id] = rec;
    return Object.assign({}, state, { v: 1, done: state.done || {}, wrong });
  }

  // 오답을 다시 풀었을 때. 한 번에 맞히면 복습 완료(ok)로 두고, 또 틀리면 recordWrong이 다시 센다.
  function review(state, id, clean, now) {
    const before = state.wrong && state.wrong[id];
    if (!before) return state;
    const wrong = Object.assign({}, state.wrong);
    wrong[id] = Object.assign({}, before, { ok: clean === true, at: now || Date.now() });
    return Object.assign({}, state, { v: 1, done: state.done || {}, wrong });
  }

  // 오답노트 목록: 여러 번 틀린 문제부터.
  function wrongList(state) {
    const w = state.wrong || {};
    return Object.keys(w)
      .map((id) => ({ id, n: w[id].n, ok: w[id].ok, at: w[id].at || 0, tags: w[id].tags || {}, ver: w[id].ver }))
      .sort((a, b) => b.n - a.n || b.at - a.at);
  }

  // 다시 풀기 순서: 아직 복습하지 않은 문제 먼저(많이 틀린 순), 그다음 복습한 문제.
  function reviewQueue(state) {
    const list = wrongList(state);
    return list.filter((w) => !w.ok).concat(list.filter((w) => w.ok)).map((w) => w.id);
  }

  // 계정과목별 오답 횟수. 여러 번 틀린 것부터.
  function accountTotals(state) {
    const sum = {};
    wrongList(state).forEach((w) => {
      Object.keys(w.tags).forEach((name) => { sum[name] = (sum[name] || 0) + w.tags[name]; });
    });
    return Object.keys(sum)
      .map((name) => ({ name, n: sum[name] }))
      .sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
  }

  // 한 칸을 틀렸을 때 오답노트에 남길 계정과목·개념.
  // 고른 답이 계정과목인 문제(pick), 카드를 놓은 자리(place), 바구니(sort)는 그 이름을,
  // O/X·금액 문제는 그 거래의 분개 계정을 남긴다. 분개가 없는 문제는 단원 이름.
  function tagsFor(quest, version, step, info, topic) {
    const tags = [];
    const add = (name) => {
      const s = String(name || '').replace(/\(.*?\)/g, '').trim();
      if (s && tags.indexOf(s) < 0) tags.push(s);
    };
    const card = info && info.card;
    if (step === 'pick' && info && info.chosen !== undefined && info.chosen !== null) add(info.chosen);
    else if (step === 'place' && card) add(card.name);
    else if (step === 'sort' && card) add(card.label);
    else if (version.journal) journalSides(version.journal).forEach((l) => add(l.name));
    else add(topic);
    return tags;
  }

  // 오답노트·다시 풀기에서 쓸 판: 틀렸던 판이 기억나 있으면 그 판, 아니면 지금 차례.
  function versionFor(state, id, count) {
    const w = (state.wrong || {})[id];
    const saved = w && typeof w.ver === 'number' && w.ver < count ? w.ver : null;
    return saved === null ? versionOf(state, id, count) : saved;
  }

  const versionOf = (state, id, count) => ((state.done[id] && state.done[id].times) || 0) % count;
  function stepsOf(quest, version) {
    if (quest.type === 'journal') return ['ox', 'pick', 'place', 'amount'];
    if (quest.type === 'oxs') return version.statements.map(() => 'stmt');
    return version.amount ? ['ox', 'sort', 'amount'] : ['ox', 'sort'];
  }

  const allQuests = (paths) => paths.reduce((all, p) => all.concat(p.quests), []);

  // 눈싸움 사이 문제: 퀘스트의 문항을 모은다. 푼 퀘스트가 먼저.
  function quizItems(quests, state, rng) {
    const yes = (b) => (b ? 'O' : 'X');
    const won = (n) => n.toLocaleString('ko-KR') + '원';
    const make = (quest) => {
      const v = quest.versions[0];
      // step은 오답노트가 계정과목을 골라내는 데 쓴다.
      const item = (story, part, options, answer, step) => ({ id: quest.id, story, q: part.q, options, answer, hint: part.hint, why: part.why, step });
      if (quest.type === 'oxs') return v.statements.map((s) => item(v.story, s, ['O', 'X'], yes(s.answer), 'stmt'));
      const list = [item(v.story, v.ox, ['O', 'X'], yes(v.ox.answer), 'ox')];
      if (v.pick) list.push(item(v.story, v.pick, shuffle(v.pick.options, rng), v.pick.answer, 'pick'));
      if (v.amount && quest.type === 'journal') list.push(item(v.story, v.amount, v.amount.options.map(won), won(v.amount.answer), 'amount'));
      return list;
    };
    const group = (list) => shuffle(list.reduce((all, q) => all.concat(make(q)), []), rng);
    return group(quests.filter((q) => state.done[q.id])).concat(group(quests.filter((q) => !state.done[q.id])));
  }

  // 모아의 편지: 잘 마친 길, 다시 만날 거래, 아직 안 가 본 길
  function letter(paths, state) {
    const great = [];
    const notYet = [];
    paths.forEach((p) => {
      const records = p.quests.map((q) => state.done[q.id]);
      if (records.every((r) => r && !r.again)) great.push(p.title);
      else if (!records.some(Boolean)) notYet.push(p.title);
    });
    const again = allQuests(paths).filter((q) => state.done[q.id] && state.done[q.id].again);
    return { great, again, notYet };
  }

  // 오답노트 카드에 보여 줄 정답과 풀이.
  function answerOf(quest, version) {
    const v = version || {};
    const notes = [];
    if (v.pick) notes.push(`${v.pick.answer} — ${v.pick.why}`);
    if (v.place && v.place.why) notes.push(v.place.why);
    const amount = v.amount ? { q: v.amount.q, answer: v.amount.answer } : null;
    if (v.journal) return { type: 'journal', lines: journalSides(v.journal), amount, notes };
    if (v.statements) return { type: 'oxs', rows: v.statements.map((s) => ({ text: s.q, answer: s.answer ? 'O' : 'X', why: s.why })), amount, notes };
    if (v.cards) {
      // 같은 바구니끼리 모아 보여 준다.
      const rows = v.cards.map((c, i) => ({ text: c.label, value: c.value, bucket: v.buckets[c.bucket], why: c.why, at: i }))
        .sort((a, b) => (v.cards[a.at].bucket - v.cards[b.at].bucket) || a.at - b.at);
      return { type: 'sort', rows, amount, notes };
    }
    return { type: 'plain', rows: [], amount, notes };
  }

  const journalSides = (journal) =>
    journal.debit.map((l) => ({ name: l[0], value: l[1], side: 0 }))
      .concat(journal.credit.map((l) => ({ name: l[0], value: l[1], side: 1 })));

  function shuffle(list, rng) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = out[i];
      out[i] = out[j];
      out[j] = t;
    }
    return out;
  }

  // 눈썰매 카드: 푼 분개 퀘스트에서 먼저, 없으면 전체에서.
  function sledCards(quests, state, rng) {
    const journals = quests.filter((q) => q.type === 'journal');
    const solved = journals.filter((q) => state.done[q.id]);
    const cards = [];
    (solved.length ? solved : journals).forEach((q) => {
      const v = q.versions[0];
      journalSides(v.journal).forEach((c) => cards.push({ story: v.story, name: c.name, side: c.side }));
    });
    return shuffle(cards, rng || Math.random).slice(0, 6);
  }

  const api = {
    emptyState, load, save, finish, versionOf, stepsOf, journalSides, shuffle, sledCards, quizItems, letter, allQuests,
    recordWrong, review, wrongList, reviewQueue, accountTotals, tagsFor, answerOf, versionFor,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaLogic = api;
})(this);
