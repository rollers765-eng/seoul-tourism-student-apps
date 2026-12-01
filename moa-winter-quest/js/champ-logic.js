// 챔피언십 규칙: 참가 자격, 점수, 별명, 순위판
(function (root) {
  'use strict';
  const KEY = 'moaFight.board';
  const PLACES = 20;

  function unlock(quests, state) {
    const left = quests.filter((q) => !state.done[q.id]).length;
    return { open: left === 0, left };
  }

  // 눈썰매 챔피언십은 퀘스트의 절반을 마치면 열린다.
  function sledGate(quests, state) {
    const done = quests.filter((q) => state.done[q.id]).length;
    const left = Math.max(0, Math.ceil(quests.length / 2) - done);
    return { open: left === 0, left };
  }

  function points(event, level) {
    if (event === 'hit') return 10;
    if (event === 'down') return 30;
    if (event === 'won') return 100 * level;
    if (event === 'quiz') return 50;
    if (event === 'snowman-down') return 100;
    return 0;
  }

  function cleanName(name) {
    const s = String(name || '').trim();
    return /^[가-힣A-Za-z0-9]{2,10}$/.test(s) ? s : null;
  }

  // 종합 점수 = 눈썰매 최고점 + 눈싸움 최고점. 점수가 같으면 먼저 낸 쪽이 위.
  function addScore(board, entry) {
    const game = entry.game === 'sled' ? 'sled' : 'snow';
    const old = board.find((r) => r.name === entry.name);
    const best = { sled: 0, snow: 0 };
    if (old) {
      best.sled = old.sled || 0;
      best.snow = old.snow !== undefined ? old.snow : old.score - best.sled;
    }
    if (old && best[game] >= entry.score) return board;
    best[game] = entry.score;
    return board.filter((r) => r.name !== entry.name)
      .concat({ name: entry.name, score: best.sled + best.snow, sled: best.sled, snow: best.snow, at: entry.at })
      .sort((a, b) => b.score - a.score || a.at - b.at)
      .slice(0, PLACES);
  }

  function loadBoard(storage) {
    try {
      const list = JSON.parse(storage.getItem(KEY));
      if (!Array.isArray(list)) return [];
      return list.every((r) => r && typeof r.name === 'string' && Number.isFinite(r.score)) ? list.slice(0, PLACES) : [];
    } catch (e) {
      return [];
    }
  }

  function saveBoard(storage, board) {
    try {
      storage.setItem(KEY, JSON.stringify(board));
      return true;
    } catch (e) {
      return false;
    }
  }

  const api = { sledGate, unlock, points, cleanName, addScore, loadBoard, saveBoard };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaChamp = api;
})(this);
