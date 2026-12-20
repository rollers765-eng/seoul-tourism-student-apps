/* ==========================================================================
   서광 붕어빵 타이쿤 · js/audio.js
   100% WebAudio API 자체 합성 (외부 오디오 파일 없음)
   ========================================================================== */
(function (global) {
  'use strict';

  const AudioCtx = global.AudioContext || global.webkitAudioContext;

  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let bgmGain = null;
  let noiseBuffer = null;

  const settings = {
    sfx: true,
    bgm: true,
    muted: false
  };

  // 지글지글 굽기 루프 노드
  let sizzleSource = null;
  let sizzleFilter = null;
  let sizzleGain = null;
  let targetSizzle = 0;

  // 겨울 노점 BGM 스케줄러
  let bgmTimer = null;
  let bgmRunning = false;
  let bgmStep = 0;
  let bgmPausedByHidden = false;

  // 따뜻한 겨울 오르골/일렉트릭 피아노 느낌의 C장조·F장조 펜타토닉 멜로디 (Hz)
  const BGM_MELODY = [
    523.25, 0, 659.25, 587.33, 523.25, 0, 392.00, 0,
    440.00, 0, 523.25, 440.00, 392.00, 0, 0, 0,
    523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 0,
    440.00, 493.88, 523.25, 0, 392.00, 0, 0, 0
  ];
  const BGM_BASS = [
    130.81, 0, 0, 0, 196.00, 0, 0, 0,
    174.61, 0, 0, 0, 130.81, 0, 0, 0,
    130.81, 0, 0, 0, 196.00, 0, 0, 0,
    174.61, 0, 196.00, 0, 130.81, 0, 0, 0
  ];

  function ensureContext() {
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        sfxGain = ctx.createGain();
        bgmGain = ctx.createGain();

        sfxGain.connect(masterGain);
        bgmGain.connect(masterGain);
        masterGain.connect(ctx.destination);

        applyGains();
        buildNoiseBuffer();
      } catch (e) {
        ctx = null;
      }
    }
    return ctx;
  }

  function buildNoiseBuffer() {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 1.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  function applyGains() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    masterGain.gain.setTargetAtTime(settings.muted ? 0 : 0.9, now, 0.02);
    sfxGain.gain.setTargetAtTime(settings.sfx ? 0.85 : 0, now, 0.02);
    bgmGain.gain.setTargetAtTime(settings.bgm ? 0.22 : 0, now, 0.04);
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().catch(function () {});
    }
  }

  function canPlaySfx() {
    const c = ensureContext();
    if (!c || settings.muted || !settings.sfx) return false;
    if (c.state === 'suspended') {
      c.resume().catch(function () {});
    }
    return true;
  }

  // 기본 톤 합성 헬퍼
  function tone(opts) {
    if (!canPlaySfx()) return;
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = opts.duration || 0.12;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq || 440, now);
    if (opts.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + dur);
    }

    const vol = opts.gain != null ? opts.gain : 0.25;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  // 필터 노이즈 버스트 헬퍼
  function noiseBurst(opts) {
    if (!canPlaySfx() || !noiseBuffer) return;
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = opts.duration || 0.1;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || 'bandpass';
    filter.frequency.setValueAtTime(opts.freq || 1800, now);
    if (opts.freqEnd) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.freqEnd), now + dur);
    }
    filter.Q.value = opts.q || 1.2;

    const g = ctx.createGain();
    const vol = opts.gain != null ? opts.gain : 0.2;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(sfxGain);
    src.start(now, Math.random() * 0.4, dur + 0.03);
  }

  /* ------------------------------------------------------------------------
     효과음 (SFX)
     ------------------------------------------------------------------------ */

  // 1. 반죽 붓기 (부드럽게 흘러내리는 소리)
  function playBatter() {
    tone({ type: 'sine', freq: 240, freqEnd: 380, duration: 0.14, gain: 0.22 });
    noiseBurst({ filterType: 'lowpass', freq: 900, freqEnd: 450, duration: 0.12, gain: 0.1 });
  }

  // 2. 속재료 얹기 (톡 떨어지는 소리)
  function playFilling() {
    tone({ type: 'triangle', freq: 520, freqEnd: 310, duration: 0.08, gain: 0.24 });
    tone({ type: 'sine', freq: 680, freqEnd: 740, duration: 0.06, delay: 0.03, gain: 0.14 });
  }

  // 3. 지글지글 굽기 루프 (intensity: 0 ~ 1)
  function setSizzle(intensity) {
    targetSizzle = Math.max(0, Math.min(1, Number(intensity) || 0));
    if (targetSizzle <= 0.01 || settings.muted || !settings.sfx) {
      if (sizzleGain && ctx) {
        sizzleGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      }
      return;
    }
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    if (c.state === 'suspended') return;

    if (!sizzleSource) {
      sizzleSource = c.createBufferSource();
      sizzleSource.buffer = noiseBuffer;
      sizzleSource.loop = true;

      sizzleFilter = c.createBiquadFilter();
      sizzleFilter.type = 'bandpass';
      sizzleFilter.frequency.value = 3200;
      sizzleFilter.Q.value = 0.9;

      sizzleGain = c.createGain();
      sizzleGain.gain.value = 0.0001;

      sizzleSource.connect(sizzleFilter);
      sizzleFilter.connect(sizzleGain);
      sizzleGain.connect(sfxGain);
      sizzleSource.start();
    }

    const now = c.currentTime;
    sizzleFilter.frequency.setTargetAtTime(2400 + targetSizzle * 1800, now, 0.1);
    sizzleGain.gain.setTargetAtTime(0.025 + targetSizzle * 0.065, now, 0.1);
  }

  function stopSizzle() {
    targetSizzle = 0;
    if (sizzleGain && ctx) {
      sizzleGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
    }
  }

  // 4. 뒤집기 (철판 긁는 소리 + 착)
  function playFlip() {
    noiseBurst({ filterType: 'highpass', freq: 2200, freqEnd: 1100, duration: 0.09, gain: 0.18 });
    tone({ type: 'triangle', freq: 340, freqEnd: 560, duration: 0.09, delay: 0.02, gain: 0.22 });
  }

  // 5. 완성 붕어빵 회수 (바삭·경쾌)
  function playCollect() {
    noiseBurst({ filterType: 'bandpass', freq: 3400, duration: 0.06, gain: 0.14 });
    tone({ type: 'triangle', freq: 587.33, duration: 0.08, gain: 0.22 });
    tone({ type: 'triangle', freq: 880, duration: 0.11, delay: 0.06, gain: 0.22 });
  }

  // 6. 서빙 종소리 (노점 작은 벨)
  function playServe() {
    tone({ type: 'sine', freq: 1046.5, duration: 0.24, gain: 0.24 });
    tone({ type: 'sine', freq: 1567.98, duration: 0.28, delay: 0.05, gain: 0.18 });
  }

  // 7. 완벽 판정 (맑은 차임)
  function playPerfect() {
    tone({ type: 'sine', freq: 783.99, duration: 0.12, gain: 0.22 });
    tone({ type: 'sine', freq: 1046.5, duration: 0.16, delay: 0.06, gain: 0.24 });
    tone({ type: 'sine', freq: 1318.5, duration: 0.22, delay: 0.12, gain: 0.2 });
  }

  // 8. 탐 · 폐기 (낮은 경고 톤)
  function playBurn() {
    tone({ type: 'sawtooth', freq: 185, freqEnd: 98, duration: 0.24, gain: 0.2 });
    noiseBurst({ filterType: 'lowpass', freq: 650, duration: 0.18, gain: 0.16 });
  }

  // 9. 손님 놓침 (아쉬운 하강음)
  function playMiss() {
    tone({ type: 'triangle', freq: 392, freqEnd: 293.66, duration: 0.16, gain: 0.22 });
    tone({ type: 'triangle', freq: 293.66, freqEnd: 220, duration: 0.24, delay: 0.14, gain: 0.2 });
  }

  // 10. 콤보 상승음
  function playCombo(comboCount) {
    const n = Math.min(12, Math.max(1, Number(comboCount) || 1));
    const base = 440 * Math.pow(1.06, n);
    tone({ type: 'sine', freq: base, duration: 0.09, gain: 0.18 });
    tone({ type: 'sine', freq: base * 1.25, duration: 0.13, delay: 0.05, gain: 0.18 });
  }

  // 11. 피버 타임 발동
  function playFever() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach(function (f, idx) {
      tone({ type: 'triangle', freq: f, duration: 0.16, delay: idx * 0.055, gain: 0.22 });
    });
  }

  // 12. 하루 마감 팡파르 (목표 달성 여부에 따라 분기)
  function playDayEnd(success) {
    if (success === false) {
      const sad = [392, 349.23, 329.63, 261.63];
      sad.forEach(function (f, idx) {
        tone({ type: 'triangle', freq: f, duration: 0.22, delay: idx * 0.13, gain: 0.22 });
      });
      return;
    }
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach(function (f, idx) {
      tone({
        type: 'triangle',
        freq: f,
        duration: idx === 3 ? 0.42 : 0.14,
        delay: idx * 0.1,
        gain: 0.25
      });
    });
  }

  // 보조: 상점 구매 / 버튼 클릭
  function playBuy() {
    tone({ type: 'sine', freq: 659.25, duration: 0.09, gain: 0.2 });
    tone({ type: 'sine', freq: 987.77, duration: 0.16, delay: 0.07, gain: 0.22 });
  }

  function playClick() {
    tone({ type: 'sine', freq: 620, freqEnd: 500, duration: 0.045, gain: 0.12 });
  }

  /* ------------------------------------------------------------------------
     잔잔한 겨울 노점 BGM 루프
     ------------------------------------------------------------------------ */
  function playBgmNote(freq, dur, vol, type) {
    if (!ctx || !bgmGain || !freq) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(bgmGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function tickBgm() {
    if (!bgmRunning || !ctx || ctx.state !== 'running') return;
    if (!settings.muted && settings.bgm) {
      const m = BGM_MELODY[bgmStep % BGM_MELODY.length];
      const b = BGM_BASS[bgmStep % BGM_BASS.length];
      if (m) playBgmNote(m, 0.34, 0.24, 'triangle');
      if (b) playBgmNote(b, 0.52, 0.22, 'sine');
    }
    bgmStep = (bgmStep + 1) % BGM_MELODY.length;
  }

  function startBgm() {
    ensureContext();
    if (bgmRunning) return;
    bgmRunning = true;
    bgmStep = 0;
    bgmTimer = global.setInterval(tickBgm, 360);
  }

  function stopBgm() {
    bgmRunning = false;
    if (bgmTimer) {
      global.clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  /* ------------------------------------------------------------------------
     설정 · 음소거 · 백그라운드(visibilitychange) 처리
     ------------------------------------------------------------------------ */
  function setSfxEnabled(on) {
    settings.sfx = Boolean(on);
    applyGains();
    if (!settings.sfx) stopSizzle();
  }

  function setBgmEnabled(on) {
    settings.bgm = Boolean(on);
    applyGains();
  }

  function setMuted(muted) {
    settings.muted = Boolean(muted);
    applyGains();
    if (settings.muted) stopSizzle();
  }

  function toggleMute() {
    setMuted(!settings.muted);
    return settings.muted;
  }

  function getSettings() {
    return {
      sfx: settings.sfx,
      bgm: settings.bgm,
      muted: settings.muted
    };
  }

  function handleVisibilityChange() {
    if (!ctx) return;
    if (document.hidden) {
      bgmPausedByHidden = true;
      stopSizzle();
      if (ctx.state === 'running') {
        ctx.suspend().catch(function () {});
      }
    } else if (bgmPausedByHidden) {
      bgmPausedByHidden = false;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
    }
  }

  document.addEventListener('visibilitychange', handleVisibilityChange);
  global.addEventListener('pointerdown', unlock, { passive: true });
  global.addEventListener('keydown', unlock, { passive: true });

  global.BungeoAudio = {
    unlock: unlock,
    playBatter: playBatter,
    playFilling: playFilling,
    setSizzle: setSizzle,
    stopSizzle: stopSizzle,
    playFlip: playFlip,
    playCollect: playCollect,
    playServe: playServe,
    playPerfect: playPerfect,
    playBurn: playBurn,
    playMiss: playMiss,
    playCombo: playCombo,
    playFever: playFever,
    playDayEnd: playDayEnd,
    playBuy: playBuy,
    playClick: playClick,
    startBgm: startBgm,
    stopBgm: stopBgm,
    setSfxEnabled: setSfxEnabled,
    setBgmEnabled: setBgmEnabled,
    setMuted: setMuted,
    toggleMute: toggleMute,
    getSettings: getSettings
  };
})(window);

/* ==========================================================================
   window.BungeoAudio API 사용법 요약
   --------------------------------------------------------------------------
   - BungeoAudio.unlock()              : 첫 사용자 제스처에서 AudioContext 활성화
   - BungeoAudio.startBgm() / stopBgm(): 겨울 노점 BGM 루프 시작 / 정지
   - BungeoAudio.setSizzle(0~1)        : 틀 굽기 강도에 맞춰 지글지글 루프 볼륨 조절
   - BungeoAudio.stopSizzle()          : 지글지글 루프 즉시 정지
   - 효과음:
       playBatter(), playFilling(), playFlip(), playCollect(),
       playServe(), playPerfect(), playBurn(), playMiss(),
       playCombo(comboCount), playFever(), playDayEnd(success),
       playBuy(), playClick()
   - 설정:
       setSfxEnabled(bool), setBgmEnabled(bool),
       setMuted(bool), toggleMute() -> isMuted, getSettings()
   - 백그라운드(visibilitychange): 탭 숨김 시 자동 suspend, 복귀 시 자동 resume
   ========================================================================== */