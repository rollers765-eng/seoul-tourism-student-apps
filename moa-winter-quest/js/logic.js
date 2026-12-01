// 퀘스트 규칙과 기록. 화면을 모른다. 브라우저에서는 window.MoaLogic.
(function (root) {
  'use strict';
  const KEY = 'moaQuest.v1';
  const emptyState = () => ({ v: 1, done: {} });
  const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

  function load(storage) {
    try {
      const s = JSON.parse(storage.getItem(KEY));
      if (!isObject(s) || s.v !== 1 || !isObject(s.done)) return emptyState();
      if (!Object.keys(s.done).every((k) => isObject(s.done[k]))) return emptyState();
      return s;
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
    return { v: 1, done: done };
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
      const item = (story, part, options, answer) => ({ id: quest.id, story, q: part.q, options, answer, hint: part.hint, why: part.why });
      if (quest.type === 'oxs') return v.statements.map((s) => item(v.story, s, ['O', 'X'], yes(s.answer)));
      const list = [item(v.story, v.ox, ['O', 'X'], yes(v.ox.answer))];
      if (v.pick) list.push(item(v.story, v.pick, shuffle(v.pick.options, rng), v.pick.answer));
      if (v.amount && quest.type === 'journal') list.push(item(v.story, v.amount, v.amount.options.map(won), won(v.amount.answer)));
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

  const api = { emptyState, load, save, finish, versionOf, stepsOf, journalSides, shuffle, sledCards, quizItems, letter, allQuests };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaLogic = api;
})(this);
