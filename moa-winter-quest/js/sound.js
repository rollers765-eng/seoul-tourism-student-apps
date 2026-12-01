// 효과음과 배경음. 파일 없이 브라우저에서 직접 만든다. 첫 터치 뒤에 소리가 난다.
(function (root) {
  'use strict';
  const KEY = 'moaSound.muted';

  // 일반 배경음: 크리스마스 퀘스트 주선율. 한 칸이 8분음표이고 0은 쉼. 4마디(C–Am–F–G)를 돌고 돈다.
  const TUNE = [
    784, 0, 523, 0, 659, 0, 784, 659,
    880, 0, 784, 659, 0, 523, 0, 659,
    698, 880, 0, 1047, 880, 0, 698, 659,
    587, 0, 784, 988, 0, 784, 587, 0,
  ];
  // 마디마다 깔리는 화음(가운데 음역)과 베이스
  const BARS = [
    { chord: [261.63, 329.63, 392.0], bass: 130.81 }, // C
    { chord: [220.0, 261.63, 329.63], bass: 110.0 }, // Am
    { chord: [174.61, 220.0, 261.63], bass: 87.31 }, // F
    { chord: [196.0, 246.94, 293.66], bass: 98.0 }, // G
  ];
  const MUSIC_STEP = 220; // 8분음표 하나(ms). 걸음이 가볍게 들리는 빠르기.

  // 눈썰매 캐럴 메들리: 저작권이 끝난 옛 캐럴만 쓴다. [음 높이, 박자]
  const G4 = 392, A4 = 440, B4 = 494, C5 = 523, D5 = 587, E5 = 659, F5 = 698, G5 = 784;
  const notes = (text) => text.trim().split(/\s+/).map((n) => {
    const [name, beats] = n.split(':');
    return [{ G4, A4, B4, C5, D5, E5, F5, G5 }[name], Number(beats || 1)];
  });
  const CAROLS = [
    { title: '징글벨', notes: notes('E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:0.5 E5:4 F5 F5 F5:1.5 F5:0.5 F5 E5 E5 E5:0.5 E5:0.5 G5 G5 F5 D5 C5:4') },
    { title: '위 위시 유 어 메리 크리스마스', notes: notes('G4 C5 C5:0.5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 A4:0.5 D5 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4 G4 G4 E5 E5:0.5 F5:0.5 E5:0.5 D5:0.5 C5 A4 G4:0.5 G4:0.5 A4 D5 B4 C5:2') },
    { title: '덱 더 홀', notes: notes('G5:1.5 F5:0.5 E5 D5 C5 D5 E5 C5 D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 C5 B4 C5:2') },
  ];
  const SONG = CAROLS.reduce((all, c) => all.concat(c.notes, [[C5, 1]]), []);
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
    let timer = null;
    let beat = 0;
    let riding = false;
    let rideTimer = null;
    let gustTimer = null;
    let rate = 1;
    let step = 0;
    let musicOn = false; // music(true)로 켜 둔 상태인지. 음소거를 풀면 다시 이어서 튼다.
    let busGain = null;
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
      gain.connect(bus());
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

    // 배경음 악기: 밝은 종, 화음 패드, 낮게 울리는 팀파니, 슬레이벨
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

    function pad(freqs, start, length, volume) {
      freqs.forEach((f) => osc('triangle', f, start, length, volume, 0.07));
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

    // 다장조 음계에서 몇 도 아래 음을 찾는다. 캐럴 화음을 만들 때 쓴다.
    const SCALE = [0, 2, 4, 5, 7, 9, 11];
    function below(freq, degrees) {
      const midi = Math.round(69 + 12 * Math.log(freq / 440) / Math.LN2);
      const octave = Math.floor(midi / 12);
      const degree = SCALE.indexOf(midi - octave * 12);
      if (degree < 0) return freq;
      const index = octave * 7 + degree - degrees;
      const o = Math.floor(index / 7);
      const target = o * 12 + SCALE[index - o * 7];
      return 440 * Math.pow(2, (target - 69) / 12);
    }

    const hidden = () => !!(root.document && root.document.hidden);

    // 일반 배경음 한 칸: 주선율 + 화음 + 베이스 + 리듬
    function musicStep() {
      const pos = beat++ % 32;
      if (muted || hidden() || !ctx) return;
      const bar = BARS[pos >> 3];
      const at = pos & 7;
      const t = ctx.currentTime;
      const strong = at === 0 || at === 4;
      try {
        if (TUNE[pos]) bell(TUNE[pos], t, 0.21, 0.095);
        if (strong) pad(bar.chord, t, 0.86, 0.025);
        if (at === 0) {
          osc('sine', bar.bass, t, 0.62, 0.075, 0.01);
          osc('triangle', bar.bass * 2, t, 0.3, 0.025, 0.01);
        }
        if (at === 3) osc('sine', bar.bass, t, 0.18, 0.055, 0.006);
        if (at === 4) osc('sine', bar.bass * 1.5, t, 0.4, 0.065, 0.008);
        if (at === 6) osc('triangle', bar.bass * 2, t, 0.16, 0.04, 0.006);
        if (strong) thump(t, 0.04);
        chiff(t, strong ? 0.05 : 0.03, strong ? 0.03 : 0.018);
        if (at === 6) chiff(t, 0.03, 0.026);
      } catch (e) {
        stopMusic();
      }
    }

    // 눈썰매 캐럴 한 음: 종 주선율 + 3도·5도 화음 + 첼로 같은 중저음 + 팀파니·슬레이벨
    function rideVoices(note, beats, ms) {
      const t = ctx.currentTime;
      const len = Math.max(0.1, (ms / 1000) * 0.95);
      const alto = below(note, 2);
      const tenor = below(note, 4);
      const bass = tenor / 2;
      bell(note, t, len, 0.2);
      osc('triangle', alto, t + 0.02, len * 0.92, 0.065, 0.01);
      osc('triangle', tenor, t + 0.03, len * 0.92, 0.045, 0.01);
      osc('sine', bass, t, len, 0.085, 0.012);
      osc('triangle', bass, t + 0.01, len * 0.8, 0.035, 0.02);
      if (ms >= 200) thump(t, 0.055);
      chiff(t, 0.05, 0.02);
      // 긴 음 안쪽도 박자를 타고 굴러가게
      const beatMs = ms / Math.max(1, beats);
      for (let k = 1; k * beatMs < ms * 0.9; k++) {
        const p = t + (k * beatMs) / 1000;
        osc('triangle', alto, p, 0.12, 0.03, 0.008);
        osc('sine', bass, p, 0.16, 0.045, 0.008);
        chiff(p, 0.04, 0.012);
      }
    }

    function rideStep() {
      const [note, beats] = SONG[step++ % SONG.length];
      const ms = (BEAT * beats) / rate;
      try {
        if (!hidden()) rideVoices(note, beats, ms);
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
      step = 0;
      blow(GUST_FIRST);
      rideStep();
    }

    function stopRide() {
      if (rideTimer) clearTimeout(rideTimer);
      if (gustTimer) clearTimeout(gustTimer);
      rideTimer = null;
      gustTimer = null;
    }

    function startMusic() {
      if (!musicOn || muted || !ctx || timer) return;
      beat = 0;
      musicStep();
      timer = setInterval(musicStep, MUSIC_STEP);
    }

    function stopMusic() {
      if (timer) clearInterval(timer);
      timer = null;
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
      ride(on) {
        stopRide();
        riding = !!on;
        rate = 1;
        startRide();
      },
      pace(speed) {
        rate = speed > 0 ? speed : 1;
      },
      play(name) {
        if (!ctx || muted || !EFFECTS[name]) return;
        try { EFFECTS[name](kit); } catch (e) { /* 소리를 낼 수 없는 기기 */ }
      },
      music(on) {
        musicOn = !!on;
        stopMusic();
        if (musicOn) startMusic();
      },
      toggle() {
        muted = !muted;
        try { storage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* 저장 공간 없음 */ }
        if (muted) {
          stopMusic();
          stopRide();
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
