/* songkeys.js — 13번 DJ서광비트Gem 「노래 소리」 타격음 (2026-12-25, 클로드 듀엣)
 *
 * 노트마다 그 순간 노래에 들어 있던 드럼·반주를 내 손으로 울리게 한다(건반 하나하나에 곡의 소리가 달린 방식).
 *  - songs/<곡>.keys.mp3: 그 곡에서 떼어 낸 드럼+반주. songs/keys-data.js: 노트 시각마다 [간격, 소리 시작 차이, 세기].
 *  - 노래는 그대로 틀고, 노트 자리에서만 드럼·반주를 같은 크기로 빼 둔다(뒤집은 소리를 더함).
 *    치면 그 자리의 소리를 바로 더 크게 울리고, 놓치면 그 순간이 빈다.
 *  - 롱노트·SIDE는 잡고 있는 동안 이어지고 일찍 떼면 끊긴다. 빈 칸을 치면 그 칸의 다음 노트 소리가 작게 난다.
 *  - 블루투스 이어폰처럼 소리가 늦게 나오는 기기에서는 손으로 울린 소리가 노래보다 늦으므로,
 *    빼 두지 않고 노트 자리에서 노래 속 드럼·반주만 제때 키운다(auto).
 * 판정·점수·채보는 이 파일을 모른다. 자료가 없거나 맞지 않으면 create가 null을 주고 게임은 키보드 소리로 돌아간다.
 */
(function (root) {
  'use strict';

  var AHEAD = 1, GAP = 0.012, FADE = 0.008, MAX_LAG = 3000;
  var LEVEL = 0.85; /* 손으로 울리는 소리의 크기. 선생님 말씀으로 15% 낮춤(2026-12-25) */

  /* 표 풀기: 시각(ms) → {d: 초, g: 세기, weak} */
  function decode(row) {
    var map = {}, ms = 0;
    for (var i = 0; row && i + 2 < row.length; i += 3) {
      ms += row[i];
      map[ms] = { d: row[i + 1] / 1000, g: Math.abs(row[i + 2]) / 10, weak: row[i + 2] < 0 };
    }
    return map;
  }
  /* 채보 노트를 시각별 칸으로: 다음 노트가 시작되기 전까지(최대 0.34초), 롱노트는 잡는 길이만큼 */
  function plan(notes, row) {
    var map = decode(row), by = {}, list = [];
    notes.forEach(function (n) {
      var ms = Math.round(n.t * 1000), s = by[ms];
      if (!s) { var k = map[ms] || { d: -0.003, g: 1.6, weak: false }; s = by[ms] = { ms: ms, start: Math.max(0, n.t + k.d), hold: 0, g: k.g, weak: k.weak }; list.push(s); }
      s.hold = Math.max(s.hold, n.hold || 0);
    });
    list.sort(function (a, b) { return a.ms - b.ms; });
    list.forEach(function (s, i) {
      var next = list[i + 1] ? Math.max(s.start + 0.02, list[i + 1].start) : Infinity;
      s.end = Math.min(next, s.start + Math.max(s.hold, 0.34));
      s.joined = next - s.end < GAP;
    });
    return { list: list, by: by };
  }

  function mono(buf, from, n, step) {
    var a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, out = new Float32Array(n);
    for (var i = 0; i < n; i++) { var v = 0; for (var j = 0; j < step; j++) { var k = from + i * step + j; v += (a[k] || 0) + (b[k] || 0); } out[i] = v; }
    return out;
  }
  function corr(x, y, off, n) {
    var xy = 0, yy = 0;
    for (var i = 0; i < n; i++) { var v = y[i + off]; xy += x[i] * v; yy += v * v; }
    return xy / Math.sqrt(yy + 1e-12);
  }
  /* 두 mp3를 푼 결과가 브라우저마다 앞머리 길이가 다를 수 있어, 실제 소리로 어긋남을 잰다. lag: 떼어 낸 소리가 노래보다 뒤로 밀린 초 */
  function align(song, keys) {
    var sr = song.sampleRate, len = Math.min(song.length, keys.length), N = 32768, best = 0, at = -1, i, k;
    if (keys.sampleRate !== sr || len < N + 2 * MAX_LAG + 16) return null;
    for (i = 1; i < 12; i++) {
      var p = MAX_LAG + Math.floor((len - N - 2 * MAX_LAG) * i / 12), w = mono(keys, p, 4096, 8), e = 0;
      for (k = 0; k < w.length; k++) e += w[k] * w[k];
      if (e > best) { best = e; at = p; }
    }
    if (at < 0) return null;
    var S = 4, x = mono(song, at, N / S, S), y = mono(keys, at - MAX_LAG, (N + 2 * MAX_LAG) / S, S), top = -Infinity, c0 = 0;
    for (k = 0; k <= 2 * MAX_LAG / S; k++) { var c = corr(x, y, k, x.length); if (c > top) { top = c; c0 = k * S - MAX_LAG; } }
    var fx = mono(song, at, N / 2, 1), fy = mono(keys, at + c0 - 8, N / 2 + 17, 1), v = [], b = 0;
    for (k = 0; k <= 16; k++) { v[k] = corr(fx, fy, k, fx.length); if (v[k] > v[b]) b = k; }
    var xx = 0; for (i = 0; i < fx.length; i++) xx += fx[i] * fx[i];
    var frac = b > 0 && b < 16 ? (v[b - 1] - v[b + 1]) / (2 * (v[b - 1] - 2 * v[b] + v[b + 1]) || 1) : 0;
    if (Math.abs(frac) < 0.04) frac = 0;
    return { lag: (c0 - 8 + b + frac) / sr, score: v[b] / Math.sqrt(xx + 1e-12) };
  }

  function tickBuffer(ctx) {
    var sr = ctx.sampleRate, n = Math.ceil(sr * 0.03), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), s = 99, a = 0, z = 0;
    for (var i = 0; i < n; i++) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      var v = s / 2147483648; a += (v - a) * 0.55; z += (a - z) * 0.2;
      d[i] = (a - z) * Math.exp(-i / sr / 0.004) * 0.5;
    }
    return b;
  }

  /* o: {song: 노래 AudioBuffer, keys: 떼어 낸 AudioBuffer, row: 표, notes: 이번 채보 노트} */
  function create(ctx, dest, o) {
    if (!o || !o.song || !o.keys || !o.row) return null;
    var fit = o.keys.lagFit || (o.keys.lagFit = align(o.song, o.keys));
    if (!fit || fit.score < 0.2) return null;
    var lag = fit.lag, slots = plan(o.notes, o.row), list = slots.list, tick = null;
    var duck = ctx.createGain(), src = null, origin = 0, cursor = 0, mode = 'off', running = false, main = null, held = [], lastSlot = null, lastAt = -1;
    duck.gain.value = 0; duck.connect(dest);

    function depth(s) { return mode === 'play' ? -1 : Math.max(0, (1 + (s.g - 1) * 0.4) * LEVEL - 1); }
    /* 앞으로 1초 안의 칸만 그때그때 예약한다 */
    function schedule(now) {
      if (!running || mode === 'off') return;
      var P = duck.gain;
      while (cursor < list.length && origin + list[cursor].start < now + AHEAD) {
        var s = list[cursor++], a = origin + s.start, b = origin + s.end, v = depth(s), prev = list[cursor - 2];
        if (b - FADE <= now) continue;
        var on = Math.max(a, now + 0.002), linked = prev && prev.joined && prev.set;
        if (!linked) P.setValueAtTime(0, Math.max(now, on - 0.002)); else P.setValueAtTime(depth(prev), Math.max(now, on - 0.002));
        P.linearRampToValueAtTime(v, on);
        s.set = true;
        if (!s.joined) { P.setValueAtTime(v, Math.max(on, b - FADE)); P.linearRampToValueAtTime(0, Math.max(on, b - FADE) + FADE); }
      }
    }
    function setMode(m) {
      if (m === mode) return;
      mode = m;
      if (!running) return;
      var now = ctx.currentTime, P = duck.gain;
      P.cancelScheduledValues(now); P.setValueAtTime(0, now);
      list.forEach(function (s) { s.set = false; });
      cursor = 0; while (cursor < list.length && origin + list[cursor].start < now + 0.01) cursor++;
      schedule(now);
    }
    function start(when, at) {
      stop();
      origin = when - at; cursor = 0; running = true;
      list.forEach(function (s) { s.set = false; });
      while (cursor < list.length && list[cursor].end <= at) cursor++;
      src = ctx.createBufferSource(); src.buffer = o.keys; src.connect(duck);
      var from = at + lag; src.start(when + Math.max(0, -from), Math.max(0, from));
      duck.gain.setValueAtTime(0, ctx.currentTime);
      schedule(ctx.currentTime);
    }
    function stop() {
      running = false; cut(main, 0.01); main = null; held = [];
      if (src) { try { src.stop(); } catch (e) {} src = null; }
    }
    function cut(v, sec) {
      if (!v) return;
      var now = ctx.currentTime; if (v.end <= now) return;
      try { v.out.gain.setTargetAtTime(0, now, sec / 3); v.src.stop(now + sec * 2); } catch (e) {}
      v.end = now;
    }
    /* 떼어 낸 소리의 한 조각을 지금 울린다 */
    function slice(from, len, g, vol, hz) {
      var now = ctx.currentTime, s = ctx.createBufferSource(), env = ctx.createGain(), out = ctx.createGain(), E = env.gain, head = s;
      len = Math.max(0.03, len);
      s.buffer = o.keys;
      if (hz) { var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hz; s.connect(f); head = f; }
      head.connect(env); env.connect(out); out.connect(dest); out.gain.value = vol * LEVEL;
      var low = 1 + (g - 1) * 0.35, tail = low + (g - low) * Math.exp(-Math.max(0, len - FADE - 0.0015) / 0.06);
      E.setValueAtTime(0, now); E.linearRampToValueAtTime(g, now + 0.0015);
      E.setTargetAtTime(low, now + 0.0015, 0.06);
      E.setValueAtTime(tail, now + len - FADE); E.linearRampToValueAtTime(0, now + len);
      s.start(now, Math.max(0, from + lag)); s.stop(now + len + 0.01);
      return { src: s, out: out, end: now + len };
    }
    function tap(vol) {
      var s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol * LEVEL;
      s.buffer = tick || (tick = tickBuffer(ctx)); s.connect(g); g.connect(dest); s.start();
    }
    /* 잡고 있지 않은 롱노트의 소리는 멈춘다. 끝까지 잡은 것은 이미 제때 끝난다 */
    function drop() {
      held = held.filter(function (h) {
        if (h.note.state === 'holding' && h.note.recoverUntil == null) return true;
        cut(h.v, 0.04); return false;
      });
    }
    /* hit: {note, value} 노트를 맞힘 / {next} 빈 칸 / {kind:'up'|'sideUp'|'holdEnd'} 뗌 / {note, again:true} 롱노트 다시 잡음 */
    function play(hit) {
      if (!running || mode === 'off') return false;
      var now = ctx.currentTime, at = now - origin, v;
      if (hit.kind === 'up' || hit.kind === 'sideUp' || hit.kind === 'holdEnd') { drop(); return true; }
      if (mode === 'auto') { tap(hit.note ? 0.22 : 0.12); return true; }
      if (!hit.note) {
        var n = hit.next && slots.by[Math.round(hit.next.t * 1000)];
        if (n && n.start - at < 2 && !n.weak) slice(n.start, 0.09, 1, 0.4); else tap(0.35);
        return true;
      }
      var s = slots.by[Math.round(hit.note.t * 1000)]; if (!s) { tap(0.6); return true; }
      if (hit.again) { if (s.end - at > 0.05 && at > s.start) { main = slice(at, s.end - at, s.g * 0.5 + 0.5, 0.9); held.push({ note: hit.note, v: main }); } else tap(0.35); return true; }
      var vol = 0.75 + 0.25 * Math.max(0, Math.min(100, hit.value == null ? 100 : hit.value)) / 100;
      if (lastSlot === s && now - lastAt < 0.2) { slice(s.start, 0.07, s.g, vol * 0.5, 1200); return true; } /* 동시치기의 둘째 손가락: 윗소리만 얹음 */
      cut(main, 0.012);
      v = main = slice(s.start, s.end - s.start, s.g, vol);
      if (s.hold > 0 && hit.note.end > hit.note.t) held.push({ note: hit.note, v: v });
      if (s.weak) tap(0.6 * vol);
      lastSlot = s; lastAt = now;
      return true;
    }
    return { start: start, stop: stop, tick: function () { schedule(ctx.currentTime); }, setMode: setMode, play: play, dispose: function () { stop(); try { duck.disconnect(); } catch (e) {} },
      state: function () { return { mode: mode, lag: lag, score: fit.score, cursor: cursor, slots: list.length }; } };
  }

  var api = { decode: decode, plan: plan, align: align, create: create };
  root.GemSongKeys = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
