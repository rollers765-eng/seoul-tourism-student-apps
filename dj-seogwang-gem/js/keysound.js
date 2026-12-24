/* keysound.js — 13번 DJ서광비트Gem 타격음 (2026-12-24, 클로드 듀엣)
 *
 * 누를 때 나는 소리를 여기서 직접 계산해 만든다. 외부 음원·샘플은 쓰지 않는다.
 *  - 바탕은 85~150Hz대의 짧은 북소리. 왼쪽 칸이 낮고 오른쪽 칸이 높아 노트를 따라 치면 북 리듬이 된다.
 *  - 휴대폰 스피커는 300Hz 아래를 거의 못 내므로, 북소리를 살짝 찌그러뜨려 생기는 배음(300~900Hz)과
 *    나무를 치는 듯한 '탁'을 얹어 작은 스피커에서도 누른 느낌이 남게 한다.
 *  - 첫 표본부터 바로 울린다(앞에 빈 시간이 없음).
 *  - MAX 100%는 가장 단단하고, 판정이 낮을수록 둔하고 작다. 노트가 없는 곳을 누르면 작은 '톡'.
 */
(function (root) {
  'use strict';

  var LANES = 6;
  /* 칸별 북 높이(Hz). 4·5칸 모드도 양 끝이 가장 낮은 북과 가장 높은 북이 되게 나눠 쓴다. */
  var DRUM_HZ = [86, 98, 110, 123, 138, 154];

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

  function mix(parts, sr) {
    var n = 0;
    parts.forEach(function (p) { n = Math.max(n, Math.ceil(p.at * sr) + p.wave.length); });
    var out = new Float32Array(n);
    parts.forEach(function (p) { var s = Math.ceil(p.at * sr); for (var i = 0; i < p.wave.length; i++) out[s + i] += p.wave[i] * p.gain; });
    return out;
  }

  /* 이름 → 만드는 법. 같은 이름은 늘 같은 소리가 난다. */
  function recipe(name, sr) {
    var m = /^(max|good|low|empty)(\d)$/.exec(name);
    if (m) {
      var lane = Number(m[2]), hz = DRUM_HZ[lane];
      if (m[1] === 'max') return drum(sr, { hz: hz, len: 0.24, decay: 0.07, sweep: 1.7, drive: 2.8, knock: 1.35, click: 2.6, level: 0.95, seed: 11 + lane });
      if (m[1] === 'good') return drum(sr, { hz: hz, len: 0.2, decay: 0.056, sweep: 1.4, drive: 2.4, knock: 1.05, click: 1.4, level: 0.74, dull: 4200, seed: 21 + lane });
      if (m[1] === 'low') return drum(sr, { hz: hz * 0.92, len: 0.15, decay: 0.04, sweep: 1.0, drive: 1.8, knock: 0.6, click: 0.5, level: 0.5, dull: 1500, seed: 31 + lane });
      return drum(sr, { hz: hz * 1.5, len: 0.08, decay: 0.018, sweep: 0.6, drive: 1.3, knock: 0.8, click: 0.5, level: 0.3, dull: 1600, seed: 41 + lane });
    }
    if (name === 'side') return drum(sr, { hz: 66, len: 0.42, decay: 0.13, sweep: 1.8, drive: 3.2, knock: 1.3, knockHz: 330, knockDecay: 0.06, click: 2.2, level: 1, air: { hz: 900, decay: 0.07, level: 0.22 }, seed: 61 });
    if (name === 'holdEnd') return mix([
      { at: 0, gain: 0.8, wave: drum(sr, { hz: 82, len: 0.26, decay: 0.08, sweep: 1.6, drive: 2.6, knock: 1.1, click: 1.6, level: 0.9, seed: 71 }) },
      { at: 0.07, gain: 0.7, wave: drum(sr, { hz: 164, len: 0.2, decay: 0.05, sweep: 1.0, drive: 2.0, knock: 1.4, click: 2.4, level: 0.9, seed: 72 }) }
    ], sr);
    if (name === 'fever') return drum(sr, { hz: 54, len: 0.95, decay: 0.26, sweep: 2.6, drive: 3.4, knock: 1.1, knockHz: 300, knockDecay: 0.09, click: 2.2, level: 1, air: { hz: 3200, decay: 0.3, level: 0.5 }, seed: 81 });
    return null;
  }

  var NAMES = ['side', 'holdEnd', 'fever'];
  ['max', 'good', 'low', 'empty'].forEach(function (k) { for (var i = 0; i < LANES; i++) NAMES.push(k + i); });

  /* 칸 수가 달라도 왼쪽 끝은 가장 낮은 북, 오른쪽 끝은 가장 높은 북 */
  function drumOfLane(lane, laneCount) {
    var n = Math.max(2, Number(laneCount) || LANES);
    return Math.max(0, Math.min(LANES - 1, Math.round((Number(lane) || 0) * (LANES - 1) / (n - 1))));
  }
  function nameFor(hit) {
    hit = hit || {};
    if (hit.kind === 'side' || hit.kind === 'holdEnd' || hit.kind === 'fever') return hit.kind;
    var v = Number(hit.value) || 0;
    return (v === 100 ? 'max' : v >= 60 ? 'good' : v > 0 ? 'low' : 'empty') + drumOfLane(hit.lane, hit.laneCount);
  }

  /* 재생기: 같은 칸을 빠르게 이어 치면 앞 소리를 짧게 접어 뭉개지지 않게 한다. */
  function createPlayer(ctx, dest) {
    var buffers = {}, last = {}, sr = ctx.sampleRate;
    function bufferOf(name) {
      if (buffers[name]) return buffers[name];
      var wave = recipe(name, sr); if (!wave) return null;
      var b = ctx.createBuffer(1, wave.length, sr);
      b.getChannelData(0).set(wave);
      return (buffers[name] = b);
    }
    return {
      /* 휴대폰에서 화면이 멈칫하지 않게 소리 하나씩 나눠 만든다. 그 사이에 누르면 그 소리만 바로 만든다. */
      warm: function () {
        var i = 0;
        (function next() {
          if (i >= NAMES.length) return;
          bufferOf(NAMES[i++]);
          if (typeof setTimeout === 'function') setTimeout(next, 12); else next();
        })();
      },
      play: function (hit) {
        var name = nameFor(hit), buffer = bufferOf(name); if (!buffer) return null;
        var now = ctx.currentTime, slot = name.replace(/^[a-z]+(?=\d)/, 'lane');
        var prev = last[slot];
        if (prev && prev.end > now) { try { prev.gain.gain.setTargetAtTime(0, now, 0.006); prev.src.stop(now + 0.04); } catch (e) {} }
        var src = ctx.createBufferSource(), gain = ctx.createGain();
        src.buffer = buffer; src.connect(gain); gain.connect(dest); src.start();
        last[slot] = { src: src, gain: gain, end: now + buffer.length / sr };
        return name;
      }
    };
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

  var api = { NAMES: NAMES, DRUM_HZ: DRUM_HZ, render: recipe, nameFor: nameFor, drumOfLane: drumOfLane, createPlayer: createPlayer, limiterCurve: limiterCurve };
  root.GemKeySound = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
