// 눈썰매 규칙. z는 썰매에서 앞쪽까지의 거리, x는 -1(왼쪽 길)~1(오른쪽 길).
(function (root) {
  'use strict';
  const START_Z = 100;
  const START_SPEED = 17; // 첫 문이 약 5초 뒤에 온다
  const MIN_SPEED = 13;
  const MAX_SPEED = 22;
  const CREEP = 0.35; // 초마다 조금씩 빨라진다
  const RIGHT_GAIN = 1.5;
  const WRONG_DROP = 5;
  const BOOST = 1.7;
  const BOOST_SECONDS = 1.2;
  const MAX_DT = 0.1;
  const DEPTH = 17;
  const GOAL_Z = 85; // 부스터를 단 채로도 약 2~3초 뒤에 결승선
  const GOAL_END = -8; // 결승선을 이만큼 지나면 멈춘다
  const LAP_KEY = 'moaSled.laps';
  const LAPS = 5;

  // 한 구간에 놓을 금화. 번갈아 왼쪽·오른쪽 길에 놓는다.
  const coinsFor = (lane) => [34, 46, 58].map((z) => ({ z, lane }));
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

  // 달린 거리에 따른 길 모양. slope: 1은 내리막, -1은 오르막. bend: -1 왼쪽, 1 오른쪽.
  const terrain = (distance) => ({
    slope: clamp(0.25 + 0.7 * Math.sin(distance / 40) + 0.2 * Math.sin(distance / 17), -1, 1),
    bend: clamp(0.8 * Math.sin(distance / 52) + 0.25 * Math.sin(distance / 23), -1, 1),
  });
  const speedAt = (cruise, distance, boost) => cruise * (1 + 0.28 * terrain(distance).slope) * (boost > 0 ? BOOST : 1);

  // 1분보다 1초 빠를 때마다 40점
  const timeBonus = (lap) => Math.max(0, Math.round((60 - lap) * 40));

  const newRide = (cards) => ({
    cards, index: 0, lane: 0, x: -1, gateZ: START_Z, score: 0, got: 0,
    distance: 0, points: 0, missed: false, misses: 0, boost: 0, coins: coinsFor(0), finished: cards.length === 0, goalZ: null,
    cruise: START_SPEED, speed: START_SPEED, time: 0, lap: null,
  });

  function stepRide(ride, dt) {
    const t = Math.min(Math.max(dt, 0), MAX_DT);
    if (ride.finished) return runToGoal(ride, t);
    const events = [];
    const x = ride.x + ((ride.lane ? 1 : -1) - ride.x) * Math.min(1, t * 8);
    let cruise = Math.min(MAX_SPEED, ride.cruise + CREEP * t);
    const speed = speedAt(cruise, ride.distance, ride.boost);
    const move = speed * t;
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
        cruise = Math.min(MAX_SPEED, cruise + RIGHT_GAIN);
        boost = BOOST_SECONDS;
        events.push('right');
      } else {
        events.push('wrong');
        missed = true;
        misses++;
        cruise = Math.max(MIN_SPEED, cruise - WRONG_DROP);
        boost = 0;
      }
      gateZ = START_Z;
      coins = coinsFor((index + score) % 2);
    }
    const finished = index >= ride.cards.length;
    if (finished) { events.push('finish'); coins = []; }
    return {
      ride: Object.assign({}, ride, {
        x, index, score, got, points, missed, misses, boost, gateZ, coins, finished, cruise, speed,
        goalZ: finished ? GOAL_Z : null, distance: ride.distance + move, time: ride.time + t,
      }),
      events,
    };
  }

  // 마지막 카드 뒤: 가운데로 모여 결승선을 통과하고 조금 더 미끄러진 뒤 멈춘다. 통과할 때 기록을 잰다.
  function runToGoal(ride, t) {
    if (ride.goalZ === null || ride.goalZ <= GOAL_END) return { ride, events: [] };
    const speed = speedAt(ride.cruise, ride.distance, ride.boost);
    const move = speed * t;
    const goalZ = Math.max(GOAL_END, ride.goalZ - move);
    const next = Object.assign({}, ride, {
      goalZ, speed, x: ride.x - ride.x * Math.min(1, t * 3), boost: Math.max(0, ride.boost - t), distance: ride.distance + move,
    });
    const events = [];
    if (ride.lap === null) {
      next.time = ride.time + t;
      if (goalZ <= 0) {
        next.lap = Math.round(next.time * 10) / 10;
        next.points = ride.points + timeBonus(next.lap);
        events.push('goal');
      }
    }
    return { ride: next, events };
  }

  // 빠른 순서로 다섯 개
  const addLap = (laps, entry) => laps.concat(entry).sort((a, b) => a.time - b.time || a.at - b.at).slice(0, LAPS);

  function loadLaps(storage) {
    try {
      const list = JSON.parse(storage.getItem(LAP_KEY));
      if (!Array.isArray(list) || !list.every((l) => l && Number.isFinite(l.time) && Number.isFinite(l.points))) return [];
      return list.slice(0, LAPS);
    } catch (e) {
      return [];
    }
  }

  function saveLaps(storage, laps) {
    try {
      storage.setItem(LAP_KEY, JSON.stringify(laps));
      return true;
    } catch (e) {
      return false;
    }
  }

  // 썰매날이 눈을 가르며 뒤로 날리는 눈가루와 얼음조각. 위치는 썰매 기준.
  // 빠를수록 많고, 방향을 바꾸면 바깥쪽으로 크게 뿌린다. lean > 0은 오른쪽으로 도는 중.
  function snowSpray(opts, rng) {
    const { speed, lean, calm, dt } = opts;
    const made = [];
    [-1, 1].forEach((side) => {
      const outer = lean * side < -0.075; // 도는 방향의 반대쪽
      const rate = Math.max(0, speed - 10) * 6 + 14 + (outer ? Math.min(1, Math.abs(lean)) * 320 : 0);
      const count = Math.floor(rate * dt * (calm ? 0.45 : 1) + rng());
      for (let i = 0; i < count; i++) {
        const chunk = i % 3 === 0;
        const power = outer ? 1.6 : 1;
        made.push({
          dx: side * (40 + rng() * 12), dy: 16 + rng() * 12,
          vx: side * (70 + rng() * 150) * power, vy: -(50 + rng() * 130) * power,
          r: chunk ? 4 + rng() * 5 : 2 + rng() * 4, chunk, life: 0.4 + rng() * 0.35,
        });
      }
    });
    return made;
  }

  // 원근: 거리 z에 있는 것의 크기 비율과 화면 높이.
  // 언덕은 길 끝(지평선)을 올리고 내려서 표현한다. 먼 곳만 따로 밀면 길이 접혀 겹쳐 보인다.
  function project(z, width, height, slope) {
    const horizon = height * 0.34 + (slope || 0) * 40;
    const base = height * 0.84;
    const scale = DEPTH / (DEPTH + Math.max(z, -6));
    return { horizon, scale, y: horizon + (base - horizon) * scale };
  }

  const api = { snowSpray, START_Z, START_SPEED, newRide, stepRide, project, terrain, timeBonus, addLap, loadLaps, saveLaps };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MoaRide = api;
})(this);
