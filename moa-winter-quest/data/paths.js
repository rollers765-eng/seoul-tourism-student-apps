// 마을의 구역(zone)과 길(path)
(function (root) {
  'use strict';
  const node = typeof require === 'function';
  const cash = node ? require('./cash.js') : root.MoaQuests;
  const rest = node ? require('./rest.js') : root.MoaRest;
  const path = (zone, id, icon, title, quests) => ({ zone, id, icon, title, quests });

  const paths = [
    path('first', 'basics', '👣', '모아의 첫걸음', rest.basics),
    path('current', 'cash', '💵', '현금·예금 길', cash),
    path('current', 'securities', '📈', '증권 길', rest.securities),
    path('current', 'receivable', '💌', '어음·받을 돈 길', rest.receivable),
    path('inventory', 'goods', '📦', '재고자산', rest.goods),
    path('investment', 'investment', '🌱', '투자자산', rest.investment),
    path('tangible', 'tangible', '🏠', '유형자산', rest.tangible),
    path('intangible', 'intangible', '💡', '무형자산과 기타비유동자산', rest.intangible),
    path('liability', 'liability', '🧾', '부채', rest.liability),
    path('capital', 'capital', '🪙', '자본', rest.capital),
  ];

  if (node && typeof module !== 'undefined') module.exports = paths;
  else root.MoaPaths = paths;
})(this);
