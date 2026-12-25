/* 짧은 효과음을 그때그때 만들어 낸다. 첫 터치 전에는 소리가 나지 않는다. */
(function (BT) {
  'use strict';
  const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  BT.sound = () => {
    let ac = null, out = null; const s = {on: true, buzz: true};
    s.wake = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .5; out.connect(c); c.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); } catch { ac = null; } };
    function tone(f, {at = 0, len = .14, vol = .3, type = 'triangle', to = f} = {}) {
      if (!s.on || !ac || ac.state !== 'running') return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02);
    }
    const up = n => 392 * Math.pow(2, NOTES[Math.min(NOTES.length - 1, Math.max(0, n))] / 12);
    const buzz = ms => { if (s.buzz && navigator.vibrate) try { navigator.vibrate(ms); } catch {} };
    s.move = () => tone(520, {len: .035, vol: .07, type: 'sine'});
    s.turn = () => tone(660, {len: .06, vol: .1, to: 880, type: 'sine'});
    s.land = () => { tone(150, {len: .1, vol: .32, to: 70, type: 'sine'}); };
    s.slam = () => { tone(190, {len: .13, vol: .5, to: 50, type: 'sine'}); buzz(12); };
    s.chime = (n, size = 1) => { for (let i = 0; i <= size; i++) tone(up(n + i * 2), {at: i * .045, len: .26, vol: .22}); buzz(12 + size * 8); };
    s.pop = (level, chain) => { tone(620 - level * 44, {len: .13, vol: .4, to: 900 - level * 52, type: 'sine'}); if (chain > 1 || level > 5) s.chime(chain + (level > 5 ? 1 : 0), level > 7 ? 3 : 1); else buzz(10); };
    s.fanfare = () => { [0, 2, 3, 5, 5].forEach((n, i) => tone(up(n), {at: i * .1, len: .35, vol: .26})); buzz([30, 40, 30]); };
    s.rise = () => tone(110, {len: .35, vol: .3, to: 170, type: 'sawtooth'});
    s.shake = () => { for (let i = 0; i < 6; i++) tone(1500 + (i % 2) * 500, {at: i * .09, len: .07, vol: .12, type: 'sine'}); buzz([20, 40, 20, 40, 20]); };
    s.end = () => [4, 3, 1, 0].forEach((n, i) => tone(up(n) / 2, {at: i * .16, len: .32, vol: .26}));
    s.count = last => tone(last ? 880 : 440, {len: .12, vol: .2, type: 'sine'});
    return s;
  };
})(window.BT);
