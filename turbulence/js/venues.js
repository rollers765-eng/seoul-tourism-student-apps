(function (root) {
  'use strict';
  // slip 미끄러짐 · weight 무게 · topple 넘어지기 쉬움 · slosh 출렁임 (0~1)
  const cabin = {
    id: 'cabin', name: '기내', dept: '관광서비스과', noise: '난기류',
    items: {
      water: {name: '물', slip: .5, weight: .35, topple: .3, slosh: 1},
      coffee: {name: '커피', slip: .35, weight: .3, topple: .45, slosh: .7},
      juice: {name: '주스', slip: .65, weight: .45, topple: .5, slosh: .4},
    },
    // 흔들림: 지속 시간 범위(초)와 나올 수 있는 방향
    sway: {last: [1.6, 2.4], dirs: ['left', 'right', 'front', 'back'], shape: 'swell'},
    special: 'dive',
    guests: [
      {id: 'traveler', name: '첫 여행 토끼', line: '창밖 구름이 솜사탕 같아요!'},
      {id: 'sleeper', name: '꾸벅꾸벅 곰', line: '음… 벌써 도착했나요?'},
    ],
  };
  const Venues = {cabin, list: [cabin]};
  root.Venues = Venues;
  if (typeof module === 'object') module.exports = Venues;
})(globalThis);
