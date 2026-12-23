/* hitfeel.js — 13번 DJ서광비트Gem 1차 손맛 (2026-12-23, 클로드 듀엣)
 *
 *  판정·점수·채보는 건드리지 않고, 판정이 난 뒤의 "몸으로 느껴지는 반응"만 맡는다.
 *   1) 기어 안 큰 콤보: 5콤보부터 보이고 칠 때마다 튄다. 100콤보마다 색 단계(흰 → 하늘 → 보라 → 금).
 *   2) 판정 글자: MAX 100%가 10·30·60번 이어지면 빛이 진해지고, BREAK면 짧게 흔들린다.
 *   3) 기어 반동: 롱노트·SIDE를 끝까지 잡으면 크게, SIDE를 치면 작게 눌렸다 튄다(110ms에 한 번까지).
 *   4) 짧은 진동: MAX 100%에 8ms, 롱노트·SIDE 끝까지 잡기에 톡톡. 설정의 진동이 켜진 기기에서만.
 *  움직임 줄이기에서는 반동·흔들림·튀기기를 끄고 숫자와 진동만 남긴다.
 */
(function (root) {
  'use strict';

  var STREAK_STEPS = [10, 30, 60];
  var BUMP_GAP_MS = 110;

  function comboTier(combo) {
    var c = Math.max(0, Number(combo) || 0);
    return c < 100 ? 0 : c < 200 ? 1 : c < 300 ? 2 : 3;
  }

  function restart(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth; // 같은 애니메이션을 처음부터 다시
    node.classList.add(cls);
  }

  function create(opts) {
    opts = opts || {};
    var $ = opts.$ || function (s) { return root.document ? root.document.querySelector(s) : null; };
    var vibrate = opts.vibrate || function () {};
    var reduced = opts.reduced || function () { return false; };
    var now = opts.now || function () { return Date.now(); };
    var streak = 0, lastBump = -Infinity, shownTier = -1;

    function gearCombo(combo, punch) {
      var g = $('#gear-combo'); if (!g) return;
      var c = Math.max(0, Number(combo) || 0);
      g.textContent = String(c);
      g.classList.toggle('show', c >= 5);
      var tier = comboTier(c);
      if (tier !== shownTier) {
        for (var i = 0; i < 4; i++) g.classList.remove('tier-' + i);
        g.classList.add('tier-' + tier);
        shownTier = tier;
      }
      if (punch && c >= 5 && !reduced()) restart(g, 'punch');
    }

    function streakClass() {
      var p = $('#judge-popup'); if (!p) return;
      for (var i = 0; i < STREAK_STEPS.length; i++) p.classList.remove('streak-' + (i + 1));
      var lv = 0;
      for (var j = 0; j < STREAK_STEPS.length; j++) if (streak >= STREAK_STEPS[j]) lv = j + 1;
      if (lv) p.classList.add('streak-' + lv);
    }

    function bump(cls) {
      if (reduced()) return false;
      var t = now();
      if (t - lastBump < BUMP_GAP_MS) return false;
      lastBump = t;
      var s = $('#gear-stage'); if (!s) return false;
      s.classList.remove('bump', 'bump-strong');
      restart(s, cls);
      return true;
    }

    return {
      judge: function (value, combo) {
        var v = Number(value) || 0;
        streak = v === 100 ? streak + 1 : 0;
        streakClass();
        if (v === 0) {
          if (!reduced()) restart($('#judge-popup'), 'is-shake');
          gearCombo(0, false);
          return;
        }
        if (v === 100) vibrate(8);
        gearCombo(combo, true);
      },
      syncCombo: function (combo) {
        var g = $('#gear-combo');
        if (g && g.textContent !== String(combo)) gearCombo(combo, false);
      },
      holdEnd: function () {
        bump('bump-strong');
        vibrate([12, 40, 12]);
      },
      side: function () { bump('bump'); },
      reset: function () {
        streak = 0; lastBump = -Infinity;
        streakClass();
        gearCombo(0, false);
      },
      state: function () { return { streak: streak, lastBump: lastBump }; }
    };
  }

  var api = { create: create, comboTier: comboTier, STREAK_STEPS: STREAK_STEPS };
  root.GemHitFeel = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
