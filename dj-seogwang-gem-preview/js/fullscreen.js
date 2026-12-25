/* fullscreen.js — native fullscreen and iPad standalone app support.
 * Safari reserves a downward/pinch gesture for leaving native fullscreen.
 * Never trap the user or automatically request fullscreen again. */
(function (root) {
  'use strict';
  function appleTouchDevice(nav) {
    nav = nav || {};
    return /iPad|iPhone|iPod/i.test(nav.userAgent || '') ||
      (/Mac/i.test(nav.platform || '') && Number(nav.maxTouchPoints) > 1);
  }
  function create(doc, buttons, say) {
    var el = doc.documentElement, view = doc.defaultView || root, nav = view.navigator || {};
    var apple = appleTouchDevice(nav), explicitExit = false, wasNative = false;
    function standalone() {
      return nav.standalone === true || !!(view.matchMedia &&
        view.matchMedia('(display-mode: standalone)').matches);
    }
    function nativeOn() { return !!(doc.fullscreenElement || doc.webkitFullscreenElement); }
    function on() { return nativeOn() || standalone(); }
    function enter() { return el.requestFullscreen || el.webkitRequestFullscreen; }
    function supported() { return standalone() || (!!enter() && doc.fullscreenEnabled !== false); }
    function sync() {
      var native = nativeOn(), full = native || standalone(), installed = full && !native;
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', full ? 'true' : 'false');
        b.setAttribute('aria-label', installed ? '홈 화면 앱 전체화면' : full ? '전체화면 끄기' : '전체화면 켜기');
        var t = b.querySelector && b.querySelector('.fs-label');
        if (t) t.textContent = installed ? '앱 전체화면' : full ? '전체화면 종료' : '전체화면';
      });
      if (wasNative && !native) {
        if (apple && !explicitExit && !installed) say('Safari 전체화면이 종료됐어요. 안정적인 앱 전체화면은 공유 메뉴에서 홈 화면에 추가하세요. 기존 Safari 기록은 그대로이며 앱 기록은 별도 저장돼요.', 5200);
        explicitExit = false;
      }
      wasNative = native;
      return full;
    }
    function toggle() {
      var full = nativeOn();
      if (!full && standalone()) {
        say('홈 화면 앱으로 실행 중이에요. 기기의 홈 제스처로 앱을 나갈 수 있어요.', 3200);
        return Promise.resolve(true);
      }
      var fn = full ? (doc.exitFullscreen || doc.webkitExitFullscreen) : enter();
      if (!full && !supported()) {
        say(apple ? 'Safari 공유 메뉴에서 홈 화면에 추가하면 앱 전체화면으로 실행할 수 있어요.' : '이 브라우저는 전체화면을 지원하지 않아요. 지금 화면 그대로 즐길 수 있어요.', 4200);
        return Promise.resolve(false);
      }
      if (full) explicitExit = true;
      var p;
      try { p = fn.call(full ? doc : el, full ? undefined : { navigationUI: 'hide' }); } catch (e) { p = Promise.reject(e); }
      return Promise.resolve(p).then(function () { sync(); return true; }, function () {
        explicitExit = false;
        say(full ? '브라우저의 뒤로 가기나 Esc 키로 전체화면을 끌 수 있어요.' : apple ? '전체화면을 열지 못했어요. Safari 공유 메뉴에서 홈 화면에 추가해 보세요.' : '전체화면을 열지 못했어요. 다른 브라우저에서 해 보세요.', 4200);
        return false;
      });
    }
    buttons.forEach(function (b) { b.addEventListener('click', toggle); });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (n) { doc.addEventListener(n, sync); });
    sync();
    return { toggle: toggle, isOn: on, supported: supported };
  }
  root.GemFullscreen = { create: create, appleTouchDevice: appleTouchDevice };
  if (typeof module === 'object' && module.exports) module.exports = root.GemFullscreen;
})(typeof window !== 'undefined' ? window : globalThis);
