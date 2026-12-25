(function () {
  'use strict';
  const $ = id => document.getElementById(id), venue = Venues.cabin;
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)'), calm = $('calm');
  calm.checked = calmQuery.matches;
  const stage = $('stage'), scene = TurbScene.create(stage, venue, {calm: calm.checked});
  const show = name => { document.body.dataset.screen = name; };
  if (!scene.supported) { show('unsupported'); return; }
  const input = TurbInput.create(stage), order = $('order'), cue = $('cue'), hint = $('hint');
  const SAY = {left: '왼쪽으로 쏠려요', right: '오른쪽으로 쏠려요', front: '앞으로 쏠려요', back: '내 쪽으로 쏠려요'};
  const fresh = practice => Rules.createRound({venue, seed: Math.random() * 2 ** 31 | 0, practice});
  let round = fresh(true), clock = null, pending = [], last = 0;
  const put = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; };

  function pop(text, bad) {
    const s = document.createElement('span'); s.textContent = text; if (bad) s.className = 'bad';
    s.addEventListener('animationend', () => s.remove()); $('pops').replaceChildren(s);
  }
  function tell(events) {
    for (const e of events) {
      if (e.type === 'deliver') pop(round.practice ? '잘했어요!' : '+' + e.points);
      else if (e.type === 'spill') pop('앗, 쏟았어요!', true);
      else if (e.type === 'pass') pop('손님을 지나쳤어요', true);
      else if (e.type === 'phase') pop(e.phase === 1 ? '순항 중 · 세 잔' : '난기류! 점수 2배');
    }
  }
  function start(practice) {
    round = fresh(practice); pending = []; scene.restart(); input.reset(); hint.classList.remove('gone');
    clock = TurbClock.create({
      step() { const ev = Rules.step(round, input.read()); pending.push(...ev); tell(ev); return round.done; },
      render() {},
    });
    clock.start(); show('play');
  }
  function finish() {
    if (round.practice) { show('practice-done'); return; }
    put($('final'), round.score.toLocaleString('ko-KR')); put($('r-delivered'), round.delivered + '건');
    put($('r-streak'), round.bestStreak + '번'); put($('r-spilled'), round.spilled + '잔');
    put($('verdict'), !round.spilled && round.delivered ? '완벽한 서비스!' : '비행 완료');
    show('done');
  }
  function pause() { if (document.body.dataset.screen !== 'play' || clock.state === 'done') return; clock.pause(); input.reset(); show('paused'); }

  function paint(spot) {
    put($('time'), Math.ceil((round.practice ? Rules.PRACTICE : Rules.ROUND) - round.t)); $('time').className = !round.practice && round.t > 65 ? 'low' : '';
    put($('score'), round.practice ? '연습' : round.score.toLocaleString('ko-KR'));
    put($('streak'), 'x' + Math.min(3, 1 + .25 * round.streak)); $('streak').className = round.streak >= 4 ? 'hot' : '';
    $('count').hidden = clock?.state !== 'countdown'; put($('count'), clock?.count || '');
    const c = round.cue, s = round.sway;
    cue.hidden = !c && !s;
    if (c || s) {
      const dir = c ? c.dir : s.x < 0 ? 'left' : s.x > 0 ? 'right' : s.z < 0 ? 'front' : 'back';
      cue.dataset.dir = dir; cue.className = c?.special ? 'special' : c ? '' : 'now';
      put(cue.children[1], c?.special ? '급강하! ' + SAY[dir] : (c ? '곧 ' : '지금 ') + SAY[dir]);
      cue.children[2].style.transform = `scaleX(${c ? c.left / Rules.WARN : 0})`;
    }
    const w = round.walker, near = w.mode === 'serve' || w.left < 1.1;
    order.hidden = !spot || !w.guest.kind || !near;
    if (!order.hidden) {
      put(order.children[0], venue.items[w.guest.kind].name); order.className = w.guest.urgent ? 'urgent' : '';
      put(order.children[1], round.mop > 0 && w.mode === 'serve' ? '쏟은 것 닦는 중…' : w.mode === 'walk' ? (w.guest.urgent ? '급해요!' : '주문') : w.guest.urgent ? `급해요! ${Math.ceil(w.left)}초` : `${Math.ceil(w.left)}초 기다려요`);
      order.style.setProperty('--hold', Math.min(1, w.settled));
      const half = order.offsetWidth / 2 + 8, x = Math.max(half, Math.min(innerWidth - half, spot.x));
      order.style.transform = `translate(${x - half + 8}px,${Math.max(112, spot.y - order.offsetHeight)}px)`;
    }
    if (input.read().active) hint.classList.add('gone');
  }
  function frame(now) {
    const ms = Math.min(250, now - last || 16); last = now;
    if (document.body.dataset.screen === 'play') {
      clock.tick(ms);
      if (clock.state === 'done') finish();
    }
    const spot = scene.draw(round, pending, ms / 1000); pending = [];
    paint(spot);
    requestAnimationFrame(frame);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.start) start(b.dataset.start === 'practice');
    else if ('home' in b.dataset) { round = fresh(true); scene.restart(); show('title'); }
    else if (b.id === 'resume') { show('play'); clock.resume(); }
    else if (b.id === 'pause') pause();
  });
  calm.addEventListener('change', () => scene.setCalm(calm.checked));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('pagehide', pause); addEventListener('resize', scene.resize);
  addEventListener('keydown', e => { if (e.key === 'Escape') pause(); });
  requestAnimationFrame(frame);
})();
