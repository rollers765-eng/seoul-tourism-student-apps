// 퀘스트를 짧게 적기 위한 도우미
(function (root) {
  'use strict';
  const won = (n) => n.toLocaleString('ko-KR');
  const O = (q, answer, hint, why) => ({ q, answer, hint, why });
  const P = (q, answer, others, hint, why) => ({ q, answer, options: [answer].concat(others), hint, why });
  const H = (hint, why) => ({ hint, why });
  const A = (q, answer, others, hint, why) => ({ q, answer, options: [answer].concat(others).sort((a, b) => a - b), hint, why });
  const card = (label, value, bucket, why) => ({ label, value, bucket, why });
  const J = (debit, credit) => ({ debit, credit });
  // 두 판을 가진 퀘스트
  const quest = (type) => (id, icon, title, tip, first, second) => ({ id, type, icon, title, tip, versions: [first, second] });

  const api = { won, O, P, H, A, card, J, journal: quest('journal'), sort: quest('sort'), oxs: quest('oxs') };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaMake = api;
})(this);
