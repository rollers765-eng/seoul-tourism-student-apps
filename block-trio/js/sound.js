/* 짧은 효과음을 그때그때 만들어 낸다. 첫 터치 전에는 소리가 나지 않는다.
   효과음은 지금 하는 게임의 조성(수하물 C, 친구들 G, 과일 F)에 맞춰 음을 고르므로 배경음악과 부딪히지 않는다.
   배경음악은 musicBus, 효과음은 sfxBus로 따로 모은 뒤 하나의 압축기로 지나가며,
   큰 소리(줄 완성·클리어·최고 기록)가 나면 배경음악을 잠깐 눌러 준다. */
(function (BT) {
  'use strict';
  const SCALE = [0, 2, 4, 5, 7, 9, 11], KEYS = {luggage: 0, friends: 7, fruit: 5}, PENTA = [0, 2, 4, 7, 9];
  BT.sound = () => {
    let ac = null, master = null, sfx = null, rev = null, revIn = null, noiseBuf = null, band = null, want = '', quick = false, track = 'luggage', lastMove = 0, lastTick = 0;
    const s = {on: true, buzz: true, music: true};
    s.wake = () => {
      try {
        if (!ac) {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          master = ac.createGain(); master.gain.value = .9;
          const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 10; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2;
          master.connect(lim); lim.connect(ac.destination);
          const musicIn = ac.createGain(); musicIn.gain.value = .72; musicIn.connect(master);
          sfx = ac.createGain(); sfx.gain.value = .82; sfx.connect(master);
          // 효과음 잔향: 짧게 줄어드는 잡음을 미리 만들어 둔다.
          const len = Math.floor(ac.sampleRate * .8), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); let last = 0;
          for (let i = 0; i < len; i++) { const x = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); last += (x - last) * .4; d[i] = last; }
          rev = ac.createConvolver(); rev.buffer = buf; revIn = ac.createGain(); revIn.gain.value = 1; revIn.connect(rev); rev.connect(master);
          if (BT.band) band = BT.band(ac, musicIn);
        }
        if (ac.state === 'suspended') ac.resume();
      } catch { ac = null; }
    };
    // 음악: 게임 이름을 주면 켜고, 비우면 끈다. again이면 멈춘 마디부터 잇는다.
    s.play = (name, again) => { want = name; quick = false; if (name) track = name; if (!band) return; if (name && s.music) band.start(name, again); else band.stop(name ? .05 : .25); };
    s.setMusic = on => { if (s.music === on) return; s.music = on; if (want) s.play(want, true); };
    s.hurry = b => { if (b !== quick) { quick = b; if (band) band.hurry(b); } };

    const ok = () => s.on && ac && ac.state === 'running';
    const now = () => ac.currentTime + .004;
    const buzz = ms => { if (s.buzz && typeof navigator !== 'undefined' && navigator.vibrate) try { navigator.vibrate(ms); } catch {} };
    const duck = (d, h) => { if (band && band.duck) band.duck(d, h); };
    // 계이름: d=0이 5옥타브 으뜸음이고 한 옥타브씩 위아래로 돈다. 게임 조성을 따른다.
    const sd = (d, base = 72) => { const o = Math.floor(d / 7), i = ((d % 7) + 7) % 7; return 440 * Math.pow(2, (base + (KEYS[track] || 0) + o * 12 + SCALE[i] - 69) / 12); };
    const penta = (step, base = 72) => { const o = Math.floor(step / 5), i = ((step % 5) + 5) % 5; return 440 * Math.pow(2, (base + (KEYS[track] || 0) + o * 12 + PENTA[i] - 69) / 12); };
    const send = (g, wet) => { g.connect(sfx); if (wet > 0 && revIn) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(revIn); } };
    const place = (g, wet, pan) => { if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); send(p, wet); } else send(g, wet); };

    // 기본 소리 세 가지: 굴리는 음(tone), 종소리(ping), 숨소리(hiss)
    function tone(f, {at = 0, len = .14, vol = .25, type = 'triangle', to = f, a = .006, wet = 0, lp = 0, pan = 0} = {}) {
      if (!ok()) return; const t = now() + at, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(Math.max(20, f), t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + Math.max(a + .02, len));
      if (lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; o.connect(q); q.connect(g); } else o.connect(g);
      place(g, wet, pan); o.start(t); o.stop(t + len + .04);
    }
    function ping(f, {at = 0, len = .3, vol = .14, ratio = 3.5, index = 1, wet = .25, pan = 0} = {}) {
      if (!ok()) return; const t = now() + at, o = ac.createOscillator(), g = ac.createGain(), m = ac.createOscillator(), mg = ac.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t); m.frequency.setValueAtTime(f * ratio, t);
      mg.gain.setValueAtTime(f * index, t); mg.gain.exponentialRampToValueAtTime(Math.max(1, f * .03), t + len * .7);
      m.connect(mg); mg.connect(o.frequency);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + len);
      o.connect(g); place(g, wet, pan); o.start(t); o.stop(t + len + .04); m.start(t); m.stop(t + len + .04);
    }
    function hiss({at = 0, len = .08, vol = .1, f = 2000, to = 0, q = 1, type = 'bandpass', wet = 0, pan = 0, a = .004} = {}) {
      if (!ok()) return; if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const t = now() + at, src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noiseBuf; src.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + len); fl.Q.value = q;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + Math.max(a + .01, len));
      src.connect(fl); fl.connect(g); place(g, wet, pan); src.start(t, Math.random() * .8); src.stop(t + len + .03);
    }

    // ── 조작 ──
    s.move = () => { if (!ok()) return; const t = Date.now(); if (t - lastMove < 24) return; lastMove = t; tone(420 + Math.random() * 30, {len: .035, vol: .05, type: 'sine', to: 360}); hiss({len: .018, vol: .022, f: 2400, q: 2}); };
    s.turn = () => {
      if (!ok()) return;
      if (track === 'friends') { tone(620, {len: .05, vol: .08, to: 760, type: 'sine'}); tone(780, {at: .045, len: .05, vol: .07, to: 900, type: 'sine'}); hiss({at: .02, len: .04, vol: .024, f: 3000, q: 1.5}); }
      else { tone(540, {len: .045, vol: .09, to: 700, type: 'triangle'}); tone(760, {at: .035, len: .05, vol: .07, to: 820, type: 'sine'}); }
    };
    s.hold = () => { if (!ok()) return; hiss({len: .11, vol: .05, f: 700, to: 1700, q: 1.2}); tone(480, {len: .09, vol: .1, to: 640, type: 'triangle'}); tone(720, {at: .05, len: .08, vol: .07, type: 'sine'}); };
    s.soft = () => { if (!ok()) return; const t = Date.now(); if (t - lastTick < 40) return; lastTick = t; tone(300, {len: .025, vol: .035, type: 'sine', to: 260}); };

    // ── 놓기 ──
    s.land = () => {
      if (!ok()) return;
      if (track === 'friends') { hiss({len: .1, vol: .07, f: 520, q: .7, type: 'lowpass'}); tone(105, {len: .11, vol: .13, to: 70, type: 'sine'}); }
      else { tone(150, {len: .11, vol: .24, to: 62, type: 'sine'}); hiss({len: .06, vol: .06, f: 420, q: .8, type: 'lowpass'}); tone(1250, {at: .012, len: .03, vol: .045, to: 900, type: 'triangle'}); }
    };
    s.drop = () => { if (!ok()) return; tone(520, {len: .08, vol: .09, to: 340, type: 'sine'}); hiss({len: .05, vol: .03, f: 1400, q: 1.2}); };
    s.slam = () => { if (!ok()) return; hiss({len: .12, vol: .06, f: 1300, to: 320, q: 1}); tone(165, {len: .16, vol: .32, to: 46, type: 'sine'}); hiss({at: .005, len: .07, vol: .09, f: 380, q: .7, type: 'lowpass'}); tone(1100, {at: .01, len: .035, vol: .05, to: 700, type: 'triangle'}); buzz(12); };

    // ── 맞추기 ──
    s.lines = (combo = 1, n = 1, gold = 0) => {
      if (!ok()) return; const c = Math.min(8, Math.max(1, combo)), lines = Math.min(4, Math.max(1, n)), base = ((c - 1) % 5) + (lines >= 3 ? 2 : 0);
      duck(.7, .16);
      tone(sd(0, 48), {len: .28, vol: .26, type: 'triangle', to: sd(0, 48) * .98});
      hiss({at: .01, len: .18, vol: .08, f: 900, to: 240, q: .8});
      for (let i = 0; i < 2 + lines; i++) { const f = sd(base + i, 72 + (i > 2 ? 12 : 0)); ping(f, {at: i * .045, len: .34, vol: .13, ratio: 3.5, index: .9, wet: .3, pan: i % 2 ? .25 : -.25}); }
      if (lines >= 4) { [0, 2, 4].forEach(d => ping(sd(base + d + 2, 84), {at: .16, len: .5, vol: .08, ratio: 2.76, index: .8, wet: .4})); hiss({at: .05, len: .9, vol: .06, f: 5000, q: .7, type: 'highpass', wet: .3}); }
      if (c > 1) { ping(sd(base + lines + 1, 84), {at: .2, len: .4, vol: .08, wet: .4}); buzz(14 + lines * 10); } else buzz(12 + lines * 8);
      if (gold > 0) { for (let i = 0; i < 4; i++) ping(penta(i + 5, 84), {at: .24 + i * .05, len: .4, vol: .065, ratio: 2.76, index: .7, wet: .45, pan: i % 2 ? .35 : -.35}); buzz(26); }
    };
    s.match = (chain = 1, count = 3, lucky = false) => {
      if (!ok()) return; const c = Math.min(6, Math.max(1, chain)), n = Math.max(1, Math.min(4, Math.round(count / 3) + 1)), base = (c - 1) * 2;
      for (let i = 0; i < n; i++) { const f = sd(base + i, 72 + (c >= 3 ? 12 : 0)); tone(f, {at: i * .055, len: .1, vol: .15, to: f * 1.35, type: 'sine'}); hiss({at: i * .055, len: .03, vol: .03, f: 2600, q: 1.5}); }
      if (c > 1) ping(sd(base + n, 84), {at: n * .055, len: .3, vol: .09, wet: .35});
      if (lucky) for (let i = 0; i < 4; i++) ping(penta(i + 4, 84), {at: .12 + i * .04, len: .35, vol: .06, ratio: 2.76, index: .7, wet: .45, pan: i % 2 ? .3 : -.3});
      buzz(lucky ? [20, 30, 20] : 10 + c * 6);
    };
    s.merge = (level = 1, chain = 1) => {
      if (!ok()) return; const L = Math.max(1, Math.min(10, level)), step = L - 1, f = penta(step, 60), c = Math.min(4, Math.max(1, chain));
      tone(f * .68, {len: .13, vol: .17 + L * .008, to: f, type: 'sine'});
      tone(f, {at: .03, len: .16, vol: .08, to: f * 1.01, type: 'sine', wet: .3});
      hiss({len: .04, vol: .035, f: 1500 + L * 90, q: 1.4});
      if (c > 1) { tone(penta(step + 1, 72), {at: .07, len: .13, vol: .1, type: 'sine'}); ping(penta(step + 2, 72), {at: .11, len: .3, vol: .07, wet: .35}); }
      if (L >= 9) { [0, 1, 2].forEach(i => ping(penta(step + i, 84), {at: .1 + i * .05, len: .4, vol: .07, ratio: 2.76, index: .8, wet: .45, pan: i % 2 ? .3 : -.3})); hiss({at: .08, len: .35, vol: .05, f: 3800, q: 1, type: 'highpass', wet: .3}); }
      buzz(L >= 9 ? [20, 30, 30] : 10 + L);
    };
    s.pop = s.merge; // 예전 이름

    // ── 특별한 일 ──
    s.vanish = () => { if (!ok()) return; duck(.65, .5); hiss({len: .45, vol: .13, f: 1600, to: 300, q: .8, wet: .25}); tone(120, {len: .35, vol: .22, to: 45, type: 'sine'}); for (let i = 0; i < 6; i++) ping(penta(i, 72), {at: i * .05, len: .4, vol: .09, ratio: 2.76, index: .8, wet: .4, pan: i % 2 ? .35 : -.35}); buzz([20, 30, 50]); };
    s.flight = () => {
      if (!ok()) return; duck(.65, .5);
      ping(sd(2, 84), {len: .5, vol: .12, ratio: 3.5, index: .9, wet: .4}); ping(sd(0, 84), {at: .28, len: .6, vol: .11, ratio: 3.5, index: .9, wet: .4});
      hiss({at: .05, len: .8, vol: .07, f: 260, to: 2200, q: 1, type: 'bandpass', wet: .2}); tone(80, {at: .1, len: .7, vol: .12, to: 140, type: 'sawtooth', lp: 400});
      buzz([20, 40, 30]);
    };
    s.level = () => { if (!ok()) return; for (let i = 0; i < 5; i++) ping(sd(i, 72), {at: i * .07, len: .3, vol: .1, ratio: 2.76, index: .9, wet: .35, pan: i % 2 ? .2 : -.2}); hiss({at: .1, len: .3, vol: .04, f: 4500, type: 'highpass', wet: .3}); buzz([12, 20, 30]); };
    s.rise = () => { if (!ok()) return; tone(70, {len: .45, vol: .14, to: 118, type: 'sawtooth', lp: 380}); hiss({at: .05, len: .4, vol: .05, f: 240, to: 900, q: 1}); for (let i = 0; i < 3; i++) tone(sd(i < 2 ? 4 : 2, 60), {at: i * .16, len: .12, vol: .11, type: 'triangle', lp: 1200}); buzz([25, 45, 25]); };
    s.shake = () => { if (!ok()) return; for (let i = 0; i < 7; i++) { hiss({at: i * .075, len: .05, vol: .06, f: 900 + (i % 2) * 700, q: 2.2, type: 'bandpass'}); tone(260 + (i % 3) * 90, {at: i * .075, len: .05, vol: .07, type: 'sine', to: 180}); } buzz([18, 35, 18, 35, 18]); };
    s.shakeUp = () => { if (!ok()) return; for (let i = 0; i < 4; i++) ping(sd(i + 2, 72), {at: i * .06, len: .35, vol: .1, ratio: 2.76, index: .8, wet: .4, pan: i % 2 ? .25 : -.25}); buzz([15, 25, 35]); };
    s.wakeDoll = () => { if (!ok()) return; tone(330, {len: .14, vol: .1, to: 560, type: 'sine'}); ping(sd(4, 84), {at: .08, len: .3, vol: .07, ratio: 2.76, index: .7, wet: .4}); };
    s.gold = () => { if (!ok()) return; ping(sd(4, 84), {len: .45, vol: .11, ratio: 3.5, index: 1, wet: .45}); ping(sd(6, 84), {at: .07, len: .45, vol: .09, ratio: 3.5, index: 1, wet: .45}); hiss({at: .02, len: .25, vol: .035, f: 6500, type: 'highpass', wet: .35}); };
    s.goldTag = () => { if (!ok()) return; ping(sd(4, 84), {len: .3, vol: .065, ratio: 3.5, index: .8, wet: .4}); tone(660, {len: .08, vol: .05, to: 880, type: 'sine'}); };

    // ── 시작·끝·클리어 ──
    s.start = () => {
      if (!ok()) return;
      if (track === 'friends') { for (let i = 0; i < 6; i++) hiss({at: i * .035, len: .04, vol: .035 + i * .006, f: 1700, q: 1}); [0, 2, 4].forEach((d, i) => ping(sd(d, 72), {at: .12 + i * .08, len: .28, vol: .12, ratio: 2.76, index: .9, wet: .35})); }
      else if (track === 'fruit') { [0, 1, 2, 3, 4].forEach((d, i) => tone(penta(d, 60), {at: i * .05, len: .16, vol: .11 + i * .008, type: 'sine'})); ping(penta(4, 84), {at: .26, len: .4, vol: .09, ratio: 2.76, index: .8, wet: .4}); }
      else { ping(sd(4, 84), {len: .35, vol: .1, ratio: 3.5, index: .9, wet: .4}); ping(sd(2, 84), {at: .14, len: .4, vol: .09, ratio: 3.5, index: .9, wet: .4}); tone(sd(0, 48), {at: .1, len: .4, vol: .16, type: 'triangle'}); }
      duck(.7, .25); buzz(15);
    };
    s.count = last => { if (!ok()) return; const f = last ? sd(4, 72) : sd(0, 72); tone(f, {len: .12, vol: .14, type: 'triangle'}); hiss({len: .025, vol: .04, f: 2400, q: 2}); if (last) ping(f * 2, {len: .3, vol: .07, ratio: 2.76, index: .7, wet: .3}); };
    s.end = () => { if (!ok()) return; [4, 3, 2, 0].forEach((d, i) => { tone(sd(d, 60), {at: i * .16, len: .34, vol: .17, type: 'triangle', lp: 1500}); tone(sd(d, 48), {at: i * .16, len: .34, vol: .1, type: 'sine'}); }); tone(sd(0, 36), {at: .62, len: .5, vol: .2, to: sd(0, 36) * .94, type: 'sine'}); buzz([40, 60]); };
    s.clear = () => {
      if (!ok()) return; duck(.45, .85);
      if (track === 'friends') { [0, 2, 4, 5, 7, 5].forEach((d, i) => { ping(sd(d, 72), {at: i * .09, len: .35, vol: .13, ratio: 2.76, index: .9, wet: .35, pan: i % 2 ? .2 : -.2}); tone(sd(d, 60), {at: i * .09, len: .2, vol: .08, type: 'triangle'}); }); for (let i = 0; i < 10; i++) hiss({at: .5 + i * .045, len: .05, vol: .05, f: 1700, q: 1}); hiss({at: .02, len: .9, vol: .06, f: 5000, type: 'highpass', wet: .3}); }
      else if (track === 'fruit') { hiss({len: .4, vol: .1, f: 1500, to: 320, q: .8, wet: .25}); [0, 1, 2, 4, 5, 7, 9].forEach((p, i) => ping(penta(p, 72), {at: i * .07, len: .4, vol: .12, ratio: 2.76, index: .85, wet: .4, pan: i % 2 ? .3 : -.3})); tone(sd(0, 48), {len: .5, vol: .2, type: 'triangle'}); hiss({at: .1, len: .7, vol: .05, f: 5500, type: 'highpass', wet: .3}); }
      else { [0, 2, 4, 7, 9].forEach((d, i) => ping(sd(d, 72), {at: i * .095, len: .4, vol: .12, ratio: 3.5, index: .95, wet: .4, pan: i % 2 ? .25 : -.25})); [0, 2, 4].forEach(d => ping(sd(d + 7, 84), {at: .5, len: .6, vol: .08, ratio: 3.5, index: .9, wet: .45})); hiss({at: .04, len: .9, vol: .06, f: 5000, type: 'highpass', wet: .3}); hiss({at: .45, len: .6, vol: .07, f: 300, to: 1800, q: 1, type: 'bandpass', wet: .2}); }
      buzz([30, 40, 30, 50]);
    };
    s.fanfare = s.clear; // 예전 이름
    s.record = () => { if (!ok()) return; duck(.4, 1); for (let d = 0; d < 8; d++) ping(sd(d, 72), {at: d * .075, len: .3, vol: .11, ratio: 2.76, index: .85, wet: .4, pan: d % 2 ? .3 : -.3}); [0, 2, 4, 7].forEach((d, i) => ping(sd(d, 84), {at: .62 + i * .02, len: .9, vol: .1, ratio: 3.5, index: .9, wet: .45})); tone(sd(0, 48), {at: .6, len: .8, vol: .22, type: 'triangle'}); hiss({at: .6, len: 1.1, vol: .06, f: 5200, type: 'highpass', wet: .35}); buzz([25, 35, 25, 35, 60]); };

    // ── 화면과 순위 ──
    s.tap = () => { if (!ok()) return; const f = 820 + Math.random() * 40; tone(f, {len: .055, vol: .08, to: f * .72, type: 'sine'}); hiss({len: .018, vol: .032, f: 2600, q: 2}); };
    s.rankOk = () => { if (!ok()) return; [0, 2, 4, 7].forEach((d, i) => ping(sd(d, 72), {at: i * .075, len: .38, vol: .11, ratio: 2.76, index: .85, wet: .4, pan: i % 2 ? .25 : -.25})); buzz([12, 20, 30]); };
    s.chime = (n = 0, size = 1) => { if (!ok()) return; const base = Math.max(0, Math.min(12, n)); for (let i = 0; i <= Math.min(4, size); i++) ping(sd(base + i * 2, 72), {at: i * .05, len: .34, vol: .1, ratio: 2.76, index: .85, wet: .35, pan: i % 2 ? .2 : -.2}); buzz(12 + size * 8); };
    return s;
  };
})(window.BT);
