/* 배경음악 세 곡. 이 게임을 위해 새로 만든 악보를 그 자리에서 연주하므로 음원 파일이 없다.
   한 마디는 8분음표 8칸이고 점은 앞 음을 이어 간다.
   소리마다 악기를 따로 만들어(피리·장난감 피아노·마림바·전자 피아노·기타·오르간·클라비·현악·브라스·합창·비브라폰·벨·글로켄슈필·칼림바·베이스·튜바·드럼) 겹쳐 쌓고,
   되풀이되는 마디마다 악기 두께와 채움소리를 바꿔 같은 대목이 바로 되풀이되지 않게 한다.
   악기는 좌우로 조금씩 벌려 두고, 가락에는 짧은 메아리(딜레이)를, 마디 사이에는 되돌아오는 가락을 붙인다. */
(function (BT) {
  'use strict';
  const CHORD = {'': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11]}, STEP = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
  const midi = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const chord = n => { const m = /^([A-G][#b]?)(.*)$/.exec(n), root = midi(m[1] + '3') % 12; return {root, tones: CHORD[m[2]].map(t => (root + t) % 12), shape: CHORD[m[2]]}; };
  BT.TRACKS = {
    luggage: {title: '해 질 녘 활주로', bpm: 108, swing: 0, lead: 'flute', groove: 'bossa', key: 0,
      form: ['A1', 'A2', 'B2', 'A3', 'B1', 'A2', 'B3', 'A3'], parts: {
      A: [['Cmaj7', 'E5 . G5 . B4 . C5 D5'], ['Am7', 'E5 . . C5 A4 . . .'], ['Dm7', 'F5 . A5 . F5 . E5 D5'], ['G7', 'B4 . D5 . G4 . . .'], ['Em7', 'G5 . B5 . G5 . F5 E5'], ['A7', 'C#5 . E5 . A5 . G5 .'], ['Dm7', 'F5 . E5 F5 A5 . F5 .'], ['G7', 'D5 . B4 . G4 . . .']],
      B: [['Fmaj7', 'A5 . C6 . A5 . G5 F5'], ['G7', 'G5 . B5 . D5 . . .'], ['Em7', 'G5 . E5 . B4 . D5 E5'], ['Am7', 'C5 . . E5 A5 . . .'], ['Dm7', 'F5 . D5 . A4 . C5 D5'], ['G7', 'F5 . D5 . B4 . D5 .'], ['Cmaj7', 'E5 . G5 . C6 . . .'], ['G7', 'B5 . G5 . D5 . . .']]}},
    friends: {title: '인형들의 퍼레이드', bpm: 132, swing: 0, lead: 'toy', groove: 'march', key: 7,
      form: ['A1', 'A2', 'B2', 'A3', 'B1', 'A2', 'B3', 'A2'], parts: {
      A: [['G', 'G5 B5 D6 . B5 . G5 .'], ['Em', 'E5 G5 B5 . G5 . E5 .'], ['C', 'C5 E5 G5 E5 C6 . G5 .'], ['D', 'A5 . F#5 . D5 . . .'], ['G', 'B5 . B5 A5 G5 . D5 .'], ['Bm', 'F#5 . F#5 G5 F#5 . D5 .'], ['C', 'E5 G5 C6 . E5 G5 C6 .'], ['D', 'D6 . A5 . F#5 . . .']],
      B: [['C', 'E5 . C5 . G5 . E5 .'], ['D', 'F#5 . D5 . A5 . F#5 .'], ['Bm', 'D6 . B5 . F#5 . B5 .'], ['Em', 'G5 . E5 . B4 . . .'], ['Am', 'C5 E5 A5 . C6 . A5 .'], ['D', 'D6 . A5 F#5 D5 . F#5 .'], ['G', 'G5 . B5 . D6 . B5 .'], ['D', 'A5 . D5 . F#5 . . .']]}},
    fruit: {title: '빙수 한 그릇', bpm: 98, swing: .16, lead: 'marimba', groove: 'shuffle', key: 5,
      form: ['A1', 'A2', 'B2', 'A3', 'B1', 'A2', 'B3', 'A3'], parts: {
      A: [['F', 'C5 . A4 C5 F5 . . A5'], ['Dm', 'F5 . D5 . A4 . . .'], ['Gm', 'Bb4 . D5 G5 Bb5 . A5 G5'], ['C7', 'E5 . C5 . G4 . . .'], ['F', 'A5 . F5 A5 C6 . . A5'], ['Bb', 'Bb5 . F5 . D5 . F5 .'], ['C7', 'E5 . G5 . Bb5 . G5 E5'], ['F', 'F5 . . . C5 . . .']],
      B: [['Bb', 'D5 . F5 . Bb5 . . .'], ['C7', 'C6 . G5 . E5 . G5 .'], ['Am', 'A5 . E5 . C5 . E5 .'], ['Dm', 'F5 . A5 . D5 . . .'], ['Gm', 'G5 . Bb5 . D5 . G5 .'], ['C7', 'E5 . . C5 G5 . E5 .'], ['F', 'A5 . C6 . F5 . . .'], ['C7', 'G5 . E5 . C5 . . .']]}},
  };
  // 같은 가락이 바로 되풀이되지 않게 악기 구성을 바꿔 가며 돈다. 글자: 부분, 숫자: 두께
  const FORM = ['A1', 'A2', 'B2', 'A3', 'B1', 'A2', 'B3', 'A3'];
  BT.score = name => {
    const t = BT.TRACKS[name], bars = [];
    for (const f of t.form || FORM) for (const [i, [name, line]] of t.parts[f[0]].entries()) { const cells = line.split(' '), notes = []; cells.forEach((n, at) => { if (n !== '.') { let len = 1; while (at + len < 8 && cells[at + len] === '.') len++; notes.push({at, len, n: midi(n)}); } }); bars.push({chord: chord(name), notes, full: +f[1], turn: i === 7, part: f[0], pos: i}); }
    return {bars, bpm: t.bpm, swing: t.swing, lead: t.lead, groove: t.groove, key: t.key};
  };
  BT.midi = midi;

  // ac: 소리 장치, out: 이어 줄 곳. start와 stop만 부르면 된다.
  BT.band = (ac, out) => {
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    let bus = null, duck = null, score = null, n = 0, next = 0, timer = 0, fast = 1, wantFast = 1, echoIn = null;
    const m = {on: true, playing: '', bus: null, start: null, stop: null, hurry: null, duck: null};

    // 잔향: 길게 줄어드는 잡음 두 갈래를 미리 만들어 둔다.
    const rev = ac.createConvolver(), revIn = ac.createGain(), irLen = Math.floor(ac.sampleRate * 1.9), ir = ac.createBuffer(2, irLen, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let last = 0; for (let i = 0; i < irLen; i++) { const x = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6); last += (x - last) * .35; d[i] = last; } }
    rev.buffer = ir; revIn.gain.value = 1; revIn.connect(rev); rev.connect(out);

    // 잡음 원본: 드럼과 숨소리에 함께 쓴다.
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // 소리는 지금 살아 있는 bus에만 이어 준다. bus가 끊기면 예약해 둔 소리도 함께 조용해진다.
    // p: 좌우 위치(-1 왼쪽 ~ 1 오른쪽). ac에 좌우 장치가 없으면 그냥 가운데로 보낸다.
    const pan = (g, p) => { if (p && ac.createStereoPanner) { const s = ac.createStereoPanner(); s.pan.value = p; g.connect(s); return s; } return g; };
    const link = (g, wet = 0, p = 0) => { if (!bus) return g; const q = pan(g, p); q.connect(bus); if (wet > 0) { const w = ac.createGain(); w.gain.value = wet; q.connect(w); w.connect(revIn); } return g; };
    const echo = (g, amt) => { if (!g || !echoIn || !amt) return; const w = ac.createGain(); w.gain.value = amt; g.connect(w); w.connect(echoIn); };
    const env = (t, a, len, vol, wet = 0, p = 0) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, Math.max(t + a, t + len * .6)); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(t + a + .02, t + len)); return link(g, wet, p); };
    const pluck = (t, len, vol, wet = 0, p = 0) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(t + .02, t + len)); return link(g, wet, p); };
    const osc = (type, f, t, len, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(t + len + .03); return o; };
    const hiss = (t, len, vol, f, type = 'highpass', q = 1, wet = 0, sweep = 0, p = 0) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (sweep) b.frequency.exponentialRampToValueAtTime(Math.max(40, sweep), t + len); b.Q.value = q; s.connect(b); b.connect(pluck(t, len, vol, wet, p)); s.start(t, Math.random() * 1.5); s.stop(t + len + .02); };

    // 가락 악기
    const LEAD = {
      flute(n, t, len, v = 1, p = 0) {
        const f = hz(n), e = env(t, .04, len, .105 * v, .35, p), o = osc('triangle', f, t, len, e);
        osc('sine', f, t, len, env(t, .05, len, .04 * v, .35, p));
        echo(e, .15);
        if (len > .28) { const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 5.1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(f * .007, t + Math.min(len, .35)); l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + len + .03); }
        hiss(t, Math.min(.09, len), .024 * v, 1900, 'bandpass', 1.2, .25, 0, p);
      },
      toy(n, t, len, v = 1, p = 0) {
        const f = hz(n), g = pluck(t, .5, .13 * v, .25, p);
        osc('sine', f, t, .5, g); echo(g, .09);
        osc('sine', f * 3.01, t, .2, pluck(t, .2, .032 * v, .25, p));
        osc('triangle', f * 2, t, .28, pluck(t, .28, .022 * v, .25, p));
        hiss(t, .012, .017 * v, 4200, 'bandpass', 1.5, 0, 0, p);
      },
      marimba(n, t, len, v = 1, p = 0) {
        const f = hz(n), g = pluck(t, .6, .175 * v, .25, p);
        osc('sine', f, t, .6, g); echo(g, .12);
        osc('sine', f * 3.93, t, .11, pluck(t, .11, .048 * v, .2, p));
        osc('sine', f * 9.1, t, .04, pluck(t, .04, .012 * v, 0, p));
        hiss(t, .02, .018 * v, 2600, 'lowpass', .8, 0, 0, p);
      },
    };
    // 받쳐 주는 악기
    const epiano = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), L = Math.max(.35, len * 1.1), g = pluck(t, L, .072 * v, .25, p), o = osc('sine', f, t, L, g);
      const mo = ac.createOscillator(), mg = ac.createGain(); mo.type = 'sine'; mo.frequency.value = f; mg.gain.setValueAtTime(f * 1.5, t); mg.gain.exponentialRampToValueAtTime(f * .07, t + .18); mo.connect(mg); mg.connect(o.frequency); mo.start(t); mo.stop(t + L + .04);
      osc('sine', f * 14, t, .05, pluck(t, .05, .01 * v, 0, p));
    };
    const guitar = (n, t, len, v = 1, bright = 0, p = 0) => {
      const f = hz(n), L = Math.max(.3, len), lp = ac.createBiquadFilter(), g = pluck(t, L, .066 * v, .3, p);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(1700 + bright * 500, t); lp.frequency.exponentialRampToValueAtTime(650, t + Math.max(.2, L * .7)); lp.Q.value = .8; lp.connect(g);
      osc('triangle', f, t, L, lp); osc('sawtooth', f * 1.003, t, L, lp);
      hiss(t, .012, .015 * v, 2200, 'bandpass', 1.2, 0, 0, p);
    };
    const organ = (n, t, len, v = 1, p = 0) => {
      const f = hz(n);
      osc('sine', f, t, len, env(t, .015, len, .052 * v, .3, p));
      osc('sine', f * 2, t, len, env(t, .02, len, .019 * v, .3, p));
      osc('triangle', f * 3, t, len, env(t, .02, len, .009 * v, .3, p));
    };
    const pad = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), lp = ac.createBiquadFilter(), g = ac.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 950; lp.Q.value = .6; lp.connect(g); link(g, .5, p);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.03 * v, t + Math.min(.45, len * .35)); g.gain.setValueAtTime(.03 * v, t + len * .72); g.gain.linearRampToValueAtTime(0, t + len + .25);
      osc('sawtooth', f * .997, t, len + .25, lp); osc('sawtooth', f * 1.004, t, len + .25, lp);
    };
    // 현악: 느리게 이어지는 세 갈래 바이올린 같은 소리
    const strings = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), lp = ac.createBiquadFilter(), g = ac.createGain(), L = len + .3;
      lp.type = 'lowpass'; lp.frequency.value = 1700; lp.Q.value = .5; lp.connect(g); link(g, .5, p);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.04 * v, t + Math.min(.32, len * .35)); g.gain.setValueAtTime(.04 * v, t + len * .8); g.gain.linearRampToValueAtTime(0, t + L);
      osc('sawtooth', f * .996, t, L, lp); osc('sawtooth', f * 1.004, t, L, lp); osc('triangle', f, t, L, lp);
    };
    // 브라스: 짧고 야무진 금관
    const brass = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), lp = ac.createBiquadFilter(), g = ac.createGain();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(2500, t); lp.frequency.exponentialRampToValueAtTime(850, t + Math.max(.12, len)); lp.Q.value = 1; lp.connect(g); link(g, .25, p);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.068 * v, t + .02); g.gain.setValueAtTime(.068 * v, t + len * .55); g.gain.exponentialRampToValueAtTime(.0008, t + Math.max(.08, len));
      osc('sawtooth', f, t, len, lp); osc('square', f * .998, t, len, lp);
    };
    // 합창: 숨결 섞인 부드러운 화음
    const choir = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), bp = ac.createBiquadFilter(), g = ac.createGain(), L = len + .28;
      bp.type = 'bandpass'; bp.frequency.value = Math.min(2300, f * 3); bp.Q.value = .9; bp.connect(g); link(g, .55, p);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 * v, t + Math.min(.36, len * .3)); g.gain.setValueAtTime(.05 * v, t + len * .78); g.gain.linearRampToValueAtTime(0, t + L);
      osc('triangle', f * .998, t, L, bp); osc('sine', f * 1.005, t, L, bp); osc('triangle', f * 2, t, L, bp);
    };
    // 클라비넷: 또렷하게 튀는 건반
    const clav = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), L = Math.max(.12, len), lp = ac.createBiquadFilter(), g = pluck(t, L, .06 * v, .2, p);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(1200, t + Math.max(.1, L)); lp.connect(g);
      osc('square', f, t, L, lp); osc('triangle', f * 2, t, .08, lp);
    };
    const vibes = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), L = Math.max(.45, len * 1.2), g = pluck(t, L, .068 * v, .45, p), o = osc('sine', f, t, L, g);
      const mo = ac.createOscillator(), mg = ac.createGain(); mo.frequency.value = f * 4; mg.gain.setValueAtTime(f * .8, t); mg.gain.exponentialRampToValueAtTime(f * .02, t + .3); mo.connect(mg); mg.connect(o.frequency); mo.start(t); mo.stop(t + L + .04);
      osc('sine', f * 2.01, t, .12, pluck(t, .12, .015 * v, .3, p));
    };
    const bell = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), L = Math.max(.25, len), g = pluck(t, L, .085 * v, .4, p), o = osc('sine', f, t, L, g);
      const mo = ac.createOscillator(), mg = ac.createGain(); mo.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 1.05, t); mg.gain.exponentialRampToValueAtTime(f * .04, t + .25); mo.connect(mg); mg.connect(o.frequency); mo.start(t); mo.stop(t + L + .04);
    };
    const glock = (n, t, len, v = 1, p = 0) => { const f = hz(n); osc('sine', f, t, .7, pluck(t, .7, .062 * v, .35, p)); osc('sine', f * 2.76, t, .3, pluck(t, .3, .019 * v, .35, p)); };
    const kalimba = (n, t, len, v = 1, p = 0) => { const f = hz(n); osc('sine', f, t, .45, pluck(t, .45, .076 * v, .25, p)); osc('sine', f * 2, t, .16, pluck(t, .16, .023 * v, .2, p)); osc('sine', f * 5.2, t, .05, pluck(t, .05, .009 * v, 0, p)); };

    // 낮은 악기
    const bass = (n, t, len, v = 1, soft = 0, p = 0) => {
      const f = hz(n);
      osc('triangle', f, t, len, env(t, soft ? .02 : .012, len, .14 * v, .05, p));
      osc('sine', f, t, len, env(t, .012, len, .078 * v, .05, p));
      if (!soft) hiss(t, .02, .015 * v, 500, 'lowpass', .7, 0, 0, p);
    };
    const tuba = (n, t, len, v = 1, p = 0) => {
      const f = hz(n), lp = ac.createBiquadFilter(), lg = env(t, .035, len, .022 * v, .08, p);
      lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(lg);
      osc('triangle', f, t, len, env(t, .03, len, .11 * v, .08, p));
      osc('sine', f, t, len, env(t, .03, len, .082 * v, .08, p));
      osc('sawtooth', f, t, len, lp);
    };

    // 드럼과 채움소리
    const kick = (t, v = 1, soft = 0, p = 0) => { const g = pluck(t, soft ? .2 : .17, (soft ? .15 : .22) * v, 0, p), o = osc('sine', 128, t, .25, g); o.frequency.setValueAtTime(soft ? 110 : 128, t); o.frequency.exponentialRampToValueAtTime(soft ? 50 : 44, t + (soft ? .1 : .12)); hiss(t, .012, .026 * v, 1800, 'bandpass', 1.4, 0, 0, p); };
    const snare = (t, v = 1, style = 'march', p = 0) => {
      if (style === 'brush') { hiss(t, .13, .078 * v, 1900, 'bandpass', .8, .2, 1300, p); osc('sine', 175, t, .08, pluck(t, .08, .032 * v, 0, p)); }
      else { hiss(t, .11, .088 * v, 1700, 'bandpass', .9, .15, 0, p); osc('sine', 200, t, .09, pluck(t, .09, .054 * v, 0, p)); hiss(t, .04, .044 * v, 3200, 'highpass', .7, 0, 0, p); }
    };
    const hat = (t, v = 1, open = 0, p = 0) => hiss(t, open ? .22 : .035, .04 * v, 7500, 'highpass', .9, 0, 0, p);
    const shaker = (t, v = 1, p = 0) => hiss(t, .055, .028 * v, 5200, 'bandpass', 1.3, 0, 0, p);
    const rim = (t, v = 1, f = 1700, p = 0) => { osc('triangle', f, t, .04, pluck(t, .04, .052 * v, .1, p)); hiss(t, .012, .028 * v, 2400, 'bandpass', 1.6, 0, 0, p); };
    const clave = (t, v = 1, f = 2200, p = 0) => osc('sine', f, t, .06, pluck(t, .06, .066 * v, .25, p));
    const wood = (t, v = 1, f = 780, p = 0) => { osc('sine', f, t, .07, pluck(t, .07, .07 * v, .15, p)); osc('sine', f * 2.4, t, .03, pluck(t, .03, .02 * v, 0, p)); };
    const crash = (t, v = 1, p = 0) => { hiss(t, 1.1, .066 * v, 4200, 'highpass', .7, .3, 3000, p); hiss(t, .5, .034 * v, 8000, 'bandpass', 1.2, .3, 0, p); };
    const tom = (t, v = 1, f = 140, p = 0) => { const o = osc('sine', f, t, .2, pluck(t, .2, .13 * v, .15, p)); o.frequency.exponentialRampToValueAtTime(f * .55, t + .16); };
    const plip = (t, v = 1, p = 0) => { const o = osc('sine', 620, t, .09, pluck(t, .09, .042 * v, .3, p)); o.frequency.exponentialRampToValueAtTime(1180, t + .05); };
    const conga = (t, v = 1, f = 180, p = 0) => { const o = osc('sine', f, t, .16, pluck(t, .16, .085 * v, .2, p)); o.frequency.exponentialRampToValueAtTime(f * .68, t + .1); hiss(t, .02, .018 * v, 2600, 'bandpass', 1.5, 0, 0, p); };
    const tamb = (t, v = 1, p = 0) => { hiss(t, .05, .026 * v, 6200, 'highpass', 1.4, .1, 0, p); hiss(t + .028, .05, .018 * v, 7200, 'highpass', 1.4, .1, 0, p); };
    const ride = (t, v = 1, p = 0) => { hiss(t, .26, .022 * v, 8200, 'bandpass', 1.1, .15, 0, p); osc('sine', 5200, t, .14, pluck(t, .14, .011 * v, .2, p)); };
    const clap = (t, v = 1, p = 0) => { for (let i = 0; i < 3; i++) hiss(t + i * .012, .03, .038 * v, 1600 + i * 200, 'bandpass', 1.2, .12, 0, p); };

    // 화음을 낮은 자리부터 펴는 자리(기준 48=C3, 너무 낮으면 한 옥타브 올림)
    const voicing = (c, base = 48, count = 4) => { const lo = base + c.root, b = lo < base + 4 ? lo + 12 : lo; return c.shape.slice(0, count).map(s => b + s); };
    // 가락 아래 가까운 화음 음(3~5칸 아래)
    const third = (n, c) => { for (let d = 3; d <= 5; d++) if (c.tones.includes((n - d + 120) % 12)) return n - d; return n - 3; };
    const vary = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

    function bar(s, b, t, beat, idx, nextChord) { // beat: 8분음표 하나의 길이
      const g = s.groove, at = i => t + (i + (i % 2 ? s.swing : 0)) * beat, raw = x => t + x * beat, c = b.chord, full = b.full, B = b.part === 'B', end = b.turn;
      const low = 36 + c.root + (c.root < 4 ? 12 : 0), wrap = (idx + 1) % s.bars.length === 0;
      const nlow = nextChord ? 36 + nextChord.root + (nextChord.root < 4 ? 12 : 0) : low, vv = k => 1 + (vary(idx, k) - .5) * .08;
      for (const note of b.notes) LEAD[s.lead](note.n, at(note.at), note.len * beat, vv(note.at), note.at % 4 === 0 ? -.08 : .1);

      if (g === 'bossa') {
        if (full >= 3 || (B && full >= 2)) for (const note of b.notes) if (note.len >= 2) LEAD.flute(third(note.n, c), at(note.at), note.len * beat, full >= 3 ? .36 : .26, -.22);
        if (full >= 2) voicing(c, 52, 3).forEach(nn => strings(nn + 12, t, beat * 8, B ? .95 : .66, -.15));
        if (full >= 3) voicing(c, 60, 2).forEach((nn, k) => vibes(nn + 12, at(5 + k), beat * 1.5, .58, .28));
        for (const [i, up, len] of [[0, 0, 3], [3, 7, 1], [4, 7, 3], [7, 0, 1]]) bass(low + (up && c.root > 7 ? up - 12 : up), at(i), len * beat * .9, full > 1 ? 1 : .85, 0, -.05);
        if (full >= 2 && nextChord && nextChord.root !== c.root) bass(nlow - 1, at(7), beat * .8, .6, 1, -.05);
        for (const i of [0, 3, 6]) { const v = full >= 3 ? .9 : full >= 2 ? .78 : .62; voicing(c, 48, 4).forEach((nn, k) => guitar(nn, at(i) + k * .009, beat * 1.5, v, 1, -.18 + k * .12)); }
        if (full >= 2) for (const i of [2, 6]) voicing(c, 55, 3).forEach((nn, k) => epiano(nn, at(i) + k * .006, beat * 1.2, .76, .22));
        else epiano(voicing(c, 55, 3)[0], at(6), beat * 1.4, .7, .2);
        if (full >= 3) { const v = voicing(c, 67, 3); for (const i of [1, 5]) clav(v[(i >> 1) % v.length], at(i), beat * .7, .52, -.28); }
        for (let i = 0; i < 8; i++) if (full >= 2 || i % 2) shaker(at(i), full >= 2 ? (i % 2 ? .66 : 1) : .55, i % 2 ? .3 : -.2);
        if (full >= 2) { kick(at(0), .8, 1); kick(at(4), .7, 1); snare(at(3), .8, 'brush', .1); snare(at(6), .9, 'brush', .1); }
        if (full >= 3) { rim(at(2), .68, 1700, -.25); rim(at(6), .58, 1900, -.25); ride(at(0), .68, .3); ride(at(4), .52, .3); }
        if (full >= 2) { conga(at(2), .52, 190, .28); conga(at(4), .48, 150, .3); conga(at(6), .56, 175, .28); }
        if (full >= 3) for (const i of [1, 3, 5, 7]) tamb(at(i), .52, .32);
        if (b.pos === 0) crash(t, .32, .15);
        if (end) { for (let i = 0; i < 4; i++) snare(raw(5 + i * .5), .48 + i * .14, 'brush', .12); rim(at(7), .78, 1900, -.2); conga(raw(7.5), .58, 210, .25); }
        if (wrap) voicing(c, 60, 4).forEach((nn, k) => vibes(nn + 12, raw(6 + k * .25), beat * 1.2, .48, k % 2 ? .35 : -.35));
      } else if (g === 'march') {
        if (full >= 3 || (B && full >= 2)) for (const note of b.notes) glock(note.n + 12, at(note.at), note.len * beat, .4, .24);
        if (B && full >= 2) { const v = voicing(c, 60, 3); for (const i of [1, 3, 5, 7]) bell(v[(i >> 1) % v.length] + 12, at(i), beat * 1.2, .38, -.24); }
        for (const [i, up, len] of [[0, 0, 2], [2, 7, 2], [4, 0, 2], [6, 7, 2]]) tuba(low + (up && c.root > 7 ? up - 12 : up), at(i), len * beat * .85, full > 1 ? 1 : .85, 0);
        if (full >= 2 && nextChord && nextChord.root !== c.root) tuba(nlow + 7, at(7), beat * .7, .58, 0);
        for (const i of [2, 6]) voicing(c, 52, 3).forEach((nn, k) => organ(nn, at(i) + k * .004, beat * 1.35, .92, -.12));
        if (full >= 2) for (const i of [0, 4]) voicing(c, 60, 3).forEach((nn, k) => epiano(nn, at(i) + k * .005, beat * 1.1, .58, .18));
        if (full >= 2) for (const i of [0, 4]) voicing(c, 55, 3).forEach((nn, k) => brass(nn + 12, at(i) + k * .003, beat * .8, .6, .16));
        if (full >= 3 && B) voicing(c, 52, 3).forEach(nn => strings(nn + 12, t, beat * 8, .78, 0));
        if (full >= 3) for (const i of [1, 3, 5, 7]) ride(at(i), .52, .3);
        if (full >= 2) for (const i of [1, 5]) tamb(at(i), .52, -.3);
        snare(at(2), full >= 2 ? 1 : .72, 'march', .06); snare(at(6), full >= 2 ? 1 : .76, 'march', .06);
        if (full >= 2) { snare(at(4), .42, 'march', .06); kick(at(0), .84); kick(at(4), .74); for (const i of [1, 3, 5, 7]) hat(at(i), .52, 0, .25); }
        if (full >= 3) { wood(at(3), .48, 780, -.25); wood(at(7), .58, 820, -.25); clap(at(4), .52, .2); }
        if (b.pos === 0) crash(t, .34, -.1);
        if (end) { for (let i = 0; i < 8; i++) snare(raw(4 + i * .5), .36 + i * .072, 'march', .1); tom(raw(7), .78, 130, -.15); tom(raw(7.5), .68, 100, .15); crash(raw(7.5), .3, .2); }
        if (wrap) [0, 2, 4, 7].forEach((d, i) => bell(72 + c.root + d, raw(6.5 + i * .375), beat, .5, i % 2 ? .3 : -.3));
      } else {
        if (full >= 3 || (B && full >= 2)) for (const note of b.notes) if (note.len >= 2) LEAD.marimba(third(note.n, c), at(note.at), note.len * beat, full >= 3 ? .36 : .26, .22);
        if (full >= 2) { const v = voicing(c, 60, 4); for (const i of [0, 2, 4, 6]) kalimba(v[(i >> 1) % v.length] + 12, at(i), beat * 1.1, .5, i % 2 ? .26 : -.26); }
        if (full >= 2) voicing(c, 52, 3).forEach(nn => B ? choir(nn + 12, t, beat * 8, .95, .1) : pad(nn + 12, t, beat * 8, .62, 0));
        if (full >= 3) { const v = voicing(c, 67, 3); vibes(v[2] + 12, at(3), beat * 1.2, .52, .3); vibes(v[1] + 12, at(7), beat * 1.2, .48, -.3); }
        for (const [i, up, len] of [[0, 0, 3], [4, 7, 2], [6, 0, 2]]) bass(low + (up && c.root > 7 ? up - 12 : up), at(i), len * beat * .9, full > 1 ? 1 : .85, 1, 0);
        if (full >= 2 && nextChord && nextChord.root !== c.root) bass(nlow - 1, at(7), beat * .8, .68, 1, 0);
        if (B && full >= 2) bass(low + 7, at(5), beat * .6, .56, 1, 0);
        for (const i of [2, 5]) voicing(c, 60, 3).forEach((nn, k) => guitar(nn, at(i) + k * .006, beat * 1.1, .78, 1, -.2 + k * .1));
        for (const i of full >= 2 ? [0, 4] : [4]) voicing(c, 55, 3).forEach((nn, k) => epiano(nn, at(i) + k * .006, beat * 1.3, .66, .18));
        for (const i of [0, 2, 3, 4, 6, 7]) hat(at(i), i % 2 ? .48 : .72, 0, .22);
        for (const i of [1, 3, 5, 7]) shaker(at(i), .66, -.26);
        snare(at(4), .88, 'brush', .05);
        if (full >= 2) { snare(at(2), .4, 'brush', .05); snare(at(6), .5, 'brush', .05); kick(at(0), .8, 1); kick(at(5), .65, 1); for (const i of [0, 3, 6]) clave(at(i), .52, 2200, .24); }
        if (full >= 3) { for (const i of [2, 6]) wood(at(i), .48, 720, -.24); conga(at(1), .42, 200, .28); conga(at(5), .48, 170, .28); tamb(at(3), .48, -.3); }
        if (b.pos === 0) crash(t, .3, .12);
        if (end) { for (let i = 0; i < 4; i++) snare(raw(5 + i * .5), .44 + i * .14, 'brush', .06); plip(at(7), .78, .2); clave(at(4), .48, 2200, .2); }
        if (wrap) { const v = voicing(c, 60, 3); [0, 1, 2, 1].forEach((k, i) => LEAD.marimba(v[k] + 24, raw(6 + i * .375), beat * .7, .46, i % 2 ? .3 : -.3)); }
      }
    }

    // 곡을 새로 시작할 때 앞에 붙이는 반 마디 준비 가락(장단마다 다르게)
    const intro = (s, t, beat) => {
      const g = s.groove, c = s.bars[0].chord, low = 36 + c.root + (c.root < 4 ? 12 : 0), top = voicing(c, 60, 3);
      if (g === 'bossa') {
        for (let i = 0; i < 4; i++) shaker(t + i * beat, .45 + i * .14, i % 2 ? .3 : -.2);
        voicing(c, 48, 4).forEach((nn, k) => guitar(nn, t + beat * 2 + k * .012, beat * 2, .62, 1, -.15 + k * .1));
        rim(t + beat * 3, .62, 1800, -.1); bass(low, t + beat * 2.5, beat * 1.4, .6, 1);
        LEAD.flute(top[2] + 12, t + beat * 2.5, beat * 1.3, .52, -.1); LEAD.flute(top[1] + 12, t + beat * 3.5, beat * .45, .42, .1);
      } else if (g === 'march') {
        for (let i = 0; i < 4; i++) snare(t + beat * (2 + i * .5), .28 + i * .1, 'march', 0);
        tuba(low, t + beat * 3, beat * .9, .78, 0);
        voicing(c, 55, 3).forEach((nn, k) => brass(nn + 12, t + beat * 3.5 + k * .004, beat * .45, .48, 0));
        crash(t + beat * 3.75, .26, .1);
      } else {
        [0, 1, 2, 3].forEach((k, i) => LEAD.marimba(top[k % 3] + 12, t + beat * (1 + i * .5), beat * .8, .52, i % 2 ? .25 : -.25));
        clave(t + beat * 3, .56, 2200, .2); clave(t + beat * 3.5, .48, 2000, .2);
        for (let i = 0; i < 4; i++) shaker(t + beat * (1 + i), .48 + i * .1, -.2);
        bass(low, t + beat * 2.5, beat * 1.3, .58, 1);
      }
    };

    const pump = () => {
      if (!score || !bus || ac.state !== 'running') return;
      if (!next) next = ac.currentTime + .12;
      if (next < ac.currentTime - .02) { // 화면이 멈춰 있다 돌아온 경우: 밀린 마디는 건너뛰고 다음 마디 첫박에 맞춘다.
        const len = 240 / (score.bpm * fast); while (next < ac.currentTime + .05) { next += len; n++; }
      }
      fast += (wantFast - fast) * .4; if (Math.abs(wantFast - fast) < .004) fast = wantFast;
      while (next < ac.currentTime + 1.1) {
        const beat = 30 / (score.bpm * fast), b = score.bars[n % score.bars.length], nb = score.bars[(n + 1) % score.bars.length];
        bar(score, b, next, beat, n, nb.chord); next += beat * 8; n++;
      }
    };
    const fade = (g, v, s) => { if (!g) return; const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, Math.max(.01, s / 3)); };
    const close = (g, d, ms) => { if (g) fade(g, 0, ms / 1000); setTimeout(() => { try { if (g) g.disconnect(); if (d) d.disconnect(); } catch {} }, ms + 120); };
    m.start = (name, resume) => {
      clearInterval(timer); m.playing = name;
      if (bus) { const old = bus, oldD = duck; bus = null; duck = null; echoIn = null; close(old, oldD, 90); } // 겹쳐 울리지 않게 앞 소리를 끊는다.
      if (!m.on) return;
      if (!resume || !score || score.name !== name) { score = BT.score(name); score.name = name; n = 0; }
      next = 0; fast = wantFast = 1;
      // 곡 버스: 소리를 한데 모은 뒤(highpass) → 압축기 → 눌러 주는 문(duck) → out
      const b = ac.createGain(), d = ac.createGain(), eq = ac.createBiquadFilter(), comp = ac.createDynamicsCompressor();
      b.gain.value = 0; d.gain.value = 1;
      eq.type = 'highpass'; eq.frequency.value = 26; eq.Q.value = .7;
      comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = .012; comp.release.value = .22;
      b.connect(eq); eq.connect(comp); comp.connect(d); d.connect(out);
      echoIn = null;
      if (ac.createDelay) { // 가락 메아리: 짧은 되울림 한 줄
        const dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter();
        dl.delayTime.value = .27; fb.gain.value = .28; lp.type = 'lowpass'; lp.frequency.value = 2300;
        echoIn = ac.createGain(); echoIn.gain.value = 1; echoIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(b);
      }
      bus = b; duck = d; m.bus = b;
      fade(bus, .66, .14);
      const beat = 30 / (score.bpm * fast);
      if (!resume) { intro(score, ac.currentTime + .1, beat); next = ac.currentTime + .1 + beat * 4; }
      timer = setInterval(pump, 120); pump();
    };
    m.stop = (s = .12) => { m.playing = ''; clearInterval(timer); echoIn = null; if (bus) { const old = bus, oldD = duck; bus = null; duck = null; close(old, oldD, Math.round(s * 1000)); } };
    m.hurry = b => { wantFast = b ? 1.16 : 1; };
    // 큰 효과음이나 클리어 소리가 날 때 배경음악을 잠깐 눌러 준다.
    m.duck = (depth = .55, hold = .45) => { if (!duck) return; const t = ac.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(depth, t, .03); duck.gain.setTargetAtTime(1, t + hold, .22); };
    return m;
  };
})(window.BT);
