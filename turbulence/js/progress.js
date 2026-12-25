/* 이 기기에만 남는 기록: 도감, 등급, 최고 점수, 설정. 저장이 막혀도 게임은 계속된다. */
(function (root) {
  'use strict';
  const KEY = 'turbulence.v1.progress', Venues = root.Venues || require('./venues.js');
  const GRADES = [[0, '실습생'], [30, '정식 직원'], [120, '매니저'], [300, '전설의 매니저']];
  const DEFAULTS = {music: true, sfx: true, calm: null, dept: '', nickname: '', practiced: false};
  const whole = v => Number.isSafeInteger(v) && v > 0 ? v : 0, plain = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};

  function gradeOf(total) {
    let at = 0; while (at + 1 < GRADES.length && total >= GRADES[at + 1][0]) at++;
    const next = GRADES[at + 1];
    return {name: GRADES[at][1], level: at, total, next: next ? next[1] : '', left: next ? next[0] - total : 0, from: GRADES[at][0], to: next ? next[0] : GRADES[at][0]};
  }
  function create(storage) {
    let raw = {}; try { raw = plain(JSON.parse(storage.getItem(KEY))); } catch {}
    const guests = Venues.list.flatMap(v => v.guests.map(g => ({...g, venue: v.id}))), known = new Set(guests.map(g => g.id));
    const met = new Set((Array.isArray(raw.met) ? raw.met : []).filter(id => known.has(id))), best = {}, saved = plain(raw.settings), settings = {...DEFAULTS};
    for (const v of Venues.list) best[v.id] = whole(plain(raw.best)[v.id]);
    for (const k in DEFAULTS) if (typeof saved[k] === typeof DEFAULTS[k] || (k === 'calm' && typeof saved[k] === 'boolean')) settings[k] = saved[k];
    let delivered = whole(raw.delivered);
    // 창을 둘 열었을 때 다른 창이 남긴 기록을 먼저 받아들인다.
    const refresh = () => {
      let now = {}; try { now = plain(JSON.parse(storage.getItem(KEY))); } catch {}
      delivered = Math.max(delivered, whole(now.delivered)); for (const id of Array.isArray(now.met) ? now.met : []) if (known.has(id)) met.add(id);
      for (const id in best) best[id] = Math.max(best[id], whole(plain(now.best)[id]));
    };
    const save = () => { try { storage.setItem(KEY, JSON.stringify({delivered, met: [...met], best, settings})); } catch {} };
    return {
      settings,
      set(key, value) { refresh(); settings[key] = value; save(); },
      finish(venueId, round) {
        if (round.practice) return {newGuests: [], rankUp: null, isBest: false};
        refresh(); const before = gradeOf(delivered).level, newGuests = round.met.filter(id => known.has(id) && !met.has(id)), isBest = round.score > best[venueId];
        newGuests.forEach(id => met.add(id)); delivered += round.delivered; if (isBest) best[venueId] = round.score; save();
        const now = gradeOf(delivered);
        return {newGuests, rankUp: now.level > before ? now.name : null, isBest};
      },
      grade: () => gradeOf(delivered), best: id => best[id] || 0,
      book: () => guests.map(g => ({...g, met: met.has(g.id)})),
    };
  }
  const Progress = {create, gradeOf};
  root.Progress = Progress;
  if (typeof module === 'object') module.exports = Progress;
})(globalThis);
