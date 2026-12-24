/* DJ서광비트Gem — js/audio.js
 * WebAudio 데모곡 신시사이저 · 커스텀 오디오(AudioBuffer) 재생 · SFX · 온셋 검출(자동 채보)
 * 전역: window.GEM_AUDIO
 */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, sfxGain = null, keyGain = null, noiseBuf = null, resumePromise = null;
  var KEYS = window.GemKeySound || null, keyPlayer = null, bigPlayer = null, keyKind = 'blue'; /* 타건음(js/keysound.js) */
  var songKeys = null, songKeysLate = false; /* 「노래 소리」 타격음(js/songkeys.js). 지금 재생 중인 곡 것 하나 */
  var volumes = { master: 0.8, sfx: 1, keySfx: 0.7 };
  var flags = { sfx: true, keySfx: true };

  function ensure() {
    if (ctx && ctx.state !== 'closed') return ctx;
    ctx = master = sfxGain = keyGain = noiseBuf = null;
    resumePromise = null;
    if (!AC) return null;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
      master = ctx.createGain(); master.gain.value = volumes.master * 0.9;
      connectMaster();
      sfxGain = ctx.createGain(); sfxGain.gain.value = flags.sfx ? volumes.sfx : 0; sfxGain.connect(master);
      keyGain = ctx.createGain(); keyGain.gain.value = flags.keySfx ? volumes.keySfx : 0; keyGain.connect(master);
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.0), ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      keyPlayer = bigPlayer = null;
      if (KEYS) {
        keyPlayer = KEYS.createPlayer(ctx, keyGain); bigPlayer = KEYS.createPlayer(ctx, sfxGain); keyPlayer.setKind(keyKind);
        /* 첫 타격이 늦지 않게 미리 만들어 둠(전부 0.2초 안쪽). 화면이 먼저 넘어가도록 한 박자 뒤에 */
        if (typeof setTimeout === 'function') { var warming = keyPlayer; setTimeout(function () { if (warming === keyPlayer) warming.warm(); }, 60); }
      }
    } catch (e) {
      try { if (ctx && ctx.close) ctx.close(); } catch (ignore) {}
      ctx = master = sfxGain = keyGain = noiseBuf = null;
      resumePromise = null;
      return null;
    }
    return ctx;
  }
  /* 노래와 타격음이 겹쳐도 깨지지 않게 마지막에 부드러운 상한을 둡니다. 못 만드는 브라우저에서는 바로 연결. */
  function connectMaster() {
    var half = null, shaper = null;
    try {
      if (KEYS && ctx.createWaveShaper) {
        half = ctx.createGain(); half.gain.value = 0.5;
        shaper = ctx.createWaveShaper(); shaper.curve = KEYS.limiterCurve(); shaper.oversample = 'none';
        half.connect(shaper); shaper.connect(ctx.destination); master.connect(half);
        return;
      }
    } catch (e) { /* 아래에서 바로 연결 */ }
    master.connect(ctx.destination);
  }
  function resume() {
    if (!ensure()) return Promise.resolve(false);
    if (ctx.state === 'running') return Promise.resolve(true);
    if (resumePromise) return resumePromise;
    var current = ctx;
    try {
      resumePromise = Promise.resolve(current.resume()).then(function () {
        return current === ctx && current.state === 'running';
      }).catch(function () {
        return false;
      }).then(function (ok) {
        if (current === ctx) resumePromise = null;
        return ok;
      });
    } catch (e) {
      resumePromise = null;
      return Promise.resolve(false);
    }
    return resumePromise;
  }
  function mf(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function setVolumes(v) {
    if (!v) return;
    if (typeof v.master === 'number') volumes.master = v.master;
    if (typeof v.sfx === 'number') volumes.sfx = v.sfx;
    if (typeof v.keySfx === 'number') volumes.keySfx = v.keySfx;
    if (typeof v.sfxOn === 'boolean') flags.sfx = v.sfxOn;
    if (typeof v.keySfxOn === 'boolean') flags.keySfx = v.keySfxOn;
    if (master) master.gain.value = volumes.master * 0.9;
    if (sfxGain) sfxGain.gain.value = flags.sfx ? volumes.sfx : 0;
    if (keyGain) keyGain.gain.value = flags.keySfx ? volumes.keySfx : 0;
    tuneSongKeys();
  }
  function setFlags(f) {
    if (!f) return;
    if (typeof f.sfx === 'boolean') flags.sfx = f.sfx;
    if (typeof f.keySfx === 'boolean') flags.keySfx = f.keySfx;
    if (sfxGain) sfxGain.gain.value = flags.sfx ? volumes.sfx : 0;
    if (keyGain) keyGain.gain.value = flags.keySfx ? volumes.keySfx : 0;
    tuneSongKeys();
  }

  /* ---------------- 합성 악기 ---------------- */
  function envGain(t, a, peak, dur, dest) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (dest) g.connect(dest);
    return g;
  }
  function kick(t, dest, amt) {
    var o = ctx.createOscillator(), g = envGain(t, 0.004, 0.95 * amt, 0.22, dest || master);
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.13);
    o.connect(g); o.start(t); o.stop(t + 0.24);
  }
  function snare(t, dest, amt) {
    var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
    var g = envGain(t, 0.003, 0.36 * amt, 0.16, dest || master);
    src.connect(bp); bp.connect(g); src.start(t); src.stop(t + 0.18);
    var o = ctx.createOscillator(), og = envGain(t, 0.003, 0.16 * amt, 0.09, dest || master);
    o.type = 'triangle'; o.frequency.setValueAtTime(190, t);
    o.connect(og); o.start(t); o.stop(t + 0.1);
  }
  function hat(t, dest, amt) {
    var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7200;
    var g = envGain(t, 0.002, 0.14 * amt, 0.045, dest || master);
    src.connect(hp); hp.connect(g); src.start(t); src.stop(t + 0.06);
  }
  function bass(t, f, dur, dest, amt) {
    var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(520, t); lp.frequency.exponentialRampToValueAtTime(160, t + dur);
    var g = envGain(t, 0.01, 0.3 * (amt || 1), dur, dest || master);
    o.connect(lp); lp.connect(g); o.start(t); o.stop(t + dur + 0.02);
  }
  function arp(t, f, dur, dest, amt) {
    var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    var g = envGain(t, 0.006, 0.15 * (amt || 1), dur, dest || master);
    o.connect(lp); lp.connect(g); o.start(t); o.stop(t + dur + 0.02);
  }
  function lead(t, f, dur, dest, amt) {
    var o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
    var g = envGain(t, 0.01, 0.085 * (amt || 1), dur, dest || master);
    o.connect(lp); lp.connect(g); o.start(t); o.stop(t + dur + 0.02);
  }
  function pad(t, freqs, dur, dest, amt) {
    freqs.forEach(function (f, i) {
      var o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055 * (amt || 1), t + 0.18);
      g.gain.setValueAtTime(0.055 * (amt || 1), t + Math.max(0.2, dur - 0.3));
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(lp); lp.connect(g); g.connect(dest || master);
      o.start(t); o.stop(t + dur + 0.05);
    });
  }

  /* ---------------- 효과음 ---------------- */
  function blip(freqs, dur, peak, type, dest) {
    if (!ctx) return;
    var t = ctx.currentTime;
    freqs.forEach(function (f, i) {
      var o = ctx.createOscillator(), g = envGain(t + i * dur * 0.55, 0.004, peak, dur, dest || sfxGain);
      o.type = type || 'sine'; o.frequency.value = f;
      o.connect(g); o.start(t + i * dur * 0.55); o.stop(t + i * dur * 0.55 + dur + 0.02);
    });
  }
  function feverBoom() { if (bigPlayer) { try { bigPlayer.play({ kind: 'fever' }); } catch (e) { bigPlayer = null; } } }
  function playSfxNow(name) {
    if (!ctx) return;
    if (name === 'tick') { if (flags.keySfx) blip([1320], 0.035, 0.05, 'triangle', keyGain); return; }
    if (!flags.sfx) return;
    switch (name) {
      case 'hit100': blip([1568, 2349], 0.075, 0.105, 'sine'); break;
      case 'hitGood': blip([988], 0.06, 0.07, 'sine'); break;
      case 'break': blip([140, 90], 0.11, 0.095, 'sawtooth'); break;
      case 'fever': feverBoom(); blip([523, 659, 784, 1046], 0.085, 0.105, 'triangle'); break;
      case 'feverUp': feverBoom(); blip([659, 880, 1175], 0.08, 0.105, 'triangle'); break;
      case 'sideWarning': blip([440, 330], 0.055, 0.055, 'triangle'); break;
      case 'result': blip([523, 659, 784], 0.065, 0.075, 'sine'); break;
      case 'ui': blip([880], 0.04, 0.055, 'sine'); break;
      default: break;
    }
  }
  /* 누르고 뗄 때 나는 타건음. hit: {lane, laneCount, value(판정값, 0이면 빈 칸), kind:'up'|'side'|'sideUp'|'holdEnd'}.
   * 「타격음」 설정(keySfx)을 따르고, 소리 엔진이 깨어 있을 때 바로 냅니다(기다렸다 늦게 내지 않음). */
  function playKey(hit) {
    if (!ensure() || !flags.keySfx) return;
    if (ctx.state !== 'running') { resume(); return; }
    if (songKeys) { try { if (songKeys.play(hit)) return; } catch (e) { songKeys.dispose(); songKeys = null; } }
    if (keyPlayer) { try { if (keyPlayer.play(hit)) return; } catch (e) { keyPlayer = null; } }
    if (!hit || (hit.kind !== 'up' && hit.kind !== 'sideUp')) playSfxNow('tick');
  }
  /* 'song'(노래 소리) | 'blue'(청축) | 'stone'(디딤돌축). 노래 소리 자료가 없는 곡에서는 청축이 대신 난다 */
  function setKeyKind(k) { keyKind = k; if (keyPlayer) keyPlayer.setKind(k === 'song' ? 'blue' : k); tuneSongKeys(); }
  /* 소리가 0.06초 넘게 늦는 기기(블루투스 등)에서는 손으로 울린 소리가 노래와 어긋나므로 'auto' */
  function tuneSongKeys() {
    if (!songKeys) return;
    if (ctx && ctx.outputLatency > 0.12) songKeysLate = true;
    songKeys.setMode(!flags.keySfx || keyKind !== 'song' ? 'off' : songKeysLate || songKeys.headphone ? 'auto' : 'play');
  }
  function playSfx(name) {
    if (!ensure()) return;
    if (ctx.state === 'running') { playSfxNow(name); return; }
    resume().then(function (ok) { if (ok) playSfxNow(name); });
  }

  /* ---------------- Transport ---------------- */
  function createTransport(song, opts) {
    if (!ensure()) return null;
    opts = opts || {};
    var isBuffer = !!song.audioBuffer;
    var bpm = song.bpm || 120;
    var stepDur = 60 / bpm / 4;
    var barDur = stepDur * 16;
    var dur = song.durationSec || 60;
    var music = song.music || null;
    var offsetSec = (Number(opts.offsetMs) || 0) / 1000;
    var out = null, src = null, timer = null;
    var state = 'idle';
    var origin = 0; // ctx time when song t=0
    var nextStep = 0;
    var finishOnce = false;
    var startToken = 0, startPromise = null;
    var onended = opts.onended || function () {};
    /* Small identity-specific voicing differences keep the three demos from
       sounding like one loop, without changing their grid or tempo. */
    var arrangement = song.id || '';
    if (ctx) { out = ctx.createGain(); out.gain.value = (opts.volume == null ? 1 : opts.volume); out.connect(master); }

    function rawTime() {
      if (!ctx) return 0;
      if (state === 'idle') return 0;
      return ctx.currentTime - origin;
    }
    function time() { return rawTime() - offsetSec; }
    var myKeys = null, fileOffset = (Number(opts.fileOffsetMs) || 0) / 1000;
    if (out && opts.keys && window.GemSongKeys) {
      try { myKeys = window.GemSongKeys.create(ctx, out, opts.keys); } catch (e) { myKeys = null; }
    }
    function setOffsetMs(ms) { offsetSec = (Number(ms) || 0) / 1000; if (myKeys) { myKeys.headphone = offsetSec - fileOffset > 0.06; if (songKeys === myKeys) tuneSongKeys(); } }
    setOffsetMs(opts.offsetMs);

    function scheduleStep(i, t) {
      var s = i % 16, bar = Math.floor(i / 16);
      var section = (bar < 1) ? 0.55 : (bar % 8 === 7 ? 0.8 : 1);
      var chords = music.chords, chord = chords[bar % chords.length];
      var root = music.root;
      var kickPat = (bar % 2 === 0) ? music.kickA : music.kickB;
      if (kickPat[s]) kick(t, out, 1);
      if (music.snare[s] && bar >= 1) snare(t, out, section);
      if (music.hat[s]) hat(t, out, s % 4 === 0 ? 1 : 0.6);
      if (music.bassPat[s] && s % 2 === 0) bass(t, mf(root + chord[0] - 24), stepDur * 1.8, out, 0.9);
      var arpIdx = music.arpPat[s % music.arpPat.length];
      var note = chord[arpIdx % chord.length];
      arp(t, mf(root + 12 + note), stepDur * 0.95, out, 0.75 * section);
      if (s === 0 && music.padOn[s]) pad(t, chord.map(function (c) { return mf(root + 12 + c); }), barDur, out, section);
      if (bar % 4 === 3 && (s === 0 || s === 2 || s === 4 || s === 6 || s === 8 || s === 10 || s === 12 || s === 14)) {
        lead(t, mf(root + 24 + chord[(s / 2) % chord.length]), stepDur * 1.8, out, 0.9);
      }
      /* GEM SIGNAL: a warm, restrained octave sparkle on the syncopated
         offbeats; PRISM RUSH: short low fifth pickups for forward motion;
         NEON CATHEDRAL: sparse high responses, keeping the fast track airy. */
      if (bar >= 1 && arrangement === 'gem-signal' && s % 4 === 2) {
        arp(t, mf(root + 24 + chord[(s / 2) % chord.length]), stepDur * 0.55, out, 0.32 * section);
      } else if (bar >= 1 && arrangement === 'prism-rush' && (s === 3 || s === 11)) {
        bass(t, mf(root + chord[0] - 12), stepDur * 0.65, out, 0.42 * section);
      } else if (bar >= 1 && arrangement === 'neon-cathedral' && s % 4 === 3) {
        lead(t, mf(root + 36 + chord[(s + bar) % chord.length]), stepDur * 0.65, out, 0.28 * section);
      }
    }
    function tickLoop() {
      if (state !== 'playing') return;
      var horizon = ctx.currentTime + 0.12;
      if (!isBuffer) {
        while (origin + nextStep * stepDur < horizon) {
          var stepTime = origin + nextStep * stepDur;
          if (nextStep * stepDur >= dur) break;
          if (music && stepTime > ctx.currentTime - 0.02) scheduleStep(nextStep, Math.max(stepTime, ctx.currentTime));
          nextStep++;
        }
      }
      if (myKeys) { if (!songKeysLate && ctx.outputLatency > 0.12) tuneSongKeys(); myKeys.tick(); }
      if (rawTime() >= dur - 0.02 && !finishOnce) {
        finishOnce = true;
        state = 'done';
        clearInterval(timer); timer = null;
        try { if (src) src.stop(); } catch (e) {}
        endKeys();
        onended();
      }
    }
    function play(startAtSec) {
      if (!ctx) return Promise.resolve(false);
      if (state === 'playing' || state === 'paused') return Promise.resolve(true);
      if (state === 'starting') return startPromise || Promise.resolve(false);
      finishOnce = false;
      var requestedStart = Number(startAtSec);
      if (!isFinite(requestedStart) || requestedStart < 0) requestedStart = 0;
      requestedStart = Math.min(requestedStart, dur);
      var token = ++startToken;
      state = 'starting';
      origin = ctx.currentTime + 0.1 - requestedStart;
      nextStep = Math.floor(requestedStart / stepDur);
      startPromise = resume().then(function (ok) {
        if (token !== startToken || state !== 'starting') return false;
        if (!ok) { state = 'idle'; return false; }
        if (requestedStart >= dur) {
          state = 'done'; finishOnce = true; onended(); return true;
        }
        var startTime = ctx.currentTime + 0.1;
        origin = startTime - requestedStart;
        if (isBuffer) {
          src = ctx.createBufferSource(); src.buffer = song.audioBuffer; src.connect(out);
          src.start(startTime, requestedStart);
          if (myKeys) { songKeys = myKeys; songKeysLate = false; tuneSongKeys(); myKeys.start(startTime, requestedStart); }
        }
        state = 'playing';
        timer = setInterval(tickLoop, 25);
        return true;
      }).catch(function () {
        if (token === startToken && state === 'starting') state = 'idle';
        try { if (src) src.stop(); } catch (ignore) {}
        return false;
      }).then(function (ok) {
        if (token === startToken) startPromise = null;
        return ok;
      });
      return startPromise;
    }
    function endKeys() { if (!myKeys) return; if (songKeys === myKeys) songKeys = null; myKeys.dispose(); myKeys = null; }
    function pause() {
      if (state !== 'playing' || !ctx) return Promise.resolve(false);
      state = 'pausing';
      var suspended;
      try { suspended = ctx.suspend(); }
      catch (e) { state = 'playing'; return Promise.resolve(false); }
      return Promise.resolve(suspended).then(function () {
        if (state === 'pausing') state = 'paused';
        return state === 'paused';
      }).catch(function () {
        if (state === 'pausing') state = 'playing';
        return false;
      });
    }
    function resumePlay() {
      if (state !== 'paused') return Promise.resolve(false);
      return resume().then(function (ok) {
        if (!ok || state !== 'paused') return false;
        state = 'playing';
        return true;
      });
    }
    function stop() {
      startToken++;
      startPromise = null;
      state = 'stopped';
      if (timer) { clearInterval(timer); timer = null; }
      try { if (src) { src.onended = null; src.stop(); } } catch (e) {}
      endKeys();
      try { if (out) out.disconnect(); } catch (e) {}
    }
    return {
      play: play, pause: pause, resume: resumePlay, stop: stop,
      time: time, duration: function () { return dur; },
      setOffsetMs: setOffsetMs, setVolume: function (v) { if (out) out.gain.value = v; },
      getState: function () { return state; },
      isBuffer: isBuffer,
      keysState: function () { return myKeys ? myKeys.state() : null; }
    };
  }

  /* ---------------- 커스텀 오디오 디코드 ---------------- */
  function decodeFile(file) {
    ensure();
    return new Promise(function (resolve, reject) {
      if (!ctx) { reject(new Error('WebAudio를 사용할 수 없습니다.')); return; }
      if (!file) { reject(new Error('파일이 없습니다.')); return; }
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('파일을 읽지 못했습니다.')); };
      fr.onload = function () {
        var buf = fr.result;
        try {
          var p = ctx.decodeAudioData(buf.slice ? buf.slice(0) : buf, function (b) { resolve(b); }, function (e) { reject(e || new Error('오디오 디코드 실패')); });
          if (p && p.then) p.then(resolve).catch(function (e) { reject(e || new Error('오디오 디코드 실패')); });
        } catch (e) { reject(e); }
      };
      fr.readAsArrayBuffer(file);
    });
  }

  /* ---------------- 온셋 검출(자동 채보) ---------------- */
  function analyzeOnsets(audioBuffer, bpm) {
    var sr = audioBuffer.sampleRate;
    var ch0 = audioBuffer.getChannelData(0);
    var ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    var frame = 512, hop = 256;
    var n = Math.floor((ch0.length - frame) / hop);
    var energy = new Float32Array(Math.max(0, n));
    for (var i = 0; i < n; i++) {
      var sum = 0, off = i * hop;
      for (var j = 0; j < frame; j += 2) {
        var v = ch0[off + j] + (ch1 ? ch1[off + j] : 0);
        sum += v * v;
      }
      energy[i] = Math.sqrt(sum / (frame / 2));
    }
    var flux = new Float32Array(n);
    var mean = 0;
    for (var k = 8; k < n; k++) {
      var prev = 0;
      for (var p = 1; p <= 8; p++) prev += energy[k - p];
      prev /= 8;
      flux[k] = Math.max(0, energy[k] - prev * 1.25);
      mean += flux[k];
    }
    mean /= Math.max(1, n);
    var variance = 0;
    for (var q = 0; q < n; q++) { var d = flux[q] - mean; variance += d * d; }
    var std = Math.sqrt(variance / Math.max(1, n));
    var thresh = mean + std * 0.9;
    var minGapFrames = Math.max(1, Math.floor(0.12 * sr / hop));
    var peaks = [];
    var lastFrame = -9999;
    for (var r = 1; r < n - 1; r++) {
      if (flux[r] > thresh && flux[r] >= flux[r - 1] && flux[r] >= flux[r + 1]) {
        if (r - lastFrame >= minGapFrames) {
          peaks.push({ t: r * hop / sr, strength: flux[r] });
          lastFrame = r;
        } else if (peaks.length && flux[r] > peaks[peaks.length - 1].strength) {
          peaks[peaks.length - 1] = { t: r * hop / sr, strength: flux[r] };
          lastFrame = r;
        }
      }
    }
    var maxS = 0.0001;
    peaks.forEach(function (pk) { if (pk.strength > maxS) maxS = pk.strength; });
    peaks.forEach(function (pk) { pk.strength = Math.min(1, pk.strength / maxS); });
    return peaks;
  }

  window.GEM_AUDIO = {
    ensure: ensure, resume: resume, createTransport: createTransport,
    playSfx: playSfx, playKey: playKey, setKeyKind: setKeyKind, setVolumes: setVolumes, setFlags: setFlags,
    decodeFile: decodeFile, analyzeOnsets: analyzeOnsets,
    getContext: function () { return ctx; },
    isReady: function () { return !!ctx && ctx.state === 'running'; }
  };
})();
