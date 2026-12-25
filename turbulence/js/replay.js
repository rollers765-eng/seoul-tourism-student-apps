/* 한 판을 초당 30장으로 기록하고, 가장 많이 쏟은 순간을 느리게 돌려준다. */
(function (root) {
  'use strict';
  const AROUND = 2, SPEED = .4;
  const copy = item => ({...item, slosh: {...item.slosh}});
  function create() {
    const frames = [], spills = []; let n = 0, waiting = [];
    return {
      push(round, events) {
        waiting.push(...events);
        for (const e of events) if (e.type === 'spill') spills.push(round.t);
        if (++n % 2) return;
        frames.push({t: round.t, dark: round.dark, done: false, force: {...round.force}, walker: {...round.walker, guest: {...round.walker.guest}},
          tray: {tx: round.tray.tx, tz: round.tray.tz, items: round.tray.items.map(copy)}, events: waiting});
        waiting = [];
      },
      // 1초 안에 가장 많이 쏟은 곳의 앞뒤 2초
      best() {
        let from = 0, most = 0;
        for (const s of spills) { const count = spills.filter(x => x >= s && x < s + 1).length; if (count > most) { most = count; from = s; } }
        return most ? frames.filter(f => f.t >= from - AROUND - 1e-6 && f.t <= from + AROUND + 1e-6) : [];
      },
    };
  }
  const mix = (a, b, u) => a + (b - a) * u;
  function between(a, b, u) {
    const later = new Map(b.tray.items.map(i => [i.id, i]));
    const items = a.tray.items.map(i => {
      const j = later.get(i.id); if (!j) return i;
      return {...i, x: mix(i.x, j.x, u), z: mix(i.z, j.z, u), slosh: {...i.slosh, x: mix(i.slosh.x, j.slosh.x, u), z: mix(i.slosh.z, j.slosh.z, u)}};
    });
    const same = a.walker.no === b.walker.no && a.walker.mode === b.walker.mode;
    return {...a, walker: same ? {...a.walker, left: mix(a.walker.left, b.walker.left, u)} : a.walker,
      tray: {tx: mix(a.tray.tx, b.tray.tx, u), tz: mix(a.tray.tz, b.tray.tz, u), items}};
  }
  function player(frames) {
    let t = frames[0].t, i = -1;
    return {tick(ms) {
      const events = []; t += ms / 1000 * SPEED;
      while (i + 1 < frames.length && frames[i + 1].t <= t + 1e-9) events.push(...frames[++i].events);
      const a = frames[Math.max(0, i)], b = frames[i + 1];
      return {events, done: !b, round: b ? between(a, b, (t - a.t) / (b.t - a.t)) : a};
    }};
  }
  const Replay = {create, player};
  root.Replay = Replay;
  if (typeof module === 'object') module.exports = Replay;
})(globalThis);
