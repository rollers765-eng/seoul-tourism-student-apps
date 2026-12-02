// 화면: 마을 지도, 길, 퀘스트, 눈썰매, 눈싸움, 오답노트, 순위
(function () {
  'use strict';
  const L = window.MoaLogic;
  const PATHS = window.MoaPaths;
  const QUESTS = L.allQuests(PATHS);
  const MOA = 'moa-winter.webp';
  const STATUE = 'images/moa-statue.webp';
  const START_VOICE = 'voice/bungae-start.wav'; // "분개하기" (Supertonic F4, 음 높임)
  const DONE_VOICE = 'voice/bungae-done.wav'; // "분개완료"
  const GOAL_VOICE = 'voice/goal-cheer.wav'; // 결승선 박수와 함성
  const ZONES = [
    ['first', '👣', '모아의 첫걸음'], ['current', '💰', '당좌자산'], ['inventory', '📦', '재고자산'], ['investment', '🌱', '투자자산'],
    ['tangible', '🏠', '유형자산'], ['intangible', '💡', '무형자산과 기타비유동자산'], ['liability', '🧾', '부채'], ['capital', '🪙', '자본'],
  ];

  let storage = null;
  try { storage = window.localStorage; } catch (e) { storage = null; }
  let state = L.load(storage);
  let sled = null;
  const H = window.MoaHome;
  let memoryName = null; // 저장 공간이 없는 브라우저에서 이번 접속 동안만 쓴다.
  const nickname = () => H.loadName(storage) || memoryName;
  const app = document.getElementById('app');
  const warn = document.getElementById('warn');
  warn.hidden = L.save(storage, state);

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.keys(props || {}).forEach((k) => {
      const v = props[k];
      if (k === 'class') node.className = v;
      else if (k === 'onclick') node.onclick = v;
      else if (v !== false && v !== null && v !== undefined) node.setAttribute(k, v === true ? '' : v);
    });
    children.forEach((c) => {
      if (c === null || c === undefined || c === false) return;
      node.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    });
    return node;
  }
  const won = (n) => n.toLocaleString('ko-KR') + '원';
  // 회계원리 자료실로 돌아가는 길. 첫 화면(홈) 맨 위에만 놓는다. 마을 지도·퀘스트·놀이 화면에서는 숨긴다.
  const LIBRARY_HREF = '../accounting-library/';
  const libraryLink = () => el('a', { class: 'nav-back', href: LIBRARY_HREF, 'aria-label': '회계원리 자료실로 돌아가기' },
    el('span', { 'aria-hidden': 'true' }, '←'), '회계원리 자료실');
  const libraryLine = () => el('div', { class: 'library-line' }, libraryLink());
  // 별명 정하기 창이 떠 있어도 자료실로 돌아갈 수 있게 창 안쪽에도 작은 길을 둔다.
  const libraryEscape = () => el('a', { class: 'library-escape', href: LIBRARY_HREF }, '← 회계원리 자료실로 돌아가기');
  const go = (hash) => { if (location.hash === '#' + hash) render(); else location.hash = hash; };
  const soundButton = () => {
    const button = el('button', {
      class: 'btn small sound', 'aria-label': '소리 켜고 끄기',
      onclick: () => { audio.unlock(); button.textContent = audio.toggle() ? '🔇' : '🔊'; },
    }, audio.muted() ? '🔇' : '🔊');
    return button;
  };
  const bar = (back, title, right) => el('div', { class: 'bar' },
    el('button', { class: 'btn small', onclick: () => go(back) }, '◀ 뒤로'), el('b', {}, title),
    el('span', { class: 'right-tools' }, right || null, soundButton()));
  // 정답 축하: 꽃가루와 폭죽 소리
  const cheer = (big) => { window.MoaConfetti.burst(big); audio.play(big ? 'party' : 'right'); };
  const hero = (text) => el('div', { class: 'hero' }, el('img', { src: MOA, alt: '겨울 차림의 모아' }), el('p', { class: 'bubble' }, text));
  const place = (icon, title, sub, onclick, cls) => el('button', { class: 'btn place ' + (cls || ''), onclick },
    el('span', { class: 'icon' }, icon), el('div', {}, title, el('small', {}, sub)));
  const countDone = (quests) => quests.filter((q) => state.done[q.id]).length;
  const zonePaths = (zone) => PATHS.filter((p) => p.zone === zone);
  const zoneQuests = (zone) => L.allQuests(zonePaths(zone));
  const pathOf = (id) => PATHS.find((p) => p.quests.some((q) => q.id === id));
  const record = (id, result) => {
    state = L.finish(state, id, result);
    warn.hidden = L.save(storage, state);
  };

  // 별명·퀘스트 기록·이 기기 순위를 한꺼번에 지운다. (별명만 지우면 바꾸기와 같아진다.)
  // 실수로 지우지 않도록 같은 단추를 두 번 눌러야 한다.
  function resetAll(e) {
    const button = e.currentTarget;
    if (!button.dataset.armed) {
      const label = button.textContent;
      button.dataset.armed = '1';
      button.textContent = '⚠️ 한 번 더 누르면 별명과 기록이 모두 지워져요';
      setTimeout(() => { delete button.dataset.armed; button.textContent = label; }, 5000);
      return;
    }
    state = L.emptyState();
    L.save(storage, state);
    H.clearName(storage);
    memoryName = null;
    C.saveBoard(storage, []);
    window.MoaRide.saveLaps(storage, []);
    go('map');
  }

  // 처음 접속하면 별명을 정한다. 정하기 전에는 닫을 수 없다.
  // 브라우저 확인 창과 form 제출은 막히는 화면이 있어 쓰지 않는다.
  function nameGate() {
    const old = document.getElementById('veil');
    if (nickname()) { if (old) old.remove(); return; }
    if (old) return;
    const input = el('input', { class: 'name', type: 'text', maxlength: 10, placeholder: '한글·영문·숫자 2~10자', 'aria-label': '별명', autocomplete: 'off', enterkeyhint: 'done' });
    const message = el('p', { class: 'error', role: 'alert' });
    const button = el('button', { class: 'btn big-gold', type: 'button' }, '이 별명으로 시작');
    const step = H.nameStep();
    const press = () => {
      const result = step(input.value);
      if (result.done) {
        memoryName = H.setName(storage, result.done);
        return render();
      }
      message.className = result.ask ? 'ask' : 'error';
      message.textContent = result.ask ? `"${result.ask}"(으)로 정할까요? 나중에 바꿀 수 없어요.` : result.error;
      button.textContent = result.ask ? '네, 정할게요' : '이 별명으로 시작';
    };
    button.onclick = press;
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) press(); });
    input.addEventListener('input', () => { message.textContent = ''; button.textContent = '이 별명으로 시작'; });
    const card = el('div', { class: 'name-card' }, el('img', { src: MOA, alt: '' }), el('h2', {}, '반가워! 별명을 정해 줘'),
      el('p', {}, '챔피언십 순위에 이 별명으로 올라가요. 실명·학번·전화번호는 쓰지 마세요.'), input,
      el('p', { class: 'warn-box' }, '⚠️ 한 번 정하면 바꿀 수 없어요. 욕설·비속어는 쓸 수 없어요.'), message, button, libraryEscape());
    document.body.appendChild(el('div', { id: 'veil', role: 'dialog', 'aria-modal': 'true', 'aria-label': '별명 정하기' }, card));
  }

  // 첫 화면 오른쪽의 작은 순위판
  function miniBoard() {
    const medals = ['🥇', '🥈', '🥉', '4', '5'];
    const rows = el('ol', {});
    const note = el('p', {});
    const fill = (list) => {
      rows.textContent = '';
      medals.forEach((medal, i) => {
        const r = list[i];
        rows.appendChild(el('li', { class: r && r.name === nickname() ? 'me' : '' },
          el('i', {}, medal), el('b', {}, r ? r.name : '-'), el('small', {}, r ? r.score.toLocaleString('ko-KR') : '')));
      });
    };
    fill(C.loadBoard(storage));
    note.textContent = server.online ? '불러오는 중' : '이 기기 기록';
    if (server.online) {
      server.top().then((list) => {
        if (!list) { note.textContent = '이 기기 기록'; return; }
        fill(list);
        note.textContent = '전체 순위';
      });
    }
    return el('aside', { class: 'glass mini', 'aria-label': '종합 순위 1위부터 5위' }, el('h2', {}, '🏆 종합 TOP 5'), rows, note);
  }

  const bigButton = (cls, icon, title, sub, onclick) => el('button', { class: 'big-btn ' + cls, onclick },
    el('i', { 'aria-hidden': 'true' }, icon), el('span', {}, el('strong', {}, title), el('small', {}, sub)));
  const roundButton = (icon, label, hash) => el('button', { class: 'round-btn', onclick: () => go(hash) },
    el('span', { 'aria-hidden': 'true' }, icon), el('small', {}, label));

  // 풍경 그림 조각을 넣는다.
  const picture = (cls, svg) => {
    const box = el('div', { class: cls, 'aria-hidden': 'true' });
    box.innerHTML = svg;
    return box;
  };

  // 제목 위로 살살 내리는 눈
  function titleSnow() {
    const layer = el('div', { class: 'title-snow', 'aria-hidden': 'true' });
    for (let i = 0; i < 22; i++) {
      const flake = el('i', {}, i % 4 ? '•' : '❄');
      flake.style.left = (i * 41) % 100 + '%';
      flake.style.fontSize = 7 + (i % 5) * 2.4 + 'px';
      flake.style.animationDuration = 5 + (i % 6) * 0.9 + 's';
      flake.style.animationDelay = -(i * 0.73) + 's';
      layer.appendChild(flake);
    }
    return layer;
  }

  // 모아를 누르면 폴짝 뛰고 눈가루를 날리며 한마디 한다.
  const CHEERS = ['눈이 온다! 오늘도 같이 하자.', '차변은 왼쪽, 대변은 오른쪽!', '한 거래씩 풀면 눈사람이 자라.', '틀려도 괜찮아, 다시 만나면 돼.', '헤헤, 간지러워!'];
  let cheerIndex = 0;
  function poke(moa, speech) {
    speech.textContent = CHEERS[cheerIndex++ % CHEERS.length];
    moa.classList.remove('hop');
    void moa.offsetWidth;
    moa.classList.add('hop');
    audio.play('click');
    const box = moa.getBoundingClientRect();
    for (let i = 0; i < 14; i++) {
      const puff = el('i', { class: 'puff', 'aria-hidden': 'true' }, i % 3 ? '•' : '❄');
      puff.style.left = box.left + box.width / 2 + 'px';
      puff.style.top = box.top + box.height / 2 + 'px';
      puff.style.setProperty('--x', Math.cos((i / 14) * 6.28) * (46 + (i % 3) * 18) + 'px');
      puff.style.setProperty('--y', Math.sin((i / 14) * 6.28) * (46 + (i % 3) * 18) + 'px');
      document.body.appendChild(puff);
      setTimeout(() => puff.remove(), 900);
    }
  }

  function mapScreen() {
    const done = countDone(QUESTS);
    const gate = entry();
    const slope = sledEntry();
    const next = H.nextQuest(QUESTS, state);
    const left = H.dday(new Date());
    app.appendChild(el('div', { class: 'home-top' }, el('span', { class: 'chip glass' }, '🙂 ' + (nickname() || '별명 없음') + (PREVIEW ? ' · 선생님 시험' : '')),
      el('span', { class: 'right-tools' }, soundButton(), el('span', { class: 'chip glass' }, `⛄ ${done}/${QUESTS.length}`))));
    const moa = el('img', { src: MOA, alt: '겨울 차림의 모아. 누르면 인사해요', role: 'button', tabindex: 0 });
    const speech = el('p', { class: 'speech', role: 'status' }, done ? '다시 왔구나! 이어서 눈사람을 만들자.' : '거래를 풀고 눈사람을 같이 만들자!');
    moa.onclick = () => poke(moa, speech);
    moa.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(moa, speech); } };
    app.appendChild(picture('scene-back', window.MoaScenery.mountains()));
    app.appendChild(el('div', { class: 'home-hero' }, moa,
      el('h1', { class: 'logo' }, el('span', { class: 'l1' }, '모아의'), el('span', { class: 'l2' }, '겨울', el('br', {}), '퀘스트'), el('span', { class: 'l3' }, 'Championship')),
      miniBoard(), speech, titleSnow()));
    const track = el('span', {});
    track.style.width = Math.round((done / QUESTS.length) * 100) + '%';
    app.appendChild(el('div', { class: 'mission glass' },
      el('div', {}, el('span', {}, left ? '📅 기말고사까지 ' : '📅 기말고사 끝!', el('b', {}, left)), el('span', {}, `눈사람 부품 ${done}/${QUESTS.length}`)),
      el('div', { class: 'track' }, track)));
    app.appendChild(el('nav', { class: 'home-actions' },
      next ? bigButton('gold', '▶', '겨울 퀘스트 시작', done ? `이어서: ${next.title}` : next.title, () => go('q/' + next.id))
        : bigButton('gold', '⛄', '겨울 퀘스트 시작', '모두 완료! 다시 하고 싶은 곳 고르기', () => go('town')),
      bigButton('mint', slope.open ? '🛷' : '🔒', '눈썰매 분개길 챔피언십', slope.open ? '차변은 왼쪽, 대변은 오른쪽' : `퀘스트 ${slope.left}개를 더 마치면 열려요`, () => go('sled')),
      bigButton('lilac', gate.open ? '☃️' : '🔒', '눈싸움 챔피언십', gate.open ? '출전해서 1~3등에 도전!' : `퀘스트 ${gate.left}개를 더 마치면 열려요`, () => go('snowball')),
      el('div', { class: 'row3' }, roundButton('🗺️', '마을 지도', 'town'), roundButton('📒', '오답노트', 'letter'), roundButton('🏆', '1~20 순위', 'ranking'))));
    app.appendChild(picture('scene-village', window.MoaScenery.village()));
    app.appendChild(el('p', { class: 'footnote' }, '로그인 없이 써요. 기록은 이 기기에, 챔피언십은 별명과 점수만 서버에 저장돼요.',
      el('br', {}), el('button', { class: 'reset', onclick: resetAll }, '처음부터 다시 (별명·기록 초기화)')));
  }

  // 마을 지도: 눈 쌓인 마을 배경 위에 단원별 집을 얹고, 집을 누르면 그 단원 문제로 들어간다.
  const HOUSES = {
    current: 'images/house-red.webp', inventory: 'images/house-blue.webp', investment: 'images/house-yellow.webp',
    tangible: 'images/house-green.webp', intangible: 'images/house-purple.webp', liability: 'images/house-pink.webp',
    capital: 'images/house-mint.webp',
  };
  // [단원, 집 x(%), 집이 놓이는 땅 y(%), 집 너비(%)]
  const VILLAGE = [
    ['current', 20, 71, 26], ['inventory', 79, 63, 25],
    ['investment', 16, 55, 26], ['tangible', 77, 44, 25],
    ['intangible', 18, 40, 26], ['liability', 78, 30, 25],
    ['capital', 26, 15, 26],
  ];
  // 살아 있는 모아가 서는 자리 [x(%), y(%), 너비(%)]. 집 이름표를 가리키지 않게 집 앞 길가에 둔다.
  const MOA_SPOTS = {
    current: [35, 73, 13], inventory: [62.5, 66.5, 13], investment: [33, 58.5, 13],
    tangible: [60.5, 47.5, 13], intangible: [36, 44.5, 13], liability: [61.5, 33.5, 13], capital: [43, 18.5, 13],
  };
  // 마을을 모두 마쳤을 때는 광장 대신 트리 앞에 선다.
  const TREE_SPOT = [52, 28, 13];
  const zoneTarget = (zone) => (zonePaths(zone).length > 1 ? 'zone/' + zone : 'path/' + zonePaths(zone)[0].id);
  // 지금 모아가 서 있어야 할 집을 진행도로 고른다.
  // 손을 댄 집(부분 완료)이 있으면 그 집, 없으면 아직 못 마친 첫 집, 모두 마쳤으면 트리(null).
  function currentStop(here) {
    const rows = VILLAGE.map(([zone, x, y, w]) => {
      const quests = zoneQuests(zone);
      return { zone, x, y, w, n: countDone(quests), total: quests.length };
    });
    const partial = rows.filter((r) => r.n > 0 && r.n < r.total);
    return partial.find((r) => r.zone === here) ||
      partial.slice().sort((a, b) => b.n / b.total - a.n / a.total)[0] ||
      rows.filter((r) => r.n === 0)[0] || null;
  }

  function townScreen() {
    const left = H.dday(new Date());
    app.appendChild(bar('map', '🗺️ 마을 지도'));
    app.appendChild(el('p', { class: 'vmap-tip' }, '집을 누르면 그 단원 문제를 풀러 들어가요. ⛄ 는 다 마친 집!'));
    const map = el('div', { class: 'vmap' });
    map.appendChild(el('img', { class: 'vmap-bg', src: 'images/village-map.webp', alt: '', decoding: 'async' }));
    const next = H.nextQuest(QUESTS, state);
    const here = next ? pathOf(next.id).zone : null;
    VILLAGE.forEach(([zone, x, y, w]) => {
      const info = ZONES.find((z) => z[0] === zone);
      const quests = zoneQuests(zone);
      const n = countDone(quests);
      const done = n === quests.length;
      const cls = 'house' + (done ? ' done' : '') + (zone === here && !done ? ' next' : '');
      map.appendChild(el('button', {
        class: cls, style: `left:${x}%;top:${y}%;--w:${w}%`,
        'aria-label': `${info[2]} ${n}/${quests.length}${done ? ' 완료' : ''}. 눌러서 들어가기`,
        onclick: () => go(zoneTarget(zone)),
      },
        el('img', { src: HOUSES[zone], alt: '', decoding: 'async' }),
        el('span', { class: 'sign' }, el('b', {}, (done ? '⛄ ' : '') + info[2]), el('small', {}, `${n}/${quests.length}`))));
    });
    // 마을 입구 광장에는 모아 조각상이 서 있고, 살아 있는 모아는 지금 풀고 있는 집 앞으로 간다.
    const basics = zoneQuests('first');
    const bn = countDone(basics);
    map.appendChild(el('button', {
      class: 'moa-spot statue' + (bn === basics.length ? ' done' : ''), style: 'left:54%;top:80.5%;--w:16%',
      'aria-label': `마을 입구의 모아 조각상. 모아의 첫걸음 ${bn}/${basics.length}. 눌러서 들어가기`,
      onclick: () => go(zoneTarget('first')),
    },
      el('img', { src: STATUE, alt: '', decoding: 'async' }),
      el('span', { class: 'sign start-sign' }, el('b', {}, (bn === basics.length ? '⛄ ' : '') + '모아의 첫걸음'), el('small', {}, `${bn}/${basics.length}`))));
    const stop = currentStop(here);
    const spot = (stop && MOA_SPOTS[stop.zone]) || TREE_SPOT;
    const stopName = stop ? ZONES.find((z) => z[0] === stop.zone)[2] : '트리';
    map.appendChild(el('div', {
      class: 'moa-spot walking', style: `left:${spot[0]}%;top:${spot[1]}%;--w:${spot[2]}%`,
    }, el('img', { src: MOA, decoding: 'async', alt: `겨울 차림의 모아가 ${stopName} 집 앞에서 기다려요` })));
    // 마을 지도 위로도 눈이 내리게 한다. 누르는 것은 막지 않는다(pointer-events:none).
    const snow = el('div', { class: 'vmap-snow', 'aria-hidden': 'true' });
    for (let i = 0; i < 46; i++) {
      const flake = el('i', {}, i % 4 ? '•' : '❄');
      flake.style.left = (i * 37 + 5) % 100 + '%';
      flake.style.fontSize = 7 + (i % 6) * 2.4 + 'px';
      flake.style.animationDuration = 7 + (i % 7) * 1.3 + 's';
      flake.style.animationDelay = -(i * 0.83) + 's';
      flake.style.setProperty('--dx', ((i % 5) - 2) * 8 + 'px');
      snow.appendChild(flake);
    }
    map.appendChild(snow);
    app.appendChild(map);
    const all = countDone(QUESTS);
    const track = el('span', {});
    track.style.width = Math.round((all / QUESTS.length) * 100) + '%';
    app.appendChild(el('div', { class: 'map-goal' },
      el('div', {}, el('span', {}, `⛄ 눈사람 부품 ${all}/${QUESTS.length}`), el('span', {}, left ? '📅 ' + left : '📅 기말고사 끝!')),
      el('div', { class: 'track' }, track)));
  }

  function rankingScreen() {
    app.appendChild(bar('map', '🏆 1~20 순위'));
    app.appendChild(el('div', { class: 'list' }, boardView(20), el('p', { class: 'tip' }, `내 별명: ${nickname() || '-'}`)));
  }

  function zoneScreen(zone) {
    const info = ZONES.find((z) => z[0] === zone);
    if (!info) return townScreen();
    app.appendChild(bar('town', `${info[1]} ${info[2]}`));
    app.appendChild(hero('길을 골라 볼까?'));
    const list = el('div', { class: 'list' });
    zonePaths(zone).forEach((p) => list.appendChild(place(p.icon, p.title, `${countDone(p.quests)}/${p.quests.length} 퀘스트`, () => go('path/' + p.id), 'orange')));
    app.appendChild(list);
  }

  function pathScreen(id) {
    const path = PATHS.find((p) => p.id === id);
    if (!path) return mapScreen();
    const again = path.quests.filter((q) => state.done[q.id] && state.done[q.id].again);
    app.appendChild(bar(zonePaths(path.zone).length > 1 ? 'zone/' + path.zone : 'town', `${path.icon} ${path.title}`));
    app.appendChild(hero(again.length ? `다시 만날 거래가 ${again.length}개 있어. 한 번 더 해 보자!` : '천천히 하나씩. 틀려도 괜찮아!'));
    const list = el('div', { class: 'list' });
    path.quests.forEach((q) => {
      const d = state.done[q.id];
      const sub = !d ? '아직 안 해 봤어요' : d.again ? '🔁 다시 만날 거래' : d.star ? '⭐ 눈꽃 별 받음' : '⛄ 해냈어요';
      list.appendChild(place(q.icon, q.title, sub, () => go('q/' + q.id)));
    });
    app.appendChild(list);
  }

  function snowman() {
    const wrap = el('div', {});
    wrap.innerHTML = '<svg width="124" height="140" viewBox="0 0 130 150" role="img" aria-label="눈사람"><ellipse cx="65" cy="143" rx="55" ry="7" fill="#b9d6ee"/>' +
      '<g class="part"><circle cx="65" cy="108" r="36" fill="#fff" stroke="#b9d6ee" stroke-width="3"/></g>' +
      '<g class="part"><circle cx="65" cy="60" r="25" fill="#fff" stroke="#b9d6ee" stroke-width="3"/><circle cx="56" cy="55" r="3.5" fill="#333"/><circle cx="74" cy="55" r="3.5" fill="#333"/></g>' +
      '<g class="part"><path d="M65 61l24 6-24 5z" fill="#f58b2e"/><path d="M43 80q22 12 44 0v10q-22 12-44 0z" fill="#e8504f"/></g>' +
      '<g class="part"><rect x="48" y="14" width="34" height="26" rx="4" fill="#39406b"/><rect x="38" y="36" width="54" height="7" rx="3" fill="#39406b"/><rect x="48" y="30" width="34" height="6" fill="#ffcf4a"/></g></svg>';
    return wrap;
  }

  const journalTable = (journal) => {
    const rows = Math.max(journal.debit.length, journal.credit.length);
    const table = el('table', {}, el('tr', {}, el('th', { colspan: 2 }, '차변'), el('th', { colspan: 2 }, '대변')));
    for (let i = 0; i < rows; i++) {
      const d = journal.debit[i], c = journal.credit[i];
      table.appendChild(el('tr', {}, el('td', {}, d ? d[0] : ''), el('td', {}, d ? won(d[1]) : ''), el('td', {}, c ? c[0] : ''), el('td', {}, c ? won(c[1]) : '')));
    }
    return table;
  };

  // 바구니(sort) 문제 3단계에서 2단계에 담은 항목과 금액을 다시 보여 준다.
  // 바구니별 합계는 보여 주지 않고, 더하기·빼기·합계 제외 부호만 붙인다.
  function sortBoard(v) {
    const board = el('div', { class: 'sort-board', role: 'group', 'aria-label': '바구니에 담은 항목과 금액' });
    v.buckets.forEach((name, bucket) => {
      const items = v.cards.filter((c) => c.bucket === bucket);
      if (!items.length) return;
      const sign = v.signs ? v.signs[bucket] : (bucket === 0 ? 1 : 0);
      const head = el('div', { class: 'sb-head' + (sign ? '' : ' off') }, el('b', { class: 'sb-bucket' }, name));
      if (sign) head.appendChild(el('span', { class: 'sb-sign' }, sign > 0 ? '+' : '−'));
      else if (String(name).indexOf('제외') < 0) head.appendChild(el('span', { class: 'sb-sign' }, '합계 제외'));
      const rows = el('ul', { class: 'sb-items' });
      items.forEach((c) => rows.appendChild(el('li', {},
        el('span', {}, c.label), el('b', {}, c.value ? won(c.value) : ''))));
      board.appendChild(el('div', { class: 'sb-group' + (sign ? '' : ' off') }, head, rows));
    });
    return board;
  }

  // 한 거래를 푸는 화면. 퀘스트와 오답 다시 풀기가 같은 흐름을 쓴다.
  // onWrong(info): 한 칸을 틀릴 때마다 부른다. onFinish(result, ui): 마지막 칸을 지나면 부른다.
  function practice(o) {
    const quest = o.quest;
    const v = o.version;
    const steps = o.steps;
    let step = 0, misses = 0, missed = false, revealed = false;

    const dots = el('div', { class: 'dots' });
    const man = snowman();
    const say = el('p', { class: 'bubble', role: 'status' });
    const panel = el('div', { class: 'panel' });
    app.appendChild(bar(o.back, o.barTitle || quest.title, dots));
    if (o.caption) app.appendChild(el('p', { class: 'fix-caption' }, o.caption));
    app.appendChild(el('div', { class: 'stage' }, el('img', { src: MOA, alt: '모아' }), man));
    app.appendChild(el('div', { class: 'story' }, el('div', { class: 'pics' }, v.pics), v.story));
    app.appendChild(el('div', { class: 'say' }, say));
    app.appendChild(panel);

    const clear = () => { panel.textContent = ''; };
    const next = (label, fn) => panel.appendChild(el('button', { class: 'btn orange', onclick: fn }, label));
    const wrongInfo = (name, info) => Object.assign({ step: name || steps[step] }, info || {});

    // 한 칸을 마치면 눈사람 부품이 붙고, 까닭을 읽은 뒤 넘어간다.
    function complete(why, shown) {
      step++;
      const parts = man.querySelectorAll('.part');
      for (let i = 0; i < Math.round((step / steps.length) * parts.length); i++) parts[i].classList.add('on');
      say.textContent = (shown ? '괜찮아, 이렇게 하는 거야. ' : '맞았어! ') + why;
      if (!shown) cheer(o.smallCheer !== true);
      clear();
      next(step < steps.length ? '다음 칸 ▶' : '눈사람 보기 ⛄', draw);
    }

    // 처음 틀리면 힌트, 두 번째는 정답을 보여 준다. 틀릴 때마다 오답노트에 남긴다.
    function miss(hint, reveal, info) {
      missed = true;
      misses++;
      if (o.onWrong) o.onWrong(wrongInfo(null, info));
      audio.play('wrong');
      panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake');
      if (misses < 2) { say.textContent = '💡 ' + hint; return; }
      revealed = true;
      reveal();
    }

    const heading = (text) => panel.appendChild(el('div', { class: 'q' }, `${step + 1}. ${text}`));
    const choose = (name, options, label, part, cls) => {
      const row = el('div', { class: cls === 'ox' ? 'cols' : 'stack' });
      options.forEach((pick) => row.appendChild(el('button', {
        class: 'btn' + (cls === 'ox' ? ' ox' : ''),
        onclick: () => (pick === part.answer ? complete(part.why, false)
          : miss(part.hint, () => complete(`정답은 "${label(part.answer)}". ${part.why}`, true), wrongInfo(name, { chosen: pick, part }))),
      }, label(pick))));
      panel.appendChild(row);
    };
    const oxStep = (name, part) => {
      heading(part.q);
      choose(name, [true, false], (b) => (b ? 'O' : 'X'), part, 'ox');
    };

    const views = {
      ox: () => oxStep('ox', v.ox),
      stmt: () => oxStep('stmt', v.statements[step]),
      pick() {
        heading(v.pick.q);
        choose('pick', L.shuffle(v.pick.options, Math.random), String, v.pick);
      },
      amount() {
        heading(v.amount.q);
        // 카드로 담은 문제는 무엇을 더해야 하는지 화면에서 바로 볼 수 있게 한다.
        if (v.cards && v.buckets) panel.appendChild(sortBoard(v));
        choose('amount', v.amount.options, won, v.amount);
      },
      place() {
        const cards = L.shuffle(L.journalSides(v.journal), Math.random);
        const placed = new Set();
        let picked = null;
        const redraw = () => {
          clear();
          heading('카드를 누르고 자리를 눌러 봐');
          const tray = el('div', { class: 'cards' });
          cards.filter((c) => !placed.has(c.name)).forEach((c) => tray.appendChild(
            el('button', { class: 'card' + (picked === c ? ' sel' : ''), onclick: () => { picked = c; redraw(); } }, c.name)));
          panel.appendChild(tray);
          const row = el('div', { class: 'cols' });
          ['차변 (왼쪽)', '대변 (오른쪽)'].forEach((name, side) => {
            const slot = el('button', { class: 'slot' + (side ? ' right' : ''), onclick: () => drop(side) }, name);
            cards.filter((c) => placed.has(c.name) && c.side === side).forEach((c) => slot.appendChild(el('span', { class: 'card' }, c.name)));
            row.appendChild(slot);
          });
          panel.appendChild(row);
        };
        const drop = (side) => {
          if (!picked) { say.textContent = '먼저 위의 카드를 하나 눌러 줘.'; return; }
          if (picked.side !== side) {
            const wrong = picked;
            picked = null;
            redraw();
            miss(v.place.hint, () => complete(v.place.why, true), wrongInfo('place', { card: wrong }));
            return;
          }
          placed.add(picked.name);
          picked = null;
          if (placed.size === cards.length) complete(v.place.why, false); else { cheer(false); redraw(); }
        };
        redraw();
      },
      sort() {
        const cards = L.shuffle(v.cards, Math.random);
        let index = 0;
        const redraw = () => {
          clear();
          misses = 0;
          heading(`카드를 바구니에 (${index + 1}/${cards.length})`);
          const c = cards[index];
          panel.appendChild(el('div', { class: 'big' }, c.value ? `${c.label} ${won(c.value)}` : c.label));
          const row = el('div', { class: v.buckets.length > 2 ? 'stack' : 'cols' });
          v.buckets.forEach((name, bucket) => row.appendChild(el('button', {
            class: 'btn',
            onclick: () => (bucket === c.bucket ? (index < cards.length - 1 && cheer(false), move('맞았어! ' + c.why))
              : miss(c.why, () => move(`괜찮아. "${v.buckets[c.bucket]}"야. ${c.why}`), wrongInfo('sort', { card: c }))),
          }, name)));
          panel.appendChild(row);
        };
        const move = (message) => {
          index++;
          if (index === cards.length) return complete('바구니 정리 끝!', false);
          say.textContent = message;
          redraw();
        };
        redraw();
      },
    };

    function finished() {
      if (o.onFinish) return o.onFinish({ missed, revealed }, { say, panel, next, clear, man });
    }

    function draw() {
      clear();
      misses = 0;
      dots.textContent = '';
      steps.forEach((_, i) => dots.appendChild(el('span', { class: 'dot' + (i <= step ? ' on' : '') })));
      if (step >= steps.length) return finished();
      say.textContent = '천천히 해 보자.';
      const name = steps[step];
      (views[name] || views.ox)();
    }
    draw();
  }

  // 틀린 칸 하나를 오답노트에 담는다. 그 칸과 이어진 계정과목·개념도 함께 센다.
  function noteWrong(id, quest, version, path, info) {
    const index = quest.versions.indexOf(version);
    state = L.recordWrong(state, id, L.tagsFor(quest, version, info && info.step, info, path.title), Date.now(), index);
    warn.hidden = L.save(storage, state);
  }

  function questScreen(id) {
    const path = pathOf(id);
    if (!path) return mapScreen();
    const quest = path.quests.find((q) => q.id === id);
    const v = quest.versions[L.versionOf(state, id, quest.versions.length)];
    practice({
      quest, version: v, steps: L.stepsOf(quest, v), back: 'path/' + path.id,
      onWrong: (info) => noteWrong(id, quest, v, path, info),
      onFinish: (result, ui) => {
        record(id, result);
        ui.say.textContent = result.revealed ? '끝까지 해냈어! 이 거래는 나중에 다시 만나자.' : result.missed ? '눈사람 완성! 잘했어.' : '⭐ 한 번에 해냈어! 눈꽃 별이야.';
        if (v.journal) ui.panel.appendChild(journalTable(v.journal));
        else if (v.cards && v.buckets && v.amount) { ui.panel.appendChild(sortBoard(v)); ui.panel.appendChild(el('div', { class: 'big' }, won(v.amount.answer))); }
        else if (v.amount) ui.panel.appendChild(el('div', { class: 'big' }, won(v.amount.answer)));
        ui.panel.appendChild(el('p', { class: 'tip' }, '📌 ' + quest.tip));
        if (result.missed) ui.panel.appendChild(el('p', { class: 'tip wrong-saved' }, '📒 틀린 칸은 오답노트에 담아 뒀어. 나중에 다시 풀어 보자.'));
        const open = path.quests.find((q) => !state.done[q.id]);
        if (open) ui.next(`다음 거래: ${open.title} ▶`, () => go('q/' + open.id));
        else ui.next('눈썰매 타러 가기 🛷', () => go('sled'));
        ui.panel.appendChild(el('button', { class: 'btn', onclick: () => go('path/' + path.id) }, '길 목록으로'));
      },
    });
  }

  // 🔁 틀린 문제만 다시 풀기: 오답노트의 문제를 같은 화면으로 하나씩 다시 푼다.
  // 한 번에 맞히면 '복습 완료', 또 틀리면 오답노트에 그대로 남는다.
  function fixScreen(arg) {
    const pickable = (id) => !!pathOf(id) && !!(state.wrong && state.wrong[id]);
    const asked = String(arg || '').split(',').filter(pickable);
    if (arg && !asked.length) return letterScreen();
    let queue = asked.length ? asked : L.reviewQueue(state).filter(pickable);
    let index = 0, fixed = 0;

    if (!queue.length) {
      app.appendChild(bar('letter', '🔁 틀린 문제 다시 풀기'));
      app.appendChild(hero('아직 다시 풀 문제가 없어!'));
      app.appendChild(el('div', { class: 'list' },
        el('div', { class: 'note-card' }, el('b', {}, '📒 오답노트가 비어 있어요'), el('p', {}, '퀘스트를 풀다 틀린 문제가 생기면 여기에 모여요.')),
        el('button', { class: 'btn orange', onclick: () => go('letter') }, '📒 오답노트로')));
      return;
    }

    function summary() {
      app.textContent = '';
      const left = L.wrongList(state).filter((w) => !w.ok).length;
      app.appendChild(bar('letter', '🔁 복습 결과'));
      app.appendChild(hero(fixed === queue.length ? '전부 한 번에 맞혔어! 최고야!' : fixed ? `${fixed}문제를 한 번에 맞혔어!` : '끝까지 풀었어. 한 번 더 보면 좋아!'));
      app.appendChild(el('div', { class: 'list' },
        el('div', { class: 'note-card' }, el('b', {}, '이번 복습'), el('p', {}, `${queue.length}문제 중 ${fixed}문제를 한 번에 맞혔어요.`),
          el('p', { class: 'tip' }, left ? `아직 복습할 문제가 ${left}개 남았어요.` : '틀린 문제를 모두 복습했어요! 오답은 기록에 그대로 남아 있어요.')),
        el('button', { class: 'btn orange', onclick: () => go('letter') }, '📒 오답노트로'),
        left ? el('button', { class: 'btn', onclick: () => restart() }, `아직 복습 안 된 ${left}문제 다시 풀기 🔁`) : null));
      window.scrollTo(0, 0);
    }

    function restart() {
      queue = L.reviewQueue(state).filter(pickable);
      index = 0;
      fixed = 0;
      paint();
    }

    function paint() {
      app.textContent = '';
      if (index >= queue.length) return summary();
      const id = queue[index];
      const path = pathOf(id);
      const quest = path.quests.find((q) => q.id === id);
      const v = quest.versions[L.versionFor(state, id, quest.versions.length)] || quest.versions[0];
      practice({
        quest, version: v, steps: L.stepsOf(quest, v), back: 'letter', smallCheer: true,
        barTitle: `🔁 ${index + 1}/${queue.length}`, caption: `${quest.icon} ${quest.title}`,
        onWrong: (info) => noteWrong(id, quest, v, path, info),
        onFinish: (result, ui) => {
          const clean = !result.missed;
          if (clean) fixed++;
          state = L.review(state, id, clean);
          warn.hidden = L.save(storage, state);
          ui.say.textContent = clean ? '✅ 복습 완료! 이제 시험 때 맞힐 수 있어.' : '한 번 더 보면 좋아. 오답노트에 다시 담아 뒀어.';
          ui.panel.appendChild(answerCard(quest, v));
          index++;
          const last = index >= queue.length;
          ui.panel.appendChild(el('button', {
            class: 'btn orange',
            onclick: () => (last ? summary() : paint()),
          }, last ? `복습 결과 보기 (${fixed}/${queue.length}문제 완벽 복습) ✅` : `다음 문제 (${index + 1}/${queue.length}) ▶`));
        },
      });
      window.scrollTo(0, 0);
    }
    paint();
  }

  // 눈썰매 기록: 눈썰매가 열린 학생(퀘스트 절반 이상)이 종합 순위에 올린다.
  // 이번 랩타임을 이 기기의 기록에 넣고 보여 준다.
  function lapCard(lap, points) {
    const before = window.MoaRide.loadLaps(storage);
    const mine = { time: lap, points, at: Date.now() };
    const laps = window.MoaRide.addLap(before, mine);
    if (!PREVIEW) window.MoaRide.saveLaps(storage, laps);
    const best = !before.length || lap < before[0].time;
    return el('div', { class: 'note-card' },
      el('b', {}, `⏱ 이번 기록 ${lap.toFixed(1)}초${best ? ' 🎉 새 기록!' : `  (최고 ${before[0].time.toFixed(1)}초)`}`),
      el('p', {}, `시간 점수 +${window.MoaRide.timeBonus(lap).toLocaleString('ko-KR')}점 · 빠를수록 높아요`),
      el('ol', { class: 'laps' }, ...laps.map((l) => el('li', { class: l.at === mine.at ? 'me' : '' },
        el('span', {}, `${l.time.toFixed(1)}초`), el('span', {}, `${l.points.toLocaleString('ko-KR')}점`)))));
  }

  function sledResult(points) {
    const note = el('p', { class: 'tip', role: 'status' }, `눈썰매 점수 ${points.toLocaleString('ko-KR')}점`);
    const box = el('div', { class: 'stack' }, note);
    const button = el('button', { class: 'btn' }, '🏆 순위판에 올리기');
    button.onclick = async () => {
      const name = nickname();
      if (!name) return nameGate();
      button.disabled = true;
      if (PREVIEW) { note.textContent = '미리보기 점수는 저장하지 않아요.'; return; }
      C.saveBoard(storage, C.addScore(C.loadBoard(storage), { name, game: 'sled', score: points, at: Date.now() }));
      if (!server.online) { note.textContent = '이 기기 순위판에 올렸어.'; return; }
      note.textContent = '순위를 보내는 중…';
      const ok = await server.submit(name, points, 'sled');
      note.textContent = ok ? '순위판에 올렸어!' : '연결이 안 됐어. 와이파이를 확인하고 한 번 더 눌러 줘.';
      button.disabled = ok;
    };
    box.appendChild(button);
    return box;
  }

  function sledScreen() {
    const gate = sledEntry();
    if (!gate.open) {
      audio.music('home');
      app.appendChild(bar('map', '🛷 눈썰매'));
      app.appendChild(hero(`퀘스트를 절반 이상 마치면 눈썰매 챔피언십이 열려. ${gate.left}개 남았어!`));
      app.appendChild(el('div', { class: 'list' }, el('button', { class: 'btn orange', onclick: () => go('map') }, '퀘스트 하러 가기')));
      return;
    }
    // 눈썰매에서는 캐럴만 들리도록 배경음을 잠시 끈다.
    audio.music(false);
    const score = el('b', {}, '❄ 0 · 🪙 0');
    const story = el('span', {});
    const target = el('span', { class: 'target' });
    const canvas = el('canvas', { class: 'sled', width: 400, height: 520, 'aria-label': '눈썰매 분개길' });
    const arrow = (side, label, text) => el('button', { class: 'arrow ' + (side ? 'right' : 'left'), 'aria-label': label, onclick: () => sled.steer(side) }, text);
    const controls = [arrow(0, '차변 길로', '◀'), arrow(1, '대변 길로', '▶')];
    const after = el('div', { class: 'list' });
    const timers = [];
    let points = 0;
    app.appendChild(bar('map', '🛷 눈썰매', score));
    app.appendChild(el('div', { class: 'story compact' }, story, el('br', {}), target));
    app.appendChild(el('div', { class: 'ride' }, canvas, ...controls));
    app.appendChild(after);

    const ride = window.MoaSled.start({
      canvas,
      cards: L.sledCards(QUESTS, state, Math.random),
      onScore: (n, coins, total) => { points = total; score.textContent = `❄ ${n} · 🪙 ${coins}`; },
      onPace: (speed) => audio.pace(speed),
      onEvent: (name, run) => {
        if (name === 'right') { audio.say('start'); window.MoaConfetti.burst(false); }
        if (name === 'wrong') audio.play('boing');
        if (name === 'turn') audio.play('skid');
        if (name !== 'goal') return;
        audio.ride(false);
        audio.say('goal');
        // 꽃가루를 세 번 터뜨린다.
        [0, 800, 1600].forEach((wait) => timers.push(setTimeout(() => window.MoaConfetti.burst(true), wait)));
        audio.play('party');
        story.textContent = '결승선 통과!';
        target.textContent = '🏆 모아 신났어!';
        after.appendChild(lapCard(run.lap, points));
        after.appendChild(sledResult(points));
        after.appendChild(el('button', { class: 'btn orange', onclick: render }, '한 번 더 타기'));
      },
      onCard: (card) => {
        story.textContent = card ? card.story : '모두 맞혔어! 결승선이 보여!';
        target.textContent = card ? card.name : '🏁 GOAL';
        if (!card) controls.forEach((c) => { c.hidden = true; });
      },
    });
    audio.ride(true);
    sled = { steer: ride.steer, stop() { ride.stop(); audio.ride(false); timers.forEach(clearTimeout); } };
  }

  // 눈싸움 챔피언십: 학습을 모두 마친 학생만. 레벨 1부터 겨루고, 한 번만 문제를 풀고 부활한다.
  const C = window.MoaChamp;
  // 교사 미리보기 파일이나 ?teacher 주소: 눈싸움이 바로 열리고 점수는 저장하지 않는다.
  const PREVIEW = window.MOA_PREVIEW === true || H.isTeacher(location.search);
  let fightQueue = [];
  const entry = () => (PREVIEW ? { open: true, left: C.unlock(QUESTS, state).left } : C.unlock(QUESTS, state));
  const sledEntry = () => (PREVIEW ? { open: true, left: C.sledGate(QUESTS, state).left } : C.sledGate(QUESTS, state));

  const server = window.MoaServer.createBoard(window.MOA_SERVER, window.fetch ? window.fetch.bind(window) : null);

  function boardView(count = 5) {
    const medals = Array.from({ length: count }, (_, i) => ['🥇', '🥈', '🥉'][i] || String(i + 1));
    const rows = el('ol', { class: 'board' });
    const note = el('small', {});
    const fill = (list) => {
      rows.textContent = '';
      for (let i = 0; i < count; i++) {
        const r = list[i];
        rows.appendChild(el('li', { class: 'rank' + (i < 3 ? ' top' + (i + 1) : '') },
          el('span', {}, medals[i]), el('b', {}, r ? r.name : '비어 있어요'), el('span', {}, r ? r.score.toLocaleString('ko-KR') + '점' : '-')));
      }
    };
    fill(C.loadBoard(storage));
    note.textContent = server.online ? '전체 순위를 불러오는 중…' : '지금은 이 기기에서 낸 기록이에요.';
    if (server.online) {
      server.top().then((list) => {
        if (!list) { note.textContent = '연결이 안 돼서 이 기기 기록을 보여 줘요.'; return; }
        fill(list);
        note.textContent = '모든 학생의 순위예요.';
      });
    }
    return el('div', { class: 'dashboard' }, el('h2', {}, '🏆 챔피언십 종합 순위'), el('small', {}, '눈썰매 최고점 + 눈싸움 최고점'), rows, note);
  }

  const audio = window.MoaSoundKit.createSound(window.AudioContext || window.webkitAudioContext || null, storage, {
    files: { start: START_VOICE, done: DONE_VOICE, goal: GOAL_VOICE },
    Clip: window.Audio, speech: window.speechSynthesis, Utterance: window.SpeechSynthesisUtterance,
  });

  function snowballScreen() {
    const gate = entry();
    if (!gate.open) {
      app.appendChild(bar('map', '☃️ 눈싸움'));
      app.appendChild(hero(`퀘스트를 모두 마치면 챔피언십에 나갈 수 있어. ${gate.left}개 남았어!`));
      app.appendChild(el('div', { class: 'list' }, el('button', { class: 'btn orange', onclick: () => go('map') }, '퀘스트 하러 가기')));
      return;
    }
    const title = el('b', {}, '');
    let canvas = el('canvas', { class: 'battle', width: 400, height: 560, 'aria-label': '눈싸움터. 우리 편을 끌어 움직이고, 누르고 있다가 놓으면 던져요.' });
    const say = el('p', { class: 'bubble small-text', role: 'status' });
    const panel = el('div', { class: 'panel' });
    app.appendChild(bar('map', '☃️ 눈싸움', title));
    app.appendChild(canvas);
    app.appendChild(el('div', { class: 'say' }, say));
    app.appendChild(panel);
    let level = 1, score = 0, revived = false;

    const showTitle = () => { title.textContent = `Lv.${level} · ${score}점`; };

    function lobby() {
      canvas.hidden = true;
      title.textContent = '';
      say.textContent = PREVIEW && gate.left ? '선생님 시험 모드라서 바로 열려 있어요. 점수는 저장하지 않아요.' : '모든 퀘스트 완료! 챔피언에 도전해 봐.';
      panel.textContent = '';
      panel.appendChild(boardView());
      panel.appendChild(el('p', { class: 'tip' }, '빨간 모아 팀을 끌어서 피하고, 꾹 눌렀다 놓으면 왼쪽 위 파란 팀에게 던져요. 가운데 눈사람을 세 번 맞히면 분개완료! 모두 쓰러지면 문제를 풀고 딱 한 번 부활해요.'));
      panel.appendChild(el('button', { class: 'btn orange', onclick: () => { audio.unlock(); audio.prime(); level = 1; score = 0; revived = false; begin(0); } }, '출전하기 ⛄'));
    }

    function begin(bonus) {
      if (sled) sled.stop();
      panel.textContent = '';
      const fresh = canvas.cloneNode();
      fresh.hidden = false;
      canvas.replaceWith(fresh);
      canvas = fresh;
      showTitle();
      say.textContent = bonus ? '정답 상! 하트가 하나씩 늘었어 ❤' : '우리 편을 끌어 움직이고, 꾹 눌렀다 놓으면 던져!';
      sled = window.MoaCraft.start({
        canvas, level, bonus,
        onEvent: (name) => {
          audio.play(name === 'snowman-hit' ? 'hit' : name === 'snowman-down' ? 'down' : name);
          if (name === 'aim-snowman') audio.say('start');
          if (name === 'snowman-down') { audio.say('done'); say.textContent = '분개완료~ 눈사람 보너스 100점!'; }
          const gain = C.points(name, level);
          if (gain) { score += gain; showTitle(); }
          if (name === 'down') say.textContent = '파란 모아 하나를 쓰러뜨렸어!';
          if (name === 'hurt') say.textContent = '앗, 맞았어! 끌어서 피해 봐.';
        },
        onEnd: (battle) => {
          sled.stop();
          if (battle.status === 'won') return quiz(true);
          if (!revived) { revived = true; return quiz(false); }
          finish();
        },
      });
      const running = sled;
      sled = { stop() { running.stop(); } };
    }

    // 레벨 사이 문제 두 개. 처음에 맞히면 점수, 둘 다 맞히면 하트 보너스.
    function quiz(won) {
      canvas.hidden = true;
      if (won) level++;
      let asked = 0;
      let clean = true;
      const ask = () => {
        if (!fightQueue.length) fightQueue = L.quizItems(QUESTS, state, Math.random);
        const item = fightQueue.shift();
        let misses = 0;
        panel.textContent = '';
        say.textContent = won ? '레벨 성공! 문제를 풀고 다음 레벨로 가자.' : '모두 눈에 파묻혔어. 문제를 풀면 한 번 부활할 수 있어!';
        panel.appendChild(el('div', { class: 'story compact' }, item.story));
        panel.appendChild(el('div', { class: 'q' }, `문제 ${asked + 1}/2. ${item.q}`));
        const choices = el('div', { class: 'stack' });
        const done = (text) => {
          asked++;
          say.textContent = text;
          showTitle();
          choices.querySelectorAll('button').forEach((x) => { x.disabled = true; });
          panel.appendChild(el('button', {
            class: 'btn orange',
            onclick: () => {
              if (asked < 2) return ask();
              begin(clean ? 1 : 0);
              window.scrollTo(0, 0);
            },
          }, asked < 2 ? '다음 문제 ▶' : won ? `레벨 ${level} 시작 ⛄` : '부활! 다시 도전 ⛄'));
        };
        item.options.forEach((option) => choices.appendChild(el('button', {
          class: 'btn',
          onclick: () => {
            if (option === item.answer) {
              if (!misses) score += C.points('quiz', level);
              cheer(true);
              return done('맞았어! ' + item.why);
            }
            misses++;
            clean = false;
            audio.play('wrong');
            // 눈싸움 문제에서 틀린 것도 오답노트에 담는다.
            const quizPath = pathOf(item.id);
            const quizQuest = quizPath && quizPath.quests.find((q) => q.id === item.id);
            if (quizQuest) noteWrong(item.id, quizQuest, quizQuest.versions[0], quizPath, { step: item.step, chosen: option });
            if (misses < 2 && item.options.length > 2) { say.textContent = '💡 ' + item.hint; return; }
            done(`괜찮아. 정답은 "${item.answer}". ${item.why}`);
          },
        }, option)));
        panel.appendChild(choices);
        window.scrollTo(0, 0);
      };
      ask();
    }

    function finish() {
      canvas.hidden = true;
      panel.textContent = '';
      say.textContent = `수고했어! ${score.toLocaleString('ko-KR')}점이야.`;
      let sending = false;
      const done = (message) => { lobby(); if (message) say.textContent = message; };
      const send = async () => {
        if (sending) return;
        const name = nickname();
        if (!name) return nameGate();
        if (PREVIEW) return done('미리보기 점수는 저장하지 않아요.');
        C.saveBoard(storage, C.addScore(C.loadBoard(storage), { name, game: 'snow', score, at: Date.now() }));
        if (!server.online) return done('이 기기 순위판에 올렸어.');
        sending = true;
        say.textContent = '순위를 보내는 중…';
        const ok = await server.submit(name, score, 'snow');
        sending = false;
        if (!say.isConnected) return;
        if (ok) return done('순위판에 올렸어!');
        say.textContent = '연결이 안 됐어. 와이파이를 확인하고 한 번 더 눌러 줘.';
      };
      panel.appendChild(el('div', { class: 'stack' },
        el('p', { class: 'tip' }, `내 별명("${nickname()}")과 점수만 서버에 올라가고 다른 학생에게 보여요.`),
        el('button', { class: 'btn orange', onclick: send }, '순위판에 올리기'),
        el('button', { class: 'btn', onclick: () => done('') }, '올리지 않기')));
      window.scrollTo(0, 0);
    }

    lobby();
  }

  // 오답노트·다시 풀기에서 보여 주는 정답과 풀이. 문제 종류에 맞게 그린다.
  function answerCard(quest, v) {
    const a = L.answerOf(quest, v);
    const box = el('div', { class: 'answer' }, el('span', { class: 'answer-label' }, '✏️ 정답과 풀이'));
    if (a.type === 'journal') {
      box.appendChild(journalTable(v.journal));
      if (a.amount) box.appendChild(el('p', { class: 'ans-line' }, `${a.amount.q} → ${won(a.amount.answer)}`));
    } else if (a.type === 'oxs') {
      const ul = el('ul', { class: 'ans-list' });
      a.rows.forEach((r) => ul.appendChild(el('li', {}, el('b', { class: 'ox-mark ' + (r.answer === 'O' ? 'o' : 'x') }, r.answer), r.text)));
      box.appendChild(ul);
    } else if (a.type === 'sort') {
      const ul = el('ul', { class: 'ans-list' });
      a.rows.forEach((r) => ul.appendChild(el('li', {},
        el('span', { class: 'ans-tag' }, r.bucket), r.text + (r.value ? ` · ${won(r.value)}` : ''))));
      box.appendChild(ul);
      if (a.amount) box.appendChild(el('p', { class: 'ans-line' }, `${a.amount.q} → ${won(a.amount.answer)}`));
    } else if (a.amount) {
      box.appendChild(el('div', { class: 'big' }, won(a.amount.answer)));
    }
    a.notes.forEach((n) => box.appendChild(el('p', { class: 'ans-line' }, '💡 ' + n)));
    return box;
  }

  // 오답노트: 자주 틀리는 계정과목 → 틀린 문제(많이 틀린 순) → 길 진행 요약 → 다시 풀기
  function letterScreen() {
    const l = L.letter(PATHS, state);
    const wrongs = L.wrongList(state);
    const accounts = L.accountTotals(state);
    const pending = wrongs.filter((w) => !w.ok);
    const queue = pending.length ? pending : wrongs;
    app.appendChild(bar('map', '📒 오답노트'));
    app.appendChild(hero(wrongs.length
      ? `틀린 문제 ${wrongs.length}개를 모아 뒀어! ${pending.length ? '아직 ' + pending.length + '개는 복습 전이야.' : '모두 복습했어!'}`
      : countDone(QUESTS) ? '지금까지 한 걸 정리해 봤어!' : '퀘스트를 풀면 편지를 써 줄게.'));

    const list = el('div', { class: 'list' });
    const section = (title, items) => list.appendChild(el('div', { class: 'note-card' }, el('b', {}, title), items));

    // 1) 자주 틀리는 계정과목
    if (accounts.length) {
      const chips = el('div', { class: 'chips' });
      accounts.slice(0, 12).forEach((a) => chips.appendChild(el('span', { class: 'acc' + (a.n >= 2 ? ' hot' : '') }, `${a.name} ${a.n}회`)));
      section('🎯 자주 틀리는 계정과목', el('div', { class: 'stack' },
        chips,
        accounts.some((a) => a.n >= 2) ? el('p', { class: 'acc-note' }, '🔥 표시는 2번 이상 틀린 것이에요. 시험 전에 꼭 다시 봐요!') : null));
    }

    // 2) 틀린 문제 (여러 번 틀린 문제가 맨 위)
    if (wrongs.length) {
      const cards = el('div', { class: 'stack' });
      wrongs.forEach((w) => {
        const path = pathOf(w.id);
        if (!path) return;
        const quest = path.quests.find((q) => q.id === w.id);
        const v = quest.versions[L.versionFor(state, w.id, quest.versions.length)] || quest.versions[0];
        cards.appendChild(el('div', { class: 'wrong-card' },
          el('div', { class: 'wrong-head' },
            el('span', { class: 'badge' + (w.n >= 2 ? ' hot' : '') }, w.n >= 2 ? `🔥 ${w.n}번 틀림` : '1번 틀림'),
            w.ok ? el('span', { class: 'badge ok' }, `✅ 복습 완료 (이전 ${w.n}회 오답)`) : el('span', { class: 'badge todo' }, '아직 복습 전')),
          el('p', { class: 'wrong-path' }, `${path.icon} ${path.title}`),
          el('b', { class: 'wrong-title' }, `${quest.icon} ${quest.title}`),
          el('p', { class: 'wrong-story' }, v.story),
          answerCard(quest, v),
          el('p', { class: 'tip' }, '📌 ' + quest.tip),
          el('button', { class: 'btn small', onclick: () => go('fix/' + w.id) }, '🔁 이 문제 다시 풀기')));
      });
      section('📕 틀린 문제 다시 보기', cards);
    } else {
      section('📕 틀린 문제 다시 보기', el('p', { class: 'empty' },
        '아직 틀린 문제가 없어요! 퀘스트를 풀다 틀린 문제가 생기면 여기에 차곡차곡 모일 거예요.'));
    }

    // 3) 길 진행 요약 (간결하게)
    if (l.great.length) section('⭐ 잘 마친 길', el('p', {}, l.great.join(', ')));
    if (l.notYet.length) section('👣 아직 안 가 본 길', el('p', {}, l.notYet.join(', ')));
    if (l.again.length) {
      section('🔁 정답을 봤던 거래', el('div', { class: 'stack' }, ...l.again.slice(0, 5).map((q) =>
        el('button', { class: 'btn small', onclick: () => go('q/' + q.id) }, `${q.icon} ${q.title} 다시 하기`))));
    }

    // 4) 틀린 문제만 다시 풀기
    list.appendChild(el('div', { class: 'fix-box' },
      el('button', {
        class: 'btn orange big-fix', disabled: !queue.length,
        onclick: () => go('fix'),
      }, queue.length ? `🔁 틀린 문제만 다시 풀기 (${queue.length}문제)` : '🔁 틀린 문제만 다시 풀기'),
      el('p', { class: 'fix-note' }, queue.length
        ? (pending.length ? '아직 복습하지 않은 문제부터 다시 풀어요. 맞히면 ✅ 복습 완료로 바뀌어요.' : '모두 복습했어요. 틀렸던 문제를 통째로 한 번 더 풀어 볼 수 있어요.')
        : '틀린 문제가 생기면 이 버튼으로 모아서 다시 풀 수 있어요.')));
    list.appendChild(el('button', { class: 'btn', onclick: resetAll }, '처음부터 다시 (별명·기록 초기화)'));
    app.appendChild(list);
  }

  const SCREENS = { map: mapScreen, zone: zoneScreen, path: pathScreen, q: questScreen, sled: sledScreen, snowball: snowballScreen, letter: letterScreen, fix: fixScreen, town: townScreen, ranking: rankingScreen };
  function render() {
    const [name, arg] = location.hash.slice(1).split('/');
    if (sled) { sled.stop(); sled = null; }
    app.textContent = '';
    const screen = SCREENS[name] || mapScreen;
    // 화면마다 배경음: 퀘스트를 푸는 화면(오답 다시 풀기 포함)은 퀘스트 곡, 나머지는 집 곡. 눈썰매 화면은 그 화면에서 정한다.
    if (screen !== sledScreen) audio.music(name === 'q' || name === 'fix' ? 'quest' : 'home');
    // 놀이 화면(눈썰매·눈싸움)과 첫 화면, 마을 지도를 뺀 곳에는 아래쪽에 눈마을을 깐다.
    ground.hidden = screen === mapScreen || screen === sledScreen || screen === snowballScreen || screen === townScreen;
    document.getElementById('phone').classList.toggle('home', screen === mapScreen);
    document.getElementById('phone').classList.toggle('town', screen === townScreen);
    if (screen === mapScreen) app.appendChild(libraryLine());
    screen(arg);
    nameGate();
    window.scrollTo(0, 0);
  }

  const phone = document.getElementById('phone');
  const ground = picture('ground', window.MoaScenery.village());
  phone.appendChild(ground);
  for (let i = 0; i < 24; i++) {
    const flake = el('span', { class: 'flake', 'aria-hidden': 'true' }, i % 3 ? '•' : '❄');
    flake.style.left = Math.random() * 100 + '%';
    flake.style.fontSize = 8 + Math.random() * 12 + 'px';
    flake.style.animationDuration = 7 + Math.random() * 7 + 's';
    flake.style.animationDelay = -Math.random() * 10 + 's';
    phone.appendChild(flake);
  }
  let primed = false;
  const wake = () => {
    audio.unlock();
    if (!primed) { primed = true; audio.prime(); }
  };
  document.addEventListener('pointerdown', wake, true);
  document.addEventListener('click', (e) => {
    const button = e.target.closest && e.target.closest('button');
    if (!button || button.disabled) return;
    wake();
    audio.play('click');
  }, true);
  window.addEventListener('hashchange', render);
  render();
})();
