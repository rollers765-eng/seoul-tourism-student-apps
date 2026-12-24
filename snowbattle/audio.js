(function (global) {
  'use strict';

  const MUSIC = {
    1: 'audio/stage-1.mp3',
    2: 'audio/stage-2.mp3',
    3: 'audio/stage-3.mp3',
    4: 'audio/stage-4.mp3',
    5: 'audio/stage-5.mp3'
  };
  const EFFECTS = {
    throw: 'audio/throw.mp3',
    impact: 'audio/impact.mp3',
    hit: 'audio/player-hit.mp3',
    break: 'audio/snowman-break.mp3'
  };
  const PREFS_KEY = 'snowbattle_audio_prefs_v1';
  const MAX_MUSIC_VOLUME = 0.36;
  const MAX_SFX_VOLUME = 0.64;
  const MAX_ACTIVE_VOICES = 9;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function readPrefs() {
    try {
      const raw = JSON.parse(global.localStorage.getItem(PREFS_KEY) || '{}');
      return {
        music: Number.isFinite(raw.music) ? clamp(raw.music, 0, MAX_MUSIC_VOLUME) : MAX_MUSIC_VOLUME / 2,
        sfx: Number.isFinite(raw.sfx) ? clamp(raw.sfx, 0, MAX_SFX_VOLUME) : 0.32,
        muted: Boolean(raw.muted)
      };
    } catch (_) {
      return { music: MAX_MUSIC_VOLUME / 2, sfx: 0.32, muted: false };
    }
  }

  const prefs = readPrefs();
  const decodedAssets = new Map();

  const SoundFX = {
    ctx: null,
    masterBus: null,
    musicBus: null,
    sfxBus: null,
    uiBus: null,
    compressor: null,
    muted: prefs.muted,
    musicVolume: prefs.music,
    sfxVolume: prefs.sfx,
    bgmRunning: false,
    currentStage: 1,
    bgmVoice: null,
    failedAssets: new Map(), // 못 받은 소리 → 실패한 시각. 잠시 뒤 다시 받아 본다.
    pendingBgm: null,
    decodePromises: new Map(),
    voices: new Map(),
    lastPlayed: new Map(),
    lastAimResult: null,
    introCountdownTimers: new Set(),

    ensureContext() {
      if (this.ctx) return this.ctx;
      const AudioContextCtor = global.AudioContext || global.webkitAudioContext;
      if (!AudioContextCtor) return null;
      try {
        const ctx = new AudioContextCtor();
        const master = ctx.createGain();
        const music = ctx.createGain();
        const sfx = ctx.createGain();
        const ui = ctx.createGain();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 12;
        compressor.ratio.value = 3.5;
        compressor.attack.value = 0.006;
        compressor.release.value = 0.18;
        music.connect(master);
        sfx.connect(master);
        ui.connect(master);
        master.connect(compressor);
        compressor.connect(ctx.destination);
        this.ctx = ctx;
        this.masterBus = master;
        this.musicBus = music;
        this.sfxBus = sfx;
        this.uiBus = ui;
        this.compressor = compressor;
        music.gain.value = this.musicVolume;
        sfx.gain.value = this.sfxVolume;
        ui.gain.value = 0.22;
        master.gain.value = this.muted ? 0 : 1;
        return ctx;
      } catch (_) {
        return null;
      }
    },

    _persist() {
      try {
        global.localStorage.setItem(PREFS_KEY, JSON.stringify({
          music: this.musicVolume,
          sfx: this.sfxVolume,
          muted: this.muted
        }));
      } catch (_) {}
    },

    _rampGain(node, value, seconds = 0.045) {
      if (!node || !this.ctx) return;
      const now = this.ctx.currentTime;
      node.gain.cancelScheduledValues(now);
      node.gain.setValueAtTime(node.gain.value, now);
      node.gain.linearRampToValueAtTime(value, now + seconds);
    },

    setVolume(kind, value) {
      const ctx = this.ensureContext();
      if (kind === 'music') {
        this.musicVolume = clamp(Number(value) || 0, 0, MAX_MUSIC_VOLUME);
        this._rampGain(this.musicBus, this.musicVolume);
      } else if (kind === 'sfx') {
        this.sfxVolume = clamp(Number(value) || 0, 0, MAX_SFX_VOLUME);
        this._rampGain(this.sfxBus, this.sfxVolume);
      }
      if (ctx && this._stopped(ctx)) ctx.resume().catch(() => {});
      this._persist();
      this._syncControls();
    },

    setMuted(value) {
      this.muted = Boolean(value);
      const ctx = this.ensureContext();
      if (ctx) {
        this._rampGain(this.masterBus, this.muted ? 0 : 1, 0.025);
        if (!this.muted && this._stopped(ctx)) ctx.resume().catch(() => {});
      }
      this._persist();
      this._syncControls();
      if (!this.muted && this.bgmRunning && !this.bgmVoice) this._startBgmWhenReady();
    },

    toggleMute() {
      this.setMuted(!this.muted);
    },

    // 아이폰은 전화·잠금 뒤 'suspended'가 아니라 'interrupted'로 멈춘다.
    _stopped(ctx) { return ctx.state !== 'running' && ctx.state !== 'closed'; },
    _recentlyFailed(id) { return Date.now() - (this.failedAssets.get(id) ?? -Infinity) < 8000; },

    unlock() {
      const ctx = this.ensureContext();
      if (ctx && this._stopped(ctx)) ctx.resume().catch(() => {});
      return ctx;
    },

    prepareStage(stage) {
      if (this.muted) return;
      // The four small effects and the current stage are prepared during VS.
      // Future stages are not downloaded until they are actually needed.
      for (const id of Object.keys(EFFECTS)) this._loadAsset(id);
      this._loadAsset(`stage-${stage}`);
    },

    _loadAsset(id) {
      const ctx = this.ensureContext();
      if (!ctx || this._recentlyFailed(id)) return Promise.resolve(null);
      if (decodedAssets.has(id)) return Promise.resolve(decodedAssets.get(id));
      if (this.decodePromises.has(id)) return this.decodePromises.get(id);
      const path = EFFECTS[id] || MUSIC[Number(id.slice(6))];
      if (!path) return Promise.resolve(null);
      const task = (async () => {
        try {
          const url = new URL(path, new URL('.', document.baseURI));
          const response = await fetch(url.href, {cache:'force-cache'});
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
          decodedAssets.set(id, buffer);
          this.failedAssets.delete(id);
          return buffer;
        } catch (error) {
          this.failedAssets.set(id, Date.now());
          console.warn(`[SnowbattleAudio] Could not load ${path}`, error);
          return null;
        } finally {
          this.decodePromises.delete(id);
        }
      })();
      this.decodePromises.set(id, task);
      return task;
    },

    startBgm(stage = this.currentStage) {
      this.currentStage = clamp(Math.round(Number(stage) || 1), 1, 5);
      this.bgmRunning = true;
      this.unlock();
      this._startBgmWhenReady();
    },

    _startBgmWhenReady() {
      if (!this.bgmRunning || this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const stage = this.currentStage;
      const buffer = decodedAssets.get(`stage-${stage}`);
      if (!buffer) {
        if (this.pendingBgm === stage || this._recentlyFailed(`stage-${stage}`)) return;
        this.pendingBgm = stage;
        this._loadAsset(`stage-${stage}`).then(result => {
          if (this.pendingBgm === stage) this.pendingBgm = null;
          if (result && this.bgmRunning && this.currentStage === stage) this._startBgmWhenReady();
        });
        return;
      }
      if (this.bgmVoice && this.bgmVoice.stage === stage) return;

      const oldVoice = this.bgmVoice;
      const now = ctx.currentTime;
      const crossfade = oldVoice ? 0.28 : 0.5;
      if (oldVoice) this._fadeBgmVoice(oldVoice, crossfade);

      const source = ctx.createBufferSource();
      const voiceGain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.connect(voiceGain);
      voiceGain.connect(this.musicBus);
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(0.92, now + crossfade);
      source.start(now + (oldVoice ? 0.02 : 0));
      this.bgmVoice = { source, gain: voiceGain, stage };
      source.onended = () => {
        if (!this.bgmRunning || this.currentStage !== stage) decodedAssets.delete(`stage-${stage}`);
        source.disconnect();
        voiceGain.disconnect();
      };
    },

    _fadeBgmVoice(voice, seconds) {
      if (!voice || !this.ctx) return;
      const now = this.ctx.currentTime;
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
      voice.gain.gain.linearRampToValueAtTime(0.0001, now + seconds);
      try { voice.source.stop(now + seconds + 0.03); } catch (_) {}
    },

    stopBgmLoop(fadeSeconds = 0.12) {
      this.bgmRunning = false;
      const voice = this.bgmVoice;
      this.bgmVoice = null;
      if (voice) this._fadeBgmVoice(voice, Math.max(0, fadeSeconds));
    },

    _playEffect(id, options = {}) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (this._stopped(ctx)) ctx.resume().catch(() => {});
      const buffer = decodedAssets.get(id);
      if (!buffer) {
        const requestedAt = performance.now();
        this._loadAsset(id).then(result => {
          if (result && performance.now() - requestedAt < 180) this._playEffect(id, options);
        });
        return;
      }

      const now = ctx.currentTime;
      const cooldown = options.cooldown == null ? 0.07 : options.cooldown;
      if (now - (this.lastPlayed.get(id) || -Infinity) < cooldown) return;
      const current = this.voices.get(id) || new Set();
      const maxVoices = options.maxVoices || 2;
      if (current.size >= maxVoices || this._activeVoiceCount() >= MAX_ACTIVE_VOICES) return;
      this.lastPlayed.set(id, now);

      const source = ctx.createBufferSource();
      const voiceGain = ctx.createGain();
      const pitch = clamp((options.pitch || 1) * (0.96 + Math.random() * 0.08), 0.72, 1.28);
      source.buffer = buffer;
      source.playbackRate.setValueAtTime(pitch, now);
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(clamp(options.gain == null ? 0.82 : options.gain, 0, 1), now + 0.012);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.08, buffer.duration / pitch));
      source.connect(voiceGain);
      voiceGain.connect(this.sfxBus);
      current.add(source);
      this.voices.set(id, current);
      source.onended = () => {
        current.delete(source);
        if (!current.size) this.voices.delete(id);
        source.disconnect();
        voiceGain.disconnect();
      };
      source.start(now);
    },

    _activeVoiceCount() {
      let count = 0;
      this.voices.forEach(set => { count += set.size; });
      return count;
    },

    playThrow(charge) {
      const strong = Number(charge) >= 0.55;
      this._playEffect('throw', { gain: strong ? 0.9 : 0.72, pitch: strong ? 0.92 : 1.06, cooldown: 0.055, maxVoices: 3 });
    },

    playSnowBreak(isLight) {
      this._playEffect('impact', {
        gain: isLight ? 0.56 : 0.68,
        pitch: isLight ? 1.1 : 0.94,
        cooldown: 0.045,
        maxVoices: 3
      });
    },

    playCharHit() {
      this._playEffect('hit', { gain: 0.8, pitch: 0.98, cooldown: 0.09, maxVoices: 2 });
    },

    playCharacterKo() {
      this._playEffect('hit', { gain: 0.78, pitch: 0.82, cooldown: 0.16, maxVoices: 1 });
    },

    playHeavyCollapse() {
      this._playEffect('break', { gain: 0.72, pitch: 0.98, cooldown: 0.2, maxVoices: 1 });
    },

    _playChord(notes, startAt, duration, peak = 0.28) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      notes.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const at = startAt + index * 0.018;
        osc.type = index === notes.length - 1 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(peak / notes.length, at + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
        osc.connect(gain);
        gain.connect(this.uiBus);
        osc.start(at);
        osc.stop(at + duration + 0.03);
      });
    },

    cancelIntroCountdown() {
      this.introCountdownTimers.forEach(timer => clearTimeout(timer));
      this.introCountdownTimers.clear();
    },

    startIntroCountdown() {
      this.cancelIntroCountdown();
      if (this.muted || !this.ensureContext()) return;
      const cues = [
        [450, [392, 523.25], 0.16, 0.14],
        [1100, [329.63, 440], 0.16, 0.14],
        [1750, [261.63, 349.23], 0.16, 0.16]
      ];
      cues.forEach(([delay, notes, duration, peak]) => {
        const timer = setTimeout(() => {
          this.introCountdownTimers.delete(timer);
          if (!this.muted) {
            const ctx = this.ensureContext();
            if (ctx) this._playChord(notes, ctx.currentTime, duration, peak);
          }
        }, delay);
        this.introCountdownTimers.add(timer);
      });
    },

    playFightCue() {
      this.cancelIntroCountdown();
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      this._playChord([196, 247, 294, 392], now, 0.16, 0.2);
      this._playChord([220, 277, 330, 440], now + 0.18, 0.22, 0.22);
    },

    playPersonalBestFanfare() {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      this._playChord([523.25, 659.25], now, 0.18, 0.16);
      this._playChord([659.25, 783.99, 1046.5], now + 0.15, 0.3, 0.18);
    },

    playAimResultTone(result) {
      if (result !== 'hit' && result !== 'blocked') {
        this.lastAimResult = null;
        return;
      }
      if (this.lastAimResult === result) return;
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      if (result === 'hit') {
        this._playChord([659.25, 783.99], now, 0.1, 0.09);
      } else {
        this._playChord([196, 155.56], now, 0.12, 0.075);
      }
      this.lastAimResult = result;
    },

    playVictoryFanfare() {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      this._playChord([261.63, 329.63, 392.0, 523.25], now, 0.34, 0.34);
      this._playChord([293.66, 369.99, 440.0, 587.33], now + 0.26, 0.38, 0.36);
      this._playChord([261.63, 329.63, 392.0, 523.25], now + 0.56, 0.68, 0.4);
    },

    _syncControls() {
      const muteButton = document.getElementById('btn-mute');
      if (muteButton) {
        muteButton.textContent = this.muted ? '🔇' : '🔊';
        muteButton.setAttribute('aria-label', this.muted ? '소리 켜기' : '전체 소리 음소거');
        muteButton.setAttribute('aria-pressed', String(this.muted));
      }
      const musicSlider = document.getElementById('music-volume');
      const sfxSlider = document.getElementById('sfx-volume');
      const musicValue = document.getElementById('music-volume-value');
      const sfxValue = document.getElementById('sfx-volume-value');
      if (musicSlider) musicSlider.value = String(Math.round(this.musicVolume / MAX_MUSIC_VOLUME * 100));
      if (sfxSlider) sfxSlider.value = String(Math.round(this.sfxVolume / MAX_SFX_VOLUME * 100));
      if (musicValue) musicValue.textContent = `${Math.round(this.musicVolume / MAX_MUSIC_VOLUME * 100)}%`;
      if (sfxValue) sfxValue.textContent = `${Math.round(this.sfxVolume / MAX_SFX_VOLUME * 100)}%`;
    },

    bindControls() {
      const muteButton = document.getElementById('btn-mute');
      const settingsButton = document.getElementById('btn-audio-settings');
      const panel = document.getElementById('audio-settings-panel');
      const musicSlider = document.getElementById('music-volume');
      const sfxSlider = document.getElementById('sfx-volume');
      if (muteButton) muteButton.addEventListener('click', () => this.toggleMute());
      if (settingsButton && panel) {
        const togglePanel = open => {
          if (panel.hidden === !open) return;
          panel.hidden = !open;
          settingsButton.setAttribute('aria-expanded', String(open));
          global.dispatchEvent(new CustomEvent('snowbattle:audio-panel',{detail:open}));
        };
        settingsButton.addEventListener('click', () => togglePanel(panel.hidden));
        document.getElementById('btn-close-audio')?.addEventListener('click', () => {
          togglePanel(false);
          settingsButton.blur();
        });
        document.addEventListener('keydown', event => {
          if (!panel.hidden && event.key === 'Escape') {
            event.preventDefault();
            togglePanel(false);
            settingsButton.blur();
          }
        });
        document.addEventListener('pointerdown', event => {
          if (!panel.hidden && !panel.contains(event.target) && !settingsButton.contains(event.target)) {
            togglePanel(false);
          }
        });
      }
      if (musicSlider) musicSlider.addEventListener('input', event => {
        this.setVolume('music', Number(event.currentTarget.value) / 100 * MAX_MUSIC_VOLUME);
      });
      if (sfxSlider) sfxSlider.addEventListener('input', event => {
        this.setVolume('sfx', Number(event.currentTarget.value) / 100 * MAX_SFX_VOLUME);
      });
      this._syncControls();
    }
  };

  SoundFX.bindControls();
  global.SnowbattleAudio = SoundFX;
})(window);
