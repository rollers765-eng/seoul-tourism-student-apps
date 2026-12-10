/*
 * 서울관광고 학생용 웹앱 공통 상단 바
 * BGM “Easy Lemon” Kevin MacLeod (incompetech.com), CC BY 4.0
 * 출처 표기는 허브 메인페이지 하단에 있습니다.
 */
(function () {
  'use strict';

  if (window.__sthsSharedTopbarLoaded) return;
  window.__sthsSharedTopbarLoaded = true;

  var script = document.currentScript;
  var assetsUrl = script && script.src
    ? new URL('.', script.src)
    : new URL('../assets/', window.location.href);
  var hubUrl = new URL('../', assetsUrl);
  var enabledKey = 'sths-bgm-enabled';
  var timeKey = 'sths-bgm-time';

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (error) { return null; }
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (error) { /* 저장 불가 환경에서는 조용히 무시 */ }
  }

  function savedTime() {
    var value = parseFloat(storageGet(timeKey));
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function saveAudioTime(audio) {
    if (!audio || !Number.isFinite(audio.currentTime)) return;
    storageSet(timeKey, String(audio.currentTime));
  }

  function attachTimeSync(audio) {
    if (!audio || audio.__sthsTimeSyncAttached) return;
    audio.__sthsTimeSyncAttached = true;

    var lastSavedAt = 0;
    function saveThrottled() {
      var now = Date.now();
      if (now - lastSavedAt < 2000) return;
      lastSavedAt = now;
      saveAudioTime(audio);
    }

    function restoreTime() {
      var target = savedTime();
      if (!target || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      var position = target % audio.duration;
      if (Math.abs(audio.currentTime - position) > 1) {
        try { audio.currentTime = position; } catch (error) { /* seek 불가 시 처음부터 재생 */ }
      }
    }

    audio.addEventListener('loadedmetadata', restoreTime);
    audio.addEventListener('timeupdate', saveThrottled);
    audio.addEventListener('pause', function () { saveAudioTime(audio); });
    window.addEventListener('pagehide', function () { saveAudioTime(audio); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') saveAudioTime(audio);
    });

    if (storageGet(enabledKey) === '1') {
      audio.preload = 'metadata';
      if (audio.readyState >= 1) restoreTime();
      else {
        try { audio.load(); } catch (error) { /* 재생 시점에 다시 시도 */ }
      }
    }
  }

  // 허브 메인페이지처럼 이미 상단 바가 있는 곳에서는
  // data-sths-topbar="off"로 BGM 재생 위치 동기화만 수행합니다.
  if (script && script.dataset && script.dataset.sthsTopbar === 'off') {
    attachTimeSync(document.getElementById('bgm-audio'));
    return;
  }

  var style = document.createElement('style');
  style.id = 'sths-shared-topbar-style';
  style.textContent = [
    ':root{--sths-shared-topbar-height:58px}',
    '.sths-shared-topbar{position:fixed!important;top:0!important;right:0!important;bottom:auto!important;left:0!important;z-index:2147483000!important;display:block!important;grid-column:auto!important;width:auto!important;max-width:100vw!important;margin:0!important;padding:0!important;float:none!important;transform:none!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;box-sizing:border-box!important;border:0!important;border-bottom:1px solid rgba(234,217,189,.95)!important;background:rgba(255,248,232,.92)!important;backdrop-filter:blur(16px) saturate(1.25)!important;-webkit-backdrop-filter:blur(16px) saturate(1.25)!important;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans KR",sans-serif!important}',
    '.sths-shared-topbar *{box-sizing:border-box!important}',
    ':where(.sths-shared-topbar) div,:where(.sths-shared-topbar) nav,:where(.sths-shared-topbar) span,:where(.sths-shared-topbar) strong,:where(.sths-shared-topbar) small{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important}',
    ':where(.sths-shared-topbar) span,:where(.sths-shared-topbar) strong,:where(.sths-shared-topbar) small{margin:0!important;padding:0!important}',
    '.sths-shared-inner{width:100%!important;max-width:1180px!important;min-width:0!important;min-height:58px!important;margin:0 auto!important;padding:8px 18px!important;display:flex!important;align-items:center!important;justify-content:space-between!important;gap:14px!important}',
    '.sths-shared-brand{display:flex!important;align-items:center!important;gap:10px!important;flex:0 1 auto!important;min-width:0!important;overflow:hidden!important;color:#2e241f!important;text-decoration:none!important}',
    '.sths-shared-brand img{width:42px!important;height:42px!important;flex:0 0 auto!important;object-fit:contain!important;border:2px solid #5b3825!important;border-radius:50%!important;background:#fff!important;padding:2px!important}',
    '.sths-shared-brand-text{display:block!important;min-width:0!important;line-height:1.15!important}',
    '.sths-shared-brand strong{display:block!important;overflow:hidden!important;color:#2e241f!important;font-size:16px!important;font-weight:900!important;white-space:nowrap!important;text-overflow:ellipsis!important}',
    '.sths-shared-brand small{display:block!important;margin-top:2px!important;color:#8a6a4f!important;font-size:10px!important;font-weight:800!important;letter-spacing:.08em!important;white-space:nowrap!important}',
    '.sths-shared-actions{position:relative!important;display:flex!important;align-items:center!important;gap:7px!important;flex:0 0 auto!important}',
    '.sths-shared-button{min-height:42px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;margin:0!important;border:1px solid #ead9bd!important;border-radius:999px!important;background:rgba(255,255,255,.82)!important;padding:9px 14px!important;color:#5b3825!important;font:inherit!important;font-size:13px!important;font-weight:900!important;line-height:1!important;white-space:nowrap!important;cursor:pointer!important;box-shadow:none!important;pointer-events:auto!important}',
    '.sths-shared-button:hover{background:#fff!important}',
    '.sths-shared-button:focus-visible,.sths-shared-brand:focus-visible{outline:3px solid #d99a26!important;outline-offset:3px!important}',
    '.sths-shared-bgm[aria-pressed="true"]{border-color:#d99a26!important;background:linear-gradient(135deg,#ffca55,#f4b23c)!important;box-shadow:0 6px 16px rgba(217,154,38,.28)!important}',
    '.sths-shared-qr-panel{position:absolute!important;top:calc(100% + 10px)!important;right:0!important;z-index:2147483001!important;width:min(280px,86vw)!important;border:1px solid #ead9bd!important;border-radius:20px!important;background:#fffdf6!important;padding:16px!important;color:#2e241f!important;text-align:center!important;box-shadow:0 18px 40px rgba(91,56,37,.24)!important}',
    '.sths-shared-qr-panel[hidden]{display:none!important}',
    '.sths-shared-qr-panel p{margin:0 0 10px!important;font-size:14px!important;line-height:1.45!important}',
    '.sths-shared-qr-panel p:last-child{margin:10px 0 0!important;color:#6f5a49!important;font-size:12.5px!important}',
    '.sths-shared-qr-panel img{display:block!important;width:min(220px,100%)!important;height:auto!important;margin:0 auto!important;border-radius:12px!important}',
    '.sths-shared-live{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;white-space:nowrap!important}',
    'body:has(>#world)>header{top:calc(var(--sths-shared-topbar-height) + 18px)!important}',
    'body:has(>#world)>#connection{top:calc(var(--sths-shared-topbar-height) + 85px)!important}',
    'body:has(>#world)>.seat-guide{top:calc(var(--sths-shared-topbar-height) + 96px)!important}',
    'body:has(>#world)>.cafe-game{top:calc(var(--sths-shared-topbar-height) + 120px)!important}',
    'body:has(>#world)>.panel{top:calc(var(--sths-shared-topbar-height) + 16px)!important}',
    'body:has(>#world)>.overlay{align-items:start!important;padding-top:calc(var(--sths-shared-topbar-height) + 16px)!important}',
    'body:has(>#world)>.overlay .card{margin:auto!important;max-height:calc(100dvh - var(--sths-shared-topbar-height) - 40px)!important}',
    '@media (max-width:560px){.sths-shared-inner{min-height:52px!important;padding:7px 10px!important;gap:8px!important}.sths-shared-brand{gap:7px!important}.sths-shared-brand img{width:36px!important;height:36px!important}.sths-shared-brand strong{font-size:14px!important}.sths-shared-brand small{display:none!important}.sths-shared-actions{gap:5px!important}.sths-shared-button{min-height:36px!important;padding:8px 9px!important;font-size:12px!important}}',
    '@media (max-width:400px){.sths-shared-brand strong{display:none!important}.sths-shared-actions{gap:4px!important}.sths-shared-button{gap:4px!important;padding-right:7px!important;padding-left:7px!important;font-size:11.5px!important}}'
  ].join('\n');
  document.head.appendChild(style);

  var header = document.createElement('header');
  header.className = 'sths-shared-topbar';
  header.innerHTML =
    '<div class="sths-shared-inner">' +
      '<a class="sths-shared-brand" href="' + hubUrl.href + '" aria-label="서울관광고 학생용 웹앱 홈">' +
        '<img src="' + new URL('school-emblem.jpg', assetsUrl).href + '" width="669" height="669" alt="">' +
        '<span class="sths-shared-brand-text"><strong>서울관광고등학교</strong><small>SEOUL TOURISM HIGHSCHOOL</small></span>' +
      '</a>' +
      '<nav class="sths-shared-actions" aria-label="빠른 메뉴">' +
        '<button class="sths-shared-button sths-shared-bgm" type="button" aria-pressed="false" aria-label="배경음악 켜기" title="BGM “Easy Lemon” Kevin MacLeod (incompetech.com)"><span aria-hidden="true">🎵</span> BGM 켜기</button>' +
        '<button class="sths-shared-button sths-shared-qr-button" type="button" aria-expanded="false" aria-controls="sths-shared-qr-panel">QR 열기</button>' +
        '<button class="sths-shared-button sths-shared-share" type="button">↗ 공유하기</button>' +
        '<div class="sths-shared-qr-panel" id="sths-shared-qr-panel" hidden>' +
          '<p><strong>학생용 웹앱 접속 QR</strong></p>' +
          '<img src="' + new URL('student-apps-qr.png', assetsUrl).href + '" width="347" height="438" alt="서울관광고 학생용 웹앱 접속 QR코드" loading="lazy">' +
          '<p>휴대폰 카메라로 QR코드를 비춰 주세요.</p>' +
        '</div>' +
        '<span class="sths-shared-live" aria-live="polite"></span>' +
      '</nav>' +
    '</div>';

  var audio = document.createElement('audio');
  audio.className = 'sths-shared-audio';
  audio.src = new URL('bgm-easy-lemon.mp3', assetsUrl).href;
  audio.loop = true;
  audio.preload = 'none';
  audio.volume = 0.35;
  audio.title = 'BGM “Easy Lemon” Kevin MacLeod (incompetech.com)';

  document.body.insertBefore(header, document.body.firstChild);
  document.body.appendChild(audio);
  attachTimeSync(audio);

  var bgmButton = header.querySelector('.sths-shared-bgm');
  var qrButton = header.querySelector('.sths-shared-qr-button');
  var qrPanel = header.querySelector('.sths-shared-qr-panel');
  var shareButton = header.querySelector('.sths-shared-share');
  var liveRegion = header.querySelector('.sths-shared-live');

  var originalBodyPaddingTop = null;
  var stage = document.getElementById('stage');
  var isFullscreenStage = Boolean(stage);
  var isFullscreenWorld = Boolean(document.getElementById('world'));

  function updateLayoutOffset() {
    var height = Math.ceil(header.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--sths-shared-topbar-height', height + 'px');

    if (isFullscreenStage) {
      document.documentElement.style.setProperty('overflow', 'hidden', 'important');
      document.body.style.setProperty('overflow', 'hidden', 'important');
      var scale = Math.min(
        window.innerWidth / 1920,
        Math.max(0, window.innerHeight - height) / 1080
      );
      stage.style.top = 'calc(50% + ' + (height / 2) + 'px)';
      stage.style.transform = 'translate(-50%,-50%) scale(' + scale + ')';
      return;
    }

    if (isFullscreenWorld) return;

    if (originalBodyPaddingTop === null) {
      originalBodyPaddingTop = parseFloat(window.getComputedStyle(document.body).paddingTop) || 0;
    }
    document.body.style.setProperty(
      'padding-top',
      (originalBodyPaddingTop + height) + 'px',
      'important'
    );
  }

  updateLayoutOffset();
  window.addEventListener('resize', updateLayoutOffset);
  window.addEventListener('orientationchange', updateLayoutOffset);
  window.addEventListener('load', updateLayoutOffset);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateLayoutOffset);
  }

  var bgmEnabled = storageGet(enabledKey) === '1';
  var bgmPendingResume = bgmEnabled;
  var seekBeforePlay = false;

  function renderBgmButton() {
    bgmButton.setAttribute('aria-pressed', bgmEnabled ? 'true' : 'false');
    bgmButton.setAttribute('aria-label', bgmEnabled ? '배경음악 끄기' : '배경음악 켜기');
    bgmButton.innerHTML = bgmEnabled
      ? '<span aria-hidden="true">🔇</span> BGM 끄기'
      : '<span aria-hidden="true">🎵</span> BGM 켜기';
  }

  function setBgmEnabled(enabled, save) {
    bgmEnabled = enabled;
    bgmPendingResume = false;
    if (!enabled) {
      saveAudioTime(audio);
      audio.pause();
    }
    if (save) storageSet(enabledKey, enabled ? '1' : '0');
    renderBgmButton();
  }

  function playBgm() {
    audio.volume = 0.35;

    if (audio.readyState < 1 && savedTime() > 0) {
      seekBeforePlay = true;
      audio.preload = 'metadata';
      try { audio.load(); } catch (error) { seekBeforePlay = false; }
      return;
    }

    var result;
    try {
      result = audio.play();
    } catch (error) {
      setBgmEnabled(false, true);
      return;
    }
    if (result && typeof result.catch === 'function') {
      result.catch(function () {
        if (bgmEnabled) setBgmEnabled(false, true);
      });
    }
  }

  audio.addEventListener('loadedmetadata', function () {
    if (!seekBeforePlay) return;
    seekBeforePlay = false;
    if (bgmEnabled) playBgm();
  });

  audio.addEventListener('error', function () {
    if (bgmEnabled) setBgmEnabled(false, true);
  });

  bgmButton.addEventListener('click', function () {
    if (bgmEnabled) {
      setBgmEnabled(false, true);
    } else {
      setBgmEnabled(true, true);
      playBgm();
    }
  });

  function resumeOnFirstInteraction(event) {
    if (!bgmPendingResume) return;
    if (event.target === bgmButton || bgmButton.contains(event.target)) return;
    bgmPendingResume = false;
    if (bgmEnabled) playBgm();
  }

  document.addEventListener('pointerdown', resumeOnFirstInteraction, { capture: true });
  document.addEventListener('touchstart', resumeOnFirstInteraction, { capture: true, passive: true });
  document.addEventListener('keydown', resumeOnFirstInteraction, { capture: true });

  renderBgmButton();

  function setQrOpen(open) {
    qrPanel.hidden = !open;
    qrButton.setAttribute('aria-expanded', open ? 'true' : 'false');
    qrButton.textContent = open ? 'QR 닫기' : 'QR 열기';
  }

  qrButton.addEventListener('click', function () {
    setQrOpen(qrPanel.hidden);
  });

  document.addEventListener('pointerdown', function (event) {
    if (!qrPanel.hidden && !header.contains(event.target)) setQrOpen(false);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !qrPanel.hidden) {
      setQrOpen(false);
      qrButton.focus();
    }
  });

  shareButton.addEventListener('click', async function () {
    var shareData = {
      title: document.title || '서울관광고 학생용 웹앱',
      text: '서울관광고 학생용 웹앱을 함께 이용해요.',
      url: window.location.href
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
      throw new Error('Web Share API unavailable');
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(shareData.url);
        liveRegion.textContent = '링크가 복사됐어요.';
        var originalText = shareButton.textContent;
        shareButton.textContent = '링크 복사됨';
        window.setTimeout(function () { shareButton.textContent = originalText; }, 1800);
      } catch (clipboardError) {
        liveRegion.textContent = '링크 복사에 실패했어요.';
      }
    }
  });
})();
