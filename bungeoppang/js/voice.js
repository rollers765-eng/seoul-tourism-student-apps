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
  // 손님 13종(game.js CUSTOMER_NAMES 순서): 높낮이·빠르기만 조금씩 다르게
  var PERSON = [
    { pitch: 1.2, rate: 0.98 },  // 여학생
    { pitch: 1.1, rate: 0.95 },  // 목도리 여성
    { pitch: 1.05, rate: 1 },    // 남학생
    { pitch: 0.95, rate: 0.98 }, // 직장인
    { pitch: 0.8, rate: 0.84 },  // 어르신
    { pitch: 1.12, rate: 1 },    // 고등학생
    { pitch: 1.4, rate: 1 },     // 아이
    { pitch: 1.05, rate: 0.94 }, // 아주머니
    { pitch: 0.95, rate: 1 },    // 회사원
    { pitch: 1.08, rate: 1 },    // 대학생
    { pitch: 0.75, rate: 0.8 },  // 할아버지
    { pitch: 0.85, rate: 0.82 }, // 할머니
    { pitch: 0.85, rate: 0.95 }  // 아저씨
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
    var chosen = null, unlocked = false;

    function koreanVoice() {
      if (chosen) return chosen;
      var list = [];
      try { list = (synth && synth.getVoices && synth.getVoices()) || []; } catch (e) { list = []; }
      var ko = list.filter(function (v) { return v && /^ko(\b|-|_)/i.test(String(v.lang || '')); });
      if (!ko.length) return null;
      // 자연스러운 목소리 우선(안드로이드 Google, 아이폰 Yuna 등), 없으면 첫 한국어 목소리
      chosen = ko.filter(function (v) { return /google|yuna|sora|heami|sunhi|natural|premium|enhanced/i.test(String(v.name || '')); })[0] || ko[0];
      return chosen;
    }
    if (synth && synth.addEventListener) {
      try { synth.addEventListener('voiceschanged', function () { chosen = null; }); } catch (e) {}
    }

    function utter(text, style) {
      var u = new Utterance(text);
      var v = koreanVoice();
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
        if (!enabled() || !synth || !Utterance || !c.flavorName) return false;
        if (!koreanVoice()) return false; // 영어 목소리로 한국어를 읽게 두지 않음
        if (synth.pending) return false;  // 앞 손님 말이 밀려 있으면 이번에는 말풍선만
        var vip = c.vip != null;
        var style = vip ? OWNER : (PERSON[Number(c.person)] || OWNER);
        if (!synth.speaking) utter(GREETING, OWNER);
        var line = vip ? (String(c.flavorName) + ' 붕어빵 ' + countWord(c.count) + ' 부탁드려요.') : orderLine(c.flavorName, c.count, c.person);
        utter(line, style);
        return true;
      },
      stop: function () { try { if (synth && synth.cancel) synth.cancel(); } catch (e) {} },
      // 아이폰은 첫 음성을 손가락 터치 안에서 시작해야 해서, 첫 터치 때 소리 없는 말로 길을 열어 둔다
      unlock: function () {
        if (unlocked || !synth || !Utterance) return;
        unlocked = true;
        try { var u = new Utterance(' '); u.volume = 0; u.lang = 'ko-KR'; synth.speak(u); } catch (e) {}
      }
    };
  }

  var api = { create: create, GREETING: GREETING, countWord: countWord };
  root.BungeoVoice = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
