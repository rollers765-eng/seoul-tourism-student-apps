import {isBetter, simulate, validNickname} from './rank-sim.mjs';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8'},
  });
}

function weekInfo(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const mondayOffset = (kst.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() - mondayOffset));
  const start = monday.toISOString().slice(0, 10);
  const closes = new Date(Date.parse(start + 'T00:00:00.000+09:00') + 7 * 86400000).toISOString();
  return {start, closes};
}

async function rpc(name: string, params: Record<string, unknown>) {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) throw new Error('storage');
  const response = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + name, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: 'Bearer ' + SERVICE_ROLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('storage');
  return response.json();
}

function uuid(value: unknown) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase()
    : null;
}

function messageFor(reason: string) {
  const messages: Record<string, string> = {
    zero: '한 층 이상 쌓은 1인 기록부터 순위에 등록할 수 있어요.',
    personal: '이번 주에 올린 내 최고 기록보다 높은 점수만 등록할 수 있어요.',
    rank: '이번 점수는 주간 TOP 20에 들지 못했어요.',
    week: '주간 순위가 바뀌었어요. 새 주에 다시 도전해 주세요.',
    expired: '기록 시간이 지났어요. 한 판 더 플레이해 주세요.',
    nickname: '별명 형식을 확인해 주세요. 실명·학번은 사용할 수 없어요.',
    name: '사람 이름처럼 보이는 별명은 사용할 수 없어요. 게임 별명을 골라 주세요.',
    'student-id': '학번처럼 보이는 별명은 사용할 수 없어요. 다른 별명을 골라 주세요.',
    used: '이미 처리한 기록이에요.',
    round: '이번 판 기록을 확인할 수 없어요. 한 판 더 플레이해 주세요.',
    score: '점수 기록을 확인할 수 없어요.',
  };
  return messages[reason] || '순위 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
}

async function getRound(roundId: string, playerId: string) {
  const rows = await rpc('bt2_weekly_round', {p_round_id: roundId, p_player: playerId});
  return Array.isArray(rows) ? rows[0] ?? null : null;
}

async function verifyAttempt(body: Record<string, unknown>, now = Date.now(), cumulative = false) {
  const playerId = uuid(body.player);
  const roundId = uuid(body.round_id);
  if (!playerId || !roundId) return {error: 'round'} as const;
  const round = await getRound(roundId, playerId);
  if (!round || (!cumulative && round.used_at)) return {error: 'round'} as const;
  const week = weekInfo(new Date(now));
  if (!cumulative && round.week_start !== week.start) return {error: 'week'} as const;
  if (Date.parse(round.expires_at) <= now) return {error: 'expired'} as const;

  const sim = simulate(body.trace, Number(round.seed));
  if (!sim.valid) return {error: 'score'} as const;
  const endMs = body.end_ms;
  if (!Number.isSafeInteger(endMs) || endMs < 0 || endMs > 300000) return {error: 'score'} as const;
  const outcome = body.outcome;
  if (outcome === 'lives') {
    if (sim.ended !== 'lives' || endMs !== sim.lastMove) return {error: 'score'} as const;
  } else if (outcome === 'time') {
    if (sim.ended === 'lives' || endMs < sim.endAt || endMs > sim.endAt + 300000) return {error: 'score'} as const;
  } else {
    return {error: 'score'} as const;
  }

  const issuedAt = Date.parse(round.issued_at);
  const elapsedNeeded = outcome === 'time' ? sim.endAt : endMs;
  if (!Number.isFinite(issuedAt) || now + 1500 < issuedAt + elapsedNeeded) return {error: 'score'} as const;
  return {playerId, roundId, round, sim, outcome} as const;
}

async function board() {
  const week = weekInfo();
  const rows = await rpc('bt2_weekly_board', {p_week_start: week.start});
  const entries = (Array.isArray(rows) ? rows : []).map((row: Record<string, unknown>) => ({
    nickname: row.nickname,
    score: Number(row.score),
    floors: Number(row.floors),
  }));
  return {week: week.start, closes: week.closes, entries};
}

async function check(body: Record<string, unknown>) {
  const verified = await verifyAttempt(body);
  if ('error' in verified) return {eligible: false, reason: verified.error, message: messageFor(verified.error)};
  const {playerId, round, sim} = verified;
  if (sim.score <= 0 || sim.floors <= 0) return {eligible: false, reason: 'zero', score: sim.score, floors: sim.floors, message: messageFor('zero')};

  const [rows, ownRows] = await Promise.all([
    rpc('bt2_weekly_board', {p_week_start: round.week_start}),
    rpc('bt2_weekly_personal', {p_player: playerId, p_week_start: round.week_start}),
  ]);
  const previous = Array.isArray(ownRows) ? ownRows[0] : null;
  if (!isBetter(sim.score, sim.floors, previous)) {
    return {eligible: false, reason: 'personal', score: sim.score, floors: sim.floors, message: messageFor('personal')};
  }
  const peers = (Array.isArray(rows) ? rows : []).filter((row: Record<string, unknown>) => row.player_id !== playerId);
  const rank = peers.filter((row: Record<string, unknown>) =>
    Number(row.score) > sim.score ||
    (Number(row.score) === sim.score && Number(row.floors) >= sim.floors)
  ).length + 1;
  const eligible = rank <= 20;
  return {
    eligible,
    reason: eligible ? 'eligible' : 'rank',
    score: sim.score,
    floors: sim.floors,
    rank,
    nickname: typeof previous?.nickname === 'string' ? previous.nickname : null,
    message: eligible ? 'TOP 20 기록 후보예요. 실명·학번이 아닌 별명을 확인해 등록하세요.' : messageFor('rank'),
  };
}

async function submit(body: Record<string, unknown>) {
  const verified = await verifyAttempt(body);
  if ('error' in verified) return {saved: false, reason: verified.error, message: messageFor(verified.error)};
  const nick = validNickname(body.nickname);
  if (!nick.valid) {
    const reason = nick.reason === 'name' ? 'name' : nick.reason === 'student-id' ? 'student-id' : 'nickname';
    return {saved: false, reason, message: messageFor(reason)};
  }
  const result = await rpc('bt2_weekly_submit', {
    p_round_id: verified.roundId,
    p_player: verified.playerId,
    p_nickname: nick.nickname,
    p_score: verified.sim.score,
    p_floors: verified.sim.floors,
  });
  if (!result || typeof result !== 'object') throw new Error('storage');
  const saved = Boolean((result as Record<string, unknown>).saved);
  const reason = typeof (result as Record<string, unknown>).reason === 'string' ? String((result as Record<string, unknown>).reason) : '';
  return {
    ...result,
    message: saved ? '이번 주 60초 블록 탑 2 순위판에 기록을 올렸어요.' : messageFor(reason),
  };
}

async function cumulativeBoard() {
  const rows = await rpc('bt2_cumulative_board', {});
  return {entries: Array.isArray(rows) ? rows : []};
}

async function saveCompleted(body: Record<string, unknown>) {
  const nick = validNickname(body.nickname);
  if (!nick.valid) return {saved:false, reason:nick.reason, message:messageFor(nick.reason)};
  const verified = await verifyAttempt(body, Date.now(), true);
  if ('error' in verified) return {saved:false, reason:verified.error, message:messageFor(verified.error)};
  const result = await rpc('bt2_record_completed', {
    p_round_id: verified.roundId,
    p_player: verified.playerId,
    p_nickname: nick.nickname,
    p_score: verified.sim.score,
    p_floors: verified.sim.floors,
  });
  if (!result || typeof result !== 'object') throw new Error('storage');
  return {...result, message: result.saved ? '이번 판을 누적 기록에 저장했어요.' : messageFor(result.reason)};
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', {headers: CORS_HEADERS});
  try {
    if (request.method === 'GET') {
      const action = new URL(request.url).searchParams.get('action');
      if (action === 'cumulative') return json(await cumulativeBoard());
      if (action !== 'board') return json({error: '지원하지 않는 요청이에요.'}, 400);
      return json(await board());
    }
    if (request.method !== 'POST') return json({error: '지원하지 않는 요청이에요.'}, 405);

    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({error: '요청을 확인해 주세요.'}, 400);
    if (body.action === 'round') {
      const playerId = uuid(body.player);
      if (!playerId) return json({error: '기록 정보를 확인해 주세요.'}, 400);
      const seedArray = new Uint32Array(1);
      crypto.getRandomValues(seedArray);
      const seed = seedArray[0] || 1;
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      const started = await rpc('bt2_weekly_start', {p_player: playerId, p_seed: seed, p_expires_at: expiresAt});
      const row = Array.isArray(started) ? started[0] : null;
      if (!row || typeof row.round_id !== 'string') throw new Error('storage');
      return json({round_id: row.round_id, seed, week: row.week_start});
    }
    if (body.action === 'record') return json(await saveCompleted(body));
    if (body.action === 'check') return json(await check(body));
    if (body.action === 'score') return json(await submit(body));
    return json({error: '지원하지 않는 요청이에요.'}, 400);
  } catch {
    return json({error: '순위 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'}, 503);
  }
});
