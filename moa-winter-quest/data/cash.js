// 당좌자산 · 현금과 예금 길. 상호와 금액은 연습용으로 지어낸 것이다.
(function (root) {
  'use strict';
  const M = typeof require === 'function' ? require('./make.js') : root.MoaMake;
  const { won, O, P, H, A, card } = M;

  // 05. 남이 발행한 수표를 받으면 현금이야.
  const check = (amount, before, who, other, ox) => ({
    pics: '🧾 ➜ 💵',
    story: `모아 카페가 상품 외상매출금 ${won(amount)}원을 ${who} 받았어요. 받기 전 외상매출금은 ${won(before)}원이었어요.`,
    ox,
    pick: P('회수하면서 줄어드는 계정은?', '외상매출금', other, '상품을 외상으로 팔고 받을 돈이었어.', '외상대금을 받았으니 받을 권리인 외상매출금이 줄어.'),
    journal: { debit: [['현금', amount]], credit: [['외상매출금', amount]] },
    place: H('늘어나는 자산과 줄어드는 자산의 방향을 생각해.', '현금은 늘어 차변, 외상매출금은 줄어 대변이야.'),
    amount: A('현금으로 적을 금액은?', amount, [before, before - amount], '이번에 받은 수표의 액면을 봐.', '이번 거래로 받은 금액만 적어.'),
  });

  // 06. 장부보다 실제 현금이 모자라. 까닭은 아직 몰라.
  const shortage = (book, real) => ({
    pics: '📒 ≠ 💰',
    story: `장부의 현금은 ${won(book)}원인데, 금고를 세어 보니 ${won(real)}원이에요. 모자란 까닭은 아직 몰라요.`,
    ox: O('실제 현금에 맞게 장부를 정리해야 할까?', true, '어느 쪽 돈이 더 적은지 봐.', '실제 돈이 더 적으니 장부의 현금을 줄여.'),
    pick: P('까닭을 모를 때 잠깐 적어 두는 계정은?', '현금과부족', ['잡손실', '미수금'], '이름 안에 "과부족"이 들어가.', '원인을 알 때까지는 현금과부족에 적어.'),
    journal: { debit: [['현금과부족', book - real]], credit: [['현금', book - real]] },
    place: H('모자란 금액과 줄어드는 현금의 방향을 생각해.', '줄어든 현금은 대변, 상대 계정인 현금과부족은 차변이야.'),
    amount: A('부족한 금액은?', book - real, [real, book], '장부와 실제의 차이만 계산해.', `${won(book)}원 − ${won(real)}원 = ${won(book - real)}원이야.`),
  });

  // 06-B. 장부보다 실제 현금이 넘쳐. 이번엔 반대 방향이야.
  const surplus = (book, real) => ({
    pics: '💰 ≠ 📒',
    story: `장부의 현금은 ${won(book)}원인데, 금고를 세어 보니 ${won(real)}원이에요. 넘는 까닭은 아직 몰라요.`,
    ox: O('실제 현금이 더 많으니 장부의 현금을 늘려야 할까?', true, '어느 쪽 돈이 더 많은지 봐.', '실제 돈이 더 있으니 장부의 현금을 늘려.'),
    pick: P('원인을 모르는 현금 차이에 쓰는 계정은?', '현금과부족', ['잡이익', '외상매출금'], '까닭은 나중에 확인해.', '원인을 모르는 동안에는 현금과부족으로 처리해.'),
    journal: { debit: [['현금', real - book]], credit: [['현금과부족', real - book]] },
    place: H('늘어난 현금과 현금과부족의 방향을 생각해.', '현금은 차변, 현금과부족은 대변이야.'),
    amount: A('넘는 금액은?', real - book, [real, book], '실제 − 장부로 계산해.', `${won(real)}원 − ${won(book)}원 = ${won(real - book)}원이야.`),
  });

  // 07. 모자란 현금의 까닭이 비용 지출 누락으로 밝혀졌어.
  const causeCost = (amount, account, what) => ({
    pics: '🔎 ➜ 💡',
    story: `앞서 현금이 ${won(amount)}원 모자라 현금과부족으로 적어 두었어요. 조사해 보니 ${what} ${won(amount)}원을 현금으로 내고 장부에 적지 않은 것이었어요.`,
    ox: O('까닭이 밝혀졌으니 현금과부족을 없애야 할까?', true, '원인을 모르는 계정을 계속 둘 필요가 있을까?', '까닭에 맞는 계정으로 옮기고 현금과부족은 없애.'),
    pick: P('차변에 적을 비용 계정은?', account, ['현금', '잡손실'], '무엇을 내고 적지 않았지?', `${what}은 ${account} 계정에 적어.`),
    journal: { debit: [[account, amount]], credit: [['현금과부족', amount]] },
    place: H('현금 지출을 한 번 더 적으면 안 돼.', `${account}는 차변, 차변에 있던 현금과부족은 대변으로 지워.`),
    amount: A('옮길 금액은?', amount, [amount / 10, amount * 2], '밝혀진 부족액 전부야.', `현금과부족 ${won(amount)}원을 그대로 옮겨.`),
  });

  // 07-B. 넘친 현금의 까닭이 매출 누락으로 밝혀졌어. (3분법)
  const causeSale = (amount) => ({
    pics: '🔎 ➜ 🧾',
    story: `앞서 현금이 ${won(amount)}원 넘쳐 현금과부족으로 적어 두었어요. 조사해 보니 현금으로 받은 상품 매출대금 ${won(amount)}원을 장부에 적지 않은 것이었어요. 상품 매매는 3분법으로 처리해요.`,
    ox: O('넘친 까닭이 매출 누락이면 매출을 적어야 할까?', true, '상품을 실제로 팔았는지 봐.', '빠뜨린 매출을 적고 현금과부족을 없애.'),
    pick: P('대변에 새로 적을 계정은?', '매출', ['잡이익', '외상매출금'], '판매용 상품을 팔았어.', '상품 판매대금이니 매출이야.'),
    journal: { debit: [['현금과부족', amount]], credit: [['매출', amount]] },
    place: H('현금은 실사 때 이미 늘려 적었어.', '현금과부족은 차변, 매출은 대변이야.'),
    amount: A('매출로 옮길 금액은?', amount, [amount / 10, amount * 2], '앞서 확인한 넘친 금액이야.', `현금과부족 ${won(amount)}원을 매출로 옮겨.`),
  });

  // 08. 외상 값을 우리 당좌수표로 갚았어.
  const issuePay = (amount, balance) => ({
    pics: '✍️ ➜ 🧾',
    story: `카페가 상품 외상매입금 ${won(amount)}원을 갚으려고 우리 당좌수표를 발행했어요. 당좌예금 잔액은 ${won(balance)}원으로 넉넉해요.`,
    ox: O('우리 당좌수표를 발행하면 당좌예금이 줄어들까?', true, '수표를 발행한 사람이 우리야.', '우리가 발행한 수표는 당좌예금에서 빠져나가.'),
    pick: P('차변에 적을 부채 계정은?', '외상매입금', ['외상매출금', '받을어음'], '외상으로 산 값을 갚았어.', '외상으로 산 값을 갚으면 외상매입금이 줄어.'),
    journal: { debit: [['외상매입금', amount]], credit: [['당좌예금', amount]] },
    place: H('부채 감소와 자산 감소의 방향을 생각해.', '외상매입금(부채)은 차변, 당좌예금(자산)은 대변이야.'),
    amount: A('지급한 금액은?', amount, [balance, balance - amount], '수표의 액면을 봐.', `갚은 ${won(amount)}원을 그대로 적어.`),
  });

  // 08-B. 비용을 우리 당좌수표로 냈어.
  const issueCost = (amount, balance, account, what) => ({
    pics: '✍️ ➜ 💡',
    story: `카페가 이번 달 ${what} ${won(amount)}원을 우리 당좌수표를 발행해 냈어요. 당좌예금 잔액은 ${won(balance)}원으로 넉넉해요.`,
    ox: O('우리 수표로 낸 돈은 현금 계정 대변에 적을까?', false, '우리 계좌에서 빠져나간 돈이야.', '현금이 아니라 당좌예금 계정을 줄여.'),
    pick: P('차변에 적을 비용 계정은?', account, ['미지급금', '당좌예금'], `${what}은 어느 비용에 속할까?`, `${what}은 ${account} 계정에 적어.`),
    journal: { debit: [[account, amount]], credit: [['당좌예금', amount]] },
    place: H('비용 발생과 당좌예금 감소를 구별해.', `${account}는 차변, 당좌예금은 대변이야.`),
    amount: A('당좌예금이 줄어든 금액은?', amount, [balance, balance - amount], '낸 금액 그대로야.', `${won(amount)}원을 수표로 냈어.`),
  });

  // 09. 예금보다 많이 써서 당좌차월이 생겼어.
  const overdraftPay = (balance, pay) => ({
    pics: '🏦 💧 ➜ 🧾',
    story: `당좌예금 잔액은 ${won(balance)}원이에요. 외상매입금 ${won(pay)}원을 우리 당좌수표로 갚았어요. 은행과 당좌차월 약정이 있고 한도는 넉넉해요.`,
    ox: O('예금이 모자란 만큼은 당좌차월로 처리할 수 있을까?', true, '은행과 한 약속을 떠올려 봐.', '잔액을 넘겨 낸 금액은 당좌차월이야.'),
    pick: P('대변에서 모자란 금액을 받아 주는 계정은?', '당좌차월', ['현금과부족', '미지급금'], '"당좌"로 시작해.', '예금을 넘겨 쓴 금액이 당좌차월이야.'),
    journal: { debit: [['외상매입금', pay]], credit: [['당좌예금', balance], ['당좌차월', pay - balance]] },
    place: H('갚아서 줄어든 부채는 차변, 예금과 차월은 대변이야.', '외상매입금은 차변, 당좌예금과 당좌차월은 대변이야.'),
    amount: A('당좌차월은 얼마일까?', pay - balance, [balance, pay], '낸 돈에서 있던 예금을 빼.', `${won(pay)}원 − ${won(balance)}원 = ${won(pay - balance)}원이야.`),
  });

  // 09-B. 비품을 사면서 예금보다 많이 썼어.
  const overdraftBuy = (balance, price) => ({
    pics: '🪑 💧 ➜ 🧾',
    story: `당좌예금 잔액은 ${won(balance)}원이에요. 영업용 비품 ${won(price)}원을 우리 당좌수표로 샀어요. 은행과 당좌차월 약정이 있고 한도는 넉넉해요.`,
    ox: O('수표 액면 전부가 당좌차월이 될까?', false, '이미 있던 예금도 함께 써.', `있던 예금 ${won(balance)}원을 먼저 쓰고 차액 ${won(price - balance)}원만 당좌차월이야.`),
    pick: P('잔액을 넘겨 쓴 부채 계정은?', '당좌차월', ['미수금', '외상매입금'], '모자란 만큼 은행에서 빌린 셈이야.', '예금을 넘겨 쓴 금액은 당좌차월이야.'),
    journal: { debit: [['비품', price]], credit: [['당좌예금', balance], ['당좌차월', price - balance]] },
    place: H('비품 증가는 차변, 예금과 차월은 대변이야.', '비품은 차변, 당좌예금과 당좌차월은 대변이야.'),
    amount: A('당좌차월은 얼마일까?', price - balance, [balance, price], '산 값에서 있던 예금을 빼.', `${won(price)}원 − ${won(balance)}원 = ${won(price - balance)}원이야.`),
  });

  // 10. 현금 및 현금성 자산만 바구니에 담아.
  const sortCash = (story, ox, cards, total, others) => ({
    pics: '🧺 💵 🧾',
    story,
    ox,
    cards,
    buckets: ['🧺 포함', '✋ 제외'],
    signs: [1, 0],
    amount: A('"포함" 바구니의 금액을 모두 더하면?', total, others, '"포함" 바구니의 금액만 더해.', '담은 카드의 금액만 더해.'),
  });

  const quests = [
    { tip: '남이 발행한 수표를 받으면 현금이에요.', id: 'cash-check', type: 'journal', icon: '🧾', title: '수표를 받았어요', versions: [
      check(140000, 200000, '거래처가 발행한 당좌수표로', ['외상매입금', '당좌예금'],
        O('받은 남의 수표도 현금으로 처리할까?', true, '수표를 발행한 사람이 우리인지 살펴봐.', '남이 발행한 수표는 바로 돈으로 바꿀 수 있어서 현금이야.')),
      check(90000, 150000, '은행이 발행한 자기앞수표로', ['받을어음', '매출'],
        O('은행이 발행한 자기앞수표도 현금으로 처리할까?', true, '은행이 발행한 수표도 바로 돈으로 바꿀 수 있어.', '은행 발행 자기앞수표는 현금으로 처리해.')),
    ] },
    { tip: '까닭을 모르는 현금 차이는 현금과부족에 적어요.', id: 'cash-short', type: 'journal', icon: '📒', title: '돈이 맞지 않아요', versions: [
      shortage(120000, 112000), surplus(75000, 81000),
    ] },
    { tip: '까닭을 알면 맞는 계정으로 옮기고 현금과부족을 없애요.', id: 'cash-cause', type: 'journal', icon: '🔎', title: '까닭을 찾았어요', versions: [
      causeCost(15000, '수도광열비', '전기요금'), causeSale(22000),
    ] },
    { tip: '우리가 수표를 발행하면 당좌예금이 줄어요.', id: 'check-issue', type: 'journal', icon: '✍️', title: '수표를 썼어요', versions: [
      issuePay(160000, 250000), issueCost(75000, 200000, '수도광열비', '전기요금'),
    ] },
    { tip: '예금을 넘겨 쓴 금액은 당좌차월이에요.', id: 'overdraft', type: 'journal', icon: '💧', title: '예금보다 많이 썼어요', versions: [
      overdraftPay(60000, 100000), overdraftBuy(35000, 95000),
    ] },
    { tip: '지폐·동전, 남이 발행한 수표, 요구불예금, 취득 당시 만기 3개월 이내 예금이 현금 및 현금성 자산이에요.', id: 'cash-basket', type: 'sort', icon: '🧺', title: '진짜 현금 고르기', versions: [
      sortCash('모아가 금고를 정리해요. 다음 항목이 "현금 및 현금성 자산"에 들어가는지 가려서 담아 주세요.',
        O('보통예금도 현금 및 현금성 자산일까?', true, '요구불예금에 해당하는지 봐.', '보통예금은 요구불예금이라 현금 및 현금성 자산이야.'),
        [
        card('지폐와 동전', 50000, 0, '지폐와 동전은 현금이야.'),
        card('보통예금', 180000, 0, '요구불예금이라 언제든 찾을 수 있어.'),
        card('거래처가 발행한 당좌수표', 30000, 0, '남이 발행한 수표는 현금이야.'),
        card('받을어음', 90000, 1, '현금이 아니라 받을어음이야.'),
        card('우표', 10000, 1, '우표는 통화대용증권이 아니야.'),
      ], 260000, [230000, 350000]),
      sortCash('가입할 때의 만기와 수표 종류를 보고 "현금 및 현금성 자산"을 가려 담아 주세요.',
        O('취득 당시 만기가 2개월인 정기예금도 현금성 자산이 될 수 있을까?', true, '취득한 날부터 만기까지의 기간을 봐.', '만기가 3개월 이내이고 다른 요건도 갖추면 현금성 자산이야.'),
        [
        card('은행 발행 자기앞수표', 100000, 0, '현금처럼 쓸 수 있어.'),
        card('당좌예금', 120000, 0, '요구불예금이야.'),
        card('취득 당시 만기 2개월인 정기예금', 80000, 0, '만기가 짧고 현금성 자산 요건을 갖췄어.'),
        card('취득 당시 만기 1년인 정기적금', 140000, 1, '만기가 3개월보다 길어.'),
        card('수입인지', 5000, 1, '세금을 내는 데 쓰는 증표야.'),
      ], 300000, [220000, 440000]),
    ] },
  ];

  if (typeof module !== 'undefined' && module.exports) module.exports = quests;
  else root.MoaQuests = quests;
})(this);
