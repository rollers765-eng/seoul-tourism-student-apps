// 첫 화면 규칙: 별명(한 번 정하면 초기화 전까지 고정), 금지어, 남은 날짜, 다음 퀘스트
(function (root) {
  'use strict';
  const KEY = 'moaName.v1';

  // 별명에 들어 있으면 거절한다. supabase/moa_champ_words.sql의 목록과 같아야 한다.
  const BANNED = [
    '시발', '씨발', '씨빨', '시빨', '씨바', '씨팔', '시팔', '씹', '좆', '존나', '졸라', '개새', '새끼', '병신', '븅신', '빙신', '지랄', '썅', '쌍놈', '쌍년',
    '니애미', '느금', '니미', '애미', '애비', '엠창', '창녀', '창년', '걸레', '보지', '자지', '섹스', '야동', '변태', '강간', '자살', '살인', '죽어', '닥쳐',
    '미친놈', '미친년', '또라이', '찐따', '장애인', '일베', '한남', '김치녀', '관리자', '운영자', '선생',
    'fuck', 'shit', 'bitch', 'sex', 'porn', 'dick', 'cock', 'pussy', 'nigg', 'sibal', 'ssibal', 'tlqkf', 'qudtls', 'admin',
  ];

  // 숫자를 끼워 넣어 피하는 것까지 본다.
  const banned = (name) => {
    const plain = name.toLowerCase();
    const bare = plain.replace(/[0-9]/g, '');
    return BANNED.some((word) => plain.includes(word) || bare.includes(word));
  };

  function checkName(input) {
    const name = String(input || '').trim();
    if (!/^[가-힣A-Za-z0-9]{2,10}$/.test(name)) return { name: null, error: '한글, 영문, 숫자로 2~10자를 써 줘. 띄어쓰기와 기호는 안 돼.' };
    if (banned(name)) return { name: null, error: '쓸 수 없는 말이 들어 있어. 다른 별명을 지어 줘.' };
    return { name, error: '' };
  }

  function loadName(storage) {
    try {
      return checkName(storage.getItem(KEY)).name;
    } catch (e) {
      return null;
    }
  }

  // 이미 정한 별명이 있으면 바꾸지 않고 그대로 돌려준다.
  function setName(storage, input) {
    const old = loadName(storage);
    if (old) return old;
    const name = checkName(input).name;
    if (!name) return null;
    try { storage.setItem(KEY, name); } catch (e) { /* 저장 공간 없음 */ }
    return name;
  }

  function clearName(storage) {
    try { storage.removeItem(KEY); } catch (e) { /* 저장 공간 없음 */ }
  }

  // 확인 창 대신: 첫 번째 누름은 되묻고, 같은 별명으로 한 번 더 누르면 정한다.
  function nameStep() {
    let asked = null;
    return (input) => {
      const { name, error } = checkName(input);
      const done = name && name === asked ? name : null;
      asked = name;
      return { error, ask: done ? null : name, done };
    };
  }

  // 주소 끝에 ?teacher를 붙이면 선생님 시험 모드(눈싸움 바로 열림, 점수 저장 안 함)
  const isTeacher = (search) => /[?&]teacher(=|&|$)/.test(String(search || ''));

  // 기말고사(2026-12-14)까지. 지나면 빈 글자.
  function dday(now) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const left = Math.round((new Date(2026, 11, 14) - today) / 86400000);
    return left > 0 ? 'D-' + left : left === 0 ? 'D-DAY' : '';
  }

  const nextQuest = (quests, state) => quests.find((q) => !state.done[q.id]) || null;

  const api = { BANNED, checkName, loadName, setName, clearName, dday, nextQuest, nameStep, isTeacher };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaHome = api;
})(this);
