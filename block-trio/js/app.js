/* 첫 화면, 시작과 끝, 손가락과 키보드, 소리와 그림을 잇는다. */
(function (BT) {
  'use strict';
  const $ = id => document.getElementById(id), body = document.body, num = n => Math.round(n).toLocaleString('ko-KR');
  const store = {get(k) { try { return JSON.parse(localStorage.getItem('blockTrio.v1.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('blockTrio.v1.' + k, JSON.stringify(v)); return true; } catch { return false; } }};
  const GAMES = {
    luggage: {title: '수하물 블록', make: BT.Luggage, view: 'drawLuggage', hint: '끌어서 옮기고 탭해서 돌려요', goal: ['비행기', g => `${g.flight}편 · ${g.lines}줄`], clear: '비행기 5편 출발!', aim: () => `목표: 비행기 5편 보내기 (${BT.LUGGAGE_TUNE.clear}줄)`, togo: g => [g.lines, BT.LUGGAGE_TUNE.clear, n => `클리어까지 ${n}줄`], how: [['slide', '끌어서\n옮기기'], ['tap', '탭해서\n돌리기'], ['down', '아래로 쓸면\n바로 놓기']], rows: g => [['실은 줄', g.lines + '줄'], ['비행기', g.flight + '편째']]},
    friends: {title: '서광 친구들', make: BT.Friends, view: 'drawFriends', hint: '끌어서 옮기고, 탭해서 순서를 바꿔요', goal: ['모은 인형', g => `${g.popped}개 · ${g.level}단계`], clear: `인형 ${BT.FRIENDS_TUNE.clear}개 달성!`, aim: () => `목표: 인형 ${BT.FRIENDS_TUNE.clear}개 모으기`, togo: g => [g.popped, BT.FRIENDS_TUNE.clear, n => `클리어까지 인형 ${n}개`], how: [['slide', '끌어서\n옮기기'], ['tap', '탭해서\n순서 바꾸기'], ['down', '아래로 쓸면\n바로 놓기']], rows: g => [['모은 인형', g.popped + '개'], ['최고 연쇄', (best.chain || 0) + '연쇄']]},
    fruit: {title: '과일 퐁당', make: BT.Fruit, view: 'drawFruit', hint: '좌우로 끌다가 손을 떼면 퐁당!', goal: ['가장 큰 과일', g => best.fruit ? BT.FRUITS[best.fruit - 1].name : '아직'], clear: '첫 수박 완성!', aim: () => '목표: 수박 만들기', togo: g => [g.cleared ? 10 : best.fruit || 1, 10, n => `수박까지 ${n}단계`], how: [['slide', '끌어서\n자리 잡기'], ['fall', '손을 떼면\n퐁당!'], ['tap', '막히면\n그릇 흔들기']], rows: () => [['가장 큰 과일', best.fruit ? BT.FRUITS[best.fruit - 1].name : '아직'], ['합친 횟수', (best.merges || 0) + '번']]},
  };
  const snd = BT.sound(), scene = BT.scene, set = Object.assign({music: true, sfx: true, voice: true, buzz: true, buttons: false, calm: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)}, store.get('settings') || {});
  let name = '', G = null, game = null, view = null, state = 'menu', best = {}, last = 0, playMs = 0, raf = 0, counting = 0, hintLeft = 0, risky = 0, run = null;

  /* 손가락: 첫 손가락 하나만 듣는다. */
  const hand = BT.gesture({cell: 30, onMove: d => { if (game.move(d)) learn(); }, onTap: () => { if (game.rotate()) learn(); }, onSoft: () => { if (game.soft()) snd.soft(); }, onDrop: () => { game.drop(); learn(); }});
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
  for (const type of ['pointercancel', 'lostpointercapture']) play.addEventListener(type, e => { if (e.pointerId === finger) { finger = null; hand.cancel(); } });
  // 화면 버튼(설정에서 켬): 좌우와 내리기는 누르고 있으면 이어진다.
  let holding = 0; const letGo = () => { clearTimeout(holding); document.querySelectorAll('#pad .on').forEach(b => b.classList.remove('on')); };
  document.querySelectorAll('[data-pad]').forEach(b => {
    const act = {left: () => game.move(-1), right: () => game.move(1), turn: () => game.rotate(), soft: () => { const ok = game.soft(); if (ok) snd.soft(); return ok; }, drop: () => { game.drop(); return true; }}[b.dataset.pad], repeat = {left: 190, right: 190, soft: 60}[b.dataset.pad];
    b.addEventListener('click', e => {
      if (!e.detail && state === 'play' && name !== 'fruit' && act()) learn();
    });
    b.addEventListener('pointerdown', e => { if (e.button > 0 || e.isPrimary === false) return; e.preventDefault(); letGo(); snd.wake(); if (state !== 'play') return; b.classList.add('on'); const piece = () => game.piece || game.trio, mine = piece(); if (act()) learn(); if (repeat) { const again = () => { if (state !== 'play' || piece() !== mine) return letGo(); act(); holding = setTimeout(again, 55); }; holding = setTimeout(again, repeat); } });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, letGo);
  });
  const keys = new Set();
  addEventListener('keydown', e => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || !$('ranks').hidden || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'Escape' || e.key === 'p') { if (e.repeat) return; if (state === 'play' || state === 'count') pause(); else if (state === 'paused') resume(); return; }
    if (state !== 'play' || (e.key === ' ' && e.target.tagName === 'BUTTON')) return; const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(k)) e.preventDefault(); else if (!/^[cCsS]$/.test(k)) return; snd.wake();
    if (name === 'fruit') { if (k === ' ' && !e.repeat) { if (game.release()) learn(); } else if (/^[sS]$/.test(k)) game.shake(); else keys.add(k); return; }
    if (k === 'ArrowLeft') game.move(-1); else if (k === 'ArrowRight') game.move(1); else if (k === 'ArrowDown') { if (game.soft()) snd.soft(); } else if (e.repeat) return; else if (k === 'ArrowUp') game.rotate(); else if (k === ' ') game.drop(); else if (/^[cC]$/.test(k) && game.hold) game.hold(); learn();
  });
  addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => { keys.clear(); letGo(); finger = null; hand.cancel(); });
  addEventListener('pagehide', pause);

  function hint(text) { $('hint').innerHTML = ''; if (text) { const s = document.createElement('span'); s.textContent = text; $('hint').append(s); } $('hint').style.opacity = 1; }
  function learn() { if (hintLeft && --hintLeft === 0) $('hint').style.opacity = 0; }

  function hear(e) {
    if (name === 'fruit' && e.type === 'drop') best.fruit = Math.max(best.fruit || 0, e.level);
    if (name !== 'fruit' && e.type === 'lock') { hand.locked(); snd.land(); if (e.gold) snd.goldTag(); }
    if (e.type === 'move') snd.move(); if (e.type === 'turn') snd.turn(); if (e.type === 'hold') snd.hold();
    if (e.type === 'drop') { if (name === 'fruit') snd.drop(); else if (e.n > 1) snd.slam(); }
    if (e.type === 'lines') { snd.lines(e.combo, e.n, e.gold || 0); snd.speak('lines', {combo: e.combo, n: e.n, gold: e.gold || 0}); }
    if (e.type === 'pop') { snd.match(e.chain, e.cells ? e.cells.length : 3, e.lucky); snd.speak('pop', {chain: e.chain, count: e.cells ? e.cells.length : 3, lucky: !!e.lucky}); best.chain = Math.max(best.chain || 0, e.chain); }
    if (e.type === 'merge') { snd.merge(e.level, e.chain); snd.speak('merge', {level: e.level, chain: e.chain}); best.fruit = Math.max(best.fruit || 0, e.level); best.merges = (best.merges || 0) + 1; }
    if (e.type === 'vanish') snd.vanish(); if (e.type === 'flight') { snd.flight(); snd.speak('flight'); } if (e.type === 'level') { snd.level(); snd.speak('level'); }
    if (e.type === 'rise') snd.rise(); if (e.type === 'shake') snd.shake(); if (e.type === 'shakeUp') snd.shakeUp();
    if (e.type === 'wake') snd.wakeDoll(); if (e.type === 'gold') { snd.gold(); snd.speak('gold'); }
    if (e.type === 'clear') { snd.clear(); snd.speak('clear'); stamp(G.clear); store.set('clear.' + name, true); best.cleared = true; }
    if (e.type === 'over') { snd.play(''); snd.end(); state = 'ending'; letGo(); finger = null; hand.cancel(); setTimeout(finish, 900); }
    if (view) view.event(e);
  }
  function stamp(text) { const s = $('stamp'); s.hidden = true; s.textContent = text; void s.offsetWidth; s.hidden = false; setTimeout(() => { s.hidden = true; }, 1800); }

  // 거의 다 찼으면 음악이 조금 빨라진다. 잠깐 내려갔다고 바로 느려지지는 않는다.
  function danger() {
    if (name === 'fruit') return game.fruits.some(f => f.y - f.r < 70 && Math.abs(f.vy) < 40);
    return game.grid.some((row, y) => y < game.TOP + 4 && row.some(Boolean));
  }
  const breaks = BT.breakTimer();
  const clock = BT.clock(() => { if (name === 'fruit') { const d = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0); if (d) game.aim(game.aimX + d * 5); } game.step(); });
  let shown = '', dirty = true;
  function hud() {
    const text = [num(game.score), G.goal[1](game), game.next, game.shakes, game.danger > 0].join(); if (text === shown) return; shown = text;
    $('score').textContent = num(game.score); $('goal').textContent = G.goal[1](game);
    if (name === 'fruit') { $('nextIcon').src = view.icons[game.next - 1]; $('nextIcon').alt = BT.FRUITS[game.next - 1].name; $('shake').querySelector('b').textContent = game.shakes; $('shake').disabled = !game.shakes; }
  }
  function frame(t) {
    raf = requestAnimationFrame(frame); const dt = Math.max(0, Math.min(250, t - last)); last = t; if (!game || !view) return;
    if (!dirty && (state === 'paused' || state === 'count' || state === 'over')) return;
    dirty = false;
    if (state === 'play') { if (hintLeft && playMs >= 1800) learn(); breaks.tick(Date.now(), dt); playMs += Math.min(dt, 100); clock.tick(dt); if (danger()) { if (risky <= 0) snd.speak('careful'); risky = 1500; } else risky = Math.max(0, risky - dt); snd.hurry(risky > 0); }
    while (game.events.length) hear(game.events.shift());
    view.draw(game, state === 'paused' || state === 'count' ? 0 : dt); hud();
    if (name === 'fruit') { const left = game.danger > .15 && !game.over ? ((1 - game.danger) * 2).toFixed(1) : ''; $('warn').hidden = !left; if (left) $('warn').textContent = `넘치기 ${left}초 전!`; }
  }
  const size = () => { dirty = true; if (body.dataset.screen === 'game') scene.paint($('bg'), name); if (body.dataset.screen === 'menu') covers(); if (body.dataset.screen === 'ready') art(); if (!view) return; const b = play.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return; view.resize(b.width, b.height, Math.min(2.5, window.devicePixelRatio || 1)); if (view.cell) hand.setCell(Math.max(22, view.cell)); };
  addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(size).observe(play);

  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.append(s); });
  let opening = 0;
  const fetch3d = async () => { if (!window.THREE) await load('vendor/three.min.js?v=1'); if (!BT.drawFruit) await load('js/draw-fruit.js?v=5'); }; let fetching = null;
  const need3d = () => fetching || (fetching = fetch3d().catch(e => { fetching = null; throw e; }));
  async function open(which) {
    const mine = ++opening; snd.wake(); name = which; G = GAMES[which]; body.dataset.game = which; body.dataset.screen = 'game'; state = 'loading'; close();
    $('nextFruit').hidden = $('shake').hidden = which !== 'fruit'; $('pad').hidden = !set.buttons || which === 'fruit'; $('warn').hidden = true; $('goalName').textContent = G.goal[0]; $('score').textContent = '0'; $('goal').textContent = '';
    if (view) { view.dispose(); view = null; } game = null; play.textContent = '';
    try {
      if (which === 'fruit' && !BT.drawFruit) { hint('과일을 씻고 있어요…'); await need3d(); }
      if (mine !== opening) return; const canvas = document.createElement('canvas'); canvas.setAttribute('aria-label', G.title + ' 놀이판'); play.append(canvas); view = BT[G.view](canvas);
    } catch (error) { if (mine !== opening) return; console.error(error); hint(''); state = 'broken'; const net = !BT.drawFruit; sheet(net ? '불러오지 못했어요' : '이 기기에서는 3D를 켤 수 없어요', net ? '인터넷 연결을 확인하고 다시 눌러 주세요.' : '다른 두 게임은 그대로 할 수 있어요.', net ? '다시 시도' : '', []); return; }
    if (which === 'fruit') play.querySelector('canvas').addEventListener('webglcontextlost', pause);
    view.calm(set.calm); size(); begin();
    if (document.hidden) pause();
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
    const b = store.get('best.' + which); $('mine').textContent = b ? `내 최고 ${num(b)}점` : '첫 도전! 기록을 남겨 보세요.'; art(); peek(); $('ready').scrollTop = 0; $('start').focus({preventScroll: true}); if (which === 'fruit') need3d().catch(() => {});
  }
  function begin() {
    letGo(); close(); run = rank.begin(name); run.ticket.then(t => t && flush()); game = G.make(BT.rng((Date.now() ^ Math.random() * 1e9) >>> 0)); if (view.reset) view.reset(); best = {}; playMs = 0; shown = ''; finger = null; keys.clear(); hand.cancel(); clock.reset(); $('stamp').hidden = true; risky = 0; snd.play(name); snd.start(); snd.speak('start'); hintLeft = 1; hint(G.hint); state = 'play'; last = performance.now();
  }
  function finish() {
    if (state !== 'ending') return; state = 'over'; hint(''); const old = store.get('best.' + name) || 0, record = game.score > old; if (record) store.set('best.' + name, Math.round(game.score)); if (record) snd.record(); snd.speak(record ? 'record' : 'over', {quick: playMs < 30000});
    const s = Math.round(playMs / 1000); sheet(record ? '최고 기록!' : '한 판 끝!', record && old ? `지난 최고 ${num(old)}점을 넘었어요.` : !record && old - game.score <= old * .15 ? `최고 기록까지 ${num(old - game.score + 1)}점 남았어요.` : '', '한 판 더', [['점수', num(game.score), 'big'], ...G.rows(game), ['시간', `${Math.floor(s / 60)}분 ${s % 60}초`]]); trophy(record); offer();
  }
  // 결과 화면: 그림, 클리어까지 남은 양, 올라가는 점수
  function trophy(record) {
    const [have, goal, text] = G.togo(game), done = !!best.cleared, t = $('toClear'), pic = $('trophy'), big = $('result').querySelector('.big'), end = Math.round(game.score);
    t.hidden = false; t.className = done ? 'done' : ''; t.querySelector('p').textContent = done ? `클리어! ${G.clear}` : text(Math.max(1, goal - have)); t.querySelector('b').style.width = Math.max(3, Math.min(100, have / goal * 100)) + '%';
    $('rest').hidden = !breaks.due(); pic.hidden = false; scene.paint(pic, name, (c, w, h) => { if (record || done) { c.save(); c.translate(w / 2, h * .62); for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); c.fillStyle = '#ffe89a4d'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-w * .06, -w); c.lineTo(w * .06, -w); c.fill(); } c.restore(); } scene.hero(c, name, w / 2, h - 8, Math.min(w * .7, h * 1.12), best.fruit); });
    if (set.calm || end < 20) return; const from = performance.now(), mine = game; (function up() { if (state !== 'over' || game !== mine) return; const q = Math.min(1, (performance.now() - from) / 700); big.textContent = num(end * (1 - Math.pow(1 - q, 3))); if (q < 1) requestAnimationFrame(up); })();
  }
  /* 순위: 끝난 판을 별명과 함께 올리고, 게임마다 이번 주 20위까지 보여 준다. */
  const Rank = BT.Rank, SOON = '순위는 오락실에 공개된 뒤에 열려요.', live = () => Rank.live(location);
  const rank = Rank.create({load: store.get, save: store.set, rpc: (f, data) => (Rank.live(location) ? Rank.online : Rank.offline)(f, data)}), typed = id => $(id).value.normalize('NFC').trim();
  function offer() {
    $('send').disabled = false;
    const mine = run, still = () => run === mine && state === 'over'; $('rankOver').hidden = false; if (game.score < 1) return;
    mine.ticket.then(t => { if (!still()) return; if (!t) { $('sent').textContent = live() ? Rank.say({reason: 'no_ticket'}) : SOON; return; } $('nickname').value = store.get('nickname') || ''; $('register').hidden = false; });
  }
  $('register').onsubmit = async e => {
    e.preventDefault(); if (state !== 'over' || $('send').disabled) return; const mine = run, points = game.score; $('nickname').blur(); $('send').disabled = true; $('sent').textContent = '올리는 중…'; const r = await rank.submit(mine, typed('nickname'), points); if (run === mine) $('send').disabled = false;
    if (r.ok && run === mine) { store.set('nickname', r.nickname); flush(r.nickname); topsAt = 0; } if (run !== mine || state !== 'over') return;
    $('sent').textContent = Rank.say(r); $('register').hidden = r.reason !== 'nickname_in_use' && r.reason !== 'nickname_invalid'; if (r.ok) snd.rankOk();
  };
  async function flush(nickname) { const r = await rank.flush(nickname), mine = run && r.done.find(d => d.ticket === run.id); if (mine && state === 'over') { $('sent').textContent = Rank.say(mine.result); $('register').hidden = true; } if (r.done.length) topsAt = 0; return r; }
  let asked = 0, topsAt = 0, tops = {}, from = null;
  async function board(which) {
    const mine = ++asked, list = $('board'), me = store.get('nickname'); document.querySelectorAll('[data-rank]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rank === which)); list.textContent = ''; $('ranksNote').textContent = '불러오는 중…'; $('rename').hidden = !rank.needName();
    let rows = null; try { rows = await rank.board(which); } catch {} if (mine !== asked) return; if (!Array.isArray(rows)) { $('ranksNote').textContent = live() ? '지금은 순위를 불러올 수 없어요. 잠시 뒤 다시 열어 주세요.' : SOON; return; }
    $('ranksNote').textContent = rows.length ? '' : '아직 기록이 없어요. 첫 번째로 올려 보세요!';
    for (const r of rows) { const li = document.createElement('li'); for (const [tag, text] of [['b', r.place], ['span', r.nickname], ['strong', num(r.score)]]) { const x = document.createElement(tag); x.textContent = text; li.append(x); } if (r.nickname === me) li.className = 'me'; list.append(li); }
  }
  // 순위 창이 열리면 아래 결과 시트도 탭 순서에서 잠시 뺀다.
  function layers() {
    const ranked = !$('ranks').hidden;
    $('sheet').inert = ranked;
    for (const id of ['menu', 'ready', 'game']) $(id).inert = ranked || !$('sheet').hidden;
  }
  function ranks(which) { snd.wake(); snd.tap(); from = document.activeElement; $('renamed').textContent = ''; $('ranks').hidden = false; $('ranks').scrollTop = 0; layers(); $('ranksClose').focus({preventScroll: true}); board(which); }
  function ranksClose() { asked++; $('ranks').hidden = true; layers(); if (from) from.focus({preventScroll: true}); }
  $('rename').onsubmit = async e => { e.preventDefault(); const name = typed('newname'), wrong = Rank.nameProblem(name); if (wrong) { $('renamed').textContent = wrong; return; } $('newname').blur(); $('renamed').textContent = '올리는 중…'; const r = await flush(name); if (r.done.length) store.set('nickname', r.done[0].result.nickname); $('renamed').textContent = r.needName ? Rank.say({reason: 'nickname_in_use'}) : r.done.length ? '기록을 올렸어요.' : r.left ? '지금은 연결할 수 없어요. 연결되면 자동으로 올려요.' : '2시간이 지난 기록이라 올리지 못했어요.'; $('rename').hidden = !r.needName; if (r.done.length) { const on = document.querySelector('[data-rank][aria-pressed=true]'); board(on ? on.dataset.rank : 'luggage'); } };
  document.querySelectorAll('[data-rank]').forEach(b => b.addEventListener('click', () => { snd.tap(); board(b.dataset.rank); }));
  $('rankMenu').onclick = () => ranks(name || 'luggage'); $('rankReady').onclick = $('rankOver').onclick = () => ranks(name); $('ranksClose').onclick = () => { snd.tap(); ranksClose(); };
  // 카드의 이번 주 1위: 1분에 한 번만 묻고, 못 받으면 비워 둔다.
  async function peek() { if (Date.now() - topsAt < 6e4) return; topsAt = Date.now(); try { tops = await rank.tops() || {}; } catch { topsAt = 0; } document.querySelectorAll('[data-top]').forEach(e => { const t = tops[e.dataset.top]; e.textContent = t ? `이번 주 1위 ${t.nickname} ${num(t.score)}점` : ''; }); }
  addEventListener('online', () => flush()); setInterval(() => { if (!document.hidden && rank.pending()) flush(); }, 45000);

  function sheet(title, text, go, rows) { $('register').hidden = $('rankOver').hidden = true; $('sent').textContent = ''; $('sheetTitle').textContent = title; $('sheetText').textContent = text; $('again').textContent = go; $('again').hidden = !go; $('restart').hidden = state !== 'paused'; $('toMenu').hidden = state === 'menu'; $('toClear').hidden = $('trophy').hidden = $('rest').hidden = true; $('result').innerHTML = ''; for (const [a, b, big] of rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; if (big) dd.className = big; $('result').append(dt, dd); } $('sheet').hidden = false; $('sheet').scrollTop = 0; layers(); $(go ? 'again' : 'toMenu').focus({preventScroll: true}); }
  function close() { $('sheet').hidden = true; layers(); clearInterval(counting); $('count').hidden = true; }
  function pause() { if (state !== 'play' && state !== 'count') return; if (!document.hidden) snd.tap(); letGo(); close(); state = 'paused'; snd.play(''); finger = null; hand.cancel(); keys.clear(); sheet('잠깐 멈춤', '', '이어 하기', []); }
  function resume() { close(); state = 'count'; let n = 3; const show = () => { $('count').textContent = n; $('count').hidden = false; snd.count(false); }; show(); counting = setInterval(() => { if (--n > 0) return show(); close(); last = performance.now(); clock.reset(); state = 'play'; snd.count(true); snd.play(name, true); }, 1000); }
  function menu() { opening++; close(); snd.play(''); state = 'menu'; if (view) view.dispose(); view = game = null; play.textContent = ''; hint(''); body.dataset.screen = 'menu'; scores(); covers(); peek(); }
  function scores() { document.querySelectorAll('[data-best]').forEach(e => { const b = store.get('best.' + e.dataset.best); e.textContent = b ? `내 최고 ${num(b)}점` : '첫 도전!'; e.closest('.card').classList.toggle('done', !!store.get('clear.' + e.dataset.best)); }); }
  document.querySelectorAll('[data-game]').forEach(b => b.tagName === 'BUTTON' && b.addEventListener('click', () => ready(b.dataset.game)));
  $('start').onclick = () => { snd.wake(); snd.tap(); open(name); }; $('back').onclick = () => { snd.tap(); menu(); }; $('options').onclick = () => { snd.wake(); snd.tap(); sheet('소리 · 설정', '', '닫기', []); };
  $('pause').onclick = pause; $('toMenu').onclick = () => { snd.tap(); menu(); }; $('restart').onclick = begin; $('shake').onclick = () => { snd.wake(); if (state === 'play') game.shake(); };
  $('again').onclick = () => { snd.wake(); if (state === 'menu') { snd.tap(); close(); } else if (state === 'paused') resume(); else if (state === 'broken') open(name); else begin(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('ranks').hidden) ranksClose(); else if (e.key === 'Escape' && state === 'menu') close(); else if (e.key === 'Escape' && state === 'ready') menu(); });
  for (const k of ['music', 'sfx', 'voice', 'buzz', 'calm', 'buttons']) { const b = $(k), show = () => { body.classList.toggle('calm', set.calm); b.setAttribute('aria-pressed', set[k]); snd.setMusic(set.music); snd.on = set.sfx; snd.setVoice(set.voice); snd.buzz = set.buzz; if (view) view.calm(set.calm); $('pad').hidden = !set.buttons || name === 'fruit'; }; b.onclick = () => { set[k] = !set[k]; store.set('settings', set); show(); if (set.sfx) snd.tap(); }; show(); }

  /* 첫 화면 카드 그림: 글은 왼쪽 아래, 주인공은 오른쪽(좁고 긴 카드에서는 가운데) */
  function covers() {
    document.querySelectorAll('.card').forEach(b => scene.paint(b.querySelector('canvas'), b.dataset.game, (c, w, h) => {
      const tall = h > w * .95, z = tall ? Math.min(w * .84, h * .56) : Math.min(w * .5, h * .98); scene.hero(c, b.dataset.game, tall ? w / 2 : w - z / 2 - 14, tall ? h * .7 : h - 8, z);
      const g = tall ? c.createLinearGradient(0, h * .55, 0, h) : c.createLinearGradient(0, 0, w * .62, 0); g.addColorStop(tall ? 1 : 0, '#0b1130e0'); g.addColorStop(tall ? .62 : .52, '#0b11308f'); g.addColorStop(tall ? 0 : 1, '#0b113000'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    }));
  }
  covers(); scores(); peek(); if (rank.pending()) flush(); raf = requestAnimationFrame(frame);
  BT.app = {open, ready, music: () => snd, get game() { return game; }, get state() { return state; }, get view() { return view; }};
})(window.BT);
