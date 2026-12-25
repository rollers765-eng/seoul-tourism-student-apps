/* 곡 시작 전 드럼스틱 네 박자 세기 (11·12·13번이 똑같은 파일을 하나씩 갖는다)
 * - 곡의 첫 박(first) 바로 앞 네 박에 스틱 소리를 놓아, 마지막 「1」 다음 박에 노래가 나온다.
 * - 아주 빠른 곡은 한 박 건너 하나씩 세어(드러머가 반 박자로 세듯) 서두르지 않게 한다.
 * - 시각은 모두 곡 시각(초)이다. 0보다 앞(음수)이 세는 시간이고 채보·판정 시각은 바꾸지 않는다.
 * - 스틱 소리는 여기서 직접 계산해 만든다(녹음이나 남의 음원 없음). */
(function (root) {
  'use strict';
  var MIN_STEP = 0.42, MAX_STEP = 0.95, MIN_BREATH = 0.7, MIN_LEAD = 2.8, DIGITS = ['4', '3', '2', '1'];

  /* beat: 한 박의 길이(초), first: 곡에서 첫 박이 오는 시각(초) */
  function plan(beat, first) {
    var step = Number(beat), at = Number(first);
    if (!(step > 0) || !isFinite(step)) step = 0.5;
    if (!(at > 0) || !isFinite(at)) at = 0;
    while (step < MIN_STEP) step *= 2;
    while (step > MAX_STEP) step /= 2;
    /* 첫 스틱 앞에 손을 올릴 틈을 둔다. 화면이 바뀌고 노래가 나오기까지 적어도 2.8초 */
    var breath = Math.max(MIN_BREATH, MIN_LEAD - 4 * step);
    return {
      step: step, first: at,
      clicks: DIGITS.map(function (_, i) { return at - (4 - i) * step; }),
      lead: Math.max(0.1, 4 * step + breath - at)
    };
  }
  /* 지금 보여 줄 것: 'ready' | '4' | '3' | '2' | '1' | '' */
  function cue(p, t) {
    if (!p || t >= p.first) return '';
    for (var i = 3; i >= 0; i--) if (t >= p.clicks[i]) return DIGITS[i];
    return 'ready';
  }

  /* 나무 스틱 두 개가 맞부딪는 짧고 마른 소리 */
  var made = null, madeFor = null;
  function samples(rate) {
    var n = Math.ceil(rate * 0.13), dry = new Float32Array(n), out = new Float32Array(n), seed = 0x5a17c3, last = 0, i, k, peak = 0;
    var modes = [[1180, 0.34, 0.017], [2290, 1, 0.0125], [3470, 0.62, 0.009], [5150, 0.36, 0.006], [7600, 0.16, 0.0035]];
    for (i = 0; i < n; i++) {
      var t = i / rate, v = 0;
      for (k = 0; k < modes.length; k++) v += modes[k][1] * Math.exp(-t / modes[k][2]) * Math.sin(2 * Math.PI * modes[k][0] * t);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      var noise = seed / 2147483648 - 1;
      v += (noise - last) * 0.55 * Math.exp(-t / 0.0014); last = noise;
      dry[i] = Math.tanh(v * 1.1) * Math.min(1, t / 0.00025);
    }
    /* 무대에서 치는 듯한 아주 짧은 울림 */
    var room = [[0, 1], [0.0113, 0.16], [0.0187, 0.12], [0.0291, 0.08], [0.0437, 0.05]];
    for (k = 0; k < room.length; k++) { var d = Math.round(room[k][0] * rate); for (i = d; i < n; i++) out[i] += dry[i - d] * room[k][1]; }
    for (i = 0; i < n; i++) { out[i] *= Math.min(1, (n - 1 - i) / (rate * 0.02)); peak = Math.max(peak, Math.abs(out[i])); }
    for (i = 0; i < n; i++) out[i] *= 0.9 / peak;
    return out;
  }
  function stick(ctx) {
    if (made && madeFor === ctx) return made;
    var pcm = samples(ctx.sampleRate), buf = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
    buf.getChannelData(0).set(pcm);
    made = buf; madeFor = ctx;
    return buf;
  }
  /* zero: 곡 시각 0초가 되는 ctx 시각. 만든 소리들을 돌려주므로 그만둘 때 stop() 할 수 있다. */
  function schedule(ctx, dest, zero, p, volume) {
    var buf = stick(ctx), rates = [1, 0.985, 1.01, 1], levels = [1, 0.9, 0.95, 1], nodes = [];
    p.clicks.forEach(function (at, i) {
      var when = zero + at;
      if (when < ctx.currentTime - 0.01) return;
      var src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; src.playbackRate.value = rates[i];
      g.gain.value = levels[i] * (volume == null ? 0.65 : volume);
      src.connect(g); g.connect(dest);
      src.start(Math.max(when, ctx.currentTime));
      nodes.push(src);
    });
    return nodes;
  }

  /* ---- 화면: 큰 숫자와 박마다 맞부딪는 스틱 두 개 ---- */
  var CSS = '.count-in{position:absolute;left:0;right:0;top:22%;z-index:6;pointer-events:none;text-align:center;line-height:1;font-weight:900;color:var(--count-in,#ffe27a);transition:opacity .16s}' +
    '.count-in[hidden]{display:none}' +
    '.count-in b{display:block;font-size:clamp(84px,17vh,150px);font-weight:900;letter-spacing:-.02em;text-shadow:0 3px 0 rgba(0,0,0,.5),0 0 26px rgba(0,0,0,.65),0 0 22px var(--count-in-glow,rgba(255,196,84,.55));will-change:transform}' +
    '.count-in.ready b{font-size:clamp(30px,6vh,52px);letter-spacing:.06em;padding:.5em 0}' +
    '.count-in svg{display:block;width:clamp(96px,17vh,140px);height:auto;margin:0 auto -.1em;overflow:visible;filter:drop-shadow(0 2px 3px rgba(0,0,0,.55))}' +
    '.count-in .hit{opacity:0}';
  var STICKS = '<svg viewBox="0 0 140 74" aria-hidden="true"><g class="l"><path d="M14 70 62 24" stroke="#c98a45" stroke-width="8" stroke-linecap="round"/><path d="M14 68 60 24" stroke="#f0c48a" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="66" cy="20" rx="7" ry="5" transform="rotate(-44 66 20)" fill="#f3d3a2"/></g>' +
    '<g class="r"><path d="M126 70 78 24" stroke="#b97a38" stroke-width="8" stroke-linecap="round"/><path d="M126 68 80 24" stroke="#e8b777" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="74" cy="20" rx="7" ry="5" transform="rotate(44 74 20)" fill="#f3d3a2"/></g>' +
    '<path class="hit" d="M70 8V-6M56 11 48 0M84 11 92 0" stroke="#fff4cf" stroke-width="4" stroke-linecap="round"/></svg>';
  /* host 안에 만들어 두고, 매 장면 show(plan, 곡 시각, 움직임 줄이기)를 부른다 */
  function view(host, readyText) {
    var doc = host && host.ownerDocument, box = null, num, left, right, hit, now = '';
    function build() {
      if (!doc.getElementById('count-in-style')) {
        var st = doc.createElement('style'); st.id = 'count-in-style'; st.textContent = CSS; doc.head.appendChild(st);
      }
      box = doc.createElement('div'); box.className = 'count-in'; box.hidden = true; box.setAttribute('aria-hidden', 'true');
      box.innerHTML = STICKS + '<b></b>';
      host.appendChild(box);
      num = box.querySelector('b'); left = box.querySelector('.l'); right = box.querySelector('.r'); hit = box.querySelector('.hit');
    }
    function hide() { now = ''; if (box && !box.hidden) box.hidden = true; }
    function show(p, t, reduced) {
      var c = cue(p, t);
      if (!c) { hide(); return; }
      if (!box) { if (!doc) return; build(); }
      if (c !== now) {
        now = c; box.hidden = false; box.classList.toggle('ready', c === 'ready');
        num.textContent = c === 'ready' ? (readyText || 'READY') : c;
      }
      /* 다음 박을 향해 벌어졌다가 박에 딱 맞부딪는다 */
      var i = c === 'ready' ? -1 : DIGITS.indexOf(c), age = i < 0 ? 9 : t - p.clicks[i], next = i < 3 ? p.clicks[i + 1] - t : 9;
      var open = reduced ? 0 : Math.min(1, age / (p.step * 0.45), next / (p.step * 0.22));
      open = Math.max(0, open);
      left.setAttribute('transform', 'rotate(' + (-15 * open).toFixed(1) + ' 14 70)');
      right.setAttribute('transform', 'rotate(' + (15 * open).toFixed(1) + ' 126 70)');
      hit.style.opacity = i < 0 ? '0' : Math.max(0, 1 - age / 0.13).toFixed(2);
      num.style.transform = reduced || i < 0 ? '' : 'scale(' + (1 + 0.22 * Math.max(0, 1 - age / 0.16)).toFixed(3) + ')';
      var end = p.first - t;
      box.style.opacity = i === 3 && end < 0.16 ? Math.max(0, end / 0.16).toFixed(2) : '1';
    }
    return { show: show, hide: hide };
  }

  var api = { plan: plan, cue: cue, samples: samples, schedule: schedule, view: view };
  root.COUNT_IN = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
