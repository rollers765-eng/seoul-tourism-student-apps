/* 첫 화면, 시작과 끝, 손가락과 키보드, 소리와 그림을 잇는다. */
(function (BT) {
  'use strict';
  const $ = id => document.getElementById(id), body = document.body, num = n => Math.round(n).toLocaleString('ko-KR');
  const store = {get(k) { try { return JSON.parse(localStorage.getItem('blockTrio.v1.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('blockTrio.v1.' + k, JSON.stringify(v)); } catch {} }};
  const GAMES = {
    luggage: {title: '수하물 블록', make: BT.Luggage, view: 'drawLuggage', hint: '끌어서 옮기고 탭해서 돌려요', goal: ['비행기', g => `${g.flight}편 · ${g.lines}줄`], clear: '비행기 5편 출발!', aim: () => `목표: 비행기 5편 보내기 (${BT.LUGGAGE_TUNE.clear}줄)`, togo: g => [g.lines, BT.LUGGAGE_TUNE.clear, n => `클리어까지 ${n}줄`], how: [['slide', '끌어서\n옮기기'], ['tap', '탭해서\n돌리기'], ['down', '아래로 쓸면\n바로 놓기']], rows: g => [['실은 줄', g.lines + '줄'], ['비행기', g.flight + '편째']]},
    friends: {title: '서광 친구들', make: BT.Friends, view: 'drawFriends', hint: '끌어서 옮기고, 탭해서 순서를 바꿔요', goal: ['모은 인형', g => `${g.popped}개 · ${g.level}단계`], clear: `인형 ${BT.FRIENDS_TUNE.clear}개 달성!`, aim: () => `목표: 인형 ${BT.FRIENDS_TUNE.clear}개 모으기`, togo: g => [g.popped, BT.FRIENDS_TUNE.clear, n => `클리어까지 인형 ${n}개`], how: [['slide', '끌어서\n옮기기'], ['tap', '탭해서\n순서 바꾸기'], ['down', '아래로 쓸면\n바로 놓기']], rows: g => [['모은 인형', g.popped + '개'], ['최고 연쇄', (best.chain || 0) + '연쇄']]},
    fruit: {title: '과일 퐁당', make: BT.Fruit, view: 'drawFruit', hint: '좌우로 끌다가 손을 떼면 퐁당!', goal: ['가장 큰 과일', g => best.fruit ? BT.FRUITS[best.fruit - 1].name : '아직'], clear: '첫 수박 완성!', aim: () => '목표: 수박 만들기', togo: g => [g.cleared ? 10 : best.fruit || 1, 10, n => `수박까지 ${n}단계`], how: [['slide', '끌어서\n자리 잡기'], ['fall', '손을 떼면\n퐁당!'], ['tap', '막히면\n그릇 흔들기']], rows: () => [['가장 큰 과일', best.fruit ? BT.FRUITS[best.fruit - 1].name : '아직'], ['합친 횟수', (best.merges || 0) + '번']]},
  };
  const snd = BT.sound(), scene = BT.scene, set = Object.assign({music: true, sfx: true, buzz: true, calm: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)}, store.get('settings') || {});
  let name = '', G = null, game = null, view = null, state = 'menu', best = {}, last = 0, startedAt = 0, playMs = 0, raf = 0, counting = 0, hintLeft = 0, risky = 0, since = 0, until = 0;

  /* 손가락: 첫 손가락 하나만 듣는다. */
  const hand = BT.gesture({cell: 30, onMove: d => { if (game.move(d)) learn(); }, onTap: () => { if (game.rotate()) learn(); }, onSoft: () => game.soft(), onDrop: () => { game.drop(); learn(); }});
  let finger = null; const play = $('play');
  play.addEventListener('pointerdown', e => {
    snd.wake(); if (state !== 'play' || finger !== null || (e.pointerType === 'mouse' && e.button)) return; const b = play.getBoundingClientRect();
    if (view.onHold && view.onHold(e.clientX - b.left, e.clientY - b.top)) { game.hold(); return; }
    finger = e.pointerId; try { play.setPointerCapture(e.pointerId); } catch {}
    if (name === 'fruit') game.aim(view.toWorldX(e.clientX)); else hand.down(e.clientX, e.clientY, e.timeStamp);
  });
  play.addEventListener('pointermove', e => {
    if (state !== 'play') return;
    if (name === 'fruit') { if (e.pointerId === finger || (finger === null && e.pointerType === 'mouse')) game.aim(view.toWorldX(e.clientX)); return; }
    if (e.pointerId !== finger) return; const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const p of list.length ? list : [e]) hand.move(p.clientX, p.clientY, p.timeStamp);
  });
  play.addEventListener('pointerup', e => { if (e.pointerId !== finger) return; finger = null; if (state !== 'play') { hand.cancel(); return; } if (name === 'fruit') { game.aim(view.toWorldX(e.clientX)); if (game.release()) learn(); } else hand.up(e.clientX, e.clientY, e.timeStamp); });
  play.addEventListener('pointercancel', e => { if (e.pointerId === finger) { finger = null; hand.cancel(); } });
  const keys = new Set();
  addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'p') { if (state === 'play') pause(); else if (state === 'paused') resume(); return; }
    if (state !== 'play' || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(k)) e.preventDefault(); else if (!/^[cCsS]$/.test(k)) return; snd.wake();
    if (name === 'fruit') { if (k === ' ' && !e.repeat) { if (game.release()) learn(); } else if (/^[sS]$/.test(k)) game.shake(); else keys.add(k); return; }
    if (k === 'ArrowLeft') game.move(-1); else if (k === 'ArrowRight') game.move(1); else if (k === 'ArrowDown') game.soft(); else if (e.repeat) return; else if (k === 'ArrowUp') game.rotate(); else if (k === ' ') game.drop(); else if (/^[cC]$/.test(k) && game.hold) game.hold(); learn();
  });
  addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear());

  function hint(text) { $('hint').innerHTML = ''; if (text) { const s = document.createElement('span'); s.textContent = text; $('hint').append(s); } $('hint').style.opacity = 1; }
  function learn() { if (hintLeft && --hintLeft === 0) $('hint').style.opacity = 0; }

  function hear(e) {
    if (name !== 'fruit' && e.type === 'lock') { hand.locked(); snd.land(); }
    if (e.type === 'move') snd.move(); if (e.type === 'turn' || e.type === 'hold') snd.turn(); if (e.type === 'drop' && name !== 'fruit' && e.n > 1) snd.slam();
    if (e.type === 'lines') snd.chime(e.combo + e.n - 2, e.n); if (e.type === 'pop') { snd.chime(e.chain * 2 - 2, Math.min(3, e.chain)); best.chain = Math.max(best.chain || 0, e.chain); }
    if (e.type === 'merge') { snd.pop(e.level, e.chain); best.fruit = Math.max(best.fruit || 0, e.level); best.merges = (best.merges || 0) + 1; }
    if (e.type === 'vanish' || e.type === 'flight' || e.type === 'level') snd.fanfare(); if (e.type === 'rise') snd.rise(); if (e.type === 'shake') snd.shake(); if (e.type === 'shakeUp') snd.chime(4, 2);
    if (e.type === 'clear') { snd.fanfare(); stamp(G.clear); store.set('clear.' + name, true); best.cleared = true; }
    if (e.type === 'over') { snd.play(''); snd.end(); state = 'ending'; finger = null; hand.cancel(); setTimeout(finish, 900); }
    if (view) view.event(e);
  }
  function stamp(text) { const s = $('stamp'); s.hidden = true; s.textContent = text; void s.offsetWidth; s.hidden = false; setTimeout(() => { s.hidden = true; }, 1800); }

  // 거의 다 찼으면 음악이 조금 빨라진다. 잠깐 내려갔다고 바로 느려지지는 않는다.
  function danger() {
    if (name === 'fruit') return game.fruits.some(f => f.y - f.r < 70 && Math.abs(f.vy) < 40);
    return game.grid.some((row, y) => y < game.TOP + 4 && row.some(Boolean));
  }
  const clock = BT.clock(() => { if (name === 'fruit') { const d = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0); if (d) game.aim(game.aimX + d * 5); } game.step(); });
  let shown = '';
  function hud() {
    const text = [num(game.score), G.goal[1](game), game.next, game.shakes, game.danger > 0].join(); if (text === shown) return; shown = text;
    $('score').textContent = num(game.score); $('goal').textContent = G.goal[1](game);
    if (name === 'fruit') { $('nextIcon').src = view.icons[game.next - 1]; $('nextIcon').alt = BT.FRUITS[game.next - 1].name; $('shake').querySelector('b').textContent = game.shakes; $('shake').disabled = !game.shakes; }
  }
  function frame(t) {
    raf = requestAnimationFrame(frame); const dt = Math.min(250, t - last || 16); last = t; if (!game || !view) return;
    if (state === 'play') { playMs += Math.min(dt, 100); clock.tick(dt); if (danger()) risky = 1500; else risky = Math.max(0, risky - dt); snd.hurry(risky > 0); }
    while (game.events.length) hear(game.events.shift());
    view.draw(game, state === 'paused' || state === 'count' ? 0 : dt); hud();
    if (name === 'fruit') { const left = game.danger > .15 && !game.over ? ((1 - game.danger) * 2).toFixed(1) : ''; $('warn').hidden = !left; if (left) $('warn').textContent = `넘치기 ${left}초 전!`; }
  }
  const size = () => { if (body.dataset.screen === 'game') scene.paint($('bg'), name); if (body.dataset.screen === 'menu') covers(); if (body.dataset.screen === 'ready') art(); if (!view) return; const b = play.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return; view.resize(b.width, b.height, Math.min(2.5, window.devicePixelRatio || 1)); if (view.cell) hand.setCell(Math.max(22, view.cell)); };
  addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(size).observe(play);

  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.append(s); });
  let opening = 0;
  const fetch3d = async () => { if (!window.THREE) await load('vendor/three.min.js?v=1'); if (!BT.drawFruit) await load('js/draw-fruit.js?v=2'); }; let fetching = null;
  const need3d = () => fetching || (fetching = fetch3d().catch(e => { fetching = null; throw e; }));
  async function open(which) {
    const mine = ++opening; snd.wake(); name = which; G = GAMES[which]; body.dataset.game = which; body.dataset.screen = 'game'; state = 'loading'; close();
    $('nextFruit').hidden = $('shake').hidden = which !== 'fruit'; $('warn').hidden = true; $('goalName').textContent = G.goal[0]; $('score').textContent = '0'; $('goal').textContent = '';
    if (view) { view.dispose(); view = null; } game = null; play.textContent = '';
    try {
      if (which === 'fruit' && !BT.drawFruit) { hint('과일을 씻고 있어요…'); await need3d(); }
      if (mine !== opening) return; const canvas = document.createElement('canvas'); canvas.setAttribute('aria-label', G.title + ' 놀이판'); play.append(canvas); view = BT[G.view](canvas);
    } catch (error) { if (mine !== opening) return; console.error(error); hint(''); state = 'broken'; const net = !BT.drawFruit; sheet(net ? '불러오지 못했어요' : '이 기기에서는 3D를 켤 수 없어요', net ? '인터넷 연결을 확인하고 다시 눌러 주세요.' : '다른 두 게임은 그대로 할 수 있어요.', net ? '다시 시도' : '', []); return; }
    view.calm(set.calm); size(); begin();
  }
  /* 준비 화면: 조작을 그림으로 보여 주고, 과일은 그 사이에 3D를 받아 둔다. */
  const HAND = '<circle r="11" fill="#fff8ea"/><circle r="17" fill="none" stroke="#fff8ea" stroke-opacity=".45" stroke-width="3"/>', ARROW = {slide: 'M-34 0h68M-26-8l-8 8 8 8M26-8l8 8-8 8', down: 'M0-26v52M-9 17l9 9 9-9', fall: 'M0-26v52M-9 17l9 9 9-9', tap: 'M-25-13a28 28 0 0 1 50 0M25-24v12h-12'};
  const picture = kind => `<svg viewBox="-50 -37 100 74" aria-hidden="true"><path d="${ARROW[kind]}" fill="none" stroke="#ffd978" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${kind === 'fall' ? '<g class="d"><circle r="13" fill="#f5414a"/><ellipse cx="-4" cy="-5" rx="4" ry="2.4" fill="#fff9"/><path d="M0-12l5-8" stroke="#6fc653" stroke-width="4" stroke-linecap="round"/></g>' : `<g class="${{slide: 'f', down: 'd', tap: 't'}[kind]}">${HAND}</g>`}</svg>`;
  function art() { // 세로 화면에서는 안내판 바로 위까지만 그려 주인공이 바닥에 서게 한다.
    const pic = $('readyArt'), low = innerHeight < 480, top = document.querySelector('.panel').offsetTop; pic.style.height = low ? '100%' : top + 26 + 'px';
    scene.paint(pic, name, (c, w, h) => scene.hero(c, name, low ? w * .26 : w / 2, low ? h * .92 : h - 40, low ? Math.min(w * .4, h * .9) : Math.min(w * .78, (h - 104) * .98, 460)));
  }
  function ready(which) {
    snd.wake(); snd.tap(); name = which; G = GAMES[which]; body.dataset.game = which; body.dataset.screen = 'ready'; state = 'ready'; $('readyTitle').textContent = G.title; $('aim').textContent = G.aim(); $('how').innerHTML = '';
    for (const [kind, text] of G.how) { const li = document.createElement('li'); li.innerHTML = picture(kind); text.split('\n').forEach((t, i) => li.append(...(i ? [document.createElement('br'), t] : [t]))); $('how').append(li); }
    const b = store.get('best.' + which); $('mine').textContent = b ? `내 최고 ${num(b)}점` : '첫 도전! 기록을 남겨 보세요.'; art(); $('ready').scrollTop = 0; $('start').focus({preventScroll: true}); if (which === 'fruit') need3d().catch(() => {});
  }
  function begin() {
    close(); game = G.make(BT.rng((Date.now() ^ Math.random() * 1e9) >>> 0)); if (view.reset) view.reset(); best = {}; playMs = 0; shown = ''; finger = null; keys.clear(); hand.cancel(); clock.reset(); $('stamp').hidden = true; risky = 0; const now = Date.now(); if (now - until > 3e5) since = now; snd.start(); snd.play(name); hintLeft = 4; hint(G.hint); state = 'play'; last = performance.now();
  }
  function finish() {
    if (state !== 'ending') return; state = 'over'; hint(''); const old = store.get('best.' + name) || 0, record = game.score > old; if (record) store.set('best.' + name, Math.round(game.score)); until = Date.now(); if (record) snd.record();
    const s = Math.round(playMs / 1000); sheet(record ? '최고 기록!' : '한 판 끝!', record && old ? `지난 최고 ${num(old)}점을 넘었어요.` : !record && old - game.score <= old * .15 ? `최고 기록까지 ${num(old - game.score + 1)}점 남았어요.` : '', '한 판 더', [['점수', num(game.score), 'big'], ...G.rows(game), ['시간', `${Math.floor(s / 60)}분 ${s % 60}초`]]); trophy(record);
  }
  // 결과 화면: 그림, 클리어까지 남은 양, 올라가는 점수
  function trophy(record) {
    const [have, goal, text] = G.togo(game), done = !!best.cleared, t = $('toClear'), pic = $('trophy'), big = $('result').querySelector('.big'), end = Math.round(game.score);
    t.hidden = false; t.className = done ? 'done' : ''; t.querySelector('p').textContent = done ? `클리어! ${G.clear}` : text(Math.max(1, goal - have)); t.querySelector('b').style.width = Math.max(3, Math.min(100, have / goal * 100)) + '%';
    $('rest').hidden = until - since < 18e5; pic.hidden = false; scene.paint(pic, name, (c, w, h) => { if (record || done) { c.save(); c.translate(w / 2, h * .62); for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.fillStyle = '#ffe89a4d'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-w * .06, -w); c.lineTo(w * .06, -w); c.fill(); } c.restore(); } scene.hero(c, name, w / 2, h - 8, Math.min(w * .7, h * 1.12), best.fruit); });
    if (set.calm || end < 20) return; const from = performance.now(), mine = game; (function up() { if (state !== 'over' || game !== mine) return; const q = Math.min(1, (performance.now() - from) / 700); big.textContent = num(end * (1 - Math.pow(1 - q, 3))); if (q < 1) requestAnimationFrame(up); })();
  }
  function sheet(title, text, go, rows) { $('sheetTitle').textContent = title; $('sheetText').textContent = text; $('again').textContent = go; $('again').hidden = !go; $('restart').hidden = state !== 'paused'; $('toMenu').hidden = state === 'menu'; $('toClear').hidden = $('trophy').hidden = $('rest').hidden = true; $('result').innerHTML = ''; for (const [a, b, big] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; if (big) dd.className = big; $('result').append(dt, dd); } $('sheet').hidden = false; if (go) $('again').focus({preventScroll: true}); }
  function close() { $('sheet').hidden = true; clearInterval(counting); $('count').hidden = true; }
  function pause() { if (state !== 'play' && state !== 'count') return; close(); state = 'paused'; snd.play(''); finger = null; hand.cancel(); keys.clear(); sheet('잠깐 멈춤', '', '이어 하기', []); }
  function resume() { close(); state = 'count'; let n = 3; const show = () => { $('count').textContent = n; $('count').hidden = false; snd.count(false); }; show(); counting = setInterval(() => { if (--n > 0) return show(); close(); clock.reset(); state = 'play'; snd.count(true); snd.play(name, true); }, 700); }
  function menu() { opening++; close(); snd.play(''); state = 'menu'; if (view) view.dispose(); view = game = null; play.textContent = ''; hint(''); body.dataset.screen = 'menu'; scores(); covers(); }
  function scores() { document.querySelectorAll('[data-best]').forEach(e => { const b = store.get('best.' + e.dataset.best); e.textContent = b ? `내 최고 ${num(b)}점` : '첫 도전!'; e.closest('.card').classList.toggle('done', !!store.get('clear.' + e.dataset.best)); }); }
  document.querySelectorAll('[data-game]').forEach(b => b.tagName === 'BUTTON' && b.addEventListener('click', () => ready(b.dataset.game)));
  $('start').onclick = () => open(name); $('back').onclick = () => { snd.tap(); menu(); }; $('options').onclick = () => { snd.wake(); snd.tap(); sheet('소리 · 설정', '', '닫기', []); };
  $('pause').onclick = pause; $('toMenu').onclick = menu; $('restart').onclick = begin; $('shake').onclick = () => { snd.wake(); if (state === 'play') game.shake(); };
  $('again').onclick = () => { snd.wake(); if (state === 'menu') { snd.tap(); close(); } else if (state === 'paused') resume(); else if (state === 'broken') open(name); else begin(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && state === 'menu') close(); else if (e.key === 'Escape' && state === 'ready') menu(); });
  for (const k of ['music', 'sfx', 'buzz', 'calm']) { const b = $(k), show = () => { b.setAttribute('aria-pressed', set[k]); snd.setMusic(set.music); snd.on = set.sfx; snd.buzz = set.buzz; if (view) view.calm(set.calm); }; b.onclick = () => { set[k] = !set[k]; store.set('settings', set); show(); }; show(); }

  /* 첫 화면 카드 그림: 글은 왼쪽 아래, 주인공은 오른쪽(좁고 긴 카드에서는 가운데) */
  function covers() {
    document.querySelectorAll('.card').forEach(b => scene.paint(b.querySelector('canvas'), b.dataset.game, (c, w, h) => {
      const tall = h > w * .95, z = tall ? Math.min(w * .84, h * .56) : Math.min(w * .5, h * .98); scene.hero(c, b.dataset.game, tall ? w / 2 : w - z / 2 - 14, tall ? h * .7 : h - 8, z);
      const g = tall ? c.createLinearGradient(0, h * .55, 0, h) : c.createLinearGradient(0, 0, w * .62, 0); g.addColorStop(tall ? 1 : 0, '#0b1130e0'); g.addColorStop(tall ? 0 : 1, '#0b113000'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    }));
  }
  covers(); scores(); raf = requestAnimationFrame(frame);
  BT.app = {open, ready, music: () => snd, get game() { return game; }, get state() { return state; }, get view() { return view; }};
})(window.BT);
