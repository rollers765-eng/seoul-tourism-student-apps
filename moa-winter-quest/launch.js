// 회계원리 자료실의 '출시 예정' 카드를 정해진 시각부터 접속 카드로 바꾼다.
(function (root) {
  'use strict';
  const OPENS_AT = '2026-12-02T08:00:00+09:00';
  const APP = '../moa-winter-quest/';
  const isOpen = (now) => now >= Date.parse(OPENS_AT);

  function openCard(doc, now) {
    if (!isOpen(now)) return;
    const card = doc.querySelector('[aria-labelledby="winter-quest-title"]');
    if (!card) return;
    const art = card.querySelector('.app-art');
    const button = card.querySelector('button.app-go');
    if (!art || !button) return;
    const picture = doc.createElement('a');
    picture.className = 'app-art';
    picture.href = APP;
    picture.setAttribute('aria-label', '모아의 겨울 퀘스트 Championship 열기');
    picture.innerHTML = '<img src="' + APP + 'share-card-open-v1.jpg" alt="" loading="lazy">';
    art.replaceWith(picture);
    const go = doc.createElement('a');
    go.className = 'app-go';
    go.href = APP;
    go.innerHTML = '겨울 퀘스트 시작하기 <span aria-hidden="true">→</span>';
    button.replaceWith(go);
  }

  const api = { OPENS_AT, isOpen, openCard };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else openCard(root.document, Date.now());
})(this);
