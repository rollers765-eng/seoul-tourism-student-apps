// 효과음과 배경음. 파일 없이 브라우저에서 직접 만든다. 첫 터치 뒤에 소리가 난다.
(function (root) {
  'use strict';
  const KEY = 'moaSound.muted';

  // ---- 음이름과 화음 -------------------------------------------------------
  // 'C5', 'F#4' 같은 이름을 초당 진동수로 바꾼다.
  const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const midiHz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  const hz = (name) => {
    const m = /^([A-G]#?)(-?\d)$/.exec(name);
    return m ? midiHz(12 * (Number(m[2]) + 1) + SEMI[m[1]]) : 440;
  };

  // 화음 이름을 가운데 음역 패드 세 성부와 첼로·콘트라베이스 베이스로 펼친다.
  // 3화음과 7화음(Cmaj7·G7·Dm7·Am7)을 곡마다 섞어 쓴다.
  const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };
  const CHORDS = {};
  function chordInfo(name) {
    if (CHORDS[name]) return CHORDS[name];
    const m = /^([A-G]#?)(maj7|m7|7|m)?$/.exec(name || 'C');
    const pc = m ? SEMI[m[1]] : 0;
    const shape = (m && QUALITY[m[2] || '']) || QUALITY[''];
    const root = 48 + pc; // C3~B3
    const pad = shape.map((s) => midiHz(root + s));
    const bass = midiHz(root - (pc >= 5 ? 12 : 0)); // F~B는 한 옥타브 아래(F2~B2)
    CHORDS[name] = { pad, bass };
    return CHORDS[name];
  }
  // 마디 안에서 화음을 고른다. ['F','G']처럼 두 개를 적으면 마디 뒤 절반은 두 번째 화음.
  function chordAt(carol, beat) {
    const list = carol.chords || ['C'];
    const entry = list[Math.floor(beat / 4) % list.length];
    return chordInfo(Array.isArray(entry) ? (beat % 4 >= 2 ? entry[1] : entry[0]) : entry);
  }

  // ---- 배경음: 집(home)과 퀘스트(quest) 두 가지 ------------------------------
  // 한 칸이 8분음표이고 0은 쉼. 4마디를 돌고 돈다.
  const TUNE = [
    784, 0, 523, 0, 659, 0, 784, 659,
    880, 0, 784, 659, 0, 523, 0, 659,
    698, 880, 0, 1047, 880, 0, 698, 659,
    587, 0, 784, 988, 0, 784, 587, 0,
  ];
  const tune = (text) => text.trim().split(/\s+/).map((n) => (n === '0' ? 0 : hz(n)));
  const THEMES = {
    // 집·마을·눈싸움: 경쾌하고 신나는 크리스마스 (C–Am–F–G)
    home: {
      step: 220, bars: 4, chords: ['C', 'Am', 'F', 'G'], melody: TUNE,
      box: false, arp: false, pad: 0.025, thump: 0.04, bell: 0.095,
    },
    // 퀘스트: 겨울 밤 선물 공방처럼 차분하고 설레는 음악상자 (Am–F–C–G), 조금 느리게
    quest: {
      step: 250, bars: 4, chords: ['Am', 'F', 'C', 'G'],
      melody: tune('E5 0 C5 0 A4 0 C5 E5 F5 0 E5 0 C5 0 A4 0 G4 0 C5 0 E5 0 G5 E5 D5 0 B4 0 G4 0 B4 D5'),
      box: true, arp: true, pad: 0.023, thump: 0.026, bell: 0.085,
    },
  };

  // ---- 눈썰매 캐럴: 저작권이 끝난 옛 캐럴 네 곡 -------------------------------
  // [음 높이, 박자]와 마디마다의 화음 진행. 네 곡이 끝나면 처음부터 다시 돈다.
  const notes = (text) => text.trim().split(/\s+/).map((n) => {
    const [name, beats] = n.split(':');
    return [hz(name), Number(beats || 1)];
  });
  const CAROLS = [
    {
      title: '징글벨',
      chords: ['C', 'C', 'C', 'Cmaj7', 'F', 'C', 'G7', 'C'],
      notes: notes('E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:0.5 E5:4 F5 F5 F5:1.5 F5:0.5 F5 E5 E5 E5:0.5 E5:0.5 G5 G5 F5 D5 C5:4'),
    },
    {
      title: '위 위시 유 어 메리 크리스마스',
      chords: ['C', 'F', 'C', 'Am', 'G', 'C'],
      notes: notes('G4 C5 C5:0.5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 A4:0.5 D5 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4 G4 G4 E5 E5:0.5 F5:0.5 E5:0.5 D5:0.5 C5 A4 G4:0.5 G4:0.5 A4 D5 B4 C5:4'),
    },
    {
      title: '덱 더 홀',
      chords: ['C', 'C', 'G7', 'C'],
      notes: notes('G5:1.5 F5:0.5 E5 D5 C5 D5 E5 C5 D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 C5 B4 C5:2'),
    },
    {
      title: '기쁘다 구주 오셨네',
      chords: ['C', 'G', ['F', 'G'], 'C', 'F', 'G', 'C'],
      notes: notes('C5:2 B4:1.5 A4:0.5 G4:3 F4:1 E4:2 D4:2 C4:2 G4:2 A4:3 A4:1 B4:3 B4:1 C5:4'),
    },
  ];
  // 네 곡을 한 줄로 이어 붙이고, 곡 사이에는 한 박 쉼을 둔다.
  const SONG = [];
  CAROLS.forEach((carol) => {
    let at = 0;
    carol.notes.forEach(([note, beats]) => { SONG.push({ note, beats, at, carol }); at += beats; });
    SONG.push({ note: 0, beats: 1, at, carol });
  });
  const BEAT = 300; // 한 박(ms). 썰매가 빨라지면 그만큼 짧아진다.

  const GUST_FIRST = 3000;
  const GUST_EVERY = 30000; // 바람은 가끔 한 번만 휘잉

  const EFFECTS = {
    // 휘잉~ 커졌다가 잦아드는 바람
    gust: (a) => { a.swell(2.2, 280, 1100, 380, 0.3); },
    // 방향을 바꿀 때 스키 날이 눈을 긁는 소리
    skid: (a) => { a.noise(0.32, 'bandpass', 4200, 900, 0.5); a.noise(0.2, 'highpass', 2500, 5000, 0.18); },
    // 누를 때 톡
    click: (a) => a.tone('sine', 900, 620, 0.05, 0.12),
    // 띠용
    boing: (a) => { a.tone('sine', 160, 520, 0.13, 0.32); a.tone('sine', 520, 170, 0.18, 0.3, 0.13); a.tone('sine', 170, 340, 0.22, 0.2, 0.31); },
    // 폭죽
    party: (a) => { a.noise(0.2, 'highpass', 1200, 3000, 0.3); [784, 988, 1175, 1568].forEach((f, i) => a.tone('triangle', f, f, 0.18, 0.18, i * 0.07)); },
    // 휙 던지는 소리
    throw: (a) => { a.noise(0.24, 'bandpass', 600, 3200, 0.55); a.tone('sine', 420, 880, 0.14, 0.07); },
    'enemy-throw': (a) => a.noise(0.2, 'bandpass', 500, 2200, 0.2),
    // 눈뭉치가 눈밭에 푹 떨어지는 소리
    miss: (a) => { a.noise(0.2, 'lowpass', 900, 120, 0.5); a.tone('sine', 140, 60, 0.12, 0.18); },
    hit: (a) => { a.noise(0.16, 'lowpass', 1800, 300, 0.5); a.tone('square', 190, 90, 0.1, 0.12); },
    down: (a) => { a.noise(0.3, 'lowpass', 1200, 200, 0.5); a.tone('triangle', 520, 130, 0.45, 0.25, 0.05); },
    hurt: (a) => { a.noise(0.16, 'lowpass', 1400, 300, 0.4); a.tone('sawtooth', 300, 160, 0.22, 0.14); },
    wall: (a) => a.noise(0.12, 'lowpass', 700, 150, 0.35),
    won: (a) => [523, 659, 784, 1047].forEach((f, i) => a.tone('triangle', f, f, 0.22, 0.25, i * 0.13)),
    lost: (a) => [392, 330, 262].forEach((f, i) => a.tone('triangle', f, f, 0.3, 0.22, i * 0.2)),
    right: (a) => [784, 1175].forEach((f, i) => a.tone('sine', f, f, 0.16, 0.25, i * 0.09)),
    wrong: (a) => a.tone('square', 220, 150, 0.25, 0.12),
  };
  const NAMES = Object.keys(EFFECTS);

  // 어린이 목소리 멘트. 녹음 파일이 없으면 기기 음성을 높은 음으로 읽는다.
  const LINES = { start: '분개하기!', done: '분개완료!', goal: '와아! 축하해!' };

  function createSound(Context, storage, voice) {
    let ctx = null;
    let muted = false;
    let musicOn = false; // music(...)로 켜 둔 상태인지. 음소거를 풀면 다시 이어서 튼다.
    let musicMode = null; // 지금 트는 곡('home' / 'quest')
    let pendingMode = null; // 마디가 바뀔 때 갈아탈 곡
    let musicTimer = null;
    let musicPos = 0; // 8분음표 칸 번호
    let riding = false;
    let rideTimer = null;
    let songStep = 0;
    let gustTimer = null;
    let rate = 1;
    let busGain = null;
    let rideGain = null;
    let inRide = false;
    let noiseBuf = null;
    try { muted = storage.getItem(KEY) === '1'; } catch (e) { muted = false; }

    const clips = {};
    if (voice && voice.Clip) {
      Object.keys(LINES).forEach((name) => {
        try { if (voice.files[name]) clips[name] = new voice.Clip(voice.files[name]); } catch (e) { /* 재생 불가 */ }
      });
    }

    function readAloud(name) {
      if (muted || !voice || !voice.speech || !voice.Utterance) return;
      try {
        const line = new voice.Utterance(LINES[name]);
        line.lang = 'ko-KR';
        line.pitch = 1.7;
        line.rate = 1.05;
        voice.speech.cancel();
        voice.speech.speak(line);
      } catch (e) { /* 음성을 지원하지 않는 기기 */ }
    }

    // 배경음·썰매 음악은 이 볼륨을 거쳐 나간다. 효과음은 여기를 거치지 않아 서로 묻히지 않는다.
    function bus() {
      if (!busGain) {
        busGain = ctx.createGain();
        busGain.gain.value = 0.8;
        busGain.connect(ctx.destination);
      }
      return busGain;
    }

    // 눈썰매 캐럴은 성부가 많아 한 단계 더 줄여, 배경음·효과음보다 앞서지 않게 한다.
    function rideBus() {
      if (!rideGain) {
        rideGain = ctx.createGain();
        rideGain.gain.value = 0.62;
        rideGain.connect(bus());
      }
      return rideGain;
    }

    function envelope(volume, start, length) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      gain.connect(ctx.destination);
      return gain;
    }

    // 배경음용: 살짝 열렸다가 부드럽게 잦아드는 소리
    function softEnvelope(volume, start, length, attack) {
      const gain = ctx.createGain();
      const grown = Math.min(Math.max(attack || 0.008, 0.002), length * 0.5);
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(Math.max(volume, 0.002), start + grown);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + length);
      gain.connect(inRide ? rideBus() : bus());
      return gain;
    }

    const kit = {
      tone(type, from, to, length, volume, delay) {
        const start = ctx.currentTime + (delay || 0);
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(to, start + length);
        osc.connect(envelope(volume, start, length));
        osc.start(start);
        osc.stop(start + length);
      },
      noise(length, filterType, from, to, volume) {
        const start = ctx.currentTime;
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(from, start);
        filter.frequency.exponentialRampToValueAtTime(to, start + length);
        source.connect(filter);
        filter.connect(envelope(volume, start, length));
        source.start(start);
      },
      // 서서히 커졌다가 작아지며 음 높이가 오르내리는 바람
      swell(length, low, high, end, volume) {
        const start = ctx.currentTime;
        const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        if (filter.Q) filter.Q.value = 4;
        filter.frequency.setValueAtTime(low, start);
        filter.frequency.linearRampToValueAtTime(high, start + length * 0.45);
        filter.frequency.linearRampToValueAtTime(end, start + length);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(volume, start + length * 0.45);
        gain.gain.linearRampToValueAtTime(0.001, start + length);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start(start);
      },
    };

    // 배경음 악기: 밝은 종, 음악상자, 화음 패드, 첼로 같은 베이스, 팀파니, 슬레이벨
    function osc(type, freq, start, length, volume, attack) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq, start);
      o.connect(softEnvelope(volume, start, length, attack));
      o.start(start);
      o.stop(start + length);
    }

    function bell(freq, start, length, volume) {
      osc('triangle', freq, start, length, volume * 0.8, 0.006);
      osc('sine', freq * 2, start, Math.max(length * 0.6, 0.06), volume * 0.28, 0.004);
      osc('sine', freq * 3, start, Math.max(length * 0.35, 0.04), volume * 0.08, 0.003);
    }

    // 음악상자: 사인파가 중심이라 종보다 부드럽고 둥글다.
    function box(freq, start, length, volume) {
      osc('sine', freq, start, length, volume, 0.005);
      osc('triangle', freq * 2, start, Math.max(length * 0.55, 0.08), volume * 0.3, 0.004);
      osc('sine', freq * 3, start, Math.max(length * 0.3, 0.05), volume * 0.07, 0.003);
    }

    function pad(freqs, start, length, volume) {
      freqs.forEach((f) => {
        osc('triangle', f, start, length, volume, 0.07);
        osc('sine', f * 2, start, length * 0.7, volume * 0.18, 0.09);
      });
    }

    function thump(start, volume) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(120, start);
      o.frequency.exponentialRampToValueAtTime(58, start + 0.18);
      o.connect(softEnvelope(volume, start, 0.2, 0.004));
      o.start(start);
      o.stop(start + 0.2);
    }

    function chiff(start, length, volume) {
      if (!noiseBuf) {
        noiseBuf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const source = ctx.createBufferSource();
      source.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      if (filter.Q) filter.Q.value = 1.5;
      filter.frequency.setValueAtTime(6500, start);
      source.connect(filter);
      filter.connect(softEnvelope(volume, start, length, 0.003));
      source.start(start);
      source.stop(start + length);
    }

    const hidden = () => !!(root.document && root.document.hidden);

    // ---- 집·퀘스트 배경음 -------------------------------------------------
    // 8분음표 한 칸: 주선율 + 화음 패드 + 걷는 베이스 + 팀파니·슬레이벨(+ 퀘스트 아르페지오)
    function musicSlot(theme, pos) {
      const at = pos % 8;
      const bar = Math.floor(pos / 8) % theme.bars;
      const chord = chordInfo(theme.chords[bar]);
      const t = ctx.currentTime;
      const strong = at === 0 || at === 4;
      const note = theme.melody[pos];
      try {
        if (note) {
          if (theme.box) box(note, t, 0.3, theme.bell);
          else bell(note, t, 0.21, theme.bell);
        }
        if (strong) pad(chord.pad, t, 0.86, theme.pad);
        if (at === 0) {
          osc('sine', chord.bass, t, 0.62, 0.075, 0.01);
          osc('triangle', chord.bass * 2, t, 0.3, 0.025, 0.01);
        }
        if (at === 3) osc('sine', chord.bass, t, 0.18, 0.055, 0.006);
        if (at === 4) osc('sine', chord.bass * 1.5, t, 0.4, 0.065, 0.008);
        if (at === 6) osc('triangle', chord.bass * 2, t, 0.16, 0.04, 0.006);
        if (strong) thump(t, theme.thump);
        chiff(t, strong ? 0.05 : 0.03, strong ? 0.028 : 0.016);
        // 퀘스트: 엇박마다 화음 성부를 위 옥타브로 튕겨 음악상자 아르페지오를 얹는다.
        if (theme.arp && at % 2 === 1) {
          const tone = chord.pad[(Math.floor(pos / 2) + bar) % chord.pad.length] * 2;
          box(tone, t, 0.2, 0.028);
        }
      } catch (e) {
        stopMusic();
      }
    }

    function musicTick() {
      musicTimer = null;
      if (!musicOn || muted || !ctx) return;
      const now = THEMES[musicMode] || THEMES.home;
      // 곡을 갈아탈 때는 마디 첫 칸에서 바꿔 이어지는 느낌을 준다.
      if (pendingMode && musicPos % 8 === 0) {
        musicMode = pendingMode;
        pendingMode = null;
        musicPos = 0;
      }
      const theme = THEMES[musicMode] || THEMES.home;
      if (!hidden()) musicSlot(theme, musicPos);
      musicPos = (musicPos + 1) % (theme.bars * 8);
      musicTimer = setTimeout(musicTick, theme.step);
    }

    function startMusic() {
      if (!musicOn || muted || !ctx || musicTimer || riding) return;
      if (!musicMode) musicMode = pendingMode || 'home';
      if (pendingMode) { musicMode = pendingMode; pendingMode = null; musicPos = 0; }
      musicTick();
    }

    function stopMusic() {
      if (musicTimer) clearTimeout(musicTimer);
      musicTimer = null;
    }

    // ---- 눈썰매 캐럴 오케스트라 ---------------------------------------------
    // 화음 성부에서 멜로디 바로 아래 음을 골라 알토(대선율)로 길게 깐다.
    function toneBelow(freq, tones) {
      let pick = 0;
      tones.forEach((f) => { if (f < freq * 0.94 && f > pick) pick = f; });
      return pick;
    }

    // 한 음: 종 멜로디 + 화음 알토 + 마디마다 바뀌는 패드·베이스 + 아르페지오 + 팀파니·슬레이벨
    function rideVoices(note, beats, ms, at, carol) {
      const t = ctx.currentTime;
      inRide = true;
      try {
        rideVoicesIn(note, beats, ms, at, carol, t);
      } finally {
        inRide = false;
      }
    }

    function rideVoicesIn(note, beats, ms, at, carol, t) {
      const steps = Math.max(1, Math.round(beats * 2)); // 8분음표 칸 수
      const stepSec = ms / 1000 / steps;
      const len = Math.max(0.1, (ms / 1000) * 0.95);
      if (note) {
        bell(note, t, len, 0.2);
        const alto = toneBelow(note, chordAt(carol, at).pad.map((f) => f * 2));
        if (alto) osc('triangle', alto, t + 0.02, len * 0.92, 0.05, 0.03);
      }
      for (let s = 0; s < steps; s++) {
        const beat = at + s / 2;
        const chord = chordAt(carol, beat);
        const when = t + s * stepSec;
        const inBar = ((beat % 4) + 4) % 4;
        if (inBar === 0) {
          pad(chord.pad, when, Math.min(1.9, stepSec * 7.8), 0.026);
          osc('sine', chord.bass, when, Math.min(1.3, stepSec * 5), 0.072, 0.01);
          osc('triangle', chord.bass * 2, when, Math.min(0.6, stepSec * 2.4), 0.026, 0.012);
          thump(when, 0.05);
        } else if (inBar === 2) {
          osc('sine', chord.bass, when, Math.min(0.6, stepSec * 2.4), 0.048, 0.008);
          osc('triangle', chord.bass * 2, when, Math.min(0.3, stepSec * 1.2), 0.02, 0.008);
          thump(when, 0.028);
        } else if (inBar === 1 || inBar === 3) {
          osc('sine', chord.bass * 1.5, when, Math.min(0.3, stepSec * 1.4), 0.04, 0.006);
        }
        // 아르페지오: 엇박마다 화음 성부를 한 옥타브 위로 굴린다.
        if (s % 2 === 1) {
          const tone = chord.pad[(Math.floor(s / 2) + Math.floor(beat / 4)) % chord.pad.length] * 2;
          osc('triangle', tone, when, Math.min(0.24, stepSec * 1.8), 0.019, 0.004);
        }
        chiff(when, s % 2 === 0 ? 0.05 : 0.03, s % 2 === 0 ? 0.023 : 0.013);
      }
    }

    function rideStep() {
      const entry = SONG[songStep++ % SONG.length];
      const ms = (BEAT * entry.beats) / rate;
      try {
        if (!hidden()) rideVoices(entry.note, entry.beats, ms, entry.at, entry.carol);
      } catch (e) { stopRide(); return; }
      rideTimer = setTimeout(rideStep, ms);
    }

    function blow(wait) {
      gustTimer = setTimeout(() => {
        try { if (!hidden()) EFFECTS.gust(kit); } catch (e) { return; }
        blow(GUST_EVERY);
      }, wait);
    }

    function startRide() {
      if (!riding || muted || !ctx || rideTimer) return;
      songStep = 0;
      blow(GUST_FIRST);
      rideStep();
    }

    function stopRide() {
      if (rideTimer) clearTimeout(rideTimer);
      if (gustTimer) clearTimeout(gustTimer);
      rideTimer = null;
      gustTimer = null;
    }

    return {
      muted: () => muted,
      // 버튼을 누를 때 불러야 휴대폰에서 소리가 난다.
      say(name) {
        if (muted || !LINES[name]) return;
        const clip = clips[name];
        if (!clip) return readAloud(name);
        try {
          clip.muted = false;
          clip.currentTime = 0;
          const playing = clip.play();
          if (playing && playing.catch) playing.catch(() => readAloud(name));
        } catch (e) {
          readAloud(name);
        }
      },
      // 첫 터치에서 녹음 파일을 소리 없이 한 번 켜 두면 휴대폰에서 나중에 재생된다.
      prime() {
        Object.keys(clips).forEach((name) => {
          try {
            const clip = clips[name];
            clip.muted = true;
            const stop = () => { clip.pause(); clip.currentTime = 0; clip.muted = false; };
            const playing = clip.play();
            if (playing && playing.then) playing.then(stop, () => { clip.muted = false; }); else stop();
          } catch (e) { /* 재생 불가 */ }
        });
      },
      unlock() {
        try {
          if (!ctx && Context) ctx = new Context();
          if (ctx && ctx.state === 'suspended') ctx.resume();
        } catch (e) {
          ctx = null;
        }
        startRide();
        startMusic();
      },
      // 눈썰매를 타면 배경음은 잠시 멈추고, 내리면 켜 둔 배경음이 돌아온다.
      ride(on) {
        stopRide();
        riding = !!on;
        rate = 1;
        if (riding) stopMusic();
        else if (musicOn) startMusic();
        startRide();
      },
      pace(speed) {
        rate = speed > 0 ? speed : 1;
      },
      play(name) {
        if (!ctx || muted || !EFFECTS[name]) return;
        try { EFFECTS[name](kit); } catch (e) { /* 소리를 낼 수 없는 기기 */ }
      },
      // music(true)·music('home'): 집 배경음, music('quest'): 퀘스트 배경음, music(false): 끔.
      // 같은 곡을 다시 불러도 처음부터 되감지 않고, 곡이 바뀔 때만 마디 경계에서 부드럽게 넘어간다.
      music(on) {
        if (!on) {
          musicOn = false;
          pendingMode = null;
          stopMusic();
          return;
        }
        const mode = THEMES[on] ? on : 'home';
        musicOn = true;
        if (!musicTimer) {
          if (mode !== musicMode) musicPos = 0; // 곡을 바꿔 틀 때는 첫 마디부터
          musicMode = mode;
          pendingMode = null;
          startMusic();
          return;
        }
        if (mode === musicMode) pendingMode = null;
        else if (mode !== pendingMode) pendingMode = mode;
      },
      toggle() {
        muted = !muted;
        try { storage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* 저장 공간 없음 */ }
        if (muted) {
          stopMusic();
          stopRide();
        } else if (riding) {
          startRide();
        } else {
          startMusic();
          startRide();
        }
        return muted;
      },
    };
  }

  const api = { createSound, NAMES, CAROLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaSoundKit = api;
})(this);
