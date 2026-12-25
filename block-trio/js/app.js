/* 첫 화면, 시작과 끝, 손가락과 키보드, 소리와 그림을 잇는다. */
(function (BT) {
  'use strict';
  const $ = id => document.getElementById(id), body = document.body, num = n => Math.round(n).toLocaleString('ko-KR');
  const store = {get(k) { try { return JSON.parse(localStorage.getItem('blockTrio.v1.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('blockTrio.v1.' + k, JSON.stringify(v)); } catch {} }};
  const GAMES = {
    luggage: {title: '수하물 블록', make: BT.Luggage, view: 'drawLuggage', hint: '끌어서 옮기고 탭해서 돌려요. 아래로 쓸면 바로 놓여요', goal: ['비행기', g => `${g.flight}편 · ${g.lines}줄`], clear: '비행기 5편 출발!', rows: g => [['실은 줄', g.lines + '줄'], ['비행기', g.flight + '편째']]},
    friends: {title: '서광 친구들', make: BT.Friends, view: 'drawFriends', hint: '끌어서 옮기고, 탭해서 순서를 바꿔요', goal: ['모은 인형', g => `${g.popped}개 · ${g.level}단계`], clear: `인형 ${BT.FRIENDS_TUNE.clear}개 달성!`, rows: g => [['모은 인형', g.popped + '개'], ['최고 연쇄', (best.chain || 0) + '연쇄']]},
    fruit: {title: '과일 퐁당', make: BT.Fruit, view: 'drawFruit', hint: '좌우로 끌다가 손을 떼면 퐁당!', goal: ['가장 큰 과일', g => best.fruit ? BT.FRUITS[best.fruit - 1].name : '아직'], clear: '첫 수박 완성!', rows: () => [['가장 큰 과일', best.fruit ? BT.FRUITS[best.fruit - 1].name : '아직'], ['합친 횟수', (best.merges || 0) + '번']]},
  };
  const snd = BT.sound(), set = Object.assign({sfx: true, buzz: true, calm: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)}, store.get('settings') || {});
  let name = '', G = null, game = null, view = null, state = 'menu', best = {}, last = 0, startedAt = 0, playMs = 0, raf = 0, counting = 0, hintLeft = 0, cardIcons = null;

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
    if (e.type === 'clear') { snd.fanfare(); stamp(G.clear); store.set('clear.' + name, true); }
    if (e.type === 'over') { snd.end(); state = 'ending'; finger = null; hand.cancel(); setTimeout(finish, 900); }
    if (view) view.event(e);
  }
  function stamp(text) { const s = $('stamp'); s.hidden = true; s.textContent = text; void s.offsetWidth; s.hidden = false; setTimeout(() => { s.hidden = true; }, 1800); }

  const clock = BT.clock(() => { if (name === 'fruit') { const d = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0); if (d) game.aim(game.aimX + d * 5); } game.step(); });
  let shown = '';
  function hud() {
    const text = [num(game.score), G.goal[1](game), game.next, game.shakes, game.danger > 0].join(); if (text === shown) return; shown = text;
    $('score').textContent = num(game.score); $('goal').textContent = G.goal[1](game);
    if (name === 'fruit') { $('nextIcon').src = view.icons[game.next - 1]; $('nextIcon').alt = BT.FRUITS[game.next - 1].name; $('shake').querySelector('b').textContent = game.shakes; $('shake').disabled = !game.shakes; }
  }
  function frame(t) {
    raf = requestAnimationFrame(frame); const dt = Math.min(250, t - last || 16); last = t; if (!game || !view) return;
    if (state === 'play') { playMs += Math.min(dt, 100); clock.tick(dt); }
    while (game.events.length) hear(game.events.shift());
    view.draw(game, state === 'paused' || state === 'count' ? 0 : dt); hud();
    if (name === 'fruit') { const left = game.danger > .15 && !game.over ? ((1 - game.danger) * 2).toFixed(1) : ''; $('warn').hidden = !left; if (left) $('warn').textContent = `넘치기 ${left}초 전!`; }
  }
  const size = () => { if (!view) return; const b = play.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return; view.resize(b.width, b.height, Math.min(2.5, window.devicePixelRatio || 1)); if (view.cell) hand.setCell(Math.max(22, view.cell)); };
  addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(size).observe(play);

  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.append(s); });
  let opening = 0;
  async function open(which) {
    const mine = ++opening; snd.wake(); name = which; G = GAMES[which]; body.dataset.game = which; body.dataset.screen = 'game'; state = 'loading'; close();
    $('nextFruit').hidden = $('shake').hidden = which !== 'fruit'; $('warn').hidden = true; $('goalName').textContent = G.goal[0]; $('score').textContent = '0'; $('goal').textContent = '';
    if (view) { view.dispose(); view = null; } game = null; play.textContent = '';
    try {
      if (which === 'fruit' && !BT.drawFruit) { hint('과일을 씻고 있어요…'); if (!window.THREE) await load('vendor/three.min.js?v=1'); await load('js/draw-fruit.js?v=1'); }
      if (mine !== opening) return; const canvas = document.createElement('canvas'); canvas.setAttribute('aria-label', G.title + ' 놀이판'); play.append(canvas); view = BT[G.view](canvas);
    } catch (error) { if (mine !== opening) return; console.error(error); hint(''); state = 'broken'; const net = !BT.drawFruit; sheet(net ? '불러오지 못했어요' : '이 기기에서는 3D를 켤 수 없어요', net ? '인터넷 연결을 확인하고 다시 눌러 주세요.' : '다른 두 게임은 그대로 할 수 있어요.', net ? '다시 시도' : '', []); return; }
    view.calm(set.calm); size(); begin();
  }
  function begin() {
    close(); game = G.make(BT.rng((Date.now() ^ Math.random() * 1e9) >>> 0)); if (view.reset) view.reset(); best = {}; playMs = 0; shown = ''; finger = null; keys.clear(); hand.cancel(); clock.reset(); $('stamp').hidden = true; hintLeft = 4; hint(G.hint); state = 'play'; last = performance.now();
  }
  function finish() {
    if (state !== 'ending') return; state = 'over'; hint(''); const old = store.get('best.' + name) || 0, record = game.score > old; if (record) store.set('best.' + name, Math.round(game.score));
    const s = Math.round(playMs / 1000); sheet(record ? '최고 기록!' : '한 판 끝!', record && old ? `지난 최고 ${num(old)}점을 넘었어요.` : !record && old - game.score <= old * .15 ? `최고 기록까지 ${num(old - game.score + 1)}점 남았어요.` : '', '한 판 더', [['점수', num(game.score), 'big'], ...G.rows(game), ['시간', `${Math.floor(s / 60)}분 ${s % 60}초`]]);
  }
  function sheet(title, text, go, rows) { $('sheetTitle').textContent = title; $('sheetText').textContent = text; $('again').textContent = go; $('again').hidden = !go; $('restart').hidden = state !== 'paused'; $('result').innerHTML = ''; for (const [a, b, big] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; if (big) dd.className = big; $('result').append(dt, dd); } $('sheet').hidden = false; if (go) $('again').focus({preventScroll: true}); }
  function close() { $('sheet').hidden = true; clearInterval(counting); $('count').hidden = true; }
  function pause() { if (state !== 'play' && state !== 'count') return; close(); state = 'paused'; finger = null; hand.cancel(); keys.clear(); sheet('잠깐 멈춤', '', '이어 하기', []); }
  function resume() { close(); state = 'count'; let n = 3; const show = () => { $('count').textContent = n; $('count').hidden = false; snd.count(false); }; show(); counting = setInterval(() => { if (--n > 0) return show(); close(); clock.reset(); state = 'play'; }, 700); }
  function menu() { opening++; close(); state = 'menu'; if (view) view.dispose(); view = game = null; play.textContent = ''; hint(''); body.dataset.screen = 'menu'; scores(); }
  function scores() { document.querySelectorAll('[data-best]').forEach(e => { const b = store.get('best.' + e.dataset.best); e.textContent = b ? `내 최고 ${num(b)}점${store.get('clear.' + e.dataset.best) ? ' · 클리어' : ''}` : '첫 도전!'; }); }
  document.querySelectorAll('[data-game]').forEach(b => b.tagName === 'BUTTON' && b.addEventListener('click', () => open(b.dataset.game)));
  $('pause').onclick = pause; $('toMenu').onclick = menu; $('restart').onclick = begin; $('shake').onclick = () => { snd.wake(); if (state === 'play') game.shake(); };
  $('again').onclick = () => { snd.wake(); if (state === 'paused') resume(); else if (state === 'broken') open(name); else begin(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  for (const k of ['sfx', 'buzz', 'calm']) { const b = $(k), show = () => { b.setAttribute('aria-pressed', set[k]); snd.on = set.sfx; snd.buzz = set.buzz; if (view) view.calm(set.calm); }; b.onclick = () => { set[k] = !set[k]; store.set('settings', set); show(); }; show(); }

  /* 첫 화면 카드 그림 */
  function covers() {
    const [a, b, c] = [...document.querySelectorAll('.card canvas')].map(x => x.getContext('2d'));
    const put = (k, x, y, S) => { a.save(); a.translate(x, y); BT.bag(a, k, BT.LUGGAGE[k][1].map(([p, q], i) => ({x: p, y: q, first: !i, gold: k === 'T' && !i})), S); a.restore(); }; put('J', 0, 76, 42); put('O', 128, 76, 42); put('T', 62, -8, 42);
    [[0, 4, 78, 82], [1, 72, 78, 82], [2, 140, 78, 82], [3, 38, 6, 82], [4, 106, 6, 82]].forEach(([k, x, y, s]) => { b.save(); b.translate(x, y); b.scale(s / 100, s / 100); BT.friendFace(b, k, k % 2 ? '' : 'joy'); b.restore(); });
    const ball = (x, y, r, p, q) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, p); g.addColorStop(1, q); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    ball(86, 98, 62, '#6fd673', '#1f7c33'); c.save(); c.beginPath(); c.arc(86, 98, 62, 0, 7); c.clip(); c.strokeStyle = '#11522a99'; c.lineWidth = 9; for (let i = -2; i < 3; i++) { c.beginPath(); c.ellipse(86, 98, Math.abs(i) * 24 + 2, 66, 0, i < 0 ? 1.57 : -1.57, i < 0 ? 4.71 : 1.57); c.stroke(); } c.restore(); ball(174, 122, 40, '#ffc766', '#ee7d0a'); ball(154, 52, 28, '#ff8089', '#c4142d'); ball(196, 66, 15, '#8fa2f0', '#35408f'); c.strokeStyle = '#3f7d31'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(154, 26); c.quadraticCurveTo(158, 12, 170, 8); c.stroke();
  }
  covers(); scores(); raf = requestAnimationFrame(frame);
  BT.app = {open, get game() { return game; }, get state() { return state; }, get view() { return view; }};
})(window.BT);
