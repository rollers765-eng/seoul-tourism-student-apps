/* 음악은 무대별 파일, 효과음은 Web Audio로 만든다. 첫 터치(unlock) 전에는 소리를 내지 않는다. */
(function (root) {
  'use strict';
  function create({music = true, sfx = true} = {}) {
    const LOUD = .3; let ctx = null, noise = null, song = null, routed = false, songId = '', playing = false;
    // 아이폰은 음악 요소의 크기 조절을 무시하고 100%로 낸다. 그런 기기에서만 볼륨 장치를 거치게 한다.
    function soften() {
      if (!ctx || !song || routed || Math.abs(song.volume - LOUD) < .02) return;
      try { const g = ctx.createGain(); g.gain.value = LOUD; ctx.createMediaElementSource(song).connect(g).connect(ctx.destination); routed = true; } catch {}
    }
    function unlock() {
      const C = root.AudioContext || root.webkitAudioContext; if (!C) return;
      try {
        if (!ctx) {
          ctx = new C(); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
          const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
        soften();
      } catch { ctx = null; }
    }
    function fade(node, at, last, loud) {
      const g = ctx.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + last);
      node.connect(g).connect(ctx.destination); node.start(at); node.stop(at + last + .02);
    }
    function tone(hz, wait, last, loud = .12, type = 'sine', to = hz) {
      const o = ctx.createOscillator(), at = ctx.currentTime + wait; o.type = type; o.frequency.setValueAtTime(hz, at); o.frequency.exponentialRampToValueAtTime(to, at + last); fade(o, at, last, loud);
    }
    function hiss(wait, last, loud, hz, kind = 'bandpass') {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), at = ctx.currentTime + wait; s.buffer = noise; f.type = kind; f.frequency.value = hz; s.connect(f);
      const g = ctx.createGain(); g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(.0001, at + last); f.connect(g).connect(ctx.destination); s.start(at, Math.random() * .4); s.stop(at + last);
    }
    const SOUNDS = {
      tap() { tone(520, 0, .07, .07, 'triangle'); },
      count() { tone(620, 0, .12, .1, 'triangle'); },
      go() { tone(930, 0, .3, .12, 'triangle'); },
      cue() { tone(880, 0, .16, .09); tone(660, .15, .22, .09); },
      jolt() { tone(120, 0, .2, .3, 'sine', 48); hiss(0, .1, .16, 420, 'lowpass'); },
      deliver(streak) { const base = 523 * 2 ** (Math.min(8, streak) / 12); tone(base, 0, .18, .12, 'triangle'); tone(base * 1.26, .08, .2, .12, 'triangle'); tone(base * 1.5, .16, .34, .12, 'triangle'); },
      spill() { hiss(0, .4, .2, 1500); for (let i = 0; i < 4; i++) tone(1900 + i * 430, .03 + i * .045, .12, .045, 'square'); },
      pass() { tone(330, 0, .16, .08, 'triangle'); tone(247, .14, .26, .08, 'triangle'); },
      special() { for (let i = 0; i < 3; i++) tone(740, i * .2, .15, .1, 'triangle'); },
      phase() { [523, 659, 784].forEach((hz, i) => tone(hz, i * .09, .2, .1, 'triangle')); },
      end() { [523, 659, 784, 1047].forEach((hz, i) => tone(hz, i * .13, .4, .12, 'triangle')); },
    };
    function sync() {
      if (!song && music && playing && songId && root.Audio) { song = new root.Audio('audio/' + songId + '.mp3?v=5'); song.loop = true; song.volume = LOUD; routed = false; soften(); }
      if (!song) return;
      if (music && playing) song.play().catch(() => {}); else song.pause();
    }
    return {
      unlock,
      // 무대를 시작할 때 비로소 음악 파일을 받는다.
      venue(id) {
        if (songId !== id) { song?.pause(); song = null; songId = id; }
        playing = true;
        if (song) { song.currentTime = 0; song.playbackRate = 1; } sync();
      },
      rush() { if (song) song.playbackRate = 1.08; },
      hold(on) { playing = !on; sync(); },
      play(name, level = 0) { if (!sfx || !ctx || ctx.state !== 'running') return; try { SOUNDS[name](level); } catch {} },
      setMusic(on) { music = on; sync(); },
      setSfx(on) { sfx = on; },
    };
  }
  root.TurbAudio = {create};
  if (typeof module === 'object') module.exports = root.TurbAudio;
})(globalThis);
