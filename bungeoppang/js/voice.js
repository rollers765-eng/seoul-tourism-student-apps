/* voice.js — 서광 붕어빵 타이쿤 손님 음성 (2026-12-24, 클로드 듀엣)
 *
 *  손님이 오면 가게 주인이 "사랑합니다. 무엇을 드릴까요?" 하고 맞이하고, 손님이 주문을 말한다.
 *  기기(브라우저)에 들어 있는 한국어 음성 합성(Web Speech API)을 쓴다. 음성 파일을 내려받지 않는다.
 *   - 한국어 목소리가 없는 기기, 음성 기능이 없는 브라우저, 효과음·손님 목소리를 끈 경우에는 조용히 넘어간다.
 *   - 손님이 몰려 앞 말이 아직 밀려 있으면 이번 손님은 말없이 말풍선만 보인다(말이 쌓이지 않게).
 *   - 특별 손님(실제 선생님을 본뜬 인물)은 그분 목소리를 흉내 내지 않고 가게 기본 목소리 그대로 말한다.
 */
(function (root) {
  'use strict';

  var GREETING = '사랑합니다. 무엇을 드릴까요?';
  var COUNT_WORDS = ['', '한 개', '두 개', '세 개', '네 개', '다섯 개', '여섯 개', '일곱 개', '여덟 개', '아홉 개', '열 개'];
  var OWNER = { rate: 0.9, pitch: 1 };
  // 손님 13종(game.js CUSTOMER_NAMES 순서). 2026-12-25 선생님 말씀(기계음 같다): 높낮이를 크게 비틀면 로봇처럼 들려서
  // 0.88~1.22 안에서만 조금씩 바꾸고, 기기에 한국어 목소리가 여럿이면 손님마다 다른 목소리를 쓴다.
  var PERSON = [
    { pitch: 1.12, rate: 1 },    // 여학생
    { pitch: 1.06, rate: 0.96 }, // 목도리 여성
    { pitch: 1.02, rate: 1.02 }, // 남학생
    { pitch: 0.96, rate: 0.98 }, // 직장인
    { pitch: 0.9, rate: 0.9 },   // 어르신
    { pitch: 1.08, rate: 1.03 }, // 고등학생
    { pitch: 1.22, rate: 1.02 }, // 아이
    { pitch: 1.04, rate: 0.95 }, // 아주머니
    { pitch: 0.97, rate: 1.03 }, // 회사원
    { pitch: 1.05, rate: 1.04 }, // 대학생
    { pitch: 0.88, rate: 0.88 }, // 할아버지
    { pitch: 0.94, rate: 0.89 }, // 할머니
    { pitch: 0.92, rate: 0.96 }  // 아저씨
  ];
  var TEMPLATES = [
    function (f, n) { return f + ' 붕어빵 ' + n + ' 주세요.'; },
    function (f, n) { return f + ' ' + n + ' 주세요.'; },
    function (f, n) { return f + ' 붕어빵 ' + n + '요!'; }
  ];

  function countWord(n) {
    var k = Math.max(1, Math.round(Number(n) || 1));
    return COUNT_WORDS[k] || (k + '개');
  }

  function create(opts) {
    opts = opts || {};
    var enabled = opts.enabled || function () { return true; };
    var synth = opts.speech || root.speechSynthesis || null;
    var Utterance = opts.Utterance || root.SpeechSynthesisUtterance || null;
    var pool = null, unlocked = false;
    // 2026-12-26 선생님 답 "둘다 올려": 미리 만든 음성 파일(Supertonic 3 기본 목소리, assets/voice/)을 먼저 쓰고,
    // 파일을 못 받거나 Audio가 없는 기기에서는 아래 기기 음성 합성으로 같은 말을 한다.
    var clipBase = opts.clipBase || '';
    var AudioCtor = opts.Audio || root.Audio || null;
    var clipEl = null, clipBusy = false, onEnded = null, onFail = null;
    function ensureEl() {
      if (!clipEl) {
        clipEl = new AudioCtor();
        clipEl.addEventListener('ended', function () { if (onEnded) onEnded(); });
        clipEl.addEventListener('error', function () { if (onFail) onFail(); });
      }
      return clipEl;
    }
    function clipFor(c) {
      var f = Math.round(Number(c.flavor) || 0), n = Math.round(Number(c.count) || 0);
      if (f < 1 || f > 4) return '';
      if (c.vip != null) return n === 5 ? clipBase + 'vip' + Math.round(Number(c.vip)) + '-' + f + '.mp3' : '';
      var p = Math.round(Number(c.person));
      if (!(p >= 0 && p <= 12) || n < 1 || n > 4) return '';
      return clipBase + 'v' + p + '-' + f + '-' + n + '.mp3';
    }
    function playClips(list, fallback) {
      var el = ensureEl();
      var queue = list.slice(), failed = false;
      function fail() { if (failed || !clipBusy) return; failed = true; clipBusy = false; fallback(); }
      function next() {
        if (!clipBusy) return;
        var src = queue.shift();
        if (!src) { clipBusy = false; return; }
        el.muted = false; el.src = src;
        try { var pr = el.play(); if (pr && pr.catch) pr.catch(fail); } catch (e) { fail(); }
      }
      onEnded = next; onFail = fail;
      clipBusy = true; next();
    }

    // 자연스러움 점수: 신경망 음성(Natural·Online·Neural·Enhanced·Premium) 2, 기기 기본 고급 음성(Google·Yuna 등) 1
    function score(v) {
      var n = String(v.name || '');
      return /natural|neural|online|enhanced|premium/i.test(n) ? 2 : /google|yuna|sora|heami|sunhi|injoon|minsu|jian/i.test(n) ? 1 : 0;
    }
    // 가장 자연스러운 단계의 한국어 목소리들(첫째가 가게 주인 목소리)
    function voicePool() {
      if (pool) return pool;
      var list = [];
      try { list = (synth && synth.getVoices && synth.getVoices()) || []; } catch (e) { list = []; }
      var ko = list.filter(function (v) { return v && /^ko(\b|-|_)/i.test(String(v.lang || '')); });
      if (!ko.length) return null;
      var best = Math.max.apply(null, ko.map(score));
      pool = ko.filter(function (v) { return score(v) === best; });
      return pool;
    }
    function koreanVoice(person) {
      var p = voicePool();
      if (!p) return null;
      if (person == null) return p[0];
      return p[Math.abs(Math.round(Number(person) || 0)) % p.length];
    }
    if (synth && synth.addEventListener) {
      try { synth.addEventListener('voiceschanged', function () { pool = null; }); } catch (e) {}
    }

    function utter(text, style, person) {
      var u = new Utterance(text);
      var v = koreanVoice(person);
      u.lang = (v && v.lang) || 'ko-KR';
      if (v) u.voice = v;
      u.rate = style.rate; u.pitch = style.pitch; u.volume = 0.9;
      synth.speak(u);
      return u;
    }

    function orderLine(flavorName, count, variant) {
      var t = TEMPLATES[Math.abs(Math.round(Number(variant) || 0)) % TEMPLATES.length];
      return t(String(flavorName || ''), countWord(count));
    }

    return {
      orderLine: orderLine,
      arrive: function (c) {
        c = c || {};
        if (!enabled() || !c.flavorName) return false;
        var vip = c.vip != null;
        var style = vip ? OWNER : (PERSON[Number(c.person)] || OWNER);
        var line = vip ? (String(c.flavorName) + ' 붕어빵 ' + countWord(c.count) + ' 부탁드려요.') : orderLine(c.flavorName, c.count, c.person);
        function speakNow(withGreeting) {
          if (!synth || !Utterance || !koreanVoice()) return false;
          if (withGreeting) utter(GREETING, OWNER);
          utter(line, style, vip ? null : c.person);
          return true;
        }
        var clip = clipBase && AudioCtor ? clipFor(c) : '';
        if (clip) {
          if (clipBusy || (synth && synth.speaking)) return false; // 앞 손님 말이 아직이면 이번 손님은 말풍선만
          playClips([clipBase + 'greet.mp3', clip], function () { speakNow(true); });
          return true;
        }
        if (clipBusy) return false;
        if (!synth || !Utterance || !koreanVoice()) return false;
        if (synth.pending) return false;
        return speakNow(!synth.speaking);
      },
      stop: function () {
        clipBusy = false;
        try { if (clipEl) clipEl.pause(); } catch (e) {}
        try { if (synth && synth.cancel) synth.cancel(); } catch (e) {}
      },
      // 아이폰은 첫 음성을 손가락 터치 안에서 시작해야 해서, 첫 터치 때 소리 없는 말로 길을 열어 둔다
      unlock: function () {
        if (unlocked) return;
        unlocked = true;
        // 아이폰은 소리 파일도 첫 터치 안에서 한 번 재생해 두어야 나중에 나온다(소리 없이 인사 파일을 잠깐 틀었다 멈춤)
        if (clipBase && AudioCtor && !clipBusy) {
          try {
            var el = ensureEl(); el.muted = true; el.src = clipBase + 'greet.mp3';
            var stopIt = function () { if (clipBusy) return; try { el.pause(); el.muted = false; } catch (e) {} };
            var pr = el.play();
            if (pr && pr.then) pr.then(stopIt, function () { el.muted = false; }); else stopIt();
          } catch (e) {}
        }
        if (!synth || !Utterance) return;
        try { var u = new Utterance(' '); u.volume = 0; u.lang = 'ko-KR'; synth.speak(u); } catch (e) {}
      }
    };
  }

  var api = { create: create, GREETING: GREETING, countWord: countWord };
  root.BungeoVoice = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
