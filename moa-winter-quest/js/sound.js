// 효과음과 배경음. 파일 없이 브라우저에서 직접 만든다. 첫 터치 뒤에 소리가 난다.
(function (root) {
  'use strict';
  const KEY = 'moaSound.muted';
  // 배경음: 짧은 겨울 가락(0은 쉼)
  const TUNE = [659, 0, 659, 0, 659, 0, 0, 0, 659, 0, 659, 0, 659, 0, 0, 0, 659, 784, 523, 587, 659, 0, 0, 0];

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

    function envelope(volume, start, length) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      gain.connect(ctx.destination);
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

    const hidden = () => !!(root.document && root.document.hidden);

    function rideStep() {
      const [note, beats] = SONG[step++ % SONG.length];
      const ms = (BEAT * beats) / rate;
      try {
        if (!hidden()) {
          const length = (ms / 1000) * 0.95;
          kit.tone('triangle', note, note, length, 0.34);
          kit.tone('sine', note * 2, note * 2, length * 0.7, 0.1); // 맑은 종소리 겹침
          kit.tone('sine', 2600, 2500, 0.05, 0.04); // 썰매 방울
        }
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
        stopMusic();
        if (!on || !ctx) return;
        beat = 0;
        timer = setInterval(() => {
          const note = TUNE[beat++ % TUNE.length];
          if (!note || muted || (root.document && root.document.hidden)) return;
          try { kit.tone('sine', note, note, 0.24, 0.07); } catch (e) { stopMusic(); }
        }, 210);
      },
      toggle() {
        muted = !muted;
        try { storage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* 저장 공간 없음 */ }
        if (muted) stopRide(); else startRide();
        return muted;
      },
    };
  }

  const api = { createSound, NAMES, CAROLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaSoundKit = api;
})(this);
