// 당좌자산 · 현금과 예금 길. 상호와 금액은 연습용으로 지어낸 것이다.
(function (root) {
  'use strict';
  const M = typeof require === 'function' ? require('./make.js') : root.MoaMake;
  const { O, P, H, A, card } = M;

  const check = (amount, who) => ({
    pics: '🧑 ➜ 🧾 ➜ ☕',
    story: `모아 카페가 외상대금 ${amount.toLocaleString('ko-KR')}원을 ${who} 발행한 당좌수표로 받았어요.`,
    ox: O('모아 카페의 "현금"이 늘어났을까?', true, '누가 발행한 수표인지 살펴봐.', '남이 발행한 수표는 바로 돈으로 바꿀 수 있어서 현금이야.'),
    pick: P('대신 줄어드는 것은?', '외상매출금', ['당좌예금', '외상매입금'], '받을 돈을 받았으면 무엇이 사라질까?', '외상대금을 받았으니 받을 권리인 외상매출금이 줄어.'),
    journal: { debit: [['현금', amount]], credit: [['외상매출금', amount]] },
    place: H('자산이 늘면 왼쪽, 줄면 오른쪽이야.', '현금은 늘어서 차변, 외상매출금은 줄어서 대변이야.'),
    amount: A('분개 금액은?', amount, [amount / 10, amount * 2], '거래에 적힌 금액을 다시 봐.', '분개하면 차변 합계와 대변 합계가 같아야 해.'),
  });

  const shortage = (book, real) => ({
    pics: '📒 ≠ 💰',
    story: `장부의 현금은 ${book.toLocaleString('ko-KR')}원인데, 금고를 세어 보니 ${real.toLocaleString('ko-KR')}원이에요. 까닭은 아직 몰라요.`,
    ox: O('장부의 현금을 줄여야 할까?', true, '장부를 실제 돈에 맞춰야 해.', '실제 돈이 더 적으니 장부의 현금을 줄여.'),
    pick: P('까닭을 모를 때 잠깐 적어 두는 계정은?', '현금과부족', ['잡손실', '미수금'], '이름 안에 "과부족"이 들어가.', '원인을 알 때까지는 현금과부족에 적어.'),
    journal: { debit: [['현금과부족', book - real]], credit: [['현금', book - real]] },
    place: H('줄어드는 현금은 오른쪽이야.', '현금이 줄어 대변, 상대 계정 현금과부족은 차변이야.'),
    amount: A('분개에 적을 금액은?', book - real, [real, book], '모자라는 만큼만 적어.', '장부와 실제의 차이만 적어.'),
  });

  const cause = (amount, account, what) => ({
    pics: '🔎 ➜ 💡',
    story: `현금이 모자라 현금과부족으로 적어 둔 ${amount.toLocaleString('ko-KR')}원은 ${what}을 내고 안 적은 것이었어요.`,
    ox: O('이제 현금과부족을 없애도 될까?', true, '까닭을 알게 되었어.', '원인을 알았으니 맞는 계정으로 옮기고 현금과부족은 없애.'),
    pick: P('어느 계정으로 옮길까?', account, ['현금', '잡이익'], '무엇을 내고 안 적었지?', `${what}은 ${account} 계정에 적어.`),
    journal: { debit: [[account, amount]], credit: [['현금과부족', amount]] },
    place: H('비용이 생기면 왼쪽이야.', `${account}는 차변, 차변에 있던 현금과부족은 대변으로 지워.`),
    amount: A('옮길 금액은?', amount, [amount / 2, amount * 2], '적어 둔 금액 전부의 까닭을 알았어.', '밝혀진 금액만큼 옮겨.'),
  });

  const issue = (amount) => ({
    pics: '☕ ➜ 🧾 ➜ 🏪',
    story: `외상으로 산 원두값 ${amount.toLocaleString('ko-KR')}원을 우리 당좌수표를 써서 갚았어요. 예금은 넉넉해요.`,
    ox: O('이 거래로 가게의 "현금"이 줄었을까?', false, '수표를 쓰면 돈은 어디에서 빠질까?', '우리가 발행한 수표는 당좌예금에서 빠져나가.'),
    pick: P('갚아서 없어지는 것은?', '외상매입금', ['외상매출금', '받을어음'], '외상으로 "산" 값이야.', '외상으로 산 값을 갚으면 외상매입금이 줄어.'),
    journal: { debit: [['외상매입금', amount]], credit: [['당좌예금', amount]] },
    place: H('부채가 줄면 왼쪽, 자산이 줄면 오른쪽이야.', '외상매입금(부채)은 차변, 당좌예금(자산)은 대변이야.'),
    amount: A('분개 금액은?', amount, [amount - 10000, amount + 10000], '거래에 적힌 금액이야.', '갚은 금액을 그대로 적어.'),
  });

  const overdraft = (balance, pay) => ({
    pics: '🏦 💧 ➜ 🧾',
    story: `당좌예금에 ${balance.toLocaleString('ko-KR')}원이 있는데, 외상매입금 ${pay.toLocaleString('ko-KR')}원을 수표로 갚았어요. 은행과 당좌차월 약속이 있어요.`,
    ox: O('당좌예금 잔액보다 큰 금액의 수표를 발행할 수 있을까?', true, '은행과 한 약속을 떠올려 봐.', '당좌차월 약속이 있으면 한도 안에서 더 쓸 수 있어.'),
    pick: P('모자라서 은행에서 빌린 셈인 계정은?', '당좌차월', ['현금과부족', '미지급금'], '"당좌"로 시작해.', '예금을 넘겨 쓴 금액이 당좌차월이야.'),
    journal: { debit: [['외상매입금', pay]], credit: [['당좌예금', balance], ['당좌차월', pay - balance]] },
    place: H('갚아서 줄어드는 부채는 왼쪽, 줄어든 예금과 새로 빌린 금액은 오른쪽이야.', '외상매입금은 차변, 당좌예금과 당좌차월은 대변이야.'),
    amount: A('당좌차월은 얼마일까?', pay - balance, [balance, pay], '낸 돈에서 있던 예금을 빼.', `${pay.toLocaleString('ko-KR')} − ${balance.toLocaleString('ko-KR')}원이야.`),
  });

  const sortCash = (cards, total) => ({
    pics: '🧺 💵 🧾',
    story: '모아가 금고와 통장을 정리해요. "현금 및 현금성 자산"만 바구니에 담아 주세요.',
    ox: O('지폐나 동전이 아니어도 "현금 및 현금성 자산"이 될 수 있을까?', true, '바로 돈으로 바꿀 수 있는 것들을 생각해 봐.', '남이 발행한 수표나 보통예금도 현금 및 현금성 자산이야.'),
    cards,
    buckets: ['🧺 현금 맞아요', '✋ 아니에요'],
    signs: [1, 0],
    amount: A('"현금 맞아요" 바구니의 금액을 모두 더하면?', total, [total - cards[0].value, total + cards[cards.length - 1].value], '"맞아요" 바구니의 금액만 더해.', '담은 카드의 금액만 더해.'),
  });

  const quests = [
    { tip: '남이 발행한 수표를 받으면 현금이에요.', id: 'cash-check', type: 'journal', icon: '🧾', title: '수표를 받았어요', versions: [check(130000, '눈꽃상점이'), check(70000, '별빛상사가')] },
    { tip: '까닭을 모르는 현금 차이는 현금과부족에 적어요.', id: 'cash-short', type: 'journal', icon: '📒', title: '돈이 모자라요', versions: [shortage(80000, 74000), shortage(55000, 46000)] },
    { tip: '까닭을 알면 맞는 계정으로 옮기고 현금과부족을 없애요.', id: 'cash-cause', type: 'journal', icon: '🔎', title: '까닭을 찾았어요', versions: [cause(18000, '수도광열비', '전기요금'), cause(24000, '여비교통비', '버스요금')] },
    { tip: '우리가 수표를 발행하면 당좌예금이 줄어요.', id: 'check-issue', type: 'journal', icon: '✍️', title: '수표를 썼어요', versions: [issue(110000), issue(150000)] },
    { tip: '예금을 넘겨 쓴 금액은 당좌차월이에요.', id: 'overdraft', type: 'journal', icon: '💧', title: '예금보다 많이 썼어요', versions: [overdraft(50000, 80000), overdraft(40000, 100000)] },
    { tip: '지폐·동전, 남이 발행한 수표, 요구불예금, 만기 3개월 이내 예금이 현금 및 현금성 자산이에요.', id: 'cash-basket', type: 'sort', icon: '🧺', title: '진짜 현금 고르기', versions: [
      sortCash([
        card('지폐와 동전', 60000, 0, '지폐와 동전은 현금이야.'),
        card('받아 둔 약속어음', 90000, 1, '약속어음은 받을어음이야.'),
        card('보통예금', 210000, 0, '언제든 찾을 수 있어.'),
        card('가입할 때 만기가 1년인 적금', 300000, 1, '만기가 3개월보다 길어.'),
        card('남이 발행한 수표', 40000, 0, '바로 돈으로 바꿀 수 있어.'),
        card('우표', 5000, 1, '우표는 통화대용증권이 아니야.'),
      ], 310000),
      sortCash([
        card('은행 발행 자기앞수표', 100000, 0, '현금처럼 써.'),
        card('수입인지', 10000, 1, '세금을 내는 데 쓰는 증표야.'),
        card('당좌예금', 170000, 0, '요구불예금이야.'),
        card('받아 둔 약속어음', 80000, 1, '약속어음은 받을어음이야.'),
        card('가입할 때 만기가 2개월인 정기예금', 120000, 0, '만기가 3개월 이내야.'),
        card('빌려준 돈', 50000, 1, '대여금이야.'),
      ], 390000),
    ] },
  ];

  if (typeof module !== 'undefined' && module.exports) module.exports = quests;
  else root.MoaQuests = quests;
})(this);
