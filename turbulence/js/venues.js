(function (root) {
  'use strict';
  /* 무대 자료. 규칙은 rules.js, 모양은 props.js가 맡는다.
     items: slip 미끄러짐 · weight 무게 · topple 넘어지기 쉬움 · slosh 출렁임 (0~1)
     sway: last 지속 시간(초), dirs 방향, shape 힘의 모양, power·gap·turns 구간별 세기·간격·되받아 흔들리는 횟수(back 배 세기), jolt 덜컹임(0~1),
           streak 같은 쪽이 이어지는 횟수, glide 밀리는 동안의 미끄러움(0~1)과 다시 잡히는 시간 tail(초)
     guests.look: fur 털, cloth 옷, ears 귀, extra 소품. rare는 드물게 나온다. 실제 인물과 관계없는 가상의 동물이다. */
  const cabin = {
    id: 'cabin', name: '기내', dept: '관광서비스과', noise: '난기류',
    items: {
      water: {name: '물', slip: .5, weight: .35, topple: .3, slosh: 1},
      coffee: {name: '커피', slip: .35, weight: .3, topple: .45, slosh: .7},
      juice: {name: '주스', slip: .65, weight: .45, topple: .5, slosh: .4},
    },
    sway: {last: [1.6, 2.4], dirs: ['left', 'right', 'front', 'back'], shape: 'swell', power: [1.2, 1.5, 2.1], gap: [6, 4.5, 3], turns: [0, 0, 0]},
    special: 'dive',
    guests: [
      {id: 'traveler', name: '첫 여행 토끼', line: '창밖 구름이 솜사탕 같아요!', look: {fur: 0xfff1e0, cloth: 0xf27d6b, ears: 'long', extra: 'camera'}},
      {id: 'sleeper', name: '꾸벅꾸벅 곰', line: '음… 벌써 도착했나요?', look: {fur: 0xb98256, cloth: 0x5f86c9, ears: 'round', extra: 'pillow', shut: true}},
      {id: 'classmate', name: '수학여행 강아지', line: '친구들이랑 처음 타는 비행기예요!', look: {fur: 0xe8c08a, cloth: 0xf2b431, ears: 'flop', extra: 'cap'}},
      {id: 'worker', name: '출장 가는 고양이', line: '회의 전에 딱 한 모금만요.', look: {fur: 0x8f9aa8, cloth: 0x34495f, ears: 'point', extra: 'glasses'}},
      {id: 'grandma', name: '손주 보러 가는 양', line: '우리 손주가 마중 나온대요.', look: {fur: 0xf6ead9, cloth: 0xa98bc4, ears: 'wool', extra: 'scarf'}},
      {id: 'listener', name: '창가 자리 여우', line: '이 노래, 구름이랑 딱 어울려요.', look: {fur: 0xe88243, cloth: 0x3f8f82, ears: 'point', extra: 'headphones'}},
      {id: 'offduty', name: '쉬는 날의 기장 펭귄', line: '오늘은 저도 승객이랍니다.', rare: true, look: {fur: 0x3c4c66, cloth: 0x2b4a78, ears: 'none', extra: 'pilot', beak: true}},
      {id: 'incognito', name: '변장한 스타 판다', line: '쉿, 저 아니에요.', rare: true, look: {fur: 0xfaf7f0, cloth: 0x2f2f38, ears: 'panda', extra: 'shades'}},
    ],
  };
  const cafe = {
    id: 'cafe', name: '카페', dept: '카페경영과', noise: '손님 난기류',
    items: {
      latte: {name: '라테', slip: .4, weight: .35, topple: .3, slosh: .75},
      boba: {name: '버블티', slip: .7, weight: .7, topple: .45, slosh: .3},
      bingsu: {name: '빙수', slip: .5, weight: .55, topple: .55, slosh: .1},
    },
    sway: {last: [.5, .8], dirs: ['left', 'right'], shape: 'swell', power: [1.4, 1.5, 1.6], gap: [6, 4.5, 3], turns: [1, 1, 1], back: .3, streak: 2, glide: .95, tail: .4},
    special: 'rush',
    guests: [
      {id: 'examinee', name: '시험 기간 다람쥐', line: '한 잔만 마시고 진짜 공부할 거예요.', look: {fur: 0xb8713f, cloth: 0x4f7fb5, ears: 'round', extra: 'book'}},
      {id: 'date', name: '첫 데이트 사슴', line: '저, 떨고 있는 거 티 나요?', look: {fur: 0xc99565, cloth: 0xe98a9b, ears: 'antler', extra: 'flower'}},
      {id: 'novelist', name: '구석 자리 코알라', line: '마지막 문장이 안 떠올라요.', look: {fur: 0x9fa9b4, cloth: 0x8a5a44, ears: 'big', extra: 'glasses'}},
      {id: 'runner', name: '운동 끝난 호랑이', line: '이 정도 빙수는 괜찮겠죠?', look: {fur: 0xf0a24a, cloth: 0xe9f1f2, ears: 'round', extra: 'headband'}},
      {id: 'baker', name: '빵 냄새 맡은 돼지', line: '혹시 갓 구운 빵도 있나요?', look: {fur: 0xf7b9b4, cloth: 0xf3e2b8, ears: 'flop', extra: 'scarf'}},
      {id: 'senior', name: '동아리 선배 늑대', line: '오늘은 내가 살게!', look: {fur: 0x6f7f95, cloth: 0xd3543f, ears: 'point', extra: 'cap'}},
      {id: 'critic', name: '비밀 커피 평론가 부엉이', line: '흠, 거품의 높이가 훌륭하군요.', rare: true, look: {fur: 0x8a6a4c, cloth: 0x4a3a52, ears: 'tuft', extra: 'monocle', beak: true}},
      {id: 'dino', name: '공룡 탈을 쓴 손님', line: '크앙! 빨대 두 개 주세요.', rare: true, look: {fur: 0x6fb56a, cloth: 0x57a05a, ears: 'spikes', extra: 'none'}},
    ],
  };
  const banquet = {
    id: 'banquet', name: '연회장', dept: '외식조리과', noise: '만찬 난기류',
    items: {
      soup: {name: '수프', slip: .45, weight: .5, topple: .15, slosh: 1},
      steak: {name: '스테이크', slip: .65, weight: .7, topple: .1, slosh: 0},
      dessert: {name: '3단 디저트', slip: .4, weight: .4, topple: .8, slosh: 0},
    },
    // 덜컹할 때 접시가 한쪽으로 튄다. 가운데로 다시 모아 두지 않으면 다음 덜컹임에 떨어진다.
    sway: {last: [.25, .25], dirs: ['left', 'right', 'front', 'back'], shape: 'jolt', power: [2.3, 2.5, 2.7], gap: [5, 4, 3], turns: [0, 0, 0], jolt: .7, streak: 3, glide: 1, tail: 1},
    special: 'dark',
    guests: [
      {id: 'graduate', name: '졸업생 토끼', line: '이 자리에 앉을 날이 오다니!', look: {fur: 0xe9d3bf, cloth: 0x2d3f6b, ears: 'long', extra: 'gradcap'}},
      {id: 'parent', name: '눈물 참는 곰', line: '안 울어요. 눈에 뭐가 들어가서….', look: {fur: 0x8a5b3c, cloth: 0x5a6b7a, ears: 'round', extra: 'bowtie'}},
      {id: 'pianist', name: '피아니스트 펭귄', line: '다음 곡은 졸업생에게 바칩니다.', look: {fur: 0x2f3440, cloth: 0xf4f1ea, ears: 'none', extra: 'bowtie', beak: true}},
      {id: 'florist', name: '꽃다발 든 사슴', line: '꽃보다 디저트가 더 예쁜데요?', look: {fur: 0xd9a878, cloth: 0x86a86b, ears: 'antler', extra: 'flower'}},
      {id: 'cook', name: '요리사 선배 돼지', line: '소스 농도, 완벽합니다.', look: {fur: 0xf3a9a0, cloth: 0xffffff, ears: 'flop', extra: 'chef'}},
      {id: 'homeroom', name: '담임 선생님 양', line: '다들 언제 이렇게 컸을까요.', look: {fur: 0xfaf3e6, cloth: 0x9b4f5c, ears: 'wool', extra: 'glasses'}},
      {id: 'principal', name: '교장 선생님 사자', line: '오늘 축사는 아주 짧게 하겠습니다.', rare: true, look: {fur: 0xe5ad55, cloth: 0x38384a, ears: 'mane', extra: 'medal'}},
      {id: 'princess', name: '먼 나라 공주 고양이', line: '이 맛을 우리 성에도 전하겠어요.', rare: true, look: {fur: 0xfdf6ee, cloth: 0xc98bd0, ears: 'point', extra: 'crown'}},
    ],
  };
  const Venues = {cabin, cafe, banquet, list: [cabin, cafe, banquet]};
  root.Venues = Venues;
  if (typeof module === 'object') module.exports = Venues;
})(globalThis);
