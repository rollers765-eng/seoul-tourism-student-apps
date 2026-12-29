/* lyric-type.js — 13번 DJ서광비트Gem 가사 판 짜기 (2026-12-25, 클로드 듀엣)
 *
 * 한 줄의 가사를 포스터 한 장처럼 짠다. 움직임만 다른 것이 아니라 글자체, 굵기, 크기 대비, 자간, 줄 배치, 방향, 겹침,
 * 면과 외곽선이 판마다 다르다. js/lyrics.js가 이 판을 받아 때에 맞춰 그린다.
 *  - 곡마다 글자체 한 쌍(fonts/, 모두 SIL OFL 1.1), 색 세 가지, 쓰는 판의 묶음이 다르다(BOOK).
 *  - 절은 작고 성기게, 후렴은 크고 겹치게 짠다.
 *  - 크게 보일 낱말(js/lyrics-data.js)은 뜻에 맞는 모양과 선 그림을 얻는다(MEAN).
 *  - 낱말은 줄 사이에서 끊지 않는다. 세로로 세울 때도 낱말 하나는 한 기둥에 둔다.
 *  - 글자 밝기에는 상한이 있다(LUM). 가장 어두운 분홍과 보라 노트만 빼고 노트보다 늘 어둡고, 채도가 낮다.
 */
(function (root) {
  'use strict';
  var LEAD = 0.12; /* 소리보다 살짝 먼저 떠야 같이 들린다 */
  var SHARE = 0.5, TOP = 0.05, BOTTOM = 0.42; /* 가사 캔버스 높이 ÷ 기어 높이, 글자가 머무는 자리의 위아래 */
  var LUM = { main: 0.36, sub: 0.31, line: 0.26, echo: 0.15 }; /* 상대 휘도 상한 */
  var TAU = Math.PI * 2;

  /* hue: [글자, 곁글자, 물결로 섞이는 색]. 밝기는 LUM에 맞춰 낮춘다. big/small은 fonts/<곡>-<역할>.woff2 */
  var BOOK = {
    'first-greeting-b': { hue: ['#a6dcc0', '#a9c3ea', '#ecd0a4'], small: 1.12,
      pools: { intro: ['bubble', 'smile'], verse: ['wave', 'columns', 'bubble', 'corner', 'whisper', 'stair'], pre: ['stair', 'wide', 'wave', 'route'], chorus: ['smile', 'block', 'bubble', 'echo', 'poster', 'badge', 'ghost'], bridge: ['corner', 'echo'], outro: ['smile', 'bubble'] },
      enter: ['drop', 'wave', 'spread', 'swing', 'rise', 'gather'], leave: ['float', 'scatter', 'gather', 'fall'], move: ['sway', 'grow'] },
    'one-kind-word-b': { hue: ['#cdb2e6', '#b3bce6', '#eab8c4'], small: 1.2,
      pools: { intro: ['bubble', 'poster'], verse: ['whisper', 'columns', 'corner', 'wide', 'bubble', 'stair'], pre: ['wide', 'whisper', 'columns', 'stair'], chorus: ['ghost', 'bubble', 'block', 'poster', 'corner', 'echo'], bridge: ['columns', 'poster'], outro: ['ghost', 'bubble', 'poster', 'whisper'] },
      enter: ['type', 'track', 'rise', 'spread', 'slide'], leave: ['float', 'spread', 'wipe', 'gather'], move: ['grow', 'drift'] },
    'smokefree-a': { hue: ['#9fdcd2', '#a6c6e6', '#cfe0a0'], small: .9,
      pools: { intro: ['slant'], verse: ['wide', 'stair', 'corner', 'columns'], pre: ['stair', 'slant', 'wide'], chorus: ['block', 'ghost', 'slant', 'echo', 'poster', 'stair'], rap: ['columns', 'block', 'corner', 'slant', 'menu', 'wide'], outro: ['poster', 'ghost'] },
      enter: ['slide', 'track', 'rise', 'stamp', 'burst', 'flip'], leave: ['wind', 'float', 'spread', 'wipe'], move: ['drift', 'grow'] },
    'today-cup-smile': { hue: ['#e6c39a', '#b9d3b4', '#e6b0a0'], small: .92,
      pools: { intro: ['badge', 'menu'], verse: ['menu', 'badge', 'columns', 'wave', 'corner', 'whisper'], chorus: ['badge', 'poster', 'smile', 'menu', 'ghost', 'block', 'wave'], rap: ['menu', 'stair', 'columns', 'corner'], outro: ['poster', 'smile'] },
      enter: ['swing', 'wave', 'spread', 'rise', 'type', 'gather'], leave: ['float', 'fall', 'spread', 'gather'], move: ['sway', 'grow'] },
    'first-travel': { hue: ['#a4cdf0', '#c0bdea', '#ecd6a0'], small: .95,
      pools: { intro: ['tiles', 'slant'], verse: ['route', 'tiles', 'corner', 'wide', 'stair', 'columns'], pre: ['route', 'wide'], chorus: ['tiles', 'block', 'route', 'slant', 'poster', 'ghost', 'smile'], bridge: ['stair', 'wide', 'echo'], outro: ['tiles', 'route', 'poster'] },
      enter: ['flip', 'slide', 'track', 'drop', 'spread'], leave: ['wind', 'wipe', 'spread', 'float'], move: ['drift', 'grow'] },
    'chef-rap': { hue: ['#ecb795', '#dcc4a4', '#eaa79a'], small: 1.24,
      pools: { intro: ['poster', 'menu'], rap: ['cut', 'menu', 'slant', 'columns', 'stair', 'block', 'corner', 'whisper'], chorus: ['poster', 'cut', 'ghost', 'block', 'echo', 'slant', 'badge'], bridge: ['columns', 'menu', 'wide', 'cut', 'stair', 'corner'] },
      enter: ['stamp', 'slide', 'drop', 'flip', 'spin', 'burst'], leave: ['fall', 'scatter', 'wipe', 'wind'], move: ['drift', 'grow'] },
    'dream-checkpoint': { hue: ['#bdb6f2', '#a6d2e6', '#e2b4e2'], small: .84,
      pools: { intro: ['tiles', 'stair', 'block'], verse: ['tiles', 'stair', 'columns', 'wide', 'corner', 'wave', 'route'], pre: ['stair', 'tiles', 'slant', 'echo'], chorus: ['tiles', 'block', 'echo', 'poster', 'slant', 'ghost', 'stair', 'smile'], bridge: ['echo', 'block', 'slant', 'poster'], outro: ['tiles', 'ghost'] },
      enter: ['type', 'drop', 'stamp', 'burst', 'flip', 'spin'], leave: ['scatter', 'wipe', 'gather', 'fall'], move: ['grow', 'drift'] }
  };
  var PLAIN = { hue: ['#d3d8e6', '#c8cedc', '#e0d8e6'], small: 1, pools: { verse: ['wave', 'stair', 'wide'], chorus: ['poster', 'block', 'ghost'] }, enter: ['rise', 'slide', 'spread'], leave: ['float', 'wind', 'spread'], move: ['grow'] };

  /* 크게 보일 낱말을 뜻으로 다시 고른 줄. '|'로 나누면 같은 줄이 다시 나올 때 다음 것을 쓴다. 가사 글과 때는 건드리지 않는다. */
  var KEYS = {
    'chef-rap': { '불을 켜, 앞치마 매': '불을 켜,', '오늘도 우리 손끝에서 시작해': '손끝에서', '하나 둘, 준비 됐어? Let\'s go!': 'Let\'s go!', '아침 실습실, 도마 위 첫 박자': '첫 박자', '서툰 칼질에도 멈추지 않아': '칼질에도', '레시피 한 줄, 다시 펼쳐 봐': '레시피', '어제의 실패는 오늘의 답안': '오늘의', '간이 조금 세면 다시 맞추고': '다시', '반죽이 무너지면 다시 일으켜': '무너지면', '손님이 웃는 그 한 순간을': '웃는', '그려 보며 오늘도 한 걸음 더': '한 걸음', '썰고 볶고 굽고 한 번 더 확인': '썰고 볶고 굽고', '온도와 시간, 우리의 작은 원칙': '원칙', '한 접시 위에 담아낸 정성': '정성', '누가 알아주든 말든 지켜 내 진심': '진심', '땀이 흘러도 내 꿈은 식지 않아': '꿈은', '옆 사람 손길에 내 박자 맞춰 가': '박자', '실수는 배움, 포기는 아직': '실수는', '내일의 셰프 이름을 새겨 가': '셰프', '불꽃 앞의 우리, 꿈은 더 뜨겁게': '뜨겁게|불꽃', '수많은 오늘이 내일을 빚어 가': '내일을|빚어', '한 접시의 마음, 누군가의 미소': '미소|마음,', '손끝에 담아, 세상에 건네': '손끝에|세상에', '불꽃 앞의 우리, 고개를 들어': '불꽃|고개를', '다시 또 다시, 해낼 수 있어': '다시 또 다시,|해낼', '오늘의 정성이 내일의 꿈으로': '꿈으로|정성이', '우리가 만들어 갈 맛있는 세상': '맛있는 세상|우리가', '칼끝에는 집중, 손끝에는 배려': '집중,', '작은 차이가 만드는 큰 감동': '큰 감동', '타이머 울려, 서로 눈을 맞춰': '울려,', '빠른 손보다 중요한 건 마음': '마음', '힘든 날에도 하나씩 쌓아': '하나씩', '나만의 맛을 찾을 때까지': '맛을', '우린 아직 자라는 셰프': '셰프', '우리의 꿈은 지금부터 시작!': '지금부터' },
    'dream-checkpoint': { 'One, two, three, four!': 'four!', '어제보다 한 걸음 더!': '한 걸음', '알람보다 먼저 뛰는 심장 소리': '심장', '시험지에 남긴 틀린 답 하나도': '틀린', '내일의 나를 만드는 작은 발자국': '발자국', '친구들보다 조금 느려 보이는 날': '느려', '답이 없을 땐 직접 길을 그려': '길을', '아직 꿈꿀 게 많다는 거잖아': '꿈꿀', '고개를 들어, 우리 여기 있어': '들어,', '하나, 둘, 셋! 다시 뛰어!': '뛰어!', '꿈의 체크포인트! 여기서 다시 시작!': '체크포인트!|시작!', '한 번 더, 한 번 더, 크게 외쳐 봐': '외쳐|크게', '중요한 건 꺾이지 않는 마음!': '꺾이지|마음!', '넘어져도 웃으며 다시 일어나': '넘어져도|일어나', '꿈의 체크포인트! 우리 함께 달려!': '달려!|체크포인트!', '아직 끝나지 않은 우리의 이야기': '이야기|끝나지', '오늘도 한 걸음, 내일의 나에게!': '한 걸음,|나에게!', '정해 놓은 길만 있는 건 아니야': '길만', '엉킨 계획도 새로운 지도인 거야': '지도인', '면접장 앞에 떨리는 내 두 손': '떨리는', '나를 믿는 그 마음 하나면 충분해': '충분해', '어느새 나만의 빛이 되어 주니까': '빛이', '서툰 우리라도 맘껏 소리 질러': '소리', '친구야, 네 꿈을 절대 놓지 마!': '꿈을', '조금 돌아가도 괜찮다는 걸': '괜찮다는', '우리 모두 함께 기억하자': '함께', '고개를 들어, 다시 준비됐어?': '준비됐어?', '하나, 둘, 셋! 더 높이!': '높이!', '실패해도! 괜찮아!': '괜찮아!', '내 꿈은! 내가 지켜!': '지켜!', '꺾이지 않는 마음!': '마음!|꺾이지', '꿈의 체크포인트! 지금이 우리 시작!': '시작!', '한 번 더, 한 번 더, 온 세상에 외쳐': '외쳐', '우리의 꿈은 아직 끝나지 않았어!': '꿈은', '오늘보다 더 빛날 내일을 만나': '빛날', '수많은 넘어짐 끝에 써 내려갈 이야기': '넘어짐', '우리의 꿈을 향해, 끝까지 달려!': '끝까지', '꿈을 잃지 마! 다시 시작해!': '시작해!' }
  };

  /* 뜻 → 모양. 앞에서부터 먼저 맞는 것 하나. */
  var MEAN = [
    ['smoke', /연기|smoke/i], ['tumble', /넘어|무너|실수|떨리/], ['smile', /웃|미소|smile|좋은|기분/i], ['flame', /불|뜨겁|땀/], ['run', /뛰|달려|달라|걸음|발자국|발소리|박자/],
    ['steam', /잔|coffee|shot|향기|향이/i], ['beat', /심장|마음|맘|진심|두근|사랑/], ['shine', /빛|반짝|햇살|환하|선명/], ['star', /꿈|하늘|멋져|choice/i],
    ['rise', /높이|일어|일으|들어|올려|시작|뻗/], ['loud', /외쳐|소리|크게|울려|Hey|go!/i], ['road', /길|여행|지도|멀리|세상|world/i], ['again', /다시|도전|변해/],
    ['still', /멈|꺾이|지켜|중요|원칙|체크|집중/], ['open', /열어|펼쳐|첫/], ['say', /말|인사|안녕|헬로|Hello|한마디|속삭|물어|곁/i],
    ['together', /우리|함께|서로|친구|너한테|나한테/], ['day', /오늘|내일|아침|하루|어제|순간/], ['hand', /손|건네|담아|닦|쓸|잡아|만들|쌓아/]
  ];
  function meaning(s) { for (var i = 0; i < MEAN.length; i++) if (MEAN[i][1].test(s)) return MEAN[i][0]; return ''; }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function luminance(hex) { var n = parseInt(hex.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); }
  /* 색조는 두고 상대 휘도를 L로 낮춘다 */
  function dim(hex, L) {
    var n = parseInt(hex.slice(1), 16), k = L / luminance(hex);
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { v = Math.min(1, lin(v) * k); v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return ('0' + Math.round(v * 255).toString(16)).slice(-2); }).join('');
  }
  function colorsOf(id) {
    var b = BOOK[id] || PLAIN, h = b.hue;
    return { main: dim(h[0], LUM.main), mix: dim(h[2], LUM.main), sub: dim(h[1], LUM.sub), line: dim(h[1], LUM.line), echo: dim(h[0], LUM.echo) };
  }

  /* 우리말에서 떨어지면 어색한 짝: 앞말은 뒤에, 뒷말은 앞에 붙여 한 줄에 둔다(한 걸음, 수 있어, 많다는 건, 외쳐 봐) */
  var TO_NEXT = /^(한|두|네|내|그|이|저|첫|큰|더|못|안|온|수|할|때|또|to|our|my)$/, TO_PREV = /^(게|건|걸|거야|거잖아|봐|가|마!?|말고|않.*|있.*|될|되자|돼|매|더[.!?]?|날|때는|때까지|go!)$/;
  function bound(words, i) { return i >= 0 && i + 1 < words.length && !/[,.!?]$/.test(words[i]) && (TO_NEXT.test(words[i]) || TO_PREV.test(words[i + 1])); }
  function wordsOf(line) { return String(line.text).split(' ').filter(Boolean); }
  /* 낱말마다 나타나는 때. words가 없으면 줄 길이의 앞 70%에 글자 수만큼 나눈다. */
  function timesOf(line) {
    var words = wordsOf(line), at = line.words, total = words.join('').length || 1, seen = 0, span = Math.max(0.2, (line.end - line.start) * 0.7);
    return words.map(function (w, i) { var t = at && at.length === words.length ? at[i] : line.start + span * seen / total; seen += w.length; return t - LEAD; });
  }
  /* 크게 보일 낱말들. 정해 두지 않은 줄은 가장 긴 낱말 하나. */
  function keyWords(line, words) {
    var i, best = -1, len = 1, n;
    if (line.ad) return [];
    if (line.big) { n = line.big.split(' '); for (i = 0; i + n.length <= words.length; i++) if (words.slice(i, i + n.length).join(' ') === line.big) return n.map(function (_, q) { return i + q; }); }
    if (line.keys && line.keys.length) return line.keys;
    for (i = 0; i < words.length; i++) { n = words[i].replace(/[^0-9A-Za-z가-힣]/g, '').length; if (n > len) { len = n; best = i; } }
    return words.length > 1 && best >= 0 ? [best] : words.length === 1 ? [0] : [];
  }

  /* 이 줄에 어울리는 판인지 */
  function suits(tpl, line) {
    var w = wordsOf(line), n = w.length, len = w.join('').length, latin = /[A-Za-z]{4}/.test(line.text), k = keyWords(line, w);
    if (tpl === 'columns') return !latin && n >= 3 && n <= 7 && len <= 20;
    if (tpl === 'tiles') return len <= 16 && !/[A-Za-z]{6}/.test(line.text);
    if (tpl === 'corner' || tpl === 'bubble') return n >= 3 || (tpl === 'bubble' && n >= 2);
    if (tpl === 'stair') return n >= 3 && n <= 7;
    if (tpl === 'route') return n >= 3 && len <= 18;
    if (tpl === 'badge') return n >= 3 && len >= 9 && len <= 22;
    if (tpl === 'menu') return n >= 3;
    if (tpl === 'block') return n >= 2 && n <= 9;
    if (tpl === 'cut' || tpl === 'echo' || tpl === 'ghost' || tpl === 'poster') return k.length > 0 && k.map(function (i) { return w[i]; }).join('').length <= (tpl === 'poster' ? 8 : 6);
    if (tpl === 'smile' || tpl === 'wave') return len <= 17;
    return true;
  }

  /* 곡 한 곡의 줄마다 판과 움직임을 정한다. 같은 곡은 늘 같은 순서이고, 이어지는 두 줄은 판도 움직임도 다르다. */
  function plan(lines, id) {
    var b = BOOK[id] || PLAIN, used = {}, out = [], prev = null, before = null, e = 0, v = 0;
    var again = {}, own = KEYS[id] || {};
    (lines || []).forEach(function (l, i) {
      if (own[l.text]) { var alt = own[l.text].split('|'), c0 = again[l.text] || 0; l = { text: l.text, ad: l.ad, keys: l.keys, section: l.section, big: alt[c0 % alt.length] }; again[l.text] = c0 + 1; }
      var s = b.pools[l.section] ? l.section : b.pools.chorus && l.section === 'outro' ? 'chorus' : b.pools.verse ? 'verse' : Object.keys(b.pools)[0], pool = b.pools[s], n = used[s] || 0, lay = '', k, pass;
      if (l.ad) lay = 'aside';
      for (pass = 0; pass < 3 && !lay; pass++) for (k = 0; k < pool.length; k++) {
        var c = pool[(n + k) % pool.length];
        if (suits(c, l) && (pass > 1 || !prev || c !== prev.layout) && (pass > 0 || !before || c !== before.layout)) { lay = c; used[s] = n + k + 1; break; }
      }
      if (!lay) lay = prev && prev.layout === 'wide' ? 'slant' : 'wide';
      var st = { layout: lay, enter: b.enter[e++ % b.enter.length], leave: b.leave[v++ % b.leave.length], move: b.move[i % b.move.length], loud: s === 'chorus' || s === 'break', index: i, big: l.big || '' };
      if (lay === 'tiles' && !/flip|drop|type|stamp/.test(st.enter)) st.enter = b.enter.indexOf('flip') >= 0 && (!prev || prev.enter !== 'flip') ? 'flip' : prev && prev.enter === 'type' ? 'drop' : 'type';
      if (prev && prev.enter === st.enter) st.enter = b.enter[e++ % b.enter.length];
      out.push(st); before = prev; prev = st;
    });
    return out;
  }

  /* 판 짜기. M(글자, 'big'|'small') → 크기 1일 때의 폭. 돌려주는 글자 자리는 글자 가운데.
     glyphs: {ch,f,s,x,y,rot,kx,m(fill|line|soft|flame|tile|key),tone,t,word,key,echo,cut,tip}, marks: {p:[[x,y]..],w,dash,t,d,kind} */
  function arrange(line, st, id, W, H, M) {
    var book = BOOK[id] || PLAIN, words = wordsOf(line), at = timesOf(line), keys = keyWords(st.big ? { text: line.text, keys: line.keys, big: st.big } : line, words), n = words.length;
    var X0 = 10, X1 = W - 10, R = X1 - X0, Y0 = H * TOP, Y1 = H * BOTTOM, Z = Y1 - Y0, CX = W / 2, CY = Y0 + Z * 0.48;
    var bs = clamp(W * 0.068, 19, 32) * book.small, G = [], P = [], all = words.map(function (_, i) { return i; });
    var k0 = keys.length ? Math.min.apply(0, keys) : -1, k1 = keys.length ? Math.max.apply(0, keys) : -1;
    if (k1 - k0 + 1 !== keys.length) k1 = k0;
    if (k1 + 1 < n && words[k1 + 1].length < 3 && TO_PREV.test(words[k1 + 1]) && bound(words, k1) && words.slice(k0, k1 + 2).join('').length <= 5) k1++; /* '외쳐 봐'는 함께 크게 */
    var K = k0 < 0 ? [] : all.slice(k0, k1 + 1), B = k0 < 0 ? all : all.slice(0, k0), A = k0 < 0 ? [] : all.slice(k1 + 1);
    function isKey(i) { return i >= k0 && i <= k1 && k0 >= 0; }
    function width(idx, f, tr) { var w = 0; tr = tr || 0; idx.forEach(function (i, q) { if (q) w += 0.3 + tr; words[i].split('').forEach(function (c) { w += M(c, f) + tr; }); }); return Math.max(0.01, w - tr); }
    /* 한 줄을 놓는다. al: 0 왼쪽, .5 가운데, 1 오른쪽 기준. 폭을 돌려준다. */
    function put(idx, f, s, x, y, al, o) {
      o = o || {}; var tr = o.tr || 0, w = width(idx, f, tr) * s, gx = x - w * (al || 0);
      idx.forEach(function (i, q) {
        if (q) gx += (0.3 + tr) * s;
        var cs = words[i].split('');
        cs.forEach(function (c, ci) {
          var cw = M(c, f) * s;
          G.push({ ch: c, f: f, s: s, x: gx + cw / 2, y: y, rot: 0, kx: 0, m: o.m || 'fill', tone: o.tone || (isKey(i) ? 'main' : 'sub'), t: at[i] + Math.min(0.03, 0.16 / cs.length) * ci, word: i, ci: ci, cn: cs.length, key: isKey(i), echo: !!o.echo, cut: o.cut || 0, over: !!o.over, wx: 0 });
          gx += cw + tr * s;
        });
      });
      return w;
    }
    function fit(idx, f, maxW, maxS, tr) { return Math.min(maxS, maxW / width(idx, f, tr)); }
    /* 낱말을 끊지 않고 줄로 나눈다. 남는 폭이 고르게 되도록 줄 수를 먼저 정한다. */
    function wrap(idx, f, s, maxW, tr) {
      var rows = [], row = [], total = width(idx, f, tr) * s, goal = total / Math.ceil(total / maxW) * 1.12;
      idx.forEach(function (i) { var q = row.concat(i), w = width(q, f, tr) * s; if (row.length && w <= maxW && bound(words, i - 1)) { row = q; return; }
        if (row.length && w > maxW && row.length > 1 && bound(words, i - 1)) { rows.push(row.slice(0, -1)); row = [row[row.length - 1], i]; return; }
        if (row.length && (w > maxW || (w > goal && width(row, f, tr) * s > goal * 0.55))) { rows.push(row); row = [i]; } else row = q; });
      if (row.length) rows.push(row); return rows;
    }
    function para(idx, f, s, maxW, x, y, al, o) { /* y: 첫 줄 위. 끝 y를 돌려준다 */
      if (!idx.length) return y;
      var longest = Math.max.apply(0, idx.map(function (i) { return width([i], f, o && o.tr) * s; })); if (longest > maxW) s *= maxW / longest;
      wrap(idx, f, s, maxW, o && o.tr).forEach(function (r) { put(r, f, s, x, y + s * 0.56, al, o); y += s * 1.14; }); return y;
    }
    function paraH(idx, f, s, maxW, tr) { return idx.length ? wrap(idx, f, s, maxW, tr).length * s * 1.14 : 0; }
    function mark(p, o) { o = o || {}; P.push({ p: p, w: o.w || 1.4, dash: o.dash || null, t: o.t == null ? at[0] : o.t, d: o.d || 0.5, kind: o.kind || '', a: o.a || 1 }); }
    function lineTo(x0, y0, x1, y1, o) { mark([[x0, y0], [x1, y1]], o); }
    function arcPts(cx, cy, rx, ry, a0, a1, c) { var p = [], i; c = c || 24; for (i = 0; i <= c; i++) { var a = a0 + (a1 - a0) * i / c; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; }
    function units() { var u = []; all.forEach(function (i) { if (i && bound(words, i - 1) && isKey(i) === isKey(i - 1)) u[u.length - 1].push(i); else u.push([i]); }); return u; }
    function halves() { /* 쉼표가 있으면 거기서, 없으면 글자 수가 반쯤 되는 낱말 사이에서 나눈다 */
      var i, best = 1, d = 1e9, sum = 0, tot = words.join('').length;
      for (i = 0; i < n - 1; i++) { sum += words[i].length; if (bound(words, i)) continue; var c = Math.abs(sum - tot / 2) - (/[,!?]$/.test(words[i]) ? tot * 0.3 : 0); if (c < d) { d = c; best = i + 1; } }
      return [all.slice(0, best), all.slice(best)];
    }
    function mix(idx, sSmall, sBig, maxW, x, y, al, o) { /* 크게 보일 낱말만 큰 글자로, 나머지는 작은 글자로 줄을 나눠 놓는다 */
      var groups = [], cur = null; idx.forEach(function (i) { var f = isKey(i) ? 'big' : 'small'; if (cur && cur.f === f) cur.i.push(i); else groups.push(cur = { f: f, i: [i] }); });
      groups.forEach(function (g) { var s = fit(g.i, g.f, maxW, g.f === 'big' ? sBig : 1e9); y = para(g.i, g.f, g.f === 'big' ? s : sSmall, maxW, x, y, al, g.f === 'big' ? o : null); }); return y;
    }
    function mixH(idx, sSmall, sBig, maxW) { var h = 0, cur = null, groups = []; idx.forEach(function (i) { var f = isKey(i) ? 'big' : 'small'; if (cur && cur.f === f) cur.i.push(i); else groups.push(cur = { f: f, i: [i] }); }); groups.forEach(function (g) { h += g.f === 'big' ? fit(g.i, 'big', maxW, sBig) * 1.14 : paraH(g.i, 'small', sSmall, maxW); }); return h; }

    var lay = st.layout, s, y, i, w, loud = st.loud;
    if (lay === 'aside') {
      s = fit(all, 'small', R * 0.62, bs * 0.9, 0.1); put(all, 'small', s, X1, Y1 - s * 1.4, 1, { tr: 0.1 });
      G.forEach(function (g, q) { g.y += Math.sin(q * 0.8) * s * 0.35; g.rot = Math.cos(q * 0.8) * 0.16; });
    } else if (lay === 'poster' || lay === 'cut' || lay === 'echo' || lay === 'ghost') {
      var big = lay === 'ghost' ? 0.6 : lay === 'echo' ? 0.4 : 0.46; s = fit(K, 'big', R * (lay === 'ghost' ? 0.98 : 0.94), Math.min(Z * big, W * 0.34));
      var hB = paraH(B, 'small', bs, R * 0.8), hA = paraH(A, 'small', bs, R * 0.8), lap = lay === 'ghost' ? bs * 0.55 : -bs * 0.16;
      var tall = hB + hA + s * (lay === 'echo' ? 1.5 : 1.02) - (B.length ? lap : 0) - (A.length ? lap : 0); y = CY - tall / 2;
      var side = st.index % 2, kw = width(K, 'big') * s, kx = lay === 'poster' ? (side ? X1 - kw : X0) : CX - kw / 2, kt = at[k0];
      var ky = y + hB - (B.length ? lap : 0) + s * 0.5;
      if (lay === 'echo') { put(K, 'big', s, CX, ky + s * 0.48, 0.5, { m: 'line', tone: 'echo', echo: 1 }); put(K, 'big', s, CX, ky + s * 0.24, 0.5, { m: 'line', tone: 'line', echo: 1 }); }
      put(K, 'big', s, kx, ky, 0, { m: lay === 'ghost' ? 'line' : 'fill', cut: lay === 'cut' ? 0.075 : 0, over: lay === 'echo' });
      if (lay === 'cut') lineTo(kx - s * 0.2, ky + s * 0.2, kx + kw + s * 0.2, ky - s * 0.2, { t: kt + 0.16, d: 0.16, w: 1.6 });
      var bx = lay === 'poster' ? (side ? X1 : X0) : lay === 'ghost' ? X0 + R * 0.04 : lay === 'cut' ? X0 + R * 0.03 : CX, ba = lay === 'poster' ? side : lay === 'echo' ? 0.5 : 0;
      para(B, 'small', bs, R * 0.8, bx, y, ba, lay === 'ghost' ? { tone: 'main', over: 1 } : null);
      para(A, 'small', bs, R * 0.8, lay === 'poster' ? (side ? X0 : X1) : lay === 'echo' ? CX : X1 - R * 0.03, ky + s * (lay === 'echo' ? 1.0 : 0.52) - lap, lay === 'poster' ? 1 - side : lay === 'echo' ? 0.5 : 1, lay === 'ghost' ? { tone: 'main', over: 1 } : null);
      if (lay === 'poster' && B.length) lineTo(side ? X0 : X1, y + hB * 0.5, side ? X1 - Math.min(R * 0.8, width(B, 'small') * bs) - 10 : X0 + Math.min(R * 0.8, width(B, 'small') * bs) + 10, y + hB * 0.5, { w: 1.2 });
    } else if (lay === 'block') {
      /* 모든 줄의 폭을 똑같이 맞춘 덩어리 */
      var bestRows = null, bestC = 1e9, m, cap = Z * 0.4;
      for (m = 0; m < 1 << (n - 1); m++) {
        var rows = [[0]], h = 0, bad = 0; for (i = 1; i < n; i++) if (m >> (i - 1) & 1) { rows.push([i]); if (bound(words, i - 1)) bad += 3; } else rows[rows.length - 1].push(i);
        if (rows.length > 4) continue;
        rows.forEach(function (r) { var f = r.some(isKey) ? 'big' : 'small', z = R * 0.94 / width(r, f); if (z > cap) { bad += (z / cap - 1); z = cap; } if (z < bs * 0.8) bad += 1; if (f === 'big' && !r.every(isKey)) bad += 0.12 * r.length; h += z * 1.02; });
        var c = Math.abs(h - Z * 0.86) / Z + bad + (rows.length === 1 ? 0.4 : 0); if (c < bestC) { bestC = c; bestRows = rows; }
      }
      var T = R * 0.94, sum = 0, sizes = bestRows.map(function (r) { var f = r.some(isKey) ? 'big' : 'small', z = Math.min(cap, T / width(r, f)); sum += z * 1.02; return z; }), sh = Math.min(1, Z * 0.94 / sum); y = CY - sum * sh / 2;
      bestRows.forEach(function (r, q) {
        var key = r.some(isKey), f = key ? 'big' : 'small', z = sizes[q] * sh, chars = r.reduce(function (a, i) { return a + words[i].length; }, 0) + r.length - 1, tr = clamp((T * sh / z - width(r, f)) / Math.max(1, chars - 1), 0, 0.5);
        put(r, f, z, CX, y + z * 0.51, 0.5, { tr: tr, m: loud && !key && q % 2 && z > bs * 1.5 ? 'line' : 'fill', tone: key ? 'main' : 'sub' }); y += z * 1.02;
      });
    } else if (lay === 'wide') {
      var rs = K.length && (B.length || A.length) ? [B, K, A].filter(function (r) { return r.length; }) : wrap(all, 'small', bs, R * 0.7, 0.3); y = 0; var hs = rs.map(function (r) { var key = r.every(isKey), z = fit(r, key ? 'big' : 'small', R * 0.96, key ? bs * 1.5 : bs * 0.92, 0.12); y += z * (key ? 1.7 : 1.55); return z; }), y2 = CY - y / 2;
      lineTo(X0 + R * 0.02, y2 - 8, X1 - R * 0.02, y2 - 8, { w: 1, d: 0.8 });
      rs.forEach(function (r, q) { var key = r.every(isKey), f = key ? 'big' : 'small', z = hs[q], ch = r.reduce(function (a, i) { return a + words[i].length; }, 0) + r.length - 1, tr = clamp((R * 0.94 / z - width(r, f)) / Math.max(1, ch - 1), 0.05, key ? 0.9 : 0.62); put(r, f, z, CX, y2 + z * 0.78, 0.5, { tr: tr }); y2 += z * (key ? 1.7 : 1.55); });
      lineTo(X1 - R * 0.02, y2 + 4, X0 + R * 0.02, y2 + 4, { w: 1, d: 0.8, t: at[n - 1] });
    } else if (lay === 'columns') {
      /* 세로쓰기. 기둥을 양옆으로 갈라 가운데를 비운다. 읽는 순서는 왼쪽에서 오른쪽 */
      var cols = [], cl = null; all.forEach(function (i) { var len = words[i].length, key = isKey(i); if (cl && !key && !cl.key && cl.len + len + 0.5 <= 6.5) { cl.i.push(i); cl.len += len + 0.5; } else cols.push(cl = { i: [i], len: len, key: key }); });
      var cn = cols.length, slots = cn === 1 ? [0.5] : cn === 2 ? [0.13, 0.86] : cn === 3 ? [0.09, 0.27, 0.87] : cn === 4 ? [0.08, 0.24, 0.76, 0.92] : cols.map(function (_, q) { return 0.07 + 0.86 * q / (cn - 1); });
      cols.forEach(function (c, q) {
        var z = Math.min(c.key ? W * (cn > 4 ? 0.12 : 0.155) : bs * 1.08, Z * 0.98 / (c.len * 1.02)), f = c.key ? 'big' : 'small', cy = Y0 + (q % 2 ? Math.max(0, Z * 0.98 - c.len * z * 1.02) * 0.8 : 0) + z * 0.5, x = X0 + R * slots[q];
        c.i.forEach(function (i, wi) {
          if (wi) cy += z * 0.5; var cs = words[i].split('');
          cs.forEach(function (ch, ci) { var pun = /[,.!?]/.test(ch) && ci; G.push({ ch: ch, f: f, s: z, x: x + (pun ? z * 0.42 : 0), y: pun ? cy - z * 0.86 : cy, rot: 0, kx: 0, m: 'fill', tone: c.key ? 'main' : 'sub', t: at[i] + 0.03 * ci, word: i, ci: ci, cn: cs.length, key: c.key, cut: 0, wx: x }); if (!pun) cy += z * 1.02; });
        });
        if (c.key) lineTo(x - z * 0.72 * (slots[q] > 0.5 ? 1 : -1), Y0 + 4, x - z * 0.72 * (slots[q] > 0.5 ? 1 : -1), Y1 - 4, { w: 1.2, t: at[c.i[0]], d: 0.6 });
      });
    } else if (lay === 'stair') {
      var steps = units(); while (steps.length > 4) { var q0 = 0, len0 = 1e9; for (i = 0; i < steps.length - 1; i++) { var L2 = steps[i].concat(steps[i + 1]).reduce(function (a, z) { return a + words[z].length + (isKey(z) ? 3 : 0); }, 0); if (L2 < len0) { len0 = L2; q0 = i; } } steps.splice(q0, 2, steps[q0].concat(steps[q0 + 1])); }
      var up = st.index % 2, zs = steps.map(function (r, q) { var g = steps.length > 1 ? q / (steps.length - 1) : 1, key = r.some(isKey); return fit(r, key ? 'big' : 'small', R * 0.78, bs * (0.95 + 0.6 * g) * (key ? 1.6 : 1)); }), tot = zs.reduce(function (a, z) { return a + z * 1.12; }, 0), kq = Math.min(1, Z * 0.96 / tot); y = up ? CY + tot * kq / 2 : CY - tot * kq / 2;
      steps.forEach(function (r, q) { var key = r.some(isKey), z = zs[q] * kq, f = key ? 'big' : 'small', ww = width(r, f) * z, x = X0 + (R - ww) * (steps.length > 1 ? q / (steps.length - 1) : 0.5); if (up) y -= z * 1.12; put(r, f, z, x, y + z * 0.56, 0, key && loud && z > bs * 2 ? { m: 'line' } : null); lineTo(x, y + z * 1.1, x + ww, y + z * 1.1, { t: at[r[0]], d: 0.3, w: 1.2 }); if (!up) y += z * 1.12; });
    } else if (lay === 'slant') {
      var ha = halves(), rr = K.length && K.length < n ? [B, K, A].filter(function (r) { return r.length; }) : ha, zz = rr.map(function (r) { var key = r.every(isKey); return fit(r, key ? 'big' : 'small', R * 0.86, key ? Math.min(W * 0.25, Z * 0.4) : bs * 1.12); }), t2 = zz.reduce(function (a, z) { return a + z * 1.1; }, 0); y = CY - t2 / 2;
      rr.forEach(function (r, q) { var key = r.every(isKey), z = zz[q], al = rr.length === 1 ? 0.5 : q / (rr.length - 1); put(r, key ? 'big' : 'small', z, X0 + R * al, y + z * 0.55, al); if (key) { var w0 = width(r, 'big') * z, xl = X0 + R * al - w0 * al; [0.2, 0.5, 0.78].forEach(function (u, qi) { var from = al > 0.5 ? X0 : X1, len = al > 0.5 ? Math.max(0, xl - X0 - 10) : Math.max(0, X1 - xl - w0 - 10); if (len > 16) lineTo(from + (al > 0.5 ? len : -len), y + z * u, from + (al > 0.5 ? len : -len) * (0.15 + 0.25 * (qi % 2)), y + z * u, { t: at[r[0]] + 0.05 * qi, d: 0.25, w: 1.5 }); }); } y += z * 1.1; });
      turn(-0.13); G.forEach(function (g) { g.kx = -0.24; });
    } else if (lay === 'tiles') {
      var cs1 = clamp(W * 0.115, 26, 46), rowsT = [], rowT = null, un = function (i) { var c = 0; words[i].split('').forEach(function (ch) { c += /[,.!?]/.test(ch) ? 0.4 : 1; }); return c; }, perRow = R / cs1;
      all.forEach(function (i) { var u = un(i); if (rowT && rowT.u + 0.45 + u <= perRow) { rowT.i.push(i); rowT.u += 0.45 + u; } else rowsT.push(rowT = { i: [i], u: u }); });
      var most = Math.max.apply(0, rowsT.map(function (r) { return r.u; })), c1 = Math.min(R / most, Z * 0.96 / (rowsT.length * 1.16), W * 0.16); y = CY - rowsT.length * c1 * 0.58;
      rowsT.forEach(function (r, q) { var x = rowsT.length === 1 ? CX - r.u * c1 / 2 : q % 2 ? X1 - r.u * c1 : X0; r.i.forEach(function (i, wi) { if (wi) x += 0.45 * c1; words[i].split('').forEach(function (ch, ci) { var pun = /[,.!?]/.test(ch); G.push({ ch: ch, f: 'big', s: c1 * (pun ? 0.7 : 0.72), x: x + c1 * (pun ? 0.2 : 0.5), y: y + c1 * 0.58, rot: 0, kx: 0, m: pun ? 'fill' : isKey(i) ? 'key' : 'tile', box: pun ? 0 : c1 * 0.92, tone: isKey(i) ? 'main' : 'sub', t: at[i] + 0.045 * ci, word: i, ci: ci, cn: words[i].length, key: isKey(i), cut: 0, wx: x }); x += c1 * (pun ? 0.4 : 1); }); }); y += c1 * 1.16; });
    } else if (lay === 'bubble' || lay === 'corner') {
      var hv = halves(), sm = bs * 1.0, bg = Math.min(W * 0.17, Z * 0.26), mw = R * (lay === 'bubble' ? 0.68 : 0.74), tops = [];
      hv.forEach(function (r, q) {
        if (!r.length) return; var g0 = G.length, h2 = mixH(r, sm, bg, mw), y3 = lay === 'bubble' ? (q ? Y1 - h2 - 14 : Y0 + 10) : q ? Y1 - h2 : Y0 + 2; if (lay === 'bubble' && q) y3 = Math.max(y3 - Z * 0.02, tops[0] + 24);
        mix(r, sm, bg, mw, q ? X1 - (lay === 'bubble' ? 14 : 2) : X0 + (lay === 'bubble' ? 14 : 2), y3, q); tops.push(y3 + h2);
        if (lay === 'bubble') { var b = box(G.slice(g0)), x0 = b[0] - 11, x1 = b[2] + 11, a0 = y3 - 7, a1 = y3 + h2 + 7, rd = 12, tx = q ? x1 - 26 : x0 + 26, tp = [];
          tp = tp.concat(arcPts(x0 + rd, a0 + rd, rd, rd, Math.PI, Math.PI * 1.5, 5), arcPts(x1 - rd, a0 + rd, rd, rd, -Math.PI / 2, 0, 5), arcPts(x1 - rd, a1 - rd, rd, rd, 0, Math.PI / 2, 5), [[tx + 7, a1], [tx + (q ? 9 : -9), a1 + 11], [tx - 7, a1]], arcPts(x0 + rd, a1 - rd, rd, rd, Math.PI / 2, Math.PI, 5)); tp.push(tp[0]);
          mark(tp, { t: at[r[0]] - 0.05, d: 0.45, w: 1.5, dash: id === 'one-kind-word-b' && !q ? [2, 5] : null, kind: 'bubble' }); }
      });
      if (lay === 'corner' && hv[1] && hv[1].length) lineTo(X1 - 4, Y0 + 6, X0 + 4, Y1 - 6, { t: at[hv[1][0]] - 0.2, d: 0.5, w: 1.1, a: 0.8 });
    } else if (lay === 'badge') {
      /* 잔 받침처럼 위아래로 둥글게 두르고 가운데에 큰 낱말 */
      var rad = Math.min(R * 0.4, Z * 0.46), up1 = B, dn = A; if (!B.length) { up1 = A.slice(0, Math.ceil(A.length / 2)); dn = A.slice(up1.length); } if (!K.length) { up1 = halves()[0]; dn = halves()[1]; }
      function ring(idx, dir) { if (!idx.length) return; var sr = fit(idx, 'small', rad * 2.5, bs * 0.95, 0.06), ww = width(idx, 'small', 0.06) * sr, a = -ww / rad / 2, g0 = G.length; put(idx, 'small', sr, 0, 0, 0, { tr: 0.06 }); G.slice(g0).forEach(function (g) { var th = a + g.x / rad; if (dir > 0) { g.x = CX + Math.sin(th) * rad; g.y = CY - Math.cos(th) * rad; g.rot = th; } else { g.x = CX + Math.sin(th) * rad; g.y = CY + Math.cos(th) * rad; g.rot = -th; } }); }
      ring(up1, 1); ring(dn, -1); if (K.length) { s = fit(K, 'big', rad * 1.55, rad * 0.8); put(K, 'big', s, CX, CY, 0.5); }
      mark(arcPts(CX, CY, rad * 0.8, rad * 0.8, -Math.PI / 2, Math.PI * 1.5, 40), { d: 0.9, w: 1.2 }); mark(arcPts(CX, CY, rad * 1.2, rad * 1.2, Math.PI * 0.82, Math.PI * 0.18 + 0, 30), { d: 0.9, w: 1, a: 0.7 });
    } else if (lay === 'menu') {
      /* 차림표, 주문서: 왼쪽 맞춤 줄과 점선 */
      var it = K.length && K.length < n ? [B, K, A].filter(function (r) { return r.length; }) : halves(), hh = 0, z3 = it.map(function (r) { var key = r.every(isKey), z = fit(r, key ? 'big' : 'small', R * 0.84, key ? Math.min(W * 0.17, Z * 0.32) : bs); hh += z * 1.42; return z; }); y = CY - hh / 2;
      lineTo(X0, y - 4, X1, y - 4, { w: 1.4, d: 0.6 }); lineTo(X0, y - 8, X1, y - 8, { w: 0.8, d: 0.6 });
      it.forEach(function (r, q) { var key = r.every(isKey), f = key ? 'big' : 'small', z = z3[q], w4 = put(r, f, z, X0 + 4, y + z * 0.72, 0); if (X1 - X0 - w4 > 40) lineTo(X0 + 12 + w4, y + z * 0.98, X1 - 18, y + z * 0.98, { t: at[r[r.length - 1]] + 0.1, d: 0.5, w: 1.8, dash: [0.1, 6] }); mark(arcPts(X1 - 8, y + z * 0.9, 4, 4, 0, TAU, 12), { t: at[r[0]], d: 0.3, w: 1.3 }); y += z * 1.42; });
      var zg = []; for (i = 0; i <= 24; i++) zg.push([X0 + R * i / 24, y + 8 + (i % 2 ? 5 : 0)]); mark(zg, { t: at[n - 1], d: 0.7, w: 1.2 });
    } else if (lay === 'route') {
      var st2 = units(); while (st2.length > 4) { var a1i = 0, mn = 1e9; for (i = 0; i < st2.length - 1; i++) { var l3 = st2[i].concat(st2[i + 1]).reduce(function (a, z) { return a + words[z].length + (isKey(z) ? 3 : 0); }, 0); if (l3 < mn) { mn = l3; a1i = i; } } st2.splice(a1i, 2, st2[a1i].concat(st2[a1i + 1])); }
      var rh = Z / st2.length, dots = [];
      st2.forEach(function (r, q) { var key = r.some(isKey), f = key ? 'big' : 'small', z = fit(r, f, R * 0.7, Math.min(rh * 0.82, key ? W * 0.15 : bs)), yy = Y0 + rh * (q + 0.5), dx = q % 2 ? X1 - 22 : X0 + 22; dots.push([dx, yy, at[r[0]]]); put(r, f, z, dx + (q % 2 ? -18 : 18), yy, q % 2); mark(arcPts(dx, yy, key ? 7 : 5, key ? 7 : 5, 0, TAU, 14), { t: at[r[0]], d: 0.25, w: 1.8 }); });
      for (i = 0; i < dots.length - 1; i++) { var a2 = dots[i], b2 = dots[i + 1], pp = [], u; for (u = 0; u <= 16; u++) { var v = u / 16, h1 = v * v * (3 - 2 * v), sg = i % 2 ? -1 : 1; pp.push([a2[0] + (b2[0] - a2[0]) * v - 0 * sg, a2[1] + 9 + (b2[1] - a2[1] - 18) * h1]); } mark(pp, { t: b2[2] - 0.35, d: 0.4, w: 2, dash: [0.1, 6] }); }
    } else if (lay === 'whisper') {
      var sw = bs * 0.92, wd = R * 0.6, hw = mixH(all, sw, sw * 1.5, wd), sd = st.index % 2; y = Y0 + (Z - hw) * (sd ? 0.75 : 0.2); mix(all, sw, sw * 1.5, wd, sd ? X1 - 6 : X0 + 6, y, sd);
      var wb = box(G); [0, 9].forEach(function (d) { mark(arcPts(wb[0] + 6 + d, wb[1] - 9, 4, 7, Math.PI * 1.45, Math.PI * 0.75, 10), { t: at[0], d: 0.4, w: 1.8 }); mark(arcPts(wb[2] - 6 - d, wb[3] + 9, 4, 7, Math.PI * 0.45, Math.PI * -0.25, 10), { t: at[n - 1] + 0.2, d: 0.4, w: 1.8 }); });
    } else { /* smile, wave */
      var tr0 = lay === 'wave' ? 0.06 : 0, sz = bs * (loud ? 1.35 : 1.15), rw = wrap(all, 'small', sz, R * 0.94, tr0), amp = lay === 'smile' ? W * 0.085 : sz * 0.42, hhh = 0;
      rw = K.length && lay === 'smile' && (B.length || A.length) ? [B, K, A].filter(function (r) { return r.length; }) : rw; var zq = rw.map(function (r) { var key = r.some(isKey), z = fit(r, key ? 'big' : 'small', R * 0.92, r.every(isKey) ? Math.min(W * 0.22, Z * 0.36) : key ? sz * 1.15 : sz, tr0); hhh += z * (lay === 'wave' ? 1.42 : 1.2); return z; }); y = CY - hhh / 2 - amp * 0.3;
      rw.forEach(function (r, q) { var key = r.some(isKey), z = zq[q]; put(r, key ? 'big' : 'small', z, CX, y + z * 0.6, 0.5, { tr: tr0 }); y += z * (lay === 'wave' ? 1.42 : 1.2); });
      if (lay === 'smile') { G.forEach(function (g) { var u = (g.x - CX) / (R / 2); g.y += amp * (0.7 - u * u); g.rot = -u * amp * 4 / R; }); mark([-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map(function (u) { return [CX + u * R * 0.36, y + 6 + amp * (0.7 - u * u * 0.9)]; }), { t: at[n - 1], d: 0.5, w: 2 }); }
      else G.forEach(function (g) { var ph = g.x / W * TAU * 1.25; g.y += Math.sin(ph) * amp; g.rot = Math.cos(ph) * 0.2; g.s *= 1 + 0.12 * Math.sin(ph + 1.2); });
    }

    function turn(a) { G.forEach(function (g) { var dx = g.x - CX, dy = g.y - CY; g.x = CX + dx * Math.cos(a) - dy * Math.sin(a); g.y = CY + dx * Math.sin(a) + dy * Math.cos(a); g.rot += a; }); P.forEach(function (m) { m.p = m.p.map(function (q) { var dx = q[0] - CX, dy = q[1] - CY; return [CX + dx * Math.cos(a) - dy * Math.sin(a), CY + dx * Math.sin(a) + dy * Math.cos(a)]; }); }); }
    function box(L) { var b = [1e9, 1e9, -1e9, -1e9]; L.forEach(function (g) { var hw2 = (g.box || Math.max(M(g.ch, g.f), 0.5) * g.s) / 2 * (Math.abs(Math.cos(g.rot)) + 0.3 * Math.abs(Math.sin(g.rot))) + Math.abs(g.kx) * g.s * 0.4, hh2 = (g.box || g.s * 0.92) / 2 + Math.abs(Math.sin(g.rot)) * g.s * 0.2; b[0] = Math.min(b[0], g.x - hw2); b[2] = Math.max(b[2], g.x + hw2); b[1] = Math.min(b[1], g.y - hh2); b[3] = Math.max(b[3], g.y + hh2); }); return b; }

    /* 크게 보일 낱말에 뜻을 입힌다 */
    var kind = K.length && lay !== 'aside' ? meaning(K.map(function (i) { return words[i]; }).join(' ')) : '', KG = G.filter(function (g) { return g.key && !g.echo; }), p0 = P.length;
    if (kind && KG.length) {
      var kb = box(KG), kw2 = kb[2] - kb[0], kh = kb[3] - kb[1], kcx = (kb[0] + kb[2]) / 2, tk = at[k0] + 0.18, flat = !/columns|badge|tiles|slant/.test(lay), ks = KG[0].s, room = kh < Z * 0.5;
      if (kind === 'smoke') KG.forEach(function (g) { if (g.m === 'fill') g.m = 'soft'; g.smoke = 1; });
      if (kind === 'flame') { KG.forEach(function (g) { if (g.m === 'fill') g.m = 'flame'; }); if (flat) [-0.32, 0.02, 0.34].forEach(function (u, q) { var x = kcx + u * kw2, h3 = ks * (q === 1 ? 0.55 : 0.38), b3 = kb[1] + 2; var fp = [], z8; for (z8 = 0; z8 <= 18; z8++) { var v8 = z8 / 18, wd8 = Math.sin(Math.min(1, v8 * 1.15) * Math.PI) * (v8 < 0.5 ? 1 : 0.8), side8 = v8 < 0.5 ? -1 : 1, up8 = 1 - Math.abs(v8 * 2 - 1); fp.push([x + side8 * h3 * 0.24 * Math.sin(up8 * Math.PI) * (0.6 + 0.4 * wd8) + h3 * 0.16 * up8 * up8, b3 - h3 * Math.pow(up8, 1.2)]); } mark(fp, { t: tk + q * 0.08, d: 0.35, w: 1.6, kind: 'lick' }); }); }
      if (kind === 'tumble') KG.forEach(function (g) { g.tip = (g.ci % 2 ? -1 : 1) * (0.5 + 0.12 * g.ci); });
      if (kind === 'run' && flat) { KG.forEach(function (g) { g.kx = -0.26; }); [0.3, 0.58, 0.84].forEach(function (u, q) { lineTo(kb[0] - 4, kb[1] + kh * u, Math.max(3, kb[0] - ks * (0.9 - 0.2 * q)), kb[1] + kh * u, { t: tk + q * 0.05, d: 0.2, w: 1.7 }); }); }
      if (kind === 'rise' && flat) KG.forEach(function (g) { var u = KG.length > 1 ? KG.indexOf(g) / (KG.length - 1) - 0.5 : 0; g.y -= u * ks * 0.3; g.rot -= 0.05; });
      if (kind === 'loud' && flat) { KG.forEach(function (g) { var u = KG.length > 1 ? KG.indexOf(g) / (KG.length - 1) : 1; g.s *= 0.86 + 0.2 * u; }); [0.5, 0.8, 1.1].forEach(function (u, q) { mark(arcPts(Math.min(W - 6 - ks * u * 0.5, kb[2] - ks * 0.1), (kb[1] + kb[3]) / 2, ks * u * 0.5, ks * u * 0.6, -0.7, 0.7, 8), { t: tk + q * 0.08, d: 0.2, w: 1.7 }); }); }
      if (kind === 'smile' && flat && lay !== 'smile') { KG.forEach(function (g) { var u = (g.x - kcx) / Math.max(1, kw2 / 2); g.y += ks * 0.1 * (0.5 - u * u); g.rot -= u * 0.12; }); mark(arcPts(kcx, kb[3] - ks * 0.12, Math.min(kw2 * 0.34, ks * 0.9), ks * 0.28, Math.PI * 0.88, Math.PI * 0.12, 14), { t: tk, d: 0.35, w: 2.2 }); }
      if (kind === 'steam') [-0.22, 0, 0.22].forEach(function (u, q) { var x = kcx + u * Math.min(kw2, ks * 2.4), p = []; for (var v2 = 0; v2 <= 12; v2++) p.push([x + Math.sin(v2 / 12 * TAU * 0.9 + q) * ks * 0.07, kb[1] + 2 - v2 / 12 * ks * 0.6]); mark(p, { t: tk + q * 0.12, d: 0.8, w: 2, kind: 'steam' }); });
      if (kind === 'beat' && room) { var hr = Math.min(ks * 0.62, 34), hx = lay === 'badge' ? kcx : clamp(kb[2] + hr * 0.5, 0, W - hr - 4), hy = kb[1] - (lay === 'badge' ? hr * 0.55 : hr * 0.1), hp = []; for (var a3 = 0; a3 <= 28; a3++) { var th2 = a3 / 28 * TAU, sx = Math.sin(th2); hp.push([hx + hr * 0.5 * sx * sx * sx, hy - hr * 0.032 * (13 * Math.cos(th2) - 5 * Math.cos(2 * th2) - 2 * Math.cos(3 * th2) - Math.cos(4 * th2))]); } mark(hp, { t: tk, d: 0.5, w: 1.8, kind: 'beat' }); }
      if (kind === 'shine') for (i = 0; i < 9; i++) { var a4 = Math.PI * (1.08 + 0.84 * i / 8), ex = kw2 / 2 + 5, ey = kh / 2 + 5; if (lay === 'columns') break; mark([[kcx + Math.cos(a4) * ex, kb[1] + kh / 2 + Math.sin(a4) * ey], [kcx + Math.cos(a4) * (ex + ks * 0.22), kb[1] + kh / 2 + Math.sin(a4) * (ey + ks * (i % 2 ? 0.16 : 0.3))]], { t: tk + i * 0.03, d: 0.2, w: 1.6 }); }
      if (kind === 'star') [[-0.02, -0.12, 0.17], [1.02, 0.12, 0.12], [0.8, -0.3, 0.09]].forEach(function (z, q) { var x = clamp(kb[0] + kw2 * z[0], 12, W - 12), y5 = kb[1] + kh * z[1], r5 = Math.max(5, ks * z[2]), p = []; for (var j = 0; j <= 8; j++) { var a5 = j * TAU / 8, r6 = j % 2 ? r5 * 0.3 : r5; p.push([x + Math.sin(a5) * r6, y5 - Math.cos(a5) * r6]); } mark(p, { t: tk + q * 0.12, d: 0.3, w: 1.5 }); });
      if (kind === 'road' && flat && lay !== 'route') { var rp = []; for (i = 0; i <= 20; i++) rp.push([X0 + R * i / 20, kb[3] + 7 + Math.sin(i / 20 * TAU) * 4]); mark(rp, { t: tk, d: 0.8, w: 2.2, dash: [0.1, 7] }); }
      if (kind === 'again' && flat) { var ra = Math.min(ks * 0.3, 15), ax = kb[2] + ra * 1.4 < W - 4 ? kb[2] + ra * 1.3 : kb[0] - ra * 1.3, ay = kb[1] + ra * 0.6, ae = 1.45 * Math.PI; if (ax > ra) { mark(arcPts(ax, ay, ra, ra, -0.2 * Math.PI, ae - 0.2 * Math.PI, 18), { t: tk, d: 0.5, w: 2 }); var tx2 = ax + Math.cos(ae - 0.2 * Math.PI) * ra, ty2 = ay + Math.sin(ae - 0.2 * Math.PI) * ra; mark([[tx2 - ra * 0.5, ty2 - ra * 0.05], [tx2, ty2], [tx2 + ra * 0.05, ty2 + ra * 0.55]], { t: tk + 0.45, d: 0.1, w: 2 }); } }
      if (kind === 'still') { var c5 = Math.min(12, kh * 0.3), e5 = 5; [[0, 1, 0, 1], [2, -1, 1, 1], [2, -1, 3, -1], [0, 1, 3, -1]].forEach(function (z) { var x = kb[z[0]] - z[1] * e5, y6 = kb[z[2] === 1 ? 1 : z[2] === 3 ? 3 : 1] - z[3] * e5; mark([[x + z[1] * c5, y6], [x, y6], [x, y6 + z[3] * c5]], { t: tk, d: 0.2, w: 2 }); }); }
      if (kind === 'open' && flat) [-1, 1].forEach(function (d) { var x = d < 0 ? kb[0] - 5 : kb[2] + 5; mark([[x - d * 6, kb[1]], [x, kb[1]], [x, kb[3]], [x - d * 6, kb[3]]], { t: tk, d: 0.4, w: 1.7, kind: d < 0 ? 'openL' : 'openR' }); });
      if (kind === 'together' && flat) { var r7 = Math.min(ks * 0.24, 13), x7 = clamp(kb[2] - r7, r7 * 2.6, W - r7 * 2.6 - 4), y7 = kb[1] - r7 * 0.5; mark(arcPts(x7 - r7 * 0.6, y7, r7, r7, 0, TAU, 20), { t: tk, d: 0.4, w: 1.6 }); mark(arcPts(x7 + r7 * 0.6, y7, r7, r7, Math.PI, Math.PI * 3, 20), { t: tk + 0.15, d: 0.4, w: 1.6 }); }
      if (kind === 'day' && flat) { var r8 = Math.min(ks * 0.26, 15), x8 = clamp(kb[0] + r8 * 1.5, r8 * 1.8, W - r8 * 2), y8 = kb[1] + 1; mark(arcPts(x8, y8, r8, r8, Math.PI, TAU, 14), { t: tk, d: 0.35, w: 1.8 }); for (i = 1; i < 6; i++) { var a8 = Math.PI * (1 + i / 6); mark([[x8 + Math.cos(a8) * r8 * 1.3, y8 + Math.sin(a8) * r8 * 1.3], [x8 + Math.cos(a8) * r8 * 1.65, y8 + Math.sin(a8) * r8 * 1.65]], { t: tk + 0.25 + i * 0.03, d: 0.15, w: 1.6 }); } }
      if (kind === 'hand' && flat) { var hq = []; for (i = 0; i <= 16; i++) hq.push([kb[0] + kw2 * (i / 16 * 1.04 - 0.02), kb[3] + 4 + Math.sin(i / 16 * Math.PI) * -3 + (i / 16) * 2]); mark(hq, { t: tk, d: 0.4, w: 3, a: 0.9 }); }
      if (kind === 'say' && flat && lay !== 'bubble' && lay !== 'whisper') [[-1, kb[0] - 2, kb[1]], [1, kb[2] + 2, kb[3] - ks * 0.2]].forEach(function (z) { [0, 1].forEach(function (q) { mark(arcPts(z[1] + z[0] * q * 8, z[2] + 2, 4.5, 8, Math.PI * (z[0] < 0 ? 1.45 : 1.6), Math.PI * (z[0] < 0 ? 0.75 : 2.35), 8), { t: tk, d: 0.25, w: 2 }); }); });
    }

    var small = G.filter(function (g) { return !g.key; });
    P = P.filter(function (m, q) { return q < p0 || !m.p.some(function (c) { return small.some(function (g) { return Math.abs(c[0] - g.x) < g.s * 0.5 && Math.abs(c[1] - g.y) < g.s * 0.46; }); }); }); /* 뜻 그림이 다른 글자를 덮으면 그리지 않는다 */

    /* 자리 밖으로 나가면 통째로 줄이고 옮긴다 */
    var fb = box(G), k6 = Math.min(1, (W - 12) / (fb[2] - fb[0]), (Y1 - Y0) / (fb[3] - fb[1])), mx = (fb[0] + fb[2]) / 2, my = (fb[1] + fb[3]) / 2;
    var nx = clamp(mx, 6 + (fb[2] - fb[0]) * k6 / 2, W - 6 - (fb[2] - fb[0]) * k6 / 2), ny = clamp(my, Y0 + (fb[3] - fb[1]) * k6 / 2, Y1 - (fb[3] - fb[1]) * k6 / 2);
    G.forEach(function (g) { g.x = nx + (g.x - mx) * k6; g.y = ny + (g.y - my) * k6; g.s *= k6; if (g.box) g.box *= k6; });
    P.forEach(function (m) { m.p = m.p.map(function (q) { return [nx + (q[0] - mx) * k6, clamp(ny + (q[1] - my) * k6, 2, H * SHARE - 2)]; }); });
    var cent = {}; G.forEach(function (g) { var c = cent[g.word] || (cent[g.word] = [0, 0]); c[0] += g.x; c[1]++; });
    G.forEach(function (g, q) { g.i = q; g.wx = cent[g.word][0] / cent[g.word][1]; });
    return { glyphs: G, marks: P, meaning: kind };
  }

  var api = { BOOK: BOOK, KEYS: KEYS, PLAIN: PLAIN, MEAN: MEAN, LUM: LUM, LEAD: LEAD, SHARE: SHARE, TOP: TOP, BOTTOM: BOTTOM, meaning: meaning, plan: plan, arrange: arrange, suits: suits, timesOf: timesOf, keyWords: keyWords, wordsOf: wordsOf, colorsOf: colorsOf, dim: dim, luminance: luminance };
  root.GEM_LYRIC_TYPE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
