// 눈썰매 규칙. z는 썰매에서 앞쪽까지의 거리, x는 -1(왼쪽 길)~1(오른쪽 길).
(function (root) {
  'use strict';
  const START_Z = 100;
  const SPEED = 19; // 문이 약 5초 뒤에 온다
  const BOOST_SECONDS = 1.2;
  const MAX_DT = 0.1;
  const DEPTH = 17;
  const GOAL_Z = 55; // 마지막 카드 뒤 약 3초면 결승선
  const GOAL_END = -8; // 결승선을 이만큼 지나면 멈춘다

  // 한 구간에 놓을 금화. 번갈아 왼쪽·오른쪽 길에 놓는다.
  const coinsFor = (lane) => [34, 46, 58].map((z) => ({ z, lane }));

  const newRide = (cards) => ({
    cards, index: 0, lane: 0, x: -1, gateZ: START_Z, score: 0, got: 0,
    distance: 0, points: 0, missed: false, misses: 0, boost: 0, coins: coinsFor(0), finished: cards.length === 0, goalZ: null,
  });

  function stepRide(ride, dt) {
    const t = Math.min(Math.max(dt, 0), MAX_DT);
    if (ride.finished) return runToGoal(ride, t);
    const events = [];
    const x = ride.x + ((ride.lane ? 1 : -1) - ride.x) * Math.min(1, t * 8);
    const move = SPEED * (ride.boost > 0 ? 1.7 : 1) * t;
    let { index, score, got, points, missed, misses } = ride;
    let boost = Math.max(0, ride.boost - t);
    let gateZ = ride.gateZ - move;
    let coins = [];
    ride.coins.forEach((c) => {
      const z = c.z - move;
      if (z > 0) { coins.push({ z, lane: c.lane }); return; }
      if (Math.abs(x - (c.lane ? 1 : -1)) < 0.6) { got++; events.push('coin'); }
    });
    if (gateZ <= 0) {
      if (ride.lane === ride.cards[index].side) {
        index++;
        score++;
        // 점수: 한 번에 300, 다시 맞히면 100. 틀리며 모을 수 있는 금화는 점수에 넣지 않는다.
        points += missed ? 100 : 300;
        missed = false;
        if (index >= ride.cards.length && !misses) points += 200;
        boost = BOOST_SECONDS;
        events.push('right');
      } else {
        events.push('wrong');
        missed = true;
        misses++;
      }
      gateZ = START_Z;
      coins = coinsFor((index + score) % 2);
    }
    const finished = index >= ride.cards.length;
    if (finished) { events.push('finish'); coins = []; }
    return {
      ride: Object.assign({}, ride, { x, index, score, got, points, missed, misses, boost, gateZ, coins, finished, goalZ: finished ? GOAL_Z : null, distance: ride.distance + move }),
      events,
    };
  }

  // 마지막 카드 뒤: 가운데로 모여 결승선을 통과하고 조금 더 미끄러진 뒤 멈춘다.
  function runToGoal(ride, t) {
    if (ride.goalZ === null || ride.goalZ <= GOAL_END) return { ride, events: [] };
    const move = SPEED * t;
    const goalZ = Math.max(GOAL_END, ride.goalZ - move);
    return {
      ride: Object.assign({}, ride, { goalZ, x: ride.x - ride.x * Math.min(1, t * 3), boost: 0, distance: ride.distance + move }),
      events: ride.goalZ > 0 && goalZ <= 0 ? ['goal'] : [],
    };
  }

  // 원근: 거리 z에 있는 것의 크기 비율과 화면 높이
  function project(z, width, height) {
    const horizon = height * 0.34;
    const base = height * 0.84;
    const scale = DEPTH / (DEPTH + Math.max(z, -6));
    return { horizon, scale, y: horizon + (base - horizon) * scale };
  }

  const api = { START_Z, newRide, stepRide, project };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaRide = api;
})(this);
