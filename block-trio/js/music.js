/* 배경음악 세 곡. 이 게임을 위해 새로 만든 악보를 그 자리에서 연주하므로 음원 파일이 없다.
   한 마디는 8분음표 8칸이고 점은 앞 음을 이어 간다.
   소리마다 악기를 따로 만들어(피리·장난감 피아노·마림바·전자 피아노·기타·오르간·현악 패드·베이스·드럼) 겹쳐 쌓고,
   되풀이되는 마디마다 악기 두께와 채움소리를 바꿔 같은 대목이 바로 되풀이되지 않게 한다. */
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
    let bus = null, duck = null, score = null, n = 0, next = 0, timer = 0, fast = 1;
    const m = {on: true, playing: '', bus: null, start: null, stop: null, hurry: null, duck: null};

    // 잔향: 짧게 줄어드는 잡음 두 갈래를 미리 만들어 둔다.
    const rev = ac.createConvolver(), revIn = ac.createGain(), irLen = Math.floor(ac.sampleRate * 1.8), ir = ac.createBuffer(2, irLen, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let last = 0; for (let i = 0; i < irLen; i++) { const x = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6); last += (x - last) * .35; d[i] = last; } }
    rev.buffer = ir; revIn.gain.value = 1; revIn.connect(rev); rev.connect(out);

    // 잡음 원본: 드럼과 숨소리에 함께 쓴다.
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // 소리는 지금 살아 있는 bus에만 이어 준다. bus가 끊기면 예약해 둔 소리도 함께 조용해진다.
    const link = (g, wet = 0) => { if (!bus) return g; g.connect(bus); if (wet > 0) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(revIn); } return g; };
    const env = (t, a, len, vol, wet = 0) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, Math.max(t + a, t + len * .6)); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(t + a + .02, t + len)); return link(g, wet); };
    const pluck = (t, len, vol, wet = 0) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(t + .02, t + len)); return link(g, wet); };
    const osc = (type, f, t, len, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(t + len + .03); return o; };
    const hiss = (t, len, vol, f, type = 'highpass', q = 1, wet = 0, sweep = 0) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (sweep) b.frequency.exponentialRampToValueAtTime(Math.max(40, sweep), t + len); b.Q.value = q; s.connect(b); b.connect(pluck(t, len, vol, wet)); s.start(t, Math.random() * 1.5); s.stop(t + len + .02); };

    // 가락 악기
    const LEAD = {
      flute(n, t, len, v = 1) {
        const f = hz(n), e = env(t, .04, len, .11 * v, .35), o = osc('triangle', f, t, len, e);
        osc('sine', f, t, len, env(t, .05, len, .045 * v, .35));
        if (len > .28) { const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 5.1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(f * .007, t + Math.min(len, .35)); l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + len + .03); }
        hiss(t, Math.min(.09, len), .026 * v, 1900, 'bandpass', 1.2, .25);
      },
      toy(n, t, len, v = 1) {
        const f = hz(n);
        osc('sine', f, t, .5, pluck(t, .5, .135 * v, .25));
        osc('sine', f * 3.01, t, .2, pluck(t, .2, .034 * v, .25));
        osc('triangle', f * 2, t, .28, pluck(t, .28, .022 * v, .25));
        hiss(t, .012, .018 * v, 4200, 'bandpass', 1.5);
      },
      marimba(n, t, len, v = 1) {
        const f = hz(n);
        osc('sine', f, t, .6, pluck(t, .6, .185 * v, .25));
        osc('sine', f * 3.93, t, .11, pluck(t, .11, .05 * v, .2));
        osc('sine', f * 9.1, t, .04, pluck(t, .04, .013 * v));
        hiss(t, .02, .02 * v, 2600, 'lowpass', .8);
      },
    };
    // 받쳐 주는 악기
    const epiano = (n, t, len, v = 1) => {
      const f = hz(n), L = Math.max(.35, len * 1.1), g = pluck(t, L, .075 * v, .25), o = osc('sine', f, t, L, g);
      const mo = ac.createOscillator(), mg = ac.createGain(); mo.type = 'sine'; mo.frequency.value = f; mg.gain.setValueAtTime(f * 1.5, t); mg.gain.exponentialRampToValueAtTime(f * .07, t + .18); mo.connect(mg); mg.connect(o.frequency); mo.start(t); mo.stop(t + L + .04);
      osc('sine', f * 14, t, .05, pluck(t, .05, .01 * v));
    };
    const guitar = (n, t, len, v = 1, bright = 0) => {
      const f = hz(n), L = Math.max(.3, len), lp = ac.createBiquadFilter(), g = pluck(t, L, .07 * v, .3);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(1700 + bright * 500, t); lp.frequency.exponentialRampToValueAtTime(650, t + Math.max(.2, L * .7)); lp.Q.value = .8; lp.connect(g);
      osc('triangle', f, t, L, lp); osc('sawtooth', f * 1.003, t, L, lp);
      hiss(t, .012, .016 * v, 2200, 'bandpass', 1.2);
    };
    const organ = (n, t, len, v = 1) => {
      const f = hz(n);
      osc('sine', f, t, len, env(t, .015, len, .055 * v, .3));
      osc('sine', f * 2, t, len, env(t, .02, len, .02 * v, .3));
      osc('triangle', f * 3, t, len, env(t, .02, len, .01 * v, .3));
    };
    const pad = (n, t, len, v = 1) => {
      const f = hz(n), lp = ac.createBiquadFilter(), g = ac.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 950; lp.Q.value = .6; lp.connect(g); link(g, .5);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.032 * v, t + Math.min(.45, len * .35)); g.gain.setValueAtTime(.032 * v, t + len * .72); g.gain.linearRampToValueAtTime(0, t + len + .25);
      osc('sawtooth', f * .997, t, len + .25, lp); osc('sawtooth', f * 1.004, t, len + .25, lp);
    };
    const bell = (n, t, len, v = 1) => {
      const f = hz(n), L = Math.max(.25, len), g = pluck(t, L, .09 * v, .4), o = osc('sine', f, t, L, g);
      const mo = ac.createOscillator(), mg = ac.createGain(); mo.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 1.05, t); mg.gain.exponentialRampToValueAtTime(f * .04, t + .25); mo.connect(mg); mg.connect(o.frequency); mo.start(t); mo.stop(t + L + .04);
    };
    const glock = (n, t, len, v = 1) => { const f = hz(n); osc('sine', f, t, .7, pluck(t, .7, .065 * v, .35)); osc('sine', f * 2.76, t, .3, pluck(t, .3, .02 * v, .35)); };
    const kalimba = (n, t, len, v = 1) => { const f = hz(n); osc('sine', f, t, .45, pluck(t, .45, .08 * v, .25)); osc('sine', f * 2, t, .16, pluck(t, .16, .024 * v, .2)); osc('sine', f * 5.2, t, .05, pluck(t, .05, .01 * v)); };

    // 낮은 악기
    const bass = (n, t, len, v = 1, soft = 0) => {
      const f = hz(n);
      osc('triangle', f, t, len, env(t, soft ? .02 : .012, len, .145 * v, .05));
      osc('sine', f, t, len, env(t, .012, len, .08 * v, .05));
      if (!soft) hiss(t, .02, .016 * v, 500, 'lowpass', .7);
    };
    const tuba = (n, t, len, v = 1) => {
      const f = hz(n), lp = ac.createBiquadFilter(), lg = env(t, .035, len, .024 * v, .08);
      lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(lg);
      osc('triangle', f, t, len, env(t, .03, len, .115 * v, .08));
      osc('sine', f, t, len, env(t, .03, len, .085 * v, .08));
      osc('sawtooth', f, t, len, lp);
    };

    // 드럼과 채움소리
    const kick = (t, v = 1, soft = 0) => { const g = pluck(t, soft ? .2 : .17, (soft ? .15 : .22) * v), o = osc('sine', 128, t, .25, g); o.frequency.setValueAtTime(soft ? 110 : 128, t); o.frequency.exponentialRampToValueAtTime(soft ? 50 : 44, t + (soft ? .1 : .12)); hiss(t, .012, .026 * v, 1800, 'bandpass', 1.4); };
    const snare = (t, v = 1, style = 'march') => {
      if (style === 'brush') { hiss(t, .13, .08 * v, 1900, 'bandpass', .8, .2, 1300); osc('sine', 175, t, .08, pluck(t, .08, .032 * v)); }
      else { hiss(t, .11, .09 * v, 1700, 'bandpass', .9, .15); osc('sine', 200, t, .09, pluck(t, .09, .055 * v)); hiss(t, .04, .045 * v, 3200, 'highpass', .7); }
    };
    const hat = (t, v = 1, open = 0) => hiss(t, open ? .22 : .035, .042 * v, 7500, 'highpass', .9);
    const shaker = (t, v = 1) => hiss(t, .055, .03 * v, 5200, 'bandpass', 1.3);
    const rim = (t, v = 1, f = 1700) => { osc('triangle', f, t, .04, pluck(t, .04, .055 * v, .1)); hiss(t, .012, .03 * v, 2400, 'bandpass', 1.6); };
    const clave = (t, v = 1, f = 2200) => osc('sine', f, t, .06, pluck(t, .06, .07 * v, .25));
    const wood = (t, v = 1, f = 780) => { osc('sine', f, t, .07, pluck(t, .07, .075 * v, .15)); osc('sine', f * 2.4, t, .03, pluck(t, .03, .022 * v)); };
    const crash = (t, v = 1) => { hiss(t, 1.1, .07 * v, 4200, 'highpass', .7, .3, 3000); hiss(t, .5, .036 * v, 8000, 'bandpass', 1.2, .3); };
    const tom = (t, v = 1, f = 140) => { const o = osc('sine', f, t, .2, pluck(t, .2, .14 * v, .15)); o.frequency.exponentialRampToValueAtTime(f * .55, t + .16); };
    const plip = (t, v = 1) => { const o = osc('sine', 620, t, .09, pluck(t, .09, .045 * v, .3)); o.frequency.exponentialRampToValueAtTime(1180, t + .05); };

    // 화음을 낮은 자리부터 펴는 자리(기준 48=C3, 너무 낮으면 한 옥타브 올림)
    const voicing = (c, base = 48, count = 4) => { const lo = base + c.root, b = lo < base + 4 ? lo + 12 : lo; return c.shape.slice(0, count).map(s => b + s); };
    // 가락 아래 가까운 화음 음(3~5칸 아래)
    const third = (n, c) => { for (let d = 3; d <= 5; d++) if (c.tones.includes((n - d + 120) % 12)) return n - d; return n - 3; };
    const vary = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

    function bar(s, b, t, beat, idx, nextChord) { // beat: 8분음표 하나의 길이
      const g = s.groove, at = i => t + (i + (i % 2 ? s.swing : 0)) * beat, raw = x => t + x * beat, c = b.chord, full = b.full, B = b.part === 'B', end = b.turn;
      const low = 36 + c.root + (c.root < 4 ? 12 : 0);
      for (const note of b.notes) LEAD[s.lead](note.n, at(note.at), note.len * beat, 1 + (vary(idx, note.at) - .5) * .06);

      if (g === 'bossa') {
        if (full >= 3 || (B && full >= 2)) for (const note of b.notes) if (note.len >= 2) LEAD.flute(third(note.n, c), at(note.at), note.len * beat, .4);
        for (const [i, up, len] of [[0, 0, 3], [3, 7, 1], [4, 7, 3], [7, 0, 1]]) bass(low + (up && c.root > 7 ? up - 12 : up), at(i), len * beat * .9, full > 1 ? 1 : .85, 0);
        for (const i of [0, 3, 6]) { const v = full >= 3 ? .9 : full >= 2 ? .78 : .62; voicing(c, 48, 4).forEach((nn, k) => guitar(nn, at(i) + k * .009, beat * 1.5, v, 1)); }
        if (full >= 2) for (const i of [2, 6]) voicing(c, 55, 3).forEach((nn, k) => epiano(nn, at(i) + k * .006, beat * 1.2, .8));
        else epiano(voicing(c, 55, 3)[0], at(6), beat * 1.4, .7);
        if (full >= 2 || B) voicing(c, 52, 3).forEach(nn => pad(nn + 12, t, beat * 8, B ? .9 : .6));
        for (let i = 0; i < 8; i++) if (full >= 2 || i % 2) shaker(at(i), full >= 2 ? (i % 2 ? .7 : 1) : .55);
        if (full >= 2) { kick(at(0), .8, 1); kick(at(4), .7, 1); snare(at(3), .8, 'brush'); snare(at(6), .9, 'brush'); }
        if (full >= 3) { rim(at(2), .7); rim(at(6), .6); const v = voicing(c, 67, 3); for (let i = 0; i < 8; i += 2) epiano(v[(i >> 1) % v.length], at(i + 1), beat * .8, .45); }
        if (b.pos === 0) crash(t, .34);
        if (end) { for (const i of [5, 6, 7]) snare(at(i), .6 + (i - 5) * .12, 'brush'); rim(at(7), .8); }
      } else if (g === 'march') {
        if (full >= 3 || (B && full >= 2)) for (const note of b.notes) glock(note.n + 12, at(note.at), note.len * beat, .45);
        if (B && full >= 2) { const v = voicing(c, 60, 3); for (const i of [1, 3, 5, 7]) bell(v[(i >> 1) % v.length] + 12, at(i), beat * 1.2, .42); }
        for (const [i, up, len] of [[0, 0, 2], [2, 7, 2], [4, 0, 2], [6, 7, 2]]) tuba(low + (up && c.root > 7 ? up - 12 : up), at(i), len * beat * .85, full > 1 ? 1 : .85);
        for (const i of [2, 6]) voicing(c, 52, 3).forEach((nn, k) => organ(nn, at(i) + k * .004, beat * 1.35, .95));
        if (full >= 2) for (const i of [0, 4]) voicing(c, 60, 3).forEach((nn, k) => epiano(nn, at(i) + k * .005, beat * 1.1, .62));
        snare(at(2), full >= 2 ? 1 : .72, 'march'); snare(at(6), full >= 2 ? 1 : .76, 'march');
        if (full >= 2) { snare(at(4), .42, 'march'); kick(at(0), .84); kick(at(4), .74); for (const i of [1, 3, 5, 7]) hat(at(i), .55); }
        if (full >= 3) { wood(at(3), .5); wood(at(7), .6); if (B) voicing(c, 52, 3).forEach(nn => pad(nn + 12, t, beat * 8, .7)); }
        if (b.pos === 0) crash(t, .36);
        if (end) { for (let i = 0; i < 8; i++) snare(raw(4 + i * .5), .38 + i * .075, 'march'); tom(raw(7), .8, 130); crash(raw(7.5), .32); }
      } else {
        if (full >= 3 || (B && full >= 2)) for (const note of b.notes) if (note.len >= 2) LEAD.marimba(third(note.n, c), at(note.at), note.len * beat, .4);
        for (const [i, up, len] of [[0, 0, 3], [4, 7, 2], [6, 0, 2]]) bass(low + (up && c.root > 7 ? up - 12 : up), at(i), len * beat * .9, full > 1 ? 1 : .85, 1);
        if (full >= 2 && nextChord && nextChord.root !== c.root) { const nl = 36 + nextChord.root + (nextChord.root < 4 ? 12 : 0); bass(nl - 1, at(7), beat * .8, .72, 1); }
        for (const i of [2, 5]) voicing(c, 60, 3).forEach((nn, k) => guitar(nn, at(i) + k * .006, beat * 1.1, .8, 1));
        for (const i of full >= 2 ? [0, 4] : [4]) voicing(c, 55, 3).forEach((nn, k) => epiano(nn, at(i) + k * .006, beat * 1.3, .7));
        if (full >= 2) { const v = voicing(c, 60, 4); for (const i of [0, 2, 4, 6]) kalimba(v[(i >> 1) % v.length] + 12, at(i), beat * 1.1, .55); }
        if (full >= 2 || B) voicing(c, 52, 3).forEach(nn => pad(nn + 12, t, beat * 8, B ? .85 : .55));
        for (const i of [0, 2, 3, 4, 6, 7]) hat(at(i), i % 2 ? .5 : .75);
        for (const i of [1, 3, 5, 7]) shaker(at(i), .7);
        snare(at(4), .9, 'brush');
        if (full >= 2) { snare(at(2), .4, 'brush'); snare(at(6), .5, 'brush'); kick(at(0), .8, 1); kick(at(5), .65, 1); for (const i of [0, 3, 6]) clave(at(i), .55); }
        if (full >= 3) for (const i of [2, 6]) wood(at(i), .5, 720);
        if (b.pos === 0) crash(t, .32);
        if (end) { for (const i of [5, 6, 7]) snare(at(i), .45 + (i - 5) * .15, 'brush'); plip(at(7), .8); clave(at(4), .5); }
      }
    }

    const pump = () => {
      if (!score || !bus || ac.state !== 'running') return;
      if (!next) next = ac.currentTime + .12;
      if (next < ac.currentTime - .02) { // 화면이 멈춰 있다 돌아온 경우: 밀린 마디는 건너뛰고 다음 마디 첫박에 맞춘다.
        const len = 240 / (score.bpm * fast); while (next < ac.currentTime + .05) { next += len; n++; }
      }
      while (next < ac.currentTime + 1.1) {
        const beat = 30 / (score.bpm * fast), b = score.bars[n % score.bars.length], nb = score.bars[(n + 1) % score.bars.length];
        bar(score, b, next, beat, n, nb.chord); next += beat * 8; n++;
      }
    };
    const fade = (g, v, s) => { if (!g) return; const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, Math.max(.01, s / 3)); };
    const close = (g, d, ms) => { if (g) fade(g, 0, ms / 1000); setTimeout(() => { try { if (g) g.disconnect(); if (d) d.disconnect(); } catch {} }, ms + 120); };
    m.start = (name, resume) => {
      clearInterval(timer); m.playing = name;
      if (bus) { const old = bus, oldD = duck; bus = null; duck = null; close(old, oldD, 90); } // 겹쳐 울리지 않게 앞 소리를 끊는다.
      if (!m.on) return;
      if (!resume || !score || score.name !== name) { score = BT.score(name); score.name = name; n = 0; }
      next = 0; fast = 1;
      const b = ac.createGain(), d = ac.createGain(); b.gain.value = 0; d.gain.value = 1; b.connect(d); d.connect(out); bus = b; duck = d; m.bus = b;
      fade(bus, .66, .14); timer = setInterval(pump, 120); pump();
    };
    m.stop = (s = .12) => { m.playing = ''; clearInterval(timer); if (bus) { const old = bus, oldD = duck; bus = null; duck = null; close(old, oldD, Math.round(s * 1000)); } };
    m.hurry = b => { fast = b ? 1.16 : 1; };
    // 큰 효과음이나 클리어 소리가 날 때 배경음악을 잠깐 눌러 준다.
    m.duck = (depth = .55, hold = .45) => { if (!duck) return; const t = ac.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(depth, t, .03); duck.gain.setTargetAtTime(1, t + hold, .22); };
    return m;
  };
})(window.BT);
