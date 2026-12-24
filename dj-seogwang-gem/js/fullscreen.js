/* fullscreen.js — 13번 전체화면 버튼 (2026-12-25, 클로드 듀엣)
 * 12번과 같은 방식: 누르면 켜고 다시 누르면 끈다. 화면 전체(html)를 키우므로 곡 선택·플레이·결과·설정이 그대로 이어진다.
 * 노래 시계는 건드리지 않는다. 노트 판 크기는 game.js가 바뀐 크기에 맞춰 다시 잰다. */
(function (root) {
  'use strict';
  function create(doc, buttons, say) {
    var el = doc.documentElement;
    function on() { return !!(doc.fullscreenElement || doc.webkitFullscreenElement); }
    function enter() { return el.requestFullscreen || el.webkitRequestFullscreen; }
    function supported() { return !!enter() && doc.fullscreenEnabled !== false; }
    function sync() {
      var full = on();
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', full ? 'true' : 'false');
        b.setAttribute('aria-label', full ? '전체화면 끄기' : '전체화면 켜기');
        var t = b.querySelector && b.querySelector('.fs-label'); if (t) t.textContent = full ? '전체화면 종료' : '전체화면';
      });
      return full;
    }
    function toggle() {
      var full = on(), fn = full ? (doc.exitFullscreen || doc.webkitExitFullscreen) : enter();
      if (!full && !supported()) {
        say('이 브라우저는 전체화면을 지원하지 않아요. 지금 화면 그대로 즐길 수 있어요.', 3200);
        return Promise.resolve(false);
      }
      var p;
      try { p = fn.call(full ? doc : el, full ? undefined : { navigationUI: 'hide' }); } catch (e) { p = Promise.reject(e); }
      return Promise.resolve(p).then(function () { sync(); return true; }, function () {
        say(full ? '브라우저의 뒤로 가기나 Esc 키로 전체화면을 끌 수 있어요.' : '전체화면을 열지 못했어요. 다른 브라우저에서 해 보세요.', 3200);
        return false;
      });
    }
    buttons.forEach(function (b) { b.addEventListener('click', toggle); });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (n) { doc.addEventListener(n, sync); });
    sync();
    return { toggle: toggle, isOn: on, supported: supported };
  }
  root.GemFullscreen = { create: create };
  if (typeof module === 'object' && module.exports) module.exports = root.GemFullscreen;
})(typeof window !== 'undefined' ? window : globalThis);
