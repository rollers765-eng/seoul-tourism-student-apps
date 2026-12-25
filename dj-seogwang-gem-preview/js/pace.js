/* pace.js — 13번 화면 장식의 속도 조절 (2026-12-25, 클로드 듀엣)
 *
 * 노트와 판정, 노래는 여기서 건드리지 않는다. 노트는 언제나 매 프레임 그린다.
 * 배경 그림, 가사, 피버 조명처럼 없어도 게임이 되는 것만
 *  1) 한 프레임에 몰리지 않게 번갈아 그리고,
 *  2) 방금 늦은 프레임이 있었으면 한두 번 건너뛰고,
 *  3) 계속 늦으면 단계를 하나씩 낮춘다(0 모두, 1 조금 가볍게, 2 많이 가볍게, 3 그림을 세워 둠).
 * 단계는 한 곡 안에서는 내려가기만 한다. 좋아졌다 나빠졌다 하며 화면이 들썩이지 않는다. 다음 곡은 한 단계 위에서 다시 시작한다.
 */
(function (root) {
  'use strict';
  var RATE = { bga: [30, 24, 15, 8], show: [30, 24, 15, 10], lyrics: [30, 24, 20, 12] };
  var TOP = 3, WINDOW = 45, REST = 2500, SHARE = 0.2, HARD = 0.5;

  function create() {
    var level = 0, last = null, gaps = [], base = 1000 / 60, strikes = 0, calmUntil = 0, due = {}, held = 0, t0 = 0, capped = false, stat = { frames: 0, late: 0, steps: [] };
    function reset() { last = null; gaps = []; strikes = 0; due = {}; held = 0; }
    function sorted(a) { return a.slice().sort(function (x, y) { return x - y; }); }
    /* 최근 45프레임을 보고 단계를 정한다 */
    function judge(ts) {
      var s = sorted(gaps), p10 = s[Math.floor(s.length * 0.1)], mid = s[s.length >> 1], p90 = s[Math.floor(s.length * 0.9)], late = 0, i;
      gaps = [];
      /* 화면 자체가 1초에 30번만 바뀌는 기기(절전 모드 등)는 느린 것이 아니다: 간격이 고르게 33ms */
      if (!capped && mid > 30 && mid < 37 && p90 - p10 < 3) { capped = true; base = 1000 / 30; strikes = 0; return; }
      if (capped && mid < 25) { capped = false; base = 1000 / 60; }
      for (i = 0; i < s.length; i++) if (s[i] > base * 1.5) late++;
      late /= s.length;
      if (ts < calmUntil) return;
      if (late >= SHARE) strikes++; else strikes = 0;
      if (level < TOP && (late >= HARD || strikes >= 2)) { level++; strikes = 0; calmUntil = ts + REST; stat.steps.push([Math.round(ts - t0), level]); }
    }
    /* 매 프레임 한 번. 이번 프레임에 그릴 장식을 알려 준다 */
    function frame(ts) {
      var gap = last == null ? base : ts - last, turn = { bga: false, show: false, lyrics: false }; last = ts;
      if (gap <= 0) return turn;
      if (gap < 500) { stat.frames++; if (gap > base * 1.5) stat.late++; gaps.push(gap); if (gaps.length >= WINDOW) judge(ts); }
      /* 방금 늦었으면 노트만 그려 따라잡는다. 그래도 두 번 넘게 이어서 쉬지는 않는다 */
      if (gap > base * 1.8 && gap < 500 && held < 2) { held++; return turn; }
      held = 0;
      function ready(k) { return due[k] == null || ts >= due[k] - 4; }
      function take(k) { var step = 1000 / RATE[k][level]; turn[k] = true; due[k] = Math.max(due[k] == null ? ts : due[k], ts - step) + step; }
      /* 배경과 가사는 한 조, 피버 조명은 다른 조. 둘 다 때가 되면 더 오래 기다린 쪽부터 */
      var a = ready('bga'), l = ready('lyrics'), b = ready('show');
      if ((a || l) && b) { if ((due.show == null ? -1 : due.show) < Math.min(due.bga == null ? 0 : due.bga, due.lyrics == null ? 0 : due.lyrics)) a = l = false; else b = false; }
      if (a) take('bga'); if (l) take('lyrics'); if (b) take('show');
      return turn;
    }
    return { frame: frame, level: function () { return level; }, setLevel: function (v) { level = Math.max(0, Math.min(TOP, v | 0)); },
      /* 새 곡: 지난 곡보다 한 단계 위에서. 곡이 바뀌는 때라 달라져도 눈에 거슬리지 않는다 */
      song: function (ts) { level = Math.max(0, level - 1); t0 = ts || 0; calmUntil = t0 + 1200; stat = { frames: 0, late: 0, steps: [] }; reset(); },
      rest: reset, state: function () { return { level: level, base: base, capped: capped, frames: stat.frames, late: stat.late, steps: stat.steps }; } };
  }
  var api = { create: create, RATE: RATE, TOP: TOP };
  root.GEM_PACE = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* 시험판 전용 재기: 주소에 ?meter */
if (typeof window !== 'undefined' && /[?&]meter/.test(window.location.search)) (function () {
  var P = window.GEM_PACE, make = P.create, box; P.create = function () { return (box = make()); };
  var last = 0, gaps = [];
  requestAnimationFrame(function f(t) { if (last) gaps.push(t - last); last = t; if (gaps.length > 600) gaps.shift(); requestAnimationFrame(f); });
  setInterval(function () { var el = document.querySelector('.trial-tag'), s = box && box.state(), g = gaps.slice().sort(function (a, b) { return a - b; }); if (!el || !s || !g.length) return; el.style.opacity = 1;
    el.textContent = '1초 ' + (1000 * g.length / g.reduce(function (a, b) { return a + b; }, 0)).toFixed(0) + '장 · 느린 5% ' + g[Math.floor(g.length * 0.95)].toFixed(0) + 'ms · 곡에서 늦음 ' + s.late + '/' + s.frames + ' · ' + s.level + '단계'; }, 500);
})();
