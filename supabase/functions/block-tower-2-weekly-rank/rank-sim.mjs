const W = 320;
const BASE_SPEED = 0.08;
const STEP = 0.009;
const ROUND_MS = 60000;
const SPECIALS = ['gold', 'heal', 'slow', 'danger'];
const MAX_TRACE = 2500;
// Bonus seconds let skilled students play well past five minutes; a round itself expires after 30.
export const MAX_PLAY_MS = 900000;

function randomStep(seed) {
  let n = seed >>> 0;
  n ^= n << 13;
  n ^= n >>> 17;
  n ^= n << 5;
  n >>>= 0;
  return {value: n / 4294967296, seed: n || 1};
}

function initial(seed) {
  return {
    move: 0,
    endAt: ROUND_MS,
    blocks: [{x: 100, width: 120, kind: 'base'}],
    score: 0,
    streak: 0,
    maxFloor: 0,
    lives: 3,
    ended: null,
    slowLeft: 0,
    goldLeft: 0,
    windDir: 0,
    windStrength: 1,
    windUntil: 0,
    rngState: seed >>> 0 || 1,
  };
}

function remaining(s, now) {
  return Math.max(0, Math.ceil((s.endAt - now) / 1000));
}

function movingX(span, move, now, speed) {
  if (span <= 0) return 0;
  const v = Math.max(0, now - move) * speed % (2 * span);
  return v <= span ? v : 2 * span - v;
}

function nextBlock(s) {
  const nextFloor = s.blocks.length;
  const top = s.blocks.at(-1);
  if (s.goldLeft > 0) return {kind: 'gold', width: top.width};
  if (nextFloor % 5 === 0) {
    const kind = SPECIALS[(nextFloor / 5 - 1) % SPECIALS.length];
    if (kind === 'danger') return {kind, width: Math.min(top.width, Math.max(24, Math.round(top.width * 0.7)))};
    return {kind, width: top.width};
  }
  return {kind: 'normal', width: top.width};
}

function speedFor(s) {
  return (BASE_SPEED + Math.min(Math.max(s.blocks.length - 1, 0), 14) * STEP) * (s.slowLeft > 0 ? 0.5 : 1);
}

function position(s, now) {
  const top = s.blocks.at(-1);
  const nb = nextBlock(s);
  let x = movingX(W - nb.width, s.move, now, speedFor(s));
  if (s.windUntil > now && s.windDir !== 0) {
    const drift = s.windDir * Math.round(Math.min(0.2 * nb.width, 24) * (s.windStrength === 2 ? 1 : 0.6));
    x = Math.max(0, Math.min(W - nb.width, x + drift));
  }
  return x;
}

function widen(block, amount) {
  const width = Math.min(120, block.width + amount);
  return {...block, x: Math.max(0, Math.min(W - width, block.x - (width - block.width) / 2)), width};
}

function drop(s, x, now, rulesVersion) {
  if (s.ended) return s;
  if (!remaining(s, now)) return {...s, ended: 'time'};
  const top = s.blocks.at(-1);
  const nb = nextBlock(s);
  const safe = Math.max(0, Math.min(W - nb.width, x));
  const exact = Math.abs(safe - top.x) <= 5;
  const left = exact ? top.x : Math.max(safe, top.x);
  const width = exact ? nb.width : Math.min(safe + nb.width, top.x + top.width) - left;
  if (width < 7) {
    const lives = s.lives - 1;
    return {
      ...s,
      blocks: s.blocks.length > 1 ? s.blocks.slice(0, -1) : s.blocks,
      lives,
      ended: lives <= 0 ? 'lives' : null,
      streak: 0,
      move: now,
      slowLeft: s.slowLeft > 0 ? s.slowLeft - 1 : 0,
      goldLeft: rulesVersion===2 && nb.kind==='gold' ? Math.max(0,s.goldLeft-1) : s.goldLeft,
    };
  }

  let placedWidth = exact ? nb.width : width;
  let placedX = exact ? top.x : left;
  if (nb.kind === 'heal') {
    const healed = widen({x: placedX, width: placedWidth}, 20);
    placedX = healed.x;
    placedWidth = healed.width;
  }
  const points = nb.kind === 'danger'
    ? (exact ? 450 : 300)
    : nb.kind === 'gold'
      ? (exact ? 300 : 200)
      : (exact ? 150 : 100);
  const streak = exact ? s.streak + 1 : 0;
  const newFloor = s.blocks.length;
  const blocks = [...s.blocks, {x: placedX, width: placedWidth, kind: nb.kind}];
  let score = s.score + points;
  let goldLeft = s.goldLeft;
  let endAt = s.endAt;
  if (nb.kind === 'gold' && goldLeft > 0) goldLeft -= 1;
  let slowLeft = s.slowLeft;
  if (nb.kind === 'slow') slowLeft = 3;
  else if (slowLeft > 0) slowLeft -= 1;
  if (exact && streak === 3) blocks[blocks.length - 1] = widen(blocks.at(-1), 15);
  if (exact && streak === 5) endAt += 5000;
  if (exact && streak === 10) goldLeft += 1;

  let maxFloor = Math.max(s.maxFloor, newFloor);
  let windDir = s.windDir;
  let windStrength = s.windStrength;
  let windUntil = s.windUntil;
  if (newFloor % 10 === 0 && newFloor > s.maxFloor) {
    if ((newFloor / 10) % 2 === 1) {
      score += 500;
      endAt += 5000;
    } else {
      goldLeft += 2;
    }
    const first = randomStep(s.rngState);
    const second = randomStep(first.seed);
    windDir = first.value < 0.5 ? -1 : 1;
    windStrength = second.value < 0.5 ? 1 : 2;
    windUntil = now + 5000;
    return {
      ...s, blocks, score, streak,
      bestStreak: Math.max(s.bestStreak || 0, streak), maxFloor, goldLeft, endAt, slowLeft,
      windDir, windStrength, windUntil, rngState: second.seed, move: now,
    };
  }
  return {
    ...s, blocks, score, streak,
    bestStreak: Math.max(s.bestStreak || 0, streak), maxFloor, goldLeft, endAt, slowLeft,
    windDir, windStrength, windUntil, move: now,
  };
}

export function simulate(trace, seed, rulesVersion=2) {
  if (!Array.isArray(trace) || trace.length > MAX_TRACE || !Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff) {
    return {valid: false, reason: 'trace'};
  }
  const s0 = initial(seed);
  let s = s0;
  let last = -1000;
  for (const elapsed of trace) {
    if (!Number.isSafeInteger(elapsed) || elapsed < 0 || elapsed > MAX_PLAY_MS || elapsed - last < 55 || elapsed >= s.endAt || s.ended) {
      return {valid: false, reason: 'trace'};
    }
    const x = position(s, elapsed);
    s = drop(s, x, elapsed, rulesVersion);
    last = elapsed;
  }
  return {
    valid: true,
    score: s.score,
    floors: s.blocks.length - 1,
    lives: s.lives,
    ended: s.ended,
    endAt: s.endAt,
    lastMove: trace.at(-1) ?? 0,
    maxFloor: s.maxFloor,
  };
}

export function isBetter(score, floors, previous) {
  return !previous || score > previous.score || (score === previous.score && floors > previous.floors);
}

export function isNameLike(nickname) {
  const surnames = new Set('김 이 박 최 정 강 조 윤 장 임 한 오 서 신 권 황 안 송 전 홍 유 고 문 양 손 배 백 허 남 심 노 하 곽 성 차 주 우 구 민 진 지 엄 채 원 천 방 공 현 함 변 염 명 어 도'.split(' '));
  return /^[가-힣]{2,4}$/.test(nickname) && surnames.has(nickname[0]);
}

export function validNickname(value) {
  const nickname = typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  if (nickname.length < 2 || nickname.length > 12 || !/^[가-힣A-Za-z0-9_-]+$/.test(nickname) || !/[가-힣A-Za-z]/.test(nickname)) {
    return {valid: false, reason: 'format', nickname};
  }
  if (/[0-9]{4,}/.test(nickname) || /^[0-9]{1,2}[-_][0-9]{1,2}[-_][0-9]{1,3}$/.test(nickname)) {
    return {valid: false, reason: 'student-id', nickname};
  }
  if (isNameLike(nickname)) return {valid: false, reason: 'name', nickname};
  return {valid: true, nickname};
}
