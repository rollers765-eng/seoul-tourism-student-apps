(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let venue = Venues.cabin;
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)'), calm = $('calm');
  calm.checked = calmQuery.matches;
  const stage = $('stage'), scene = TurbScene.create(stage, venue, {calm: calm.checked});
  const show = name => { document.body.dataset.screen = name; };
  if (!scene.supported) { show('unsupported'); return; }
  const input = TurbInput.create(stage), order = $('order'), cue = $('cue'), hint = $('hint');
  const SIDE = {left: '왼쪽', right: '오른쪽', front: '앞', back: '내 쪽'};
  const WORDS = {
    cabin: {lead: '흔들리는 비행기 안에서 음료를 지키고', tip: '길게 흔들려요. 반대로 기울여 버텨요', sway: d => SIDE[d] + '으로 쏠려요', phases: ['순항 중 · 음료 셋', '난기류! 점수 2배'], special: '기장입니다. 급강하합니다!', end: '비행 완료', go: '이륙하기'},
    cafe: {lead: '붐비는 점심시간 카페에서 음료를 지키고', tip: '짧게 밀렸다 되돌아와요. 바로 가운데로 모아요', sway: d => SIDE[d] + '으로 밀려요', phases: ['손님이 늘어요 · 메뉴 셋', '손님 난기류! 점수 2배'], special: '단체 주문! 급한 손님 셋', end: '영업 종료', go: '문 열기'},
    banquet: {lead: '졸업 축하 만찬에서 접시를 지키고', tip: '덜컹할 땐 수평으로, 튄 접시는 다시 가운데로', sway: d => '덜컹! ' + SIDE[d] + '으로 튀어요', phases: ['본식 시작 · 접시 셋', '만찬 난기류! 점수 2배'], special: '조명이 꺼집니다!', end: '만찬 완료', go: '입장하기'},
  };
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
      else if (e.type === 'phase') pop(WORDS[venue.id].phases[e.phase - 1]);
      else if (e.type === 'special') pop(WORDS[venue.id].special, true);
    }
  }
  function choose(id) {
    venue = Venues[id]; document.body.dataset.venue = id; scene.setVenue(venue); round = fresh(true); pending = [];
    for (const b of document.querySelectorAll('[data-venue-pick]')) b.setAttribute('aria-pressed', b.dataset.venuePick === id);
    const w = WORDS[id]; put($('lead'), w.lead); put($('tip'), w.tip); put($('takeoff'), w.go);
    stage.setAttribute('aria-label', venue.name + '의 통로와 쟁반');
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
    put($('r-streak'), round.bestStreak + '번'); put($('r-spilled'), round.spilled + '개');
    put($('verdict'), !round.spilled && round.delivered ? '완벽한 서비스!' : WORDS[venue.id].end);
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
      put(cue.children[1], (c?.special ? '급강하! ' : c ? '곧 ' : '지금 ') + WORDS[venue.id].sway(dir));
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
    if (b.dataset.venuePick) choose(b.dataset.venuePick);
    else if (b.dataset.start) start(b.dataset.start === 'practice');
    else if ('home' in b.dataset) { round = fresh(true); scene.restart(); show('title'); }
    else if (b.id === 'resume') { show('play'); clock.resume(); }
    else if (b.id === 'pause') pause();
  });
  calm.addEventListener('change', () => scene.setCalm(calm.checked));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('pagehide', pause); addEventListener('resize', scene.resize);
  addEventListener('keydown', e => { if (e.key === 'Escape') pause(); });
  choose('cabin');
  requestAnimationFrame(frame);
})();
