(function () {
  'use strict';
  // Canonical list mirrored in docs/blast-v12/nickname-guard.sql.
  const BLOCKED = '시발 씨발 씨팔 시팔 십팔 좆 좇 존나 졸라 좆같 지랄 지랄맞 병신 븅신 빙신 ㅄ 개새끼 개색끼 개쉐 새끼 쌍놈 썅 염병 닥쳐 꺼져 죽어 뒤져 뒤질 개같 개소리 미친 미쳤 돌아이 정신병 바보 멍청 멍충 등신 머저리 찌질 한심 쓰레기 인간쓰레기 벙어리 장애인 뚱땡 돼지 못난 찐따 왕따 ㅅㅂ ㅆㅂ ㅂㅅ ㅈㄹ ㄱㅅㄲ ㅅㄲ ㅁㅊㄴ ㅈㄴ sibal sipal ssibal shipal jot jonna jiral byungsin babo gaesekki gasekki michin ddong jjintta'.split(' ');
  const modern = 'ᄀᄁᄂᄃᄄᄅᄆᄇᄈᄉᄊᄋᄌᄍᄎᄏᄐᄑᄒᆨᆩᆫᆯᆷᆸᆺᆻᆼᆽᆾᆿᇀᇁᇂ';
  const compatibility = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㄱㄲㄴㄹㅁㅂㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
  const collapse = key => key.replace(/(.)\1+/gu, '$1').replace(/시이+발/g, '시발');
  const blockedKeys = new Set(BLOCKED.flatMap(word => [word, collapse(word)]));

  function normalizeKey(name) {
    return Array.from(name.normalize('NFC').toLowerCase(), char => {
      const index = modern.indexOf(char);
      return index < 0 ? char : compatibility[index];
    }).join('').replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-z]/g, '');
  }

  function isBlocked(name) {
    const key = normalizeKey(name);
    const folded = collapse(key);
    for (const word of blockedKeys) {
      if (key.includes(word) || folded.includes(word)) return true;
    }
    return false;
  }

  function clean(name) {
    return String(name ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  }

  function valid(name) {
    return typeof name === 'string' && /^[가-힣A-Za-z0-9 ]{2,10}$/.test(name) &&
      name === clean(name) && !isBlocked(name);
  }

  window.BlastNickname = Object.freeze({ clean, valid, isBlocked });
})();
