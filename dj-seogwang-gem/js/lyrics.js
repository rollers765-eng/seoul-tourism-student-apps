/* lyrics.js — 13번 DJ서광비트Gem 가사 연출 (2026-12-24, 클로드 듀엣)
 *
 * bga.js가 지금 부를 줄을 알려 주면 노트 뒤쪽에 큰 글자로 띄운다. 구간마다 움직임이 다르다.
 *   float(1·2절): 낱말이 아래에서 떠오름 · slide(후렴 앞): 좌우에서 번갈아 미끄러져 들어옴
 *   pop(후렴): 크게 튀어나오며 빛남 · stamp(랩·주고받기): 도장처럼 찍힘 · wave(시작·끝): 글자가 물결침
 * 낱말은 노래에서 그 낱말이 나오는 때에 맞춰 나타난다. 움직임 줄이기에서는 줄 전체가 가만히 바뀐다.
 */
(function (root) {
  'use strict';
  var STYLE_BY_SECTION = { intro: 'wave', verse: 'float', pre: 'slide', chorus: 'pop', rap: 'stamp', break: 'stamp', bridge: 'float', outro: 'wave' };
  var LEAD = 0.12; /* 소리보다 살짝 먼저 떠야 같이 들린다 */

  function styleOf(line) { return STYLE_BY_SECTION[line && line.section] || 'float'; }

  /* 낱말별로 나타날 때까지 남은 시간(초). words가 없으면 줄 길이의 앞 70%에 글자 수만큼 나눈다. */
  function delays(line, now) {
    var words = String(line.text).split(' ').filter(Boolean), at = line.words, out = [];
    var total = words.join('').length || 1, seen = 0, span = Math.max(0.2, (line.end - line.start) * 0.7);
    words.forEach(function (w, i) {
      var t = at && at.length === words.length ? at[i] : line.start + span * seen / total;
      seen += w.length;
      out.push({ word: w, delay: Math.round((t - LEAD - now) * 1000) / 1000 });
    });
    return out;
  }

  function create(host, doc) {
    doc = doc || root.document;
    var current = null, node = null, old = null;
    function drop(n) { if (n && n.parentNode) n.parentNode.removeChild(n); }
    function clear() { drop(node); drop(old); node = old = current = null; if (host) { host.hidden = true; host.classList.remove('is-paused'); } }
    function show(line, now, reduced) {
      if (!host || line === current) return;
      current = line;
      drop(old); old = null;
      if (node) {
        if (reduced) { drop(node); } else { old = node; old.classList.add('is-leaving'); }
        node = null;
      }
      if (!line) { if (!old) host.hidden = true; return; }
      host.hidden = false;
      var style = reduced ? 'still' : styleOf(line);
      node = doc.createElement('div');
      node.className = 'lyric-line lyric-' + style;
      delays(line, now).forEach(function (d, i) {
        var w = doc.createElement('span'); w.className = 'lw' + (i % 2 ? ' odd' : '');
        /* 이미 지나간 낱말은 음수 지연이라 바로 다 나타난 모습이 된다 */
        w.style.animationDelay = d.delay + 's';
        if (style === 'wave') {
          String(d.word).split('').forEach(function (ch, j) {
            var c = doc.createElement('i'); c.textContent = ch; c.style.animationDelay = (d.delay + j * 0.05).toFixed(3) + 's'; w.appendChild(c);
          });
        } else w.textContent = d.word;
        node.appendChild(w);
        node.appendChild(doc.createTextNode(' '));
      });
      host.appendChild(node);
    }
    return { show: show, clear: clear, pause: function (on) { if (host) host.classList.toggle('is-paused', !!on); }, state: function () { return { text: current ? current.text : '', style: current ? styleOf(current) : '' }; } };
  }
  var api = { create: create, styleOf: styleOf, delays: delays, LEAD: LEAD };
  root.GEM_LYRIC_STAGE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
