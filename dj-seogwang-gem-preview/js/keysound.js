/* keysound.js — 13번 DJ서광비트Gem 타건음 (2026-12-24, 클로드 듀엣)
 *
 * 누르고 뗄 때 나는 소리를 여기서 직접 계산해 만든다. 녹음이나 남의 음원·샘플은 쓰지 않는다.
 *  - drum(드럼, 기본, 2026-12-25): 실제 드럼 세트처럼 킥 '쿵', 스네어 '짝', 닫힌 하이햇 '치', 열린 하이햇 '쨍'.
 *    노트마다 그 자리에서 노래의 드럼이 내는 것과 같은 종류가 울린다(채보의 d). 노래 소리는 건드리지 않고 위에 얹기만 한다.
 *  - blue(청축): 안쪽 딸깍이가 튕기는 높고 또렷한 '찰'(3~8kHz)이 먼저, 0.01초쯤 뒤 키가 바닥에 닿는 '칵'이 이어진다.
 *    뗄 때는 딸깍이가 되돌아오는 작고 가벼운 '틱'.
 *  - stone(디딤돌축): 딸깍이가 없는 축. 자갈끼리 부딪치듯 둥글고 단단한 중저음 알갱이 세 개가 0.03초 안에 '오-도-독' 이어진다.
 *    뗄 때는 가벼운 '톡'.
 *  - 진짜 키보드처럼 칸마다 높이가 조금씩 다르고(왼쪽이 낮음), 같은 칸도 세 가지 소리를 번갈아 쓰며 칠 때마다 높이와 크기가 살짝 달라진다.
 *  - 휴대폰 스피커가 잘 내는 500Hz 위쪽에 힘을 실었고, 첫 표본부터 바로 울린다(앞에 빈 시간이 없음).
 *  - MAX 100%는 또렷하게, 판정이 낮을수록 살살 누른 듯 둔하고 작게. 노트가 없는 곳을 누르면 아주 작게.
 */
(function (root) {
  'use strict';

  var LANES = 6, TAKES = 3, SETS = ['drum', 'blue', 'stone'];
  var DRUMS = ['kick', 'snare', 'hat', 'open'], DRUM_GAIN = [0.54, 0.56, 0.88, 0.72]; /* 채보의 d: 0 쿵, 1 짝, 2 치, 3 쨍 */
  /* 칸별 높이 배율. 키캡 크기와 자리가 달라 소리가 조금씩 다른 것을 흉내 낸다. */
  var LANE_TUNE = [0.89, 0.94, 0.98, 1.03, 1.08, 1.14];

  function noise(seed) {
    var s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2147483648 - 1; };
  }
  /* 2차 필터(RBJ) 하나를 그 자리에서 적용 */
  function filter(x, sr, type, f, q) {
    var w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, b0, b1, b2;
    if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); }
    else if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; }
    else { b0 = al; b1 = 0; b2 = -al; }
    var x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < x.length; i++) {
      var v = x[i], y = (b0 * v + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0;
      x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
    }
    return x;
  }

  /* o: hz(북 높이) len(초) decay(몸통이 줄어드는 빠르기) sweep(처음에 얼마나 높게 시작하나)
   *    drive(배음) knock('탁' 크기) click(첫 닿는 소리) level(최종 최대값) dull(윗소리를 자르는 Hz) */
  function drum(sr, o) {
    var n = Math.ceil(sr * o.len), out = new Float32Array(n), rnd = noise(o.seed || 7), i, t;
    var phase = 0, kPhase = 0, kHz = o.knockHz || 230 + o.hz * 1.9;
    for (i = 0; i < n; i++) {
      t = i / sr;
      phase += 2 * Math.PI * o.hz * (1 + o.sweep * Math.exp(-t / 0.016)) / sr;
      kPhase += 2 * Math.PI * kHz * (1 + 0.35 * Math.exp(-t / 0.006)) / sr;
      var body = Math.cos(phase) * Math.exp(-t / o.decay);
      var knock = Math.cos(kPhase) * Math.exp(-t / (o.knockDecay || 0.034)) * o.knock;
      out[i] = Math.tanh(o.drive * (body + 0.18 * body * body)) / Math.tanh(o.drive) + knock;
    }
    var hit = new Float32Array(n);
    for (i = 0; i < n && i < sr * 0.03; i++) hit[i] = rnd() * Math.exp(-(i / sr) / 0.0045);
    filter(hit, sr, 'bp', o.clickHz || 2300, 0.8);
    var air = null;
    if (o.air) {
      air = new Float32Array(n);
      for (i = 0; i < n; i++) air[i] = rnd() * Math.exp(-(i / sr) / o.air.decay);
      filter(air, sr, 'bp', o.air.hz, 0.7);
    }
    for (i = 0; i < n; i++) out[i] += hit[i] * o.click + (air ? air[i] * o.air.level : 0);
    filter(out, sr, 'hp', 48, 0.7);
    if (o.dull) filter(out, sr, 'lp', o.dull, 0.7);
    var peak = 0;
    var fade = Math.floor(sr * 0.012), rise = Math.max(1, Math.floor(sr * 0.0006));
    for (i = 0; i < n; i++) {
      if (i < rise) out[i] *= (i + 1) / rise;          /* 0.6ms: '틱' 잡음만 막고 늦게 들리지 않는 길이 */
      if (i >= n - fade) out[i] *= (n - i) / fade;
      peak = Math.max(peak, Math.abs(out[i]));
    }
    for (i = 0; i < n; i++) out[i] *= o.level / (peak || 1);
    return out;
  }

  /* 단단한 물체가 한 번 부딪히는 소리: 어울리지 않는 울림 몇 개 + 닿는 순간의 짧은 잡음 */
  function knock(out, sr, at, o, rnd) {
    var s0 = Math.floor(at * sr), i, m;
    for (m = 0; m < o.modes.length; m++) {
      var hz = o.modes[m][0] * o.tune * (1 + 0.012 * rnd()), amp = o.modes[m][1] * o.gain, tau = o.modes[m][2], w = 2 * Math.PI * hz / sr;
      if (hz > sr * 0.45) continue;
      var end = Math.min(out.length, s0 + Math.ceil(sr * tau * 7));
      for (i = s0; i < end; i++) out[i] += Math.cos(w * (i - s0)) * amp * Math.exp(-(i - s0) / sr / tau);
    }
    var n = Math.min(out.length - s0, Math.ceil(sr * o.noise[2] * 7)); if (n <= 0) return;
    var x = new Float32Array(n);
    for (i = 0; i < n; i++) x[i] = rnd() * Math.exp(-i / sr / o.noise[2]);
    filter(x, sr, 'bp', o.noise[0] * o.tune, o.noise[3] || 0.7);
    for (i = 0; i < n; i++) out[s0 + i] += x[i] * o.noise[1] * o.gain;
  }
  /* 부품별 울림: [Hz, 세기, 줄어드는 시간(초)] · noise: [가운데 Hz, 세기, 시간, 폭] */
  var CLICK = { modes: [[3150, 0.62, 0.0036], [4420, 0.5, 0.0028], [6050, 0.32, 0.002], [1980, 0.22, 0.004]], noise: [5200, 1.7, 0.0016] };
  var BOTTOM = { modes: [[1240, 0.62, 0.0085], [1830, 0.46, 0.006], [2650, 0.26, 0.004], [430, 0.24, 0.013], [225, 0.16, 0.016]], noise: [2300, 0.9, 0.0028] };
  var RESET = { modes: [[3700, 0.5, 0.0026], [5200, 0.3, 0.002], [1650, 0.4, 0.005]], noise: [4600, 1.0, 0.0014] };
  var PEBBLE = { modes: [[540, 0.8, 0.017], [910, 0.62, 0.011], [1390, 0.42, 0.0075], [2050, 0.22, 0.0045], [205, 0.36, 0.026]], noise: [1700, 0.85, 0.0026] };
  var GRAIN = { modes: [[1080, 0.6, 0.0065], [1620, 0.5, 0.005], [2440, 0.32, 0.0032], [640, 0.4, 0.008]], noise: [2600, 1.0, 0.0018] };

  /* 금속판 울림: 어울리지 않는 네모파 여섯 개. 하이햇과 심벌의 '치-' 바탕 */
  function metal(n, sr, tune, rnd) {
    var hz = [205.3, 304.4, 369.6, 522.7, 540, 800], x = new Float32Array(n), ph = hz.map(function () { return 0.5 + 0.5 * rnd(); });
    for (var i = 0; i < n; i++) { var v = 0; for (var k = 0; k < 6; k++) v += ((ph[k] + i * hz[k] * tune * 1.62 / sr) % 1) < 0.5 ? 1 : -1; x[i] = v / 6; }
    return x;
  }
  function drumKit(sr, kind, take) {
    var rnd = noise(3000 + kind.length * 97 + kind.charCodeAt(0) * 13 + take * 7919), i, t, n, out, x, tune = 1 + (take - 1) * 0.018;
    for (i = 0; i < 9; i++) rnd();
    if (kind === 'kick') return drum(sr, { hz: 51 * tune, len: 0.3, decay: 0.105, sweep: 3.4, drive: 2.8, knock: 0.62, knockHz: 440 * tune, knockDecay: 0.016, click: 2.6, clickHz: 3400, level: 0.95, seed: 301 + take });
    if (kind === 'snare') {
      n = Math.ceil(sr * 0.24); out = new Float32Array(n); x = new Float32Array(n);
      var a = 0, b = 0;
      for (i = 0; i < n; i++) {
        t = i / sr; var bend = 1 + 0.5 * Math.exp(-t / 0.007);
        a += 2 * Math.PI * 192 * tune * bend / sr; b += 2 * Math.PI * 338 * tune * bend / sr;
        out[i] = 0.75 * Math.sin(a) * Math.exp(-t / 0.05) + 0.42 * Math.sin(b) * Math.exp(-t / 0.032);
        x[i] = rnd() * (0.85 * Math.exp(-t / 0.058) + 1.3 * Math.exp(-t / 0.0045));
      }
      filter(x, sr, 'hp', 1500, 0.7); filter(x, sr, 'lp', 9500, 0.7);
      for (i = 0; i < n; i++) out[i] += 1.15 * x[i];
      return finish(out, sr, 0.82);
    }
    var open = kind === 'open';
    n = Math.ceil(sr * (open ? 0.42 : 0.09)); out = metal(n, sr, tune, rnd);
    for (i = 0; i < n; i++) { t = i / sr; out[i] = (out[i] + 0.55 * rnd()) * (Math.exp(-t / (open ? 0.12 : 0.017)) + 0.9 * Math.exp(-t / 0.0025)); }
    filter(out, sr, 'hp', open ? 5200 : 6200, 0.8); filter(out, sr, 'hp', 3000, 0.7);
    return finish(out, sr, open ? 0.42 : 0.44);
  }

  function part(p, tune, gain) { return { modes: p.modes, noise: p.noise, tune: tune, gain: gain }; }
  function finish(out, sr, level, dull) {
    filter(out, sr, 'hp', 110, 0.7);
    if (dull) filter(out, sr, 'lp', dull, 0.7);
    var n = out.length, fade = Math.floor(sr * 0.01), rise = Math.max(1, Math.floor(sr * 0.0003)), peak = 0, i;
    for (i = 0; i < n; i++) {
      if (i < rise) out[i] *= (i + 1) / rise;
      if (i >= n - fade) out[i] *= (n - i) / fade;
      out[i] = Math.tanh(1.5 * out[i]);              /* 꼭대기만 눌러 작은 스피커에서도 단단하게 */
      peak = Math.max(peak, Math.abs(out[i]));
    }
    for (i = 0; i < n; i++) out[i] *= level / (peak || 1);
    return out;
  }

  /* 이름 꼴: 세트.종류.칸.번째  예) blue.press.2.0 / stone.up.5.1 / blue.side.0.0 / fever */
  function recipe(name, sr) {
    if (name === 'fever') return drum(sr, { hz: 54, len: 0.95, decay: 0.26, sweep: 2.6, drive: 3.4, knock: 1.1, knockHz: 300, knockDecay: 0.09, click: 2.2, level: 1, air: { hz: 3200, decay: 0.3, level: 0.5 }, seed: 81 });
    var d = /^drum\.(kick|snare|hat|open)\.(\d)$/.exec(name);
    if (d) return drumKit(sr, d[1], Number(d[2]));
    var m = /^(blue|stone)\.(press|soft|up|side|sideUp|holdEnd)\.(\d)\.(\d)$/.exec(name);
    if (!m) return null;
    var blue = m[1] === 'blue', kind = m[2], lane = Number(m[3]), take = Number(m[4]);
    var rnd = noise((blue ? 1000 : 2000) + kind.length * 131 + lane * 17 + take * 7919 + 5), k;
    for (k = 0; k < 9; k++) rnd();
    var wob = function (v, r) { return v * (1 + r * rnd()); };
    var tune = LANE_TUNE[lane] * wob(1, 0.02), big = kind === 'side' || kind === 'sideUp' || kind === 'holdEnd';
    if (big) tune = kind === 'holdEnd' ? 1 : 0.72;   /* 스페이스 바처럼 크고 낮은 키 */
    var out = new Float32Array(Math.ceil(sr * (big ? 0.2 : 0.14)));
    var up = kind === 'up' || kind === 'sideUp';
    if (blue) {
      if (up) {
        knock(out, sr, 0, part(RESET, tune, 0.8), rnd);
        knock(out, sr, wob(0.009, 0.2), part(BOTTOM, tune * 1.32, 0.42), rnd);
        return finish(out, sr, kind === 'up' ? 0.3 : 0.38);
      }
      var soft = kind === 'soft';
      knock(out, sr, 0, part(CLICK, tune, soft ? 0.8 : 1.5), rnd);
      knock(out, sr, 0.0028, part(CLICK, tune * 1.13, soft ? 0.35 : 0.8), rnd);
      knock(out, sr, wob(big ? 0.013 : 0.0105, 0.16), part(BOTTOM, tune, soft ? 0.5 : 0.8), rnd);
      if (big) knock(out, sr, 0.026, part(GRAIN, 0.95, 0.35), rnd);
      if (kind === 'holdEnd') { knock(out, sr, 0.052, part(RESET, 1.12, 1.0), rnd); knock(out, sr, 0.06, part(BOTTOM, 1.35, 0.8), rnd); }
      return finish(out, sr, soft ? 0.6 : 0.8, soft ? 6500 : 0);
    }
    if (up) {
      knock(out, sr, 0, part(GRAIN, tune * 0.92, 0.75), rnd);
      return finish(out, sr, kind === 'up' ? 0.24 : 0.32, 4200);
    }
    var light = kind === 'soft';
    knock(out, sr, 0, part(GRAIN, tune * 0.93, light ? 0.55 : 0.95), rnd);
    knock(out, sr, wob(0.01, 0.12), part(GRAIN, tune * 1.17, light ? 0.36 : 0.85), rnd);
    knock(out, sr, wob(0.021, 0.1), part(PEBBLE, tune, light ? 0.7 : 1.0), rnd);
    if (big) knock(out, sr, 0.04, part(PEBBLE, 0.86, 0.6), rnd);
    if (kind === 'holdEnd') { knock(out, sr, 0.062, part(GRAIN, 1.2, 0.7), rnd); knock(out, sr, 0.074, part(PEBBLE, 1.3, 1.0), rnd); }
    return finish(out, sr, light ? 0.42 : 0.56, light ? 3200 : 5600);
  }

  function namesOf(set) {
    var a = [], i, t;
    if (set === 'drum') { DRUMS.forEach(function (k) { for (t = 0; t < TAKES; t++) a.push('drum.' + k + '.' + t); }); return a; }
    ['press', 'soft', 'up'].forEach(function (k) { for (i = 0; i < LANES; i++) for (t = 0; t < (k === 'press' ? TAKES : 2); t++) a.push(set + '.' + k + '.' + i + '.' + t); });
    ['side', 'holdEnd', 'sideUp'].forEach(function (k) { a.push(set + '.' + k + '.0.0'); });
    return a;
  }
  var NAMES = namesOf('drum').concat(namesOf('blue'), namesOf('stone'), 'fever');

  /* 칸 수가 달라도 왼쪽 끝은 가장 낮은 키, 오른쪽 끝은 가장 높은 키 */
  function keyOfLane(lane, laneCount) {
    var n = Math.max(2, Number(laneCount) || LANES);
    return Math.max(0, Math.min(LANES - 1, Math.round((Number(lane) || 0) * (LANES - 1) / (n - 1))));
  }
  /* DRUM_GAIN: 노래보다 살짝 작게 얹히도록 여섯 곡에서 재어 정한 크기 */
  /* 드럼: 노트에 적힌 종류(d)를 친다. 적혀 있지 않은 채보(직접 넣은 곡)는 왼쪽부터 쿵·짝·치. 뗄 때는 소리 없음 */
  function pickDrum(hit) {
    if (hit.kind === 'up' || hit.kind === 'sideUp') return { name: '', gain: 0, takes: 0 };
    if (hit.kind === 'side') return { name: 'drum.kick', gain: DRUM_GAIN[0], takes: TAKES, with: { name: 'drum.open', gain: DRUM_GAIN[3], takes: TAKES } };
    if (hit.kind === 'holdEnd') return { name: 'drum.hat', gain: 0.6, takes: TAKES };
    var v = Number(hit.value) || 0, d = DRUMS[hit.d] ? hit.d : [0, 0, 1, 1, 2, 2][keyOfLane(hit.lane, hit.laneCount)];
    if (!v) return { name: 'drum.hat', gain: 0.35, takes: TAKES };
    return { name: 'drum.' + DRUMS[d], gain: DRUM_GAIN[d] * (v === 100 ? 1 : v >= 60 ? 0.85 : 0.6), takes: TAKES };
  }
  /* 누른 상황 → {소리 이름 앞부분, 크기, 번갈아 쓸 가짓수}. */
  function pick(hit, set) {
    hit = hit || {}; set = SETS.indexOf(set) >= 0 ? set : SETS[0];
    if (hit.kind === 'fever') return { name: 'fever', gain: 1, takes: 0 };
    if (set === 'drum') return pickDrum(hit);
    if (hit.kind === 'side' || hit.kind === 'holdEnd' || hit.kind === 'sideUp') return { name: set + '.' + hit.kind + '.0', gain: 1, takes: 1 };
    var k = keyOfLane(hit.lane, hit.laneCount), v = Number(hit.value) || 0;
    if (hit.kind === 'up') return { name: set + '.up.' + k, gain: 1, takes: 2 };
    if (v === 100) return { name: set + '.press.' + k, gain: 1, takes: TAKES };
    if (v >= 60) return { name: set + '.press.' + k, gain: 0.76, takes: TAKES };
    return { name: set + '.soft.' + k, gain: v > 0 ? 0.8 : 0.45, takes: 2 };
  }

  /* 재생기. 같은 칸을 빠르게 이어 치면 앞 소리를 짧게 접어 뭉개지지 않게 하고, 같은 소리가 연달아 나오지 않게 고른다. */
  function createPlayer(ctx, dest, random) {
    var buffers = {}, last = {}, turn = {}, sr = ctx.sampleRate, set = SETS[0], warming = 0;
    var rand = random || Math.random;
    function bufferOf(name) {
      if (buffers[name]) return buffers[name];
      var wave = recipe(name, sr); if (!wave) return null;
      var b = ctx.createBuffer(1, wave.length, sr);
      b.getChannelData(0).set(wave);
      return (buffers[name] = b);
    }
    /* 휴대폰에서 화면이 멈칫하지 않게 소리 하나씩 나눠 만든다. 그 사이에 누르면 그 소리만 바로 만든다. */
    function warm() {
      var list = namesOf(set).concat('fever'), i = 0, me = ++warming;
      (function next() {
        while (i < list.length && buffers[list[i]]) i++;
        if (i >= list.length || me !== warming) return;
        bufferOf(list[i++]);
        if (typeof setTimeout === 'function') setTimeout(next, 12); else next();
      })();
    }
    return {
      warm: warm,
      setKind: function (s) { if (SETS.indexOf(s) >= 0 && s !== set) { set = s; if (warming) warm(); } return set; },
      play: function (hit) {
        return sound(pick(hit, set), hit);
      }
    };
    function sound(p, hit) {
        var name = p.name;
        if (!name) return 'none';
        if (p.with) sound(p.with, hit);
        if (p.takes) {
          var t = p.takes > 1 && turn[name] != null ? (turn[name] + 1 + Math.floor(rand() * (p.takes - 1))) % p.takes : Math.floor(rand() * p.takes);
          turn[name] = t; name += '.' + t;
        }
        var buffer = bufferOf(name); if (!buffer) return null;
        var now = ctx.currentTime, slot = name === 'fever' ? 'fever' : /^drum/.test(name) ? name.split('.')[1].replace('open', 'hat') : hit.kind === 'side' || hit.kind === 'sideUp' || hit.kind === 'holdEnd' ? hit.kind : 'lane' + keyOfLane(hit.lane, hit.laneCount);
        var prev = last[slot];
        if (prev && prev.end > now) { try { prev.gain.gain.setTargetAtTime(0, now, 0.006); prev.src.stop(now + 0.04); } catch (e) {} }
        var src = ctx.createBufferSource(), gain = ctx.createGain();
        src.buffer = buffer;
        if (p.takes) { gain.gain.value = p.gain * (0.9 + 0.1 * rand()); if (src.playbackRate) src.playbackRate.value = 0.975 + 0.05 * rand(); }
        src.connect(gain); gain.connect(dest); src.start();
        last[slot] = { src: src, gain: gain, end: now + buffer.length / sr };
        return name;
    }
  }

  /* 노래와 타격음이 겹쳐 소리가 깨지지 않게 하는 곡선. 0.8까지는 그대로 지나가고 그 위만 부드럽게 눌린다(지연 없음).
   * 입력 ±2를 ±1 칸에 담으므로 앞에서 0.5배로 줄여 넣는다. */
  function limiterCurve() {
    var n = 4097, c = new Float32Array(n), knee = 0.8;
    for (var i = 0; i < n; i++) {
      var x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x);
      var y = a <= knee ? a : knee + (0.98 - knee) * Math.tanh((a - knee) / (0.98 - knee));
      c[i] = x < 0 ? -y : y;
    }
    return c;
  }

  var api = { SETS: SETS, NAMES: NAMES, namesOf: namesOf, render: recipe, pick: pick, keyOfLane: keyOfLane, createPlayer: createPlayer, limiterCurve: limiterCurve };
  root.GemKeySound = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
