/* 목소리: 언제 무슨 말을 할지 정하는 규칙(voiceDesk)과 mp3를 받아 트는 연주기(voice)를 나눠 둔다.
   규칙은 시간을 밖에서 받으므로 브라우저 없이도 시험할 수 있다.
   파일은 audio/voice/에 있고, Supertonic 3 기본 목소리로 만든 것을 AUDIO.md에 적어 두었다. */
(function (BT) {
  'use strict';
  // 말마다 규칙: gap 같은 말을 다시 하기까지 쉬는 초, pri 2는 다른 말을 끊고 바로 함, max 한 판에 몇 번까지
  const LINES = {
    start: {gap: 0, pri: 2, max: 1}, nice: {gap: 6, pri: 0, max: 4}, great: {gap: 10, pri: 1, max: 3},
    combo: {gap: 8, pri: 1, max: 5}, two: {gap: 10, pri: 1, max: 2}, three: {gap: 9, pri: 1, max: 3},
    chain: {gap: 9, pri: 1, max: 4}, lucky: {gap: 12, pri: 1, max: 3}, level: {gap: 14, pri: 2, max: 2},
    gold: {gap: 16, pri: 1, max: 2}, big: {gap: 14, pri: 1, max: 3}, melon: {gap: 0, pri: 2, max: 1},
    careful: {gap: 24, pri: 1, max: 2}, clear: {gap: 0, pri: 2, max: 1}, record: {gap: 0, pri: 2, max: 1},
    over: {gap: 0, pri: 2, max: 1}, over2: {gap: 0, pri: 2, max: 1},
  };
  const GAP = 2.1, REST = .9; // 말 사이 최소 간격(초), 말이 끝난 뒤 숨 돌릴 틈(초)
  BT.VOICE_LINES = LINES;
  BT.VOICE_IDS = Object.keys(LINES);
  // 게임에서 일어난 일 → 할 말. 빈 글자면 이번에는 가만히 있는다.
  const CHOOSE = {
    start: () => 'start',
    lines: i => { const n = Math.min(4, Math.max(1, i.n || 1)), c = Math.max(1, i.combo || 1), g = i.gold || 0;
      if (n >= 3) return 'three'; if (n === 2) return 'two'; if (g > 0) return 'gold';
      if (c >= 3 && c % 3 === 0) return 'combo'; if (c === 2) return 'nice'; if (c >= 6 && c % 4 === 2) return 'great'; return ''; },
    pop: i => { const c = i.chain || 1, k = i.count || 3; if (i.lucky) return 'lucky'; if (c >= 3) return 'chain'; if (k >= 5) return 'great'; if (c === 2) return 'nice'; return ''; },
    merge: i => { const L = i.level || 1, c = i.chain || 1; if (L >= 9) return 'big'; if (c >= 3) return 'chain'; if (L >= 7) return 'great'; return ''; },
    level: () => 'level', flight: () => 'great', gold: () => 'gold', careful: () => 'careful',
    clear: i => i.track === 'fruit' ? 'melon' : 'clear',
    record: () => 'record',
    over: i => i.quick ? 'over2' : 'over',
  };
  BT.voiceDesk = opts => {
    const now = (opts && opts.now) || (() => Date.now());
    let last = -1e9, dur = 0, said = {}, count = {};
    return {
      reset() { last = -1e9; dur = 0; said = {}; count = {}; },
      // 지금 말해도 되는지 보고, 하기로 했으면 그 말(파일 이름)을 돌려준다.
      ask(event, info) {
        const pick = CHOOSE[event]; if (!pick) return '';
        const id = pick(info || {}); if (!id) return '';
        const L = LINES[id]; if (!L) return '';
        if ((count[id] || 0) >= L.max) return '';
        const t = now();
        if (L.pri < 2) {
          if (t - last < Math.max(GAP, dur + REST) * 1000) return '';
          if (t - (said[id] === undefined ? -1e9 : said[id]) < L.gap * 1000) return '';
        }
        count[id] = (count[id] || 0) + 1; said[id] = t; last = t; dur = 0;
        return id;
      },
      // 실제로 튼 말의 길이(초). 다음 말은 말이 끝난 뒤 REST만큼 더 기다린다.
      played(sec) { dur = Math.max(0, +sec || 0); },
      get state() { return {last, dur, count: Object.assign({}, count)}; },
    };
  };
  // ac: 소리 장치, out: 이어 줄 곳, base: mp3가 있는 곳(기본은 문서 기준 audio/voice/)
  BT.voice = (ac, out, base) => {
    const v = {on: true, gain: null, bufs: {}, load: {}, cur: null, count: 0, pending: ''};
    const g = ac.createGain(); g.gain.value = .86; g.connect(out); v.gain = g;
    const where = () => base || (typeof document !== 'undefined' && document.baseURI) || 'audio/voice/';
    const url = id => { try { return new URL('audio/voice/' + id + '.mp3', where()).href; } catch { return 'audio/voice/' + id + '.mp3'; } };
    const fetchOne = id => {
      if (v.bufs[id]) return Promise.resolve(v.bufs[id]);
      if (v.load[id]) return v.load[id];
      const F = typeof window !== 'undefined' && window.fetch;
      if (!F || !ac.decodeAudioData) return Promise.resolve(null);
      const p = Promise.resolve().then(() => F.call(window, url(id))).then(r => r && r.ok ? r.arrayBuffer() : null)
        .then(b => b ? new Promise((ok, no) => ac.decodeAudioData(b, ok, no)) : null)
        .then(buf => { if (buf) v.bufs[id] = buf; delete v.load[id]; return buf || null; }, () => { delete v.load[id]; return null; });
      v.load[id] = p; return p;
    };
    // 쓸 말을 미리 받아 둔다. 소리 장치를 깨울 때 한 번 불러 두면 처음 말이 늦지 않는다.
    v.warm = ids => { if (!v.on) return; for (const id of ids || BT.VOICE_IDS) fetchOne(id); };
    v.say = id => {
      if (!v.on) return 0;
      const buf = v.bufs[id];
      // 아직 받는 중이면 받자마자 한 번만 튼다. 그 사이 다른 말이 나오면 그 말로 바뀐다.
      if (!buf) { v.pending = id; fetchOne(id).then(b => { if (b && v.on && v.pending === id) { v.pending = ''; v.say(id); } }); return 0; }
      v.pending = '';
      v.stop();
      const t = ac.currentTime, s = ac.createBufferSource(), ng = ac.createGain();
      s.buffer = buf; ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(1, t + .02);
      ng.gain.setValueAtTime(1, Math.max(t + .02, t + buf.duration - .07)); ng.gain.linearRampToValueAtTime(0, t + buf.duration);
      s.connect(ng); ng.connect(v.gain);
      s.onended = () => { if (v.cur === s) v.cur = null; try { s.disconnect(); ng.disconnect(); } catch {} };
      s.start(t); v.cur = s; v.count++;
      return buf.duration || 0;
    };
    v.stop = () => { v.pending = ''; const c = v.cur; v.cur = null; if (c) { try { c.onended = null; c.stop(); } catch {} } };
    v.hush = v.stop;
    return v;
  };
})(window.BT);
