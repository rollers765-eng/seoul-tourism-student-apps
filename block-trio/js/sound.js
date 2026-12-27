/* 짧은 효과음을 그때그때 만들어 낸다. 첫 터치 전에는 소리가 나지 않는다.
   효과음은 지금 하는 게임의 조성(수하물 C, 친구들 G, 과일 F)에 맞춰 음을 고르므로 배경음악과 부딪히지 않는다.
   배경음악은 musicBus, 효과음은 sfxBus로 따로 모은 뒤 하나의 압축기로 지나가며,
   큰 소리(줄 완성·클리어·최고 기록)나 목소리가 나면 배경음악을 잠깐 눌러 준다.
   목소리는 js/voice.js가 정한 차례와 간격대로 여기(speak)에서 틀어 준다. */
(function (BT) {
  'use strict';
  const SCALE = [0, 2, 4, 5, 7, 9, 11], KEYS = {luggage: 0, friends: 7, fruit: 5}, PENTA = [0, 2, 4, 7, 9];
  BT.sound = () => {
    let ac = null, master = null, sfx = null, rev = null, revIn = null, noiseBuf = null, band = null, voice = null, want = '', quick = false, track = 'luggage', lastMove = 0, lastTick = 0, side = 0, tickN = 0;
    const desk = BT.voiceDesk ? BT.voiceDesk() : null;
    const s = {on: true, buzz: true, music: true, voice: true};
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
          if (BT.voice) voice = BT.voice(ac, master);
          if (voice && s.voice) voice.warm();
        }
        if (ac.state === 'suspended') ac.resume();
      } catch { ac = null; }
    };
    // 음악: 게임 이름을 주면 켜고, 비우면 끈다. again이면 멈춘 마디부터 잇는다.
    s.play = (name, again) => { want = name; quick = false; if (name) track = name; if (!name) s.hush(); if (!band) return; if (name && s.music) band.start(name, again); else band.stop(name ? .05 : .25); if (name && voice && s.voice) voice.warm(); };
    s.setMusic = on => { if (s.music === on) return; s.music = on; if (want) s.play(want, true); };
    s.hurry = b => { if (b !== quick) { quick = b; if (band) band.hurry(b); } };
    // 목소리: 게임에서 일어난 일을 voiceDesk에 물어 보고, 할 말이 있으면 틀고 배경음악을 살짝 눌러 준다.
    s.speak = (event, info) => {
      if (desk && event === 'start') desk.reset();
      if (!desk || !s.voice || !voice || !ac || ac.state !== 'running') return;
      const id = desk.ask(event, Object.assign({track}, info || {})); if (!id) return;
      const dur = voice.say(id); desk.played(dur || .8);
      if (dur) duck(.62, Math.min(1.4, Math.max(.3, dur * .8)));
      else if (voice.pending === id) duck(.66, .5); // 받자마자 틀어 줄 말이면 그때도 음악을 살짝 눌러 둔다.
    };
    s.setVoice = on => { if (s.voice === on) return; s.voice = on; if (!on) s.hush(); else if (voice) voice.warm(); };
    s.hush = () => { if (voice) voice.stop(); };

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
    s.move = () => { if (!ok()) return; const t = Date.now(); if (t - lastMove < 24) return; lastMove = t; side = 1 - side; const p = side ? .12 : -.12; tone(430 + Math.random() * 30, {len: .035, vol: .05, type: 'sine', to: 360, pan: p}); hiss({len: .018, vol: .022, f: 2400, q: 2, pan: p}); tone(900, {at: .012, len: .016, vol: .016, type: 'triangle', pan: p}); };
    s.turn = () => {
      if (!ok()) return;
      if (track === 'friends') { tone(620, {len: .05, vol: .08, to: 760, type: 'sine', pan: -.1}); tone(780, {at: .045, len: .05, vol: .07, to: 900, type: 'sine', pan: .1}); hiss({at: .02, len: .04, vol: .024, f: 3000, q: 1.5}); ping(1240, {at: .07, len: .11, vol: .028, ratio: 2.2, index: .6, wet: .2, pan: .15}); }
      else { tone(540, {len: .045, vol: .085, to: 700, type: 'triangle', pan: -.08}); tone(760, {at: .035, len: .05, vol: .068, to: 820, type: 'sine', pan: .08}); hiss({at: .02, len: .03, vol: .02, f: 2800, q: 1.6}); }
    };
    s.hold = () => { if (!ok()) return; hiss({len: .13, vol: .05, f: 600, to: 1900, q: 1.2}); tone(440, {len: .1, vol: .095, to: 640, type: 'triangle'}); tone(720, {at: .05, len: .09, vol: .07, type: 'sine'}); ping(980, {at: .1, len: .14, vol: .032, ratio: 2.4, index: .6, wet: .2}); };
    s.soft = () => { if (!ok()) return; const t = Date.now(); if (t - lastTick < 40) return; lastTick = t; tickN++; const hi = tickN % 2; tone(hi ? 310 : 282, {len: .028, vol: .036, type: 'sine', to: 240, pan: hi ? .08 : -.08}); hiss({len: .012, vol: .011, f: 2000, q: 2}); };

    // ── 놓기 ──
    s.land = () => {
      if (!ok()) return;
      if (track === 'friends') { hiss({len: .12, vol: .075, f: 480, q: .7, type: 'lowpass'}); tone(112, {len: .12, vol: .13, to: 70, type: 'sine'}); ping(520, {at: .02, len: .12, vol: .028, ratio: 2.2, index: .5, wet: .15}); hiss({at: .02, len: .05, vol: .03, f: 1500, q: 1.2}); }
      else { tone(160, {len: .12, vol: .25, to: 58, type: 'sine'}); hiss({len: .07, vol: .065, f: 420, q: .8, type: 'lowpass'}); tone(1250, {at: .012, len: .03, vol: .045, to: 900, type: 'triangle'}); hiss({at: .004, len: .02, vol: .028, f: 3200, q: 2, type: 'bandpass'}); tone(96, {at: .04, len: .16, vol: .075, to: 70, type: 'sine'}); }
    };
    s.drop = () => { if (!ok()) return; tone(540, {len: .08, vol: .085, to: 330, type: 'sine'}); hiss({len: .05, vol: .03, f: 1400, q: 1.2}); ping(900, {at: .04, len: .12, vol: .032, ratio: 2.2, index: .5, wet: .2}); };
    s.slam = () => {
      if (!ok()) return;
      hiss({len: .06, vol: .045, f: 2600, to: 1200, q: 1.4});
      hiss({at: .04, len: .13, vol: .065, f: 1300, to: 300, q: 1});
      tone(170, {at: .04, len: .2, vol: .34, to: 42, type: 'sine'});
      tone(90, {at: .04, len: .3, vol: .16, to: 50, type: 'sine'});
      hiss({at: .045, len: .07, vol: .09, f: 380, q: .7, type: 'lowpass'});
      tone(1100, {at: .05, len: .035, vol: .05, to: 700, type: 'triangle'});
      tone(1650, {at: .07, len: .03, vol: .028, to: 1300, type: 'triangle'});
      buzz(14);
    };

    // ── 맞추기 ──
    s.lines = (combo = 1, n = 1, gold = 0) => {
      if (!ok()) return; const c = Math.min(8, Math.max(1, combo)), lines = Math.min(4, Math.max(1, n)), base = ((c - 1) % 5) + (lines >= 3 ? 2 : 0);
      duck(.7, .18);
      tone(sd(0, 48), {len: .3, vol: .27, type: 'triangle', to: sd(0, 48) * .97});
      tone(sd(0, 36), {at: .01, len: .34, vol: .14, type: 'sine'});
      hiss({at: .01, len: .2, vol: .08, f: 950, to: 220, q: .8});
      for (let i = 0; i < 2 + lines; i++) { const f = sd(base + i, 72 + (i > 2 ? 12 : 0)); ping(f, {at: i * .045, len: .36, vol: .13, ratio: 3.5, index: .9, wet: .3, pan: i % 2 ? .25 : -.25}); tone(f * .5, {at: i * .045, len: .1, vol: .042, type: 'triangle'}); }
      if (lines >= 2) for (let i = 0; i < 3; i++) ping(sd(base + 2 + i, 84), {at: .1 + i * .04, len: .3, vol: .045, ratio: 2.76, index: .7, wet: .4, pan: i % 2 ? .3 : -.3});
      if (lines >= 4) { [0, 2, 4].forEach(d => ping(sd(base + d + 2, 84), {at: .16, len: .55, vol: .08, ratio: 2.76, index: .8, wet: .4})); hiss({at: .05, len: .95, vol: .06, f: 5000, q: .7, type: 'highpass', wet: .3}); }
      if (c > 1) { ping(sd(base + lines + 1, 84), {at: .2, len: .42, vol: .08, wet: .4}); tone(sd(base + lines, 60), {at: .2, len: .25, vol: .06, type: 'triangle'}); buzz(14 + lines * 10); } else buzz(12 + lines * 8);
      if (gold > 0) { for (let i = 0; i < 5; i++) ping(penta(i + 5, 84), {at: .24 + i * .05, len: .42, vol: .065, ratio: 2.76, index: .7, wet: .45, pan: i % 2 ? .35 : -.35}); hiss({at: .2, len: .5, vol: .035, f: 6500, type: 'highpass', wet: .35}); buzz(26); }
    };
    s.match = (chain = 1, count = 3, lucky = false) => {
      if (!ok()) return; const c = Math.min(6, Math.max(1, chain)), n = Math.max(1, Math.min(4, Math.round(count / 3) + 1)), base = (c - 1) * 2;
      for (let i = 0; i < n; i++) { const f = sd(base + i, 72 + (c >= 3 ? 12 : 0)); tone(f, {at: i * .055, len: .11, vol: .15, to: f * 1.38, type: 'sine', pan: i % 2 ? .15 : -.15}); tone(f * 2, {at: i * .055 + .01, len: .06, vol: .045, to: f * 2.6, type: 'sine'}); hiss({at: i * .055, len: .03, vol: .03, f: 2600, q: 1.5}); }
      ping(sd(base + n, 72), {at: n * .055, len: .22, vol: .055, ratio: 2.76, index: .7, wet: .3});
      if (c > 1) { ping(sd(base + n, 84), {at: n * .055 + .04, len: .32, vol: .09, wet: .35}); tone(sd(base + n - 1, 60), {at: n * .055 + .04, len: .22, vol: .06, type: 'triangle'}); }
      if (lucky) { for (let i = 0; i < 5; i++) ping(penta(i + 4, 84), {at: .12 + i * .04, len: .36, vol: .06, ratio: 2.76, index: .7, wet: .45, pan: i % 2 ? .3 : -.3}); hiss({at: .1, len: .4, vol: .03, f: 6200, type: 'highpass', wet: .3}); }
      buzz(lucky ? [20, 30, 20] : 10 + c * 6);
    };
    s.merge = (level = 1, chain = 1) => {
      if (!ok()) return; const L = Math.max(1, Math.min(10, level)), step = L - 1, f = penta(step, 60), c = Math.min(4, Math.max(1, chain));
      tone(f * .62, {len: .14, vol: .17 + L * .008, to: f, type: 'sine'});
      tone(f, {at: .03, len: .17, vol: .08, to: f * 1.012, type: 'sine', wet: .3});
      ping(f * 2, {at: .035, len: .18, vol: .042 + L * .004, ratio: 2.4, index: .6, wet: .3});
      hiss({len: .045, vol: .035, f: 1500 + L * 90, q: 1.4});
      if (c > 1) { tone(penta(step + 1, 72), {at: .07, len: .14, vol: .1, type: 'sine'}); ping(penta(step + 2, 72), {at: .11, len: .32, vol: .07, wet: .35}); }
      if (L >= 7) { [0, 1, 2].forEach(i => ping(penta(step + i, 84), {at: .1 + i * .05, len: .42, vol: .07, ratio: 2.76, index: .8, wet: .45, pan: i % 2 ? .3 : -.3})); hiss({at: .08, len: .4, vol: .05, f: 3800, q: 1, type: 'highpass', wet: .3}); }
      if (L >= 9) { tone(sd(0, 48), {at: .05, len: .4, vol: .12, type: 'triangle'}); for (let i = 0; i < 4; i++) ping(penta(step + 2 + i, 84), {at: .2 + i * .05, len: .45, vol: .055, ratio: 2.76, index: .75, wet: .45, pan: i % 2 ? .35 : -.35}); }
      buzz(L >= 9 ? [20, 30, 30] : 10 + L);
    };
    s.pop = s.merge; // 예전 이름

    // ── 특별한 일 ──
    s.vanish = () => { if (!ok()) return; duck(.65, .5); hiss({len: .45, vol: .13, f: 1600, to: 300, q: .8, wet: .25}); tone(120, {len: .35, vol: .22, to: 45, type: 'sine'}); tone(60, {at: .04, len: .45, vol: .12, to: 40, type: 'sine'}); for (let i = 0; i < 6; i++) ping(penta(i, 72), {at: i * .05, len: .4, vol: .09, ratio: 2.76, index: .8, wet: .4, pan: i % 2 ? .35 : -.35}); for (let i = 0; i < 4; i++) ping(penta(i + 3, 84), {at: .28 + i * .05, len: .4, vol: .05, ratio: 2.76, index: .7, wet: .45, pan: i % 2 ? .3 : -.3}); hiss({at: .2, len: .5, vol: .04, f: 5200, type: 'highpass', wet: .3}); buzz([20, 30, 50]); };
    s.flight = () => {
      if (!ok()) return; duck(.65, .55);
      hiss({len: .7, vol: .045, f: 180, to: 600, q: 1.1, type: 'bandpass', wet: .15});
      ping(sd(2, 84), {len: .5, vol: .12, ratio: 3.5, index: .9, wet: .4, pan: -.2}); ping(sd(0, 84), {at: .28, len: .6, vol: .11, ratio: 3.5, index: .9, wet: .4, pan: .2});
      ping(sd(4, 84), {at: .56, len: .7, vol: .09, ratio: 2.76, index: .8, wet: .45});
      hiss({at: .05, len: .85, vol: .07, f: 260, to: 2200, q: 1, type: 'bandpass', wet: .2}); tone(80, {at: .1, len: .7, vol: .12, to: 140, type: 'sawtooth', lp: 400}); tone(160, {at: .1, len: .6, vol: .06, to: 240, type: 'triangle', lp: 600});
      buzz([20, 40, 30]);
    };
    s.level = () => { if (!ok()) return; for (let i = 0; i < 5; i++) ping(sd(i, 72), {at: i * .07, len: .32, vol: .1, ratio: 2.76, index: .9, wet: .35, pan: i % 2 ? .2 : -.2}); for (let i = 0; i < 3; i++) tone(sd(i * 2, 60), {at: i * .07, len: .2, vol: .07, type: 'triangle'}); tone(sd(4, 48), {at: .3, len: .4, vol: .1, type: 'triangle'}); ping(sd(4, 84), {at: .34, len: .5, vol: .07, ratio: 2.76, index: .8, wet: .4}); hiss({at: .1, len: .35, vol: .04, f: 4500, type: 'highpass', wet: .3}); buzz([12, 20, 30]); };
    s.rise = () => { if (!ok()) return; tone(70, {len: .45, vol: .14, to: 118, type: 'sawtooth', lp: 380}); tone(60, {at: .1, len: .4, vol: .08, to: 100, type: 'sine'}); hiss({at: .05, len: .42, vol: .05, f: 240, to: 900, q: 1}); for (let i = 0; i < 3; i++) tone(sd(i < 2 ? 4 : 2, 60), {at: i * .16, len: .12, vol: .11, type: 'triangle', lp: 1200}); buzz([25, 45, 25]); };
    s.shake = () => { if (!ok()) return; for (let i = 0; i < 7; i++) { hiss({at: i * .075, len: .05, vol: .06, f: 900 + (i % 2) * 700, q: 2.2, type: 'bandpass', pan: i % 2 ? .25 : -.25}); tone(260 + (i % 3) * 90, {at: i * .075, len: .05, vol: .07, type: 'sine', to: 180, pan: i % 2 ? .2 : -.2}); } tone(120, {at: .1, len: .35, vol: .08, to: 90, type: 'sine'}); buzz([18, 35, 18, 35, 18]); };
    s.shakeUp = () => { if (!ok()) return; for (let i = 0; i < 4; i++) ping(sd(i + 2, 72), {at: i * .06, len: .35, vol: .1, ratio: 2.76, index: .8, wet: .4, pan: i % 2 ? .25 : -.25}); ping(sd(6, 84), {at: .26, len: .45, vol: .07, ratio: 2.76, index: .75, wet: .45}); hiss({at: .05, len: .3, vol: .03, f: 5200, type: 'highpass', wet: .3}); buzz([15, 25, 35]); };
    s.wakeDoll = () => { if (!ok()) return; tone(330, {len: .14, vol: .1, to: 560, type: 'sine'}); tone(560, {at: .08, len: .1, vol: .05, to: 700, type: 'sine'}); ping(sd(4, 84), {at: .08, len: .32, vol: .07, ratio: 2.76, index: .7, wet: .4}); hiss({at: .01, len: .05, vol: .02, f: 3000, q: 1.5}); };
    s.gold = () => { if (!ok()) return; ping(sd(4, 84), {len: .45, vol: .11, ratio: 3.5, index: 1, wet: .45, pan: -.15}); ping(sd(6, 84), {at: .07, len: .45, vol: .09, ratio: 3.5, index: 1, wet: .45, pan: .15}); ping(sd(9, 84), {at: .15, len: .55, vol: .07, ratio: 2.76, index: .85, wet: .45}); hiss({at: .02, len: .3, vol: .035, f: 6500, type: 'highpass', wet: .35}); tone(sd(0, 60), {at: .04, len: .3, vol: .06, type: 'triangle'}); };
    s.goldTag = () => { if (!ok()) return; ping(sd(4, 84), {len: .3, vol: .065, ratio: 3.5, index: .8, wet: .4, pan: -.1}); ping(sd(6, 84), {at: .04, len: .26, vol: .045, ratio: 3.5, index: .75, wet: .4, pan: .1}); tone(660, {len: .08, vol: .05, to: 880, type: 'sine'}); };

    // ── 시작·끝·클리어 ──
    s.start = () => {
      if (!ok()) return;
      if (track === 'friends') { for (let i = 0; i < 6; i++) hiss({at: i * .035, len: .04, vol: .035 + i * .006, f: 1700, q: 1}); [0, 2, 4].forEach((d, i) => ping(sd(d, 72), {at: .12 + i * .08, len: .3, vol: .12, ratio: 2.76, index: .9, wet: .35, pan: i % 2 ? .2 : -.2})); tone(sd(0, 48), {at: .1, len: .4, vol: .12, type: 'triangle'}); ping(sd(7, 84), {at: .36, len: .45, vol: .08, ratio: 2.76, index: .8, wet: .4}); }
      else if (track === 'fruit') { [0, 1, 2, 3, 4].forEach((d, i) => tone(penta(d, 60), {at: i * .05, len: .16, vol: .11 + i * .008, type: 'sine', pan: i % 2 ? .12 : -.12})); ping(penta(4, 84), {at: .26, len: .42, vol: .09, ratio: 2.76, index: .8, wet: .4}); hiss({at: .05, len: .3, vol: .03, f: 4200, type: 'highpass', wet: .25}); }
      else { ping(sd(4, 84), {len: .35, vol: .1, ratio: 3.5, index: .9, wet: .4, pan: -.1}); ping(sd(2, 84), {at: .14, len: .4, vol: .09, ratio: 3.5, index: .9, wet: .4, pan: .1}); tone(sd(0, 48), {at: .1, len: .4, vol: .16, type: 'triangle'}); hiss({at: .04, len: .35, vol: .03, f: 3600, type: 'highpass', wet: .25}); }
      duck(.7, .25); buzz(15);
    };
    s.count = last => { if (!ok()) return; const f = last ? sd(4, 72) : sd(0, 72); tone(f, {len: .12, vol: .14, type: 'triangle'}); hiss({len: .025, vol: .04, f: 2400, q: 2}); if (last) { ping(f * 2, {len: .32, vol: .07, ratio: 2.76, index: .7, wet: .3}); tone(f * .5, {len: .22, vol: .08, type: 'sine'}); } };
    s.end = () => { if (!ok()) return; [4, 3, 2, 0].forEach((d, i) => { tone(sd(d, 60), {at: i * .16, len: .34, vol: .17, type: 'triangle', lp: 1500}); tone(sd(d, 48), {at: i * .16, len: .34, vol: .1, type: 'sine'}); }); tone(sd(0, 36), {at: .62, len: .5, vol: .2, to: sd(0, 36) * .94, type: 'sine'}); ping(sd(0, 72), {at: .66, len: .6, vol: .06, ratio: 2.76, index: .7, wet: .35}); buzz([40, 60]); };
    s.clear = () => {
      if (!ok()) return; duck(.45, .85);
      if (track === 'friends') { [0, 2, 4, 5, 7, 5].forEach((d, i) => { ping(sd(d, 72), {at: i * .09, len: .35, vol: .13, ratio: 2.76, index: .9, wet: .35, pan: i % 2 ? .2 : -.2}); tone(sd(d, 60), {at: i * .09, len: .2, vol: .08, type: 'triangle'}); }); for (let i = 0; i < 10; i++) hiss({at: .5 + i * .045, len: .05, vol: .05, f: 1700, q: 1}); [0, 2, 4].forEach(d => ping(sd(d + 7, 84), {at: .62, len: .7, vol: .07, ratio: 2.76, index: .8, wet: .45})); tone(sd(0, 48), {at: .5, len: .6, vol: .15, type: 'triangle'}); hiss({at: .02, len: .9, vol: .06, f: 5000, type: 'highpass', wet: .3}); }
      else if (track === 'fruit') { hiss({len: .4, vol: .1, f: 1500, to: 320, q: .8, wet: .25}); [0, 1, 2, 4, 5, 7, 9].forEach((p, i) => ping(penta(p, 72), {at: i * .07, len: .4, vol: .12, ratio: 2.76, index: .85, wet: .4, pan: i % 2 ? .3 : -.3})); tone(sd(0, 48), {len: .5, vol: .2, type: 'triangle'}); [0, 2, 4].forEach((p, i) => ping(penta(p + 7, 84), {at: .52 + i * .04, len: .6, vol: .07, ratio: 2.76, index: .8, wet: .45})); hiss({at: .1, len: .7, vol: .05, f: 5500, type: 'highpass', wet: .3}); }
      else { [0, 2, 4, 7, 9].forEach((d, i) => ping(sd(d, 72), {at: i * .095, len: .4, vol: .12, ratio: 3.5, index: .95, wet: .4, pan: i % 2 ? .25 : -.25})); [0, 2, 4].forEach(d => ping(sd(d + 7, 84), {at: .5, len: .6, vol: .08, ratio: 3.5, index: .9, wet: .45})); tone(sd(0, 48), {at: .5, len: .6, vol: .15, type: 'triangle'}); hiss({at: .04, len: .9, vol: .06, f: 5000, type: 'highpass', wet: .3}); hiss({at: .45, len: .6, vol: .07, f: 300, to: 1800, q: 1, type: 'bandpass', wet: .2}); }
      buzz([30, 40, 30, 50]);
    };
    s.fanfare = s.clear; // 예전 이름
    s.record = () => { if (!ok()) return; duck(.4, 1); for (let d = 0; d < 8; d++) ping(sd(d, 72), {at: d * .075, len: .3, vol: .11, ratio: 2.76, index: .85, wet: .4, pan: d % 2 ? .3 : -.3}); [0, 2, 4, 7].forEach((d, i) => ping(sd(d, 84), {at: .62 + i * .02, len: .9, vol: .1, ratio: 3.5, index: .9, wet: .45})); tone(sd(0, 48), {at: .6, len: .8, vol: .22, type: 'triangle'}); tone(sd(0, 36), {at: .6, len: .9, vol: .12, type: 'sine'}); hiss({at: .6, len: 1.1, vol: .06, f: 5200, type: 'highpass', wet: .35}); buzz([25, 35, 25, 35, 60]); };

    // ── 화면과 순위 ──
    s.tap = () => { if (!ok()) return; const f = 820 + Math.random() * 40; tone(f, {len: .055, vol: .08, to: f * .72, type: 'sine'}); hiss({len: .018, vol: .032, f: 2600, q: 2}); };
    s.rankOk = () => { if (!ok()) return; [0, 2, 4, 7].forEach((d, i) => ping(sd(d, 72), {at: i * .075, len: .38, vol: .11, ratio: 2.76, index: .85, wet: .4, pan: i % 2 ? .25 : -.25})); buzz([12, 20, 30]); };
    s.chime = (n = 0, size = 1) => { if (!ok()) return; const base = Math.max(0, Math.min(12, n)); for (let i = 0; i <= Math.min(4, size); i++) ping(sd(base + i * 2, 72), {at: i * .05, len: .34, vol: .1, ratio: 2.76, index: .85, wet: .35, pan: i % 2 ? .2 : -.2}); buzz(12 + size * 8); };
    return s;
  };
})(window.BT);
