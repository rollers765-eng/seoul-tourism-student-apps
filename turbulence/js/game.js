(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  let venue = Venues.cabin, storage; try { storage = localStorage; } catch {}
  const progress = Progress.create(storage), settings = progress.settings, audio = TurbAudio.create(settings);
  // 부를 때마다 고르므로 미리보기에서는 실제 순위 서버에 닿지 않는다.
  const rank = Rank.create({storage, rpc: (name, body) => (Rank.live(location) ? Rank.rpc : Rank.offline)(name, body)});
  const calm = $('calm'); calm.checked = settings.calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('music').checked = settings.music; $('sfx').checked = settings.sfx;
  const stage = $('stage'), scene = TurbScene.create(stage, venue, {calm: calm.checked});
  let redraw = true;
  const show = name => {
    redraw = true;
    document.body.dataset.screen = name; $('panel').scrollTop = 0; $('slow').hidden = name !== 'replay';
    document.querySelector(`#panel>[data-for="${name}"] .go`)?.focus({preventScroll: true});
  };
  if (!scene.supported) { show('unsupported'); return; }
  const input = TurbInput.create(stage, {keysOn: () => document.body.dataset.screen === 'play'}), order = $('order'), cue = $('cue'), hint = $('hint');
  const SIDE = {left: '왼쪽', right: '오른쪽', front: '앞', back: '내 쪽'};
  const WORDS = {
    cabin: {lead: '흔들리는 비행기 안에서 음료를 지키고', tip: '길게 흔들려요. 반대로 기울여 버텨요', sway: d => SIDE[d] + '으로 쏠려요', phases: ['순항 중 · 음료 셋', '난기류! 점수 2배'], special: '기장입니다. 급강하합니다!', end: '비행 완료', go: '이륙하기'},
    cafe: {lead: '붐비는 점심시간 카페에서 음료를 지키고', tip: '짧게 밀렸다 되돌아와요. 바로 가운데로 모아요', sway: d => SIDE[d] + '으로 밀려요', phases: ['손님이 늘어요 · 메뉴 셋', '손님 난기류! 점수 2배'], special: '단체 주문! 급한 손님 셋', end: '영업 종료', go: '문 열기'},
    banquet: {lead: '졸업 축하 만찬에서 접시를 지키고', tip: '덜컹할 땐 수평으로, 튄 접시는 다시 가운데로', sway: d => '덜컹! ' + SIDE[d] + '으로 튀어요', phases: ['본식 시작 · 접시 셋', '만찬 난기류! 점수 2배'], special: '조명이 꺼집니다!', end: '만찬 완료', go: '입장하기'},
  };
  const fresh = practice => Rules.createRound({venue, seed: Math.random() * 2 ** 31 | 0, practice});
  let round = fresh(true), clock = null, pending = [], last = 0, log = null, film = null, view = round, run = null, count = 0, jolted = false, fromDone = false, asked = 0;
  const put = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; };

  function pop(text, bad) {
    const s = document.createElement('span'); s.textContent = text; if (bad) s.className = 'bad';
    s.addEventListener('animationend', () => s.remove()); $('pops').replaceChildren(s);
  }
  function tell(events) {
    if (round.force.jolt && !jolted) audio.play('jolt'); jolted = Boolean(round.force.jolt);
    for (const e of events) {
      if (e.type === 'phase' && e.phase === 2) audio.rush();
      if (e.type !== 'end') audio.play(e.type, round.streak);
      if (e.type === 'deliver') pop(round.practice ? '잘했어요!' : '+' + e.points);
      else if (e.type === 'spill') pop('앗, 쏟았어요!', true);
      else if (e.type === 'pass') pop('손님을 지나쳤어요', true);
      else if (e.type === 'phase') pop(WORDS[venue.id].phases[e.phase - 1]);
      else if (e.type === 'special') pop(WORDS[venue.id].special, true);
    }
  }
  function choose(id) {
    redraw = true; venue = Venues[id]; document.body.dataset.venue = id; scene.setVenue(venue); view = round = fresh(true); pending = [];
    for (const b of document.querySelectorAll('[data-venue-pick]')) b.setAttribute('aria-pressed', b.dataset.venuePick === id);
    const w = WORDS[id]; put($('lead'), w.lead); put($('tip'), w.tip); put($('takeoff'), w.go); put($('best'), progress.best(id).toLocaleString('ko-KR'));
    stage.setAttribute('aria-label', venue.name + '의 통로와 쟁반');
  }
  function home() {
    const known = settings.practiced, g = progress.grade(), book = progress.book();
    document.body.classList.toggle('known', known);
    for (const [b, practice] of [[$('first'), !known], [$('second'), known]]) { b.dataset.start = practice ? 'practice' : 'round'; put(b, practice ? '10초 연습하기' : known ? '시작하기 (75초)' : '바로 시작 (75초)'); }
    put($('grade'), g.name + (g.left ? ` · ${g.next}까지 ${g.left}건` : '')); put($('met'), book.filter(x => x.met).length + '/' + book.length);
    film = null; names(); audio.hold(true); choose(venue.id); show('title');
  }
  // 처음 화면의 별명 버튼: 겹친 별명으로 묶인 기록이 있으면 그 안내가 먼저다.
  function names() {
    const stuck = rank.needName(); $('rename-open').hidden = !stuck && !settings.nickname;
    put($('rename-open'), stuck ? '별명을 바꿔야 올라가는 기록이 있어요' : `별명 「${settings.nickname}」 바꾸기`);
  }
  // 결과 화면은 등록 양식과 별명 바꾸기 가운데 하나만 보여 준다.
  function form(open) { $('register').hidden = !open; $('rename-done').hidden = open || !round.score || !settings.nickname; }
  function rename() {
    const stuck = rank.needName(); fromDone = document.body.dataset.screen === 'done'; put($('rename-back'), fromDone ? '결과로 돌아가기' : '처음 화면');
    put($('rename-why'), stuck ? '다른 사람이 먼저 쓴 별명이라 기록이 아직 올라가지 못했어요.' : `지금 별명은 「${settings.nickname}」. 새 별명은 다음 판부터 쓰고, 앞서 올린 기록의 이름도 그때 함께 바뀌어요.`);
    put($('rename-send'), stuck ? '올리기' : '바꾸기'); put($('renamed'), ''); $('newname').value = ''; show('rename');
  }
  function pickDept(name) {
    if (name !== settings.dept) progress.set('dept', name);
    for (const b of document.querySelectorAll('[data-dept]')) b.setAttribute('aria-pressed', b.dataset.dept === name);
  }
  function start(practice) {
    view = round = fresh(practice); pending = []; film = null; count = 0; log = Replay.create(); run = practice ? null : rank.begin(venue.id); run?.ticket.then(t => t && flush());
    $('pops').replaceChildren(); jolted = false; last = performance.now();
    $('party').replaceChildren(); audio.venue(venue.id); scene.restart(); input.reset(); hint.classList.remove('gone');
    clock = TurbClock.create({
      step() { const ev = Rules.step(round, input.read()); pending.push(...ev); log.push(round, ev); tell(ev); return round.done; },
      render() {},
    });
    clock.start(); show('play');
  }
  function finish() {
    progress.set('practiced', true); audio.play('end');
    if (round.practice) { show('practice-done'); return; }
    const got = progress.finish(venue.id, round), names = new Map(venue.guests.map(g => [g.id, g.name]));
    $('record').hidden = !got.isBest;
    $('promoted').hidden = !got.rankUp; put($('promoted'), got.rankUp ? `승진! 이제 ${got.rankUp}이에요.` : '');
    $('newbies').hidden = !got.newGuests.length; put($('newbies'), `새 손님 ${got.newGuests.length}명: ${got.newGuests.map(id => names.get(id)).join(', ')}`);
    $('send').disabled = false; const auto = round.score > 0 && Rank.ready(settings); form(round.score > 0 && !auto); $('nickname').value = settings.nickname; put($('sent'), round.score ? '' : '0점인 판은 순위에 올릴 수 없어요.');
    const mine = run; if (round.score) mine.ticket.then(t => { if (!t && mine === run) { form(false); put($('sent'), Rank.say({reason: 'no_ticket'})); } });
    if (auto) register();
    put($('final'), round.score.toLocaleString('ko-KR')); put($('r-delivered'), round.delivered + '건');
    put($('r-streak'), round.bestStreak + '번'); put($('r-spilled'), round.spilled + '개');
    put($('verdict'), !round.spilled && round.delivered ? '완벽한 서비스!' : WORDS[venue.id].end);
    const frames = log.best(); log = null;
    if (frames.length) { film = Replay.player(frames); pending = []; scene.restart(); show('replay'); } else results();
  }
  function results() {
    if (film) { film = null; scene.restart(); } view = round; pending = [];
    if (!round.spilled && round.delivered && !calm.checked) $('party').replaceChildren(...Array.from({length: 36}, (_, i) => {
      const s = document.createElement('i'); s.style.cssText = `left:${Math.random() * 100}%;animation-delay:${Math.random() * .8}s;background:${['#ffd55c', '#f0705c', '#1f7f86', '#fff'][i % 4]}`; return s;
    }));
    show('done');
  }
  const make = (tag, text, name) => { const el = document.createElement(tag); if (text != null) el.textContent = text; if (name) el.className = name; return el; };
  function book() {
    const g = progress.grade(), all = progress.book(), faces = scene.portraits(all);
    put($('grade-long'), `${g.name}, 지금까지 ${g.total}건 전달` + (g.left ? `. ${g.next}까지 ${g.left}건 남았어요.` : '.'));
    $('grade-bar').value = g.left ? (g.total - g.from) / (g.to - g.from) : 1;
    $('guests').replaceChildren(...Venues.list.map(v => {
      const box = make('div'); const list = all.filter(x => x.venue === v.id); box.append(make('h3', `${v.name} ${list.filter(x => x.met).length}/${list.length}`));
      const grid = make('ul', null, 'guests');
      for (const x of list) {
        const li = make('li', null, x.met ? 'met' : ''), face = faces.get(x.id); face.setAttribute('aria-hidden', 'true');
        li.append(face, make('b', x.met ? x.name : '아직 못 만난 손님')); li.append(make('small', x.met ? (x.rare ? '드문 손님. ' : '') + x.line : x.rare ? '드물게 나타나요' : '메뉴를 전달하면 만나요')); grid.append(li);
      }
      box.append(grid); return box;
    })); show('book');
  }
  async function board(id) {
    if (document.body.dataset.screen !== 'board') { fromDone = document.body.dataset.screen === 'done'; put($('board-back'), fromDone ? '결과로 돌아가기' : '처음 화면'); }
    const mine = ++asked, rows = $('rows'), depts = id === 'depts'; if (document.body.dataset.screen !== 'board') show('board');
    for (const b of document.querySelectorAll('[data-board]')) b.setAttribute('aria-pressed', b.dataset.board === id);
    put($('board-note'), depts ? '학과마다 무대별 상위 5명의 평균을 더해요. 학과는 마지막에 올린 기록을 따라요.' : '지금까지의 최고 점수예요. 20위까지 보여요.');
    rows.replaceChildren(make('li', '순위를 불러오는 중이에요…', 'note'));
    try {
      const data = await (depts ? rank.depts() : rank.board(id)); if (mine !== asked) return; if (!Array.isArray(data)) throw new Error('response');
      const top = Math.max(1, ...data.map(r => Number(r.total) || 0));
      rows.replaceChildren(...data.map((r, i) => {
        const li = make('li'); li.append(make('em', depts ? i + 1 : r.place));
        if (depts) {
          const box = make('span'), bar = make('i'); bar.style.width = (Number(r.total) || 0) / top * 100 + '%';
          box.append(make('b', r.dept), make('small', Venues.list.map(v => `${v.name} ${Number(r.venues?.[v.id] || 0).toLocaleString('ko-KR')}`).join(' · ')), bar); li.append(box);
        } else { const box = make('span'); box.append(make('b', r.nickname), make('small', r.dept)); li.append(box); }
        li.append(make('strong', Number(depts ? r.total : r.score).toLocaleString('ko-KR'))); return li;
      }));
      if (!data.length) rows.replaceChildren(make('li', '첫 기록을 올려 보세요.', 'note'));
    } catch { if (mine === asked) rows.replaceChildren(make('li', '순위표에 연결하지 못했어요. 게임은 그대로 할 수 있어요.', 'note')); }
  }
  async function register() {
    const mine = run, first = !$('register').hidden, nickname = $('nickname').value.normalize('NFC').trim(), dept = settings.dept;
    if (!mine || $('send').disabled) return;
    if (!dept) { put($('sent'), '학과를 골라 주세요.'); return; }
    // 답을 기다리지 않고 다시 해도 다음 판이 저절로 올라가게, 올리기를 누를 때 별명을 정한다.
    if (first && !Rank.nameProblem(nickname)) progress.set('nickname', nickname);
    $('send').disabled = true; put($('sent'), '기록을 올리고 있어요…');
    const r = await rank.submit(mine, {nickname, dept, score: round.score, delivered: round.delivered});
    if (mine === run) $('send').disabled = false;
    // 앞서 보관한 판도 방금 정한 별명으로 함께 올린다.
    if (r.ok && mine === run) flush(settings.nickname);
    names();
    if (mine !== run) return;
    form(r.reason === 'nickname_in_use' || r.reason === 'nickname_invalid');
    put($('sent'), Rank.say(r) + (r.ok && first ? '. 다음 판부터는 저절로 올라가요.' : ''));
  }
  async function flush(name) {
    const r = await rank.flush(name), mine = run && r.done.find(d => d.ticket === run.id);
    names(); if (mine) { form(false); put($('sent'), Rank.say(mine.result)); }
    return r;
  }
  function pause() { if (document.body.dataset.screen !== 'play' || clock.state === 'done') return; clock.pause(); input.reset(); audio.hold(true); show('paused'); }

  function paint(spot) {
    put($('time'), Math.ceil((round.practice ? Rules.PRACTICE : Rules.ROUND) - round.t)); $('time').className = !round.practice && round.t > 65 ? 'low' : '';
    put($('score'), round.practice ? '연습' : round.score.toLocaleString('ko-KR'));
    put($('streak'), 'x' + Math.min(3, 1 + .25 * round.streak)); $('streak').className = round.streak >= 4 ? 'hot' : '';
    $('count').hidden = clock?.state !== 'countdown'; put($('count'), clock?.count || '');
    if (clock && clock.count !== count) { count = clock.count; if (document.body.dataset.screen === 'play') audio.play(count ? 'count' : 'go'); }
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
      order.style.transform = `translate(${x - half + 8}px,${Math.max((cue.hidden ? $('hud') : cue).getBoundingClientRect().bottom + 6, spot.y - order.offsetHeight)}px)`;
    }
    if (input.read().active) hint.classList.add('gone');
  }
  function frame(now) {
    const ms = Math.max(0, Math.min(250, now - last)); last = now;
    const screen = document.body.dataset.screen;
    if (!redraw && screen !== 'play' && !film) { requestAnimationFrame(frame); return; }
    redraw = false;
    if (document.body.dataset.screen === 'play') {
      clock.tick(ms);
      if (clock.state === 'done') finish();
    }
    if (film) { const f = film.tick(ms); view = f.round; pending = f.events; if (f.done) results(); }
    const spot = scene.draw(view, pending, ms / 1000 * (film ? .4 : 1)); pending = [];
    if (document.body.dataset.screen === 'play') paint(spot);
    requestAnimationFrame(frame);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.type !== 'submit') audio.play('tap');
    if (b.dataset.venuePick) choose(b.dataset.venuePick);
    else if (b.dataset.dept) pickDept(b.dataset.dept);
    else if (b.dataset.board) board(b.dataset.board);
    else if (b.dataset.go === 'book') book();
    else if (b.dataset.go === 'board') board(venue.id);
    else if (b.dataset.go === 'rename') rename();
    else if (b.id === 'skip') results();
    else if (b.id === 'board-back' || b.id === 'rename-back') { if (fromDone) show('done'); else home(); }
    else if (b.dataset.start) start(b.dataset.start === 'same' ? round.practice : b.dataset.start === 'practice');
    else if ('home' in b.dataset) home();
    else if (b.id === 'resume') { last = performance.now(); show('play'); audio.hold(false); clock.resume(); }
    else if (b.id === 'pause') pause();
  });
  const motion = () => document.body.classList.toggle('calm', calm.checked);
  motion(); calm.addEventListener('change', motion);
  calm.addEventListener('change', () => { scene.setCalm(calm.checked); progress.set('calm', calm.checked); });
  $('music').addEventListener('change', e => { audio.setMusic(e.target.checked); progress.set('music', e.target.checked); });
  $('sfx').addEventListener('change', e => { audio.setSfx(e.target.checked); progress.set('sfx', e.target.checked); });
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, audio.unlock, true);
  $('register').addEventListener('submit', e => { e.preventDefault(); register(); });
  $('rename').addEventListener('submit', async e => {
    e.preventDefault(); const name = $('newname').value.normalize('NFC').trim(), bad = Rank.nameProblem(name); if (bad) { put($('renamed'), bad); return; }
    // 방금 끝난 판이 올라가는 중이면 답을 받은 뒤에, 남은 기록만 새 별명으로 보낸다.
    put($('renamed'), '별명을 바꾸고 있어요…'); if (run?.busy) await run.busy;
    const r = await flush(name); if (!r.needName) { progress.set('nickname', name); names(); }
    put($('renamed'), r.needName ? Rank.say({reason: 'nickname_in_use'}) : r.sent ? `「${name}」 별명으로 기록을 올렸어요.` : r.left ? `지금은 연결할 수 없어요. 연결되면 「${name}」 별명으로 올려요.` : `다음 판부터 「${name}」 별명으로 올라가요.`);
  });
  // 약한 와이파이는 online 신호 없이 살아나므로, 보관한 기록이 있으면 45초마다 다시 보낸다.
  addEventListener('online', () => flush()); setInterval(() => { if (!document.hidden && rank.pending()) flush(); }, 45000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) flush();
    if (document.hidden) { pause(); audio.hold(true); } else if (['replay', 'done', 'practice-done'].includes(document.body.dataset.screen)) audio.hold(false);
  });
  // 기기가 3D 화면을 거둬 가면 보이지 않는 채로 시간이 흐르지 않게 멈춘다.
  stage.addEventListener('webglcontextlost', pause);
  addEventListener('pagehide', pause); addEventListener('resize', () => { scene.resize(); redraw = true; });
  stage.addEventListener('webglcontextrestored', () => { redraw = true; });
  addEventListener('keydown', e => { if (e.key === 'Escape') pause(); });
  pickDept(settings.dept); home(); flush();
  requestAnimationFrame(frame);
})();
