/* audio.js - 자산모아블록모아 블라스트2 Web Audio API 합성 엔진 */
(() => {
  'use strict';

  const MUTE_STORAGE_KEY = 'blast2.audio.muted.v1';
  const MUSIC_MUTE_STORAGE_KEY = 'blast2.audio.musicMuted.v1';
  const SFX_MUTE_STORAGE_KEY = 'blast2.audio.sfxMuted.v1';

  // 펜타토닉 스케일 기본 주파수 (C5, D5, E5, G5, A5, C6, D6, E6)
  const PENTATONIC_BASE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  // 빠른 퍼즐 플레이를 위한 서로 다른 세 곡을 차례로 재생한다.
  const ROUND_VOICE_URL = document.currentScript && document.currentScript.src
    ? new URL('round-clear-voice.mp3', document.currentScript.src).href
    : 'round-clear-voice.mp3';
  const BGM_ASSET_FILES = ['blast2-bgm.mp3', 'blast2-bgm-2.mp3', 'blast2-bgm-3.mp3'];
  const BGM_ASSET_URLS = BGM_ASSET_FILES.map((file) => (
    document.currentScript && document.currentScript.src
      ? new URL(file, document.currentScript.src).href
      : file
  ));

  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let bgmGain = null;
  let compressor = null;
  let noiseBuffer = null;

  let muted = loadMuteState();
  let musicMuted = loadStoredFlag(MUSIC_MUTE_STORAGE_KEY, muted);
  let sfxMuted = loadStoredFlag(SFX_MUTE_STORAGE_KEY, muted);
  muted = musicMuted && sfxMuted;
  let unlocked = false;
  let bgmRunning = false;
  let bgmPausedByVisibility = false;
  const bgmBuffers = [];
  const bgmLoads = [];
  let bgmPreloadTimer = 0;
  let bgmSource = null;
  let bgmSourceGain = null;
  let bgmTrackIndex = 0;
  let bgmStartOffset = 0;
  let bgmStartedAt = 0;
  let bgmRequestId = 0;
  let clearSoundCursor = 0;
  let roundVoice = null;
  const activeSfxSources = new Set();

  function loadMuteState() {
    try {
      return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function saveMuteState(value) {
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, value ? '1' : '0');
    } catch (_) {}
  }

  function loadStoredFlag(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? Boolean(fallback) : value === '1';
    } catch (_) {
      return Boolean(fallback);
    }
  }

  function saveStoredFlag(key, value) {
    try { localStorage.setItem(key, value ? '1' : '0'); } catch (_) {}
  }

  function syncSoundButtonUI() {
    try {
      const btn = document.getElementById('btn-sound');
      if (!btn) return;
      const musicBtn = document.getElementById('btn-music');
      btn.textContent = sfxMuted ? '🔇' : '🔊';
      btn.setAttribute('aria-pressed', String(!sfxMuted));
      btn.setAttribute('aria-label', musicBtn ? (sfxMuted ? '효과음 켜기' : '효과음 끄기') : (muted ? '소리 켜기' : '소리 끄기'));
      if (musicBtn) {
        musicBtn.textContent = musicMuted ? '🎵̸' : '🎵';
        musicBtn.setAttribute('aria-pressed', String(!musicMuted));
        musicBtn.setAttribute('aria-label', musicMuted ? '배경음악 켜기' : '배경음악 끄기');
      }
    } catch (_) {}
  }

  function syncMasterGain() {
    try {
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, now, 0.015);
    } catch (_) {}
  }

  function stopActiveSfx() {
    activeSfxSources.forEach((source) => {
      try { source.stop(); } catch (_) {}
      try { source.disconnect(); } catch (_) {}
    });
    activeSfxSources.clear();
  }

  function ensureContext() {
    try {
      if (ctx) return ctx;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      ctx = new AudioCtx();

      // 클리핑 방지용 다이나믹 컴프레서
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : 0.72, ctx.currentTime);

      sfxGain = ctx.createGain();
      sfxGain.gain.setValueAtTime(0.95, ctx.currentTime);

      bgmGain = ctx.createGain();
      bgmGain.gain.setValueAtTime(0.28, ctx.currentTime);

      sfxGain.connect(compressor);
      bgmGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // 퍼커션/노이즈용 0.1초 버퍼
      const sampleCount = Math.floor(ctx.sampleRate * 0.1);
      noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      return ctx;
    } catch (_) {
      return null;
    }
  }

  function playSilentUnlockBuffer() {
    try {
      if (!ctx) return;
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch (_) {}
  }

  function playTone({
    freq = 440,
    endFreq = null,
    type = 'sine',
    startTime = null,
    duration = 0.1,
    volume = 0.25,
    attack = 0.006,
    target = null,
  }) {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const t0 = startTime !== null ? startTime : c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
      }

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(gain);
      gain.connect(target || sfxGain);

      activeSfxSources.add(osc);
      osc.onended = () => {
        activeSfxSources.delete(osc);
        try { osc.disconnect(); } catch (_) {}
      };
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch (_) {}
  }

  function playNoiseHit(startTime, duration, volume, filterFreq, target) {
    try {
      const c = ensureContext();
      if (!c || sfxMuted || !noiseBuffer) return;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = c.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(filterFreq || 3200, startTime);

      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(target || bgmGain);

      activeSfxSources.add(src);
      src.onended = () => {
        activeSfxSources.delete(src);
        try { src.disconnect(); } catch (_) {}
      };
      src.start(startTime);
      src.stop(startTime + duration + 0.01);
    } catch (_) {}
  }

  /* ================= BGM player ================= */

  // 한 곡씩만 받아 둔다. 세 곡을 한꺼번에 받으면 5MB를 다 받을 때까지 조용하고 메모리도 많이 쓴다.
  function loadBgmTrack(context, index) {
    if (bgmBuffers[index]) return Promise.resolve(bgmBuffers[index]);
    if (!bgmLoads[index]) {
      bgmLoads[index] = fetch(BGM_ASSET_URLS[index])
        .then((response) => {
          if (!response.ok) throw new Error('BGM asset could not be loaded');
          return response.arrayBuffer();
        })
        .then((arrayBuffer) => context.decodeAudioData(arrayBuffer))
        .then((buffer) => { bgmBuffers[index] = buffer; return buffer; })
        .catch(() => null)
        .then((buffer) => { bgmLoads[index] = null; return buffer; });
    }
    return bgmLoads[index];
  }

  function playBgmTrack(context, requestId, offset) {
    const index = bgmTrackIndex;
    const go = (buffer) => {
      if (requestId !== bgmRequestId || !bgmRunning || musicMuted || document.hidden) return;
      if (!buffer || !buffer.duration) { bgmRunning = false; return; }
      startBgmTrack(context, buffer, requestId, offset);
      // 다음 곡은 이 곡이 끝나기 20초쯤 전에 미리 받는다.
      clearTimeout(bgmPreloadTimer);
      bgmPreloadTimer = setTimeout(() => {
        if (requestId === bgmRequestId && bgmRunning) loadBgmTrack(context, (index + 1) % BGM_ASSET_URLS.length);
      }, Math.max(0, buffer.duration - offset - 20) * 1000);
    };
    if (bgmBuffers[index]) go(bgmBuffers[index]);
    else loadBgmTrack(context, index).then(go);
  }

  function startBgmTrack(context, buffer, requestId, offset = 0) {
    const startOffset = Math.min(Math.max(0, offset), Math.max(0, buffer.duration - 0.05));
    const remaining = Math.max(0.05, buffer.duration - startOffset);
    const source = context.createBufferSource();
    const sourceGain = context.createGain();
    const now = context.currentTime;
    const fadeIn = Math.min(0.35, remaining / 3);
    const fadeOut = Math.min(0.8, remaining / 3);

    source.buffer = buffer;
    source.loop = false;
    source.connect(sourceGain);
    sourceGain.connect(bgmGain);
    sourceGain.gain.cancelScheduledValues(now);
    sourceGain.gain.setValueAtTime(0.0001, now);
    sourceGain.gain.linearRampToValueAtTime(1, now + fadeIn);
    sourceGain.gain.setValueAtTime(1, now + remaining - fadeOut);
    sourceGain.gain.linearRampToValueAtTime(0.0001, now + remaining);

    bgmSource = source;
    bgmSourceGain = sourceGain;
    bgmStartOffset = startOffset;
    bgmStartedAt = now;
    source.onended = () => {
      if (bgmSource !== source) return;
      try {
        source.disconnect();
        sourceGain.disconnect();
      } catch (_) {}
      bgmSource = null;
      bgmSourceGain = null;
      if (bgmRunning && requestId === bgmRequestId && !musicMuted && !document.hidden) {
        bgmBuffers[bgmTrackIndex] = null; // 끝난 곡은 메모리에서 내린다.
        bgmTrackIndex = (bgmTrackIndex + 1) % BGM_ASSET_URLS.length;
        bgmStartOffset = 0;
        playBgmTrack(context, requestId, 0);
      }
    };
    source.start(0, startOffset);
  }

  function startBgm() {
    try {
      const c = ensureContext();
      if (!c || bgmRunning || musicMuted || document.hidden) return;
      bgmRunning = true;
      const requestId = ++bgmRequestId;
      playBgmTrack(c, requestId, bgmStartOffset);
    } catch (_) {}
  }

  function stopBgm() {
    bgmRunning = false;
    bgmRequestId += 1;
    if (!bgmSource) return;
    clearTimeout(bgmPreloadTimer);
    const buffer = bgmBuffers[bgmTrackIndex];
    if (ctx && buffer && buffer.duration > 0) {
      const elapsed = Math.max(0, ctx.currentTime - bgmStartedAt);
      bgmStartOffset = (bgmStartOffset + elapsed) % buffer.duration;
    }
    const source = bgmSource;
    const sourceGain = bgmSourceGain;
    bgmSource = null;
    bgmSourceGain = null;
    try {
      source.stop();
      source.disconnect();
      if (sourceGain) sourceGain.disconnect();
    } catch (_) {}
  }

  /* ================= 공개 API ================= */

  function prepareRoundVoice() {
    if (roundVoice || typeof Audio !== 'function') return roundVoice;
    try {
      roundVoice = new Audio(ROUND_VOICE_URL);
      roundVoice.preload = 'auto';
      roundVoice.volume = 0.9;
      roundVoice.load();
    } catch (_) { roundVoice = null; }
    return roundVoice;
  }

  function playRoundVoice() {
    if (sfxMuted) return false;
    const voice = prepareRoundVoice();
    if (!voice) return false;
    try {
      voice.currentTime = 0;
      return voice.play();
    } catch (_) { return false; }
  }

  function unlock() {
    try {
      prepareRoundVoice();
      const c = ensureContext();
      if (!c) return;
      if (c.state === 'suspended') {
        c.resume().catch(() => {});
      }
      if (!unlocked) {
        unlocked = true;
        playSilentUnlockBuffer();
      }
      if (!musicMuted && !bgmRunning && !document.hidden) {
        startBgm();
      }
    } catch (_) {}
  }

  function isMuted() {
    return muted;
  }

  function setMusicMuted(value) {
    musicMuted = Boolean(value);
    muted = musicMuted && sfxMuted;
    saveMuteState(muted);
    saveStoredFlag(MUSIC_MUTE_STORAGE_KEY, musicMuted);
    // Preserve the other channel when migrating from the legacy single flag.
    saveStoredFlag(SFX_MUTE_STORAGE_KEY, sfxMuted);
    syncMasterGain();
    if (musicMuted) stopBgm();
    else { unlock(); startBgm(); }
    syncSoundButtonUI();
    return musicMuted;
  }

  function setSfxMuted(value) {
    sfxMuted = Boolean(value);
    muted = musicMuted && sfxMuted;
    saveMuteState(muted);
    saveStoredFlag(MUSIC_MUTE_STORAGE_KEY, musicMuted);
    saveStoredFlag(SFX_MUTE_STORAGE_KEY, sfxMuted);
    syncMasterGain();
    if (sfxMuted) {
      stopActiveSfx();
      if (roundVoice) { roundVoice.pause(); roundVoice.currentTime = 0; }
    } else unlock();
    syncSoundButtonUI();
    return sfxMuted;
  }

  function toggleMusic() { return setMusicMuted(!musicMuted); }
  function toggleSfx() { return setSfxMuted(!sfxMuted); }

  // Legacy public method: preserve the old all-audio toggle contract.
  function toggleMute() {
    const next = !(musicMuted || sfxMuted);
    musicMuted = next;
    sfxMuted = next;
    muted = next;
    saveMuteState(next);
    saveStoredFlag(MUSIC_MUTE_STORAGE_KEY, next);
    saveStoredFlag(SFX_MUTE_STORAGE_KEY, next);
    syncMasterGain();
    if (next) {
      stopActiveSfx();
      if (roundVoice) { roundVoice.pause(); roundVoice.currentTime = 0; }
      stopBgm();
    } else {
      unlock();
      startBgm();
    }
    syncSoundButtonUI();
    return next;
  }

  function playPick() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      playTone({
        freq: 380,
        endFreq: 690,
        type: 'sine',
        startTime: now,
        duration: 0.065,
        volume: 0.24,
      });
    } catch (_) {}
  }

  function playPlace() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      // 묵직한 thud + 짧은 클릭감
      playTone({
        freq: 175,
        endFreq: 68,
        type: 'triangle',
        startTime: now,
        duration: 0.095,
        volume: 0.38,
        attack: 0.003,
      });
      playTone({
        freq: 320,
        endFreq: 180,
        type: 'sine',
        startTime: now,
        duration: 0.045,
        volume: 0.16,
        attack: 0.002,
      });
    } catch (_) {}
  }

  function playClear(lineCount = 1, combo = 1) {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      const lines = Math.max(1, Number(lineCount) || 1);
      const comboStep = Math.max(0, (Number(combo) || 1) - 1);

      // 콤보마다 높아지고, 터질 때마다 세 가지 음색을 번갈아 사용한다.
      const pitchShift = Math.pow(2, Math.min(comboStep, 12) / 12);
      const baseIndex = Math.min(comboStep % 5, PENTATONIC_BASE.length - 4);
      const motifs = [
        { type: 'sine', glide: 1.38, offset: 0, volume: 0.22, duration: 0.12, noise: 0.055, filter: 5200 },
        { type: 'triangle', glide: 0.76, offset: 2, volume: 0.2, duration: 0.15, noise: 0.07, filter: 3600 },
        { type: 'square', glide: 1.12, offset: 4, volume: 0.13, duration: 0.1, noise: 0.085, filter: 6200 },
      ];
      const motif = motifs[clearSoundCursor % motifs.length];
      clearSoundCursor += 1;
      const noteCount = Math.min(2 + lines, 5);

      // 짧은 버블·튕김·반짝임 계열을 번갈아 들려준다.
      for (let i = 0; i < noteCount; i++) {
        const f = PENTATONIC_BASE[(baseIndex + i + motif.offset) % PENTATONIC_BASE.length] * pitchShift;
        playTone({
          freq: f,
          endFreq: f * motif.glide,
          type: motif.type,
          startTime: now + i * 0.038,
          duration: motif.duration,
          volume: motif.volume,
          attack: 0.005,
        });
      }
      playNoiseHit(now + 0.012, 0.03, motif.noise, motif.filter, sfxGain);

      playComboRise(combo);

      // 2줄 이상 동시 클리어 시 반짝이는 화음 추가
      if (lines >= 2) {
        const root = PENTATONIC_BASE[0] * pitchShift;
        const chord = [root, root * 1.25, root * 1.5];
        if (lines >= 3) chord.push(root * 2);
        chord.forEach((freq) => {
          playTone({
            freq,
            type: 'square',
            startTime: now + 0.05,
            duration: 0.34,
            volume: 0.12,
            attack: 0.01,
          });
        });
      }
    } catch (_) {}
  }

  function playComboRise(combo) {
    if (![2, 3, 5].includes(Number(combo))) return;
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      const base = PENTATONIC_BASE[Math.min(Number(combo) - 1, PENTATONIC_BASE.length - 1)];
      playTone({ freq: base, endFreq: base * Math.pow(2, 1 / 12), type: 'sine', startTime: now + 0.015, duration: 0.2, volume: 0.095, attack: 0.008 });
    } catch (_) {}
  }

  function playPlaceFailure() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      playTone({ freq: 240, endFreq: 105, type: 'triangle', startTime: now, duration: 0.12, volume: 0.2, attack: 0.003 });
      playNoiseHit(now + 0.018, 0.045, 0.08, 1800, sfxGain);
    } catch (_) {}
  }

  function playDangerWarning() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      playTone({ freq: 392, endFreq: 330, type: 'sine', startTime: now, duration: 0.18, volume: 0.12, attack: 0.005 });
      playTone({ freq: 523.25, endFreq: 440, type: 'sine', startTime: now + 0.055, duration: 0.18, volume: 0.1, attack: 0.005 });
    } catch (_) {}
  }

  function playMoaMilestone() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      [523.25, 659.25, 783.99].forEach((freq) => playTone({ freq, type: 'sine', startTime: now, duration: 0.5, volume: 0.1, attack: 0.01 }));
    } catch (_) {}
  }

  function playGem(count = 1) {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      // Separate the new accent from the immediate line-clear sound.
      const now = c.currentTime + 0.06;
      const notes = Number(count) >= 2 ? [1046.5, 1318.51, 1567.98] : [1046.5, 1318.51];
      notes.forEach((freq, idx) => playTone({ freq, type: 'sine', startTime: now + idx * 0.075, duration: 0.28, volume: 0.085, attack: 0.006 }));
    } catch (_) {}
  }

  function playComboMilestone(combo) {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime + 0.06;
      const notes = Number(combo) >= 8 ? [659.25, 783.99, 1046.5, 1318.51] : [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => playTone({ freq, type: 'triangle', startTime: now + idx * 0.085, duration: 0.31, volume: 0.075, attack: 0.008 }));
    } catch (_) {}
  }

  function playNewBest() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      [659.25, 783.99, 1046.5].forEach((freq, idx) => playTone({ freq, type: 'triangle', startTime: now + idx * 0.09, duration: 0.45, volume: 0.13, attack: 0.008 }));
    } catch (_) {}
  }

  function playSubmitSuccess() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      [783.99, 987.77, 1174.66].forEach((freq, idx) => playTone({ freq, type: 'sine', startTime: now + idx * 0.07, duration: 0.42, volume: 0.105, attack: 0.008 }));
    } catch (_) {}
  }

  function playRoundClear(roundNumber = 1) {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      const start = Math.max(0, Number(roundNumber) || 1) % PENTATONIC_BASE.length;
      const notes = [0, 1, 3, 5].map((step) => PENTATONIC_BASE[(start + step) % PENTATONIC_BASE.length]);
      notes.forEach((freq, idx) => {
        playTone({
          freq: freq * (idx === notes.length - 1 ? 2 : 1),
          type: idx % 2 ? 'triangle' : 'sine',
          startTime: now + idx * 0.075,
          duration: idx === notes.length - 1 ? 0.28 : 0.16,
          volume: idx === notes.length - 1 ? 0.22 : 0.18,
          attack: 0.006,
        });
      });
      playNoiseHit(now + 0.19, 0.045, 0.075, 5000, sfxGain);
    } catch (_) {}
  }

  function playAllClear() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      fanfare.forEach((freq, idx) => {
        playTone({
          freq,
          type: idx % 2 === 0 ? 'square' : 'triangle',
          startTime: now + idx * 0.065,
          duration: idx === fanfare.length - 1 ? 0.55 : 0.22,
          volume: 0.22,
          attack: 0.006,
        });
      });
    } catch (_) {}
  }

  function playGameOver() {
    try {
      const c = ensureContext();
      if (!c || sfxMuted) return;
      const now = c.currentTime;
      const notes = [440, 392, 349.23, 293.66, 220];
      notes.forEach((freq, idx) => {
        playTone({
          freq,
          endFreq: freq * 0.94,
          type: 'sawtooth',
          startTime: now + idx * 0.11,
          duration: idx === notes.length - 1 ? 0.42 : 0.16,
          volume: 0.16,
          attack: 0.008,
        });
      });
    } catch (_) {}
  }

  function pauseBgm() {
    try {
      if (roundVoice) { roundVoice.pause(); roundVoice.currentTime = 0; }
      if (bgmRunning) {
        bgmPausedByVisibility = true;
        stopBgm();
      }
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    } catch (_) {}
  }

  function resumeBgm() {
    try {
      if (ctx && ctx.state === 'suspended' && !muted) {
        ctx.resume().catch(() => {});
      }
      if (bgmPausedByVisibility && !musicMuted && !document.hidden) {
        bgmPausedByVisibility = false;
        startBgm();
      }
    } catch (_) {}
  }

  // 초기 로드 시 저장된 음소거 상태를 버튼 아이콘에 반영 (클릭 리스너는 game.js가 담당)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncSoundButtonUI);
  } else {
    syncSoundButtonUI();
  }

  window.BlastAudio = {
    unlock,
    toggleMute,
    isMuted: () => sfxMuted,
    toggleMusic,
    toggleSfx,
    playPick,
    playPlace,
    playPlaceFailure,
    playDangerWarning,
    playMoaMilestone,
    playGem,
    playComboMilestone,
    playNewBest,
    playSubmitSuccess,
    playClear,
    playRoundClear,
    playRoundVoice,
    playAllClear,
    playGameOver,
    pauseBgm,
    resumeBgm,
  };
})();
