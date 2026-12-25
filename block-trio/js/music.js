/* 배경음악 세 곡. 이 게임을 위해 새로 만든 악보를 그 자리에서 연주하므로 음원 파일이 없다.
   한 마디는 8분음표 8칸이고 점은 앞 음을 이어 간다. */
(function (BT) {
  'use strict';
  const CHORD = {'': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11]}, STEP = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
  const midi = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const chord = n => { const m = /^([A-G][#b]?)(.*)$/.exec(n), root = midi(m[1] + '3') % 12; return {root, tones: CHORD[m[2]].map(t => (root + t) % 12), shape: CHORD[m[2]]}; };
  BT.TRACKS = {
    luggage: {title: '해 질 녘 활주로', bpm: 108, swing: 0, lead: 'flute', groove: 'bossa', parts: {
      A: [['Cmaj7', 'E5 . G5 . B4 . C5 D5'], ['Am7', 'E5 . . C5 A4 . . .'], ['Dm7', 'F5 . A5 . F5 . E5 D5'], ['G7', 'B4 . D5 . G4 . . .'], ['Em7', 'G5 . B5 . G5 . F5 E5'], ['A7', 'C#5 . E5 . A5 . G5 .'], ['Dm7', 'F5 . E5 F5 A5 . F5 .'], ['G7', 'D5 . B4 . G4 . . .']],
      B: [['Fmaj7', 'A5 . C6 . A5 . G5 F5'], ['G7', 'G5 . B5 . D5 . . .'], ['Em7', 'G5 . E5 . B4 . D5 E5'], ['Am7', 'C5 . . E5 A5 . . .'], ['Dm7', 'F5 . D5 . A4 . C5 D5'], ['G7', 'F5 . D5 . B4 . D5 .'], ['Cmaj7', 'E5 . G5 . C6 . . .'], ['G7', 'B5 . G5 . D5 . . .']]}},
    friends: {title: '인형들의 퍼레이드', bpm: 132, swing: 0, lead: 'toy', groove: 'march', parts: {
      A: [['G', 'G5 B5 D6 . B5 . G5 .'], ['Em', 'E5 G5 B5 . G5 . E5 .'], ['C', 'C5 E5 G5 E5 C6 . G5 .'], ['D', 'A5 . F#5 . D5 . . .'], ['G', 'B5 . B5 A5 G5 . D5 .'], ['Bm', 'F#5 . F#5 G5 F#5 . D5 .'], ['C', 'E5 G5 C6 . E5 G5 C6 .'], ['D', 'D6 . A5 . F#5 . . .']],
      B: [['C', 'E5 . C5 . G5 . E5 .'], ['D', 'F#5 . D5 . A5 . F#5 .'], ['Bm', 'D6 . B5 . F#5 . B5 .'], ['Em', 'G5 . E5 . B4 . . .'], ['Am', 'C5 E5 A5 . C6 . A5 .'], ['D', 'D6 . A5 F#5 D5 . F#5 .'], ['G', 'G5 . B5 . D6 . B5 .'], ['D', 'A5 . D5 . F#5 . . .']]}},
    fruit: {title: '빙수 한 그릇', bpm: 98, swing: .16, lead: 'marimba', groove: 'shuffle', parts: {
      A: [['F', 'C5 . A4 C5 F5 . . A5'], ['Dm', 'F5 . D5 . A4 . . .'], ['Gm', 'Bb4 . D5 G5 Bb5 . A5 G5'], ['C7', 'E5 . C5 . G4 . . .'], ['F', 'A5 . F5 A5 C6 . . A5'], ['Bb', 'Bb5 . F5 . D5 . F5 .'], ['C7', 'E5 . G5 . Bb5 . G5 E5'], ['F', 'F5 . . . C5 . . .']],
      B: [['Bb', 'D5 . F5 . Bb5 . . .'], ['C7', 'C6 . G5 . E5 . G5 .'], ['Am', 'A5 . E5 . C5 . E5 .'], ['Dm', 'F5 . A5 . D5 . . .'], ['Gm', 'G5 . Bb5 . D5 . G5 .'], ['C7', 'E5 . . C5 G5 . E5 .'], ['F', 'A5 . C6 . F5 . . .'], ['C7', 'G5 . E5 . C5 . . .']]}},
  };
  // 같은 가락이 바로 되풀이되지 않게 악기 구성을 바꿔 가며 돈다. 글자: 부분, 숫자: 두께
  const FORM = ['A1', 'A2', 'B2', 'A3', 'B1', 'A2', 'B3', 'A3'];
  BT.score = name => {
    const t = BT.TRACKS[name], bars = [];
    for (const f of FORM) for (const [i, [name, line]] of t.parts[f[0]].entries()) { const cells = line.split(' '), notes = []; cells.forEach((n, at) => { if (n !== '.') { let len = 1; while (at + len < 8 && cells[at + len] === '.') len++; notes.push({at, len, n: midi(n)}); } }); bars.push({chord: chord(name), notes, full: +f[1], turn: i === 7}); }
    return {bars, bpm: t.bpm, swing: t.swing, lead: t.lead, groove: t.groove};
  };
  BT.midi = midi;

  // ac: 소리 장치, out: 이어 줄 곳. start와 stop만 부르면 된다.
  BT.band = (ac, out) => {
    const bus = ac.createGain(), hz = n => 440 * Math.pow(2, (n - 69) / 12); bus.gain.value = 0; bus.connect(out);
    const noise = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const env = (t, a, len, vol) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, Math.max(t + a, t + len * .55)); g.gain.linearRampToValueAtTime(0, t + len); g.connect(bus); return g; };
    const pluck = (t, len, vol) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + len); g.connect(bus); return g; };
    const osc = (type, f, t, len, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); o.stop(t + len + .02); return o; };
    const LEAD = {
      flute(n, t, len) { const e = env(t, .035, len * .95, .13); const o = osc('triangle', hz(n), t, len, e); if (len > .4) { const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 5.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(hz(n) * .006, t + len * .7); l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + len); } },
      toy(n, t) { osc('sine', hz(n), t, .5, pluck(t, .5, .15)); osc('sine', hz(n) * 3, t, .2, pluck(t, .2, .045)); osc('triangle', hz(n) * 2, t, .28, pluck(t, .28, .03)); },
      marimba(n, t) { osc('sine', hz(n), t, .55, pluck(t, .55, .2)); osc('sine', hz(n) * 3.93, t, .1, pluck(t, .1, .06)); },
    };
    const hiss = (t, len, vol, f, type = 'highpass') => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(); s.buffer = noise; q.type = type; q.frequency.value = f; s.connect(q); q.connect(pluck(t, len, vol)); s.start(t); s.stop(t + len); };
    const kick = (t, vol) => { const o = osc('sine', 120, t, .16, pluck(t, .16, vol)); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(46, t + .12); };
    const bass = (n, t, len) => { osc('triangle', hz(n), t, len, env(t, .012, len, .17)); osc('sine', hz(n), t, len, env(t, .012, len, .09)); };
    const strum = (c, t, len, vol) => c.shape.forEach((s, i) => osc('triangle', hz((c.root > 6 ? 48 : 60) + c.root + s), t + i * .007, len, pluck(t + i * .007, len, vol)));
    const GROOVE = {
      bossa: {bass: [[0, 0, 3], [3, 7, 1], [4, 7, 3], [7, 0, 1]], comp: [0, 3, 6], kick: [0, 4], snare: [3, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7]},
      march: {bass: [[0, 0, 2], [2, 7, 2], [4, 0, 2], [6, 7, 2]], comp: [2, 6], kick: [0, 4], snare: [2, 6], hat: [1, 3, 5, 7]},
      shuffle: {bass: [[0, 0, 3], [4, 7, 2], [6, 0, 2]], comp: [2, 5], kick: [0, 5], snare: [4], hat: [0, 2, 3, 4, 6, 7]},
    };
    function bar(s, b, t, beat) { // beat: 8분음표 하나의 길이
      const g = GROOVE[s.groove], at = i => t + (i + (i % 2 ? s.swing : 0)) * beat, low = 36 + b.chord.root + (b.chord.root < 4 ? 12 : 0);
      for (const n of b.notes) LEAD[s.lead](n.n, at(n.at), n.len * beat);
      for (const [i, up, len] of g.bass) bass(low + (up && b.chord.root > 7 ? up - 12 : up), at(i), len * beat * .9);
      for (const i of g.comp) strum(b.chord, at(i), beat * 1.7, .036);
      if (b.full > 1) { for (const i of g.kick) kick(at(i), .24); for (const i of g.hat) hiss(at(i), .04, i % 2 ? .035 : .022, 7000); for (const i of g.snare) hiss(at(i), s.groove === 'bossa' ? .03 : .11, .07, s.groove === 'bossa' ? 2400 : 1500, 'bandpass'); }
      if (b.full > 2) for (let i = 0; i < 8; i += 2) { const q = b.chord.shape[(i / 2) % b.chord.shape.length]; osc('sine', hz(72 + b.chord.root % 12 + q - (b.chord.root > 6 ? 12 : 0)), at(i + 1), .25, pluck(at(i + 1), .25, .035)); }
      if (b.turn && b.full > 1) for (const i of [5, 6, 7]) hiss(at(i), .09, .05 + (i - 5) * .02, 1800, 'bandpass');
    }
    let score = null, n = 0, next = 0, timer = 0, fast = 1; const m = {on: true, playing: '', bar, bus};
    const pump = () => { if (ac.state !== 'running' || !score) return; if (next < ac.currentTime) next = ac.currentTime + .08; while (next < ac.currentTime + .7) { const beat = 30 / (score.bpm * fast); bar(score, score.bars[n % score.bars.length], next, beat); next += beat * 8; n++; } };
    const level = (v, s) => { const t = ac.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(v, t, s); };
    m.start = (name, resume) => { m.playing = name; if (!m.on) return; clearInterval(timer); if (!resume || !score) { score = BT.score(name); n = 0; } next = 0; fast = 1; level(.62, .12); timer = setInterval(pump, 160); pump(); };
    m.stop = (s = .12) => { m.playing = ''; clearInterval(timer); level(0, s); };
    m.hurry = b => { fast = b ? 1.16 : 1; };
    return m;
  };
})(window.BT);
