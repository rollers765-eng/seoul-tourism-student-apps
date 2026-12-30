-- 서광 오락실 13번 「DJ서광비트 Gem」 공유 랭킹보드
--
--  · 기기 토큰(64자 hex) 하나 = 선수 한 명. 토큰 원문은 저장하지 않고 sha256 해시만 둔다.
--  · anon/authenticated 는 표를 직접 읽거나 쓸 수 없고, 아래 공개 함수 다섯 개만 실행할 수 있다.
--  · 프로필: 닉네임 등록·조회·변경 (trim 후 1~12자, 빈 값·긴 값·제어문자 거부, 대소문자 무시 중복 불가).
--  · 기록: 같은 (기기, 곡, 모드, 난이도) 칸에는 더 높은 기록만 남는다.
--    비교 순서: 점수 → 정확도(rate) → FC → PP → 최대 콤보.
--  · 종합 랭킹: 플레이어가 낸 각 곡의 최고 점수(모드·난이도 통틀어 가장 높은 1개) 8곡을 합산한다.
--    한 곡 만점 1,000,000 → 8곡 만점 8,000,000.
--  · 곡별 랭킹: 곡 하나에서 모드·난이도 필터(둘 다 NULL 가능) 안의 플레이어별 최고 기록 1개.
--  · 닉네임을 아직 정하지 않은 기기의 기록은 표에 쌓이지만, 공개 순위에는 나오지 않는다
--    (닉네임을 저장하면 그때부터 이름과 함께 보인다).
--  · 기존 게임의 표와 함수는 건드리지 않는다. 다시 실행해도 안전하다.
begin;

create extension if not exists pgcrypto with schema extensions;

-- ── 표 ────────────────────────────────────────────────────
create table if not exists public.dj_gem_players (
  owner_hash bytea primary key,
  nickname text,
  nickname_key text generated always as (lower(nickname)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dj_gem_players_nickname_check
    check (nickname is null or (char_length(nickname) between 1 and 12 and nickname = btrim(nickname)))
);
create unique index if not exists dj_gem_players_nickname_uq on public.dj_gem_players (nickname_key);

create table if not exists public.dj_gem_scores (
  owner_hash bytea not null references public.dj_gem_players (owner_hash) on delete cascade,
  song_id text not null,
  mode text not null,
  difficulty text not null,
  score integer not null,
  rate numeric(5,2) not null,
  rank text not null,
  max_combo integer not null default 0,
  fc boolean not null default false,
  pp boolean not null default false,
  chart_rev integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (owner_hash, song_id, mode, difficulty),
  constraint dj_gem_scores_song_check check (song_id in (
    'chef-rap', 'dream-checkpoint', 'first-greeting-b', 'first-train-a',
    'first-travel', 'one-kind-word-b', 'smokefree-a', 'today-cup-smile'
  )),
  constraint dj_gem_scores_mode_check check (mode in ('4B', '5B', '6B')),
  constraint dj_gem_scores_difficulty_check check (difficulty in ('NORMAL', 'HARD', 'MAXIMUM')),
  constraint dj_gem_scores_score_check check (score between 0 and 1000000),
  constraint dj_gem_scores_rate_check check (rate between 0 and 100),
  constraint dj_gem_scores_rank_check check (rank in ('S', 'A', 'B', 'C')),
  constraint dj_gem_scores_combo_check check (max_combo between 0 and 1000000),
  constraint dj_gem_scores_rev_check check (chart_rev between 1 and 1000)
);
create index if not exists dj_gem_scores_song_order on public.dj_gem_scores (song_id, mode, difficulty, score desc, rate desc);

-- anon·authenticated 직접 접근 차단: 권한 회수 + RLS + 모두 거부 정책(다시 실행 안전).
alter table public.dj_gem_players enable row level security;
alter table public.dj_gem_scores enable row level security;
revoke all on table public.dj_gem_players from public, anon, authenticated;
revoke all on table public.dj_gem_scores from public, anon, authenticated;

drop policy if exists dj_gem_players_block on public.dj_gem_players;
create policy dj_gem_players_block on public.dj_gem_players
  for all to anon, authenticated using (false) with check (false);
drop policy if exists dj_gem_scores_block on public.dj_gem_scores;
create policy dj_gem_scores_block on public.dj_gem_scores
  for all to anon, authenticated using (false) with check (false);

-- ── 기록 비교 도우미 (내부용, anon 실행 불가) ──────────────
create or replace function public.dj_gem_better(
  n_score integer, n_rate numeric, n_fc boolean, n_pp boolean, n_combo integer,
  o_score integer, o_rate numeric, o_fc boolean, o_pp boolean, o_combo integer
) returns boolean
language sql immutable set search_path = public
as $$
  select n_score > o_score
      or (n_score = o_score and n_rate > o_rate)
      or (n_score = o_score and n_rate = o_rate and n_fc and not o_fc)
      or (n_score = o_score and n_rate = o_rate and n_fc = o_fc and n_pp and not o_pp)
      or (n_score = o_score and n_rate = o_rate and n_fc = o_fc and n_pp = o_pp and n_combo > o_combo)
$$;

-- ── 프로필: 조회(p_nickname NULL) / 등록·변경 ──────────────
create or replace function public.dj_gem_profile(p_token text, p_nickname text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_hash bytea;
  v_nick text;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token');
  end if;
  v_hash := extensions.digest(p_token, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('dj_gem:' || p_token, 0));

  if p_nickname is null then
    select nickname into v_nick from public.dj_gem_players where owner_hash = v_hash;
    return jsonb_build_object('ok', true, 'nickname', v_nick);
  end if;

  v_nick := btrim(p_nickname);
  if v_nick is null or char_length(v_nick) < 1 or char_length(v_nick) > 12 or v_nick ~ '[[:cntrl:]]' then
    return jsonb_build_object('ok', false, 'reason', 'nickname_invalid',
      'message', '닉네임은 앞뒤 빈칸을 뺀 1~12자로 써 주세요.');
  end if;

  begin
    insert into public.dj_gem_players as p (owner_hash, nickname, updated_at)
    values (v_hash, v_nick, now())
    on conflict (owner_hash) do update
      set nickname = excluded.nickname, updated_at = now();
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'reason', 'nickname_in_use');
  end;

  return jsonb_build_object('ok', true, 'nickname', v_nick);
end;
$$;

-- ── 기록 제출 ─────────────────────────────────────────────
create or replace function public.dj_gem_submit(
  p_token text,
  p_song_id text,
  p_mode text,
  p_difficulty text,
  p_score integer,
  p_rate numeric,
  p_rank text,
  p_max_combo integer,
  p_fc boolean,
  p_pp boolean,
  p_chart_rev integer default 1
) returns jsonb
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_hash bytea;
  v_rate numeric(5,2);
  v_combo integer := coalesce(p_max_combo, 0);
  v_fc boolean := coalesce(p_fc, false);
  v_pp boolean := coalesce(p_pp, false);
  v_rev integer := coalesce(p_chart_rev, 1);
  v_old public.dj_gem_scores%rowtype;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token');
  end if;
  if p_song_id is null or p_song_id not in (
    'chef-rap', 'dream-checkpoint', 'first-greeting-b', 'first-train-a',
    'first-travel', 'one-kind-word-b', 'smokefree-a', 'today-cup-smile'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_song');
  end if;
  if p_mode is null or p_mode not in ('4B', '5B', '6B') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_mode');
  end if;
  if p_difficulty is null or p_difficulty not in ('NORMAL', 'HARD', 'MAXIMUM') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_difficulty');
  end if;
  if p_score is null or p_score < 0 or p_score > 1000000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_score');
  end if;
  if p_rate is null or p_rate < 0 or p_rate > 100 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_rate');
  end if;
  if p_rank is null or p_rank not in ('S', 'A', 'B', 'C') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_rank');
  end if;
  if v_combo < 0 or v_combo > 1000000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_combo');
  end if;
  if v_rev < 1 or v_rev > 1000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_chart_rev');
  end if;
  v_rate := round(p_rate, 2);

  v_hash := extensions.digest(p_token, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('dj_gem:' || p_token, 0));

  -- 닉네임을 아직 정하지 않은 기기도 기록은 쌓아 둔다(공개 순위에는 닉네임이 생긴 뒤부터).
  insert into public.dj_gem_players (owner_hash) values (v_hash)
  on conflict (owner_hash) do nothing;

  select * into v_old from public.dj_gem_scores
   where owner_hash = v_hash and song_id = p_song_id and mode = p_mode and difficulty = p_difficulty
   for update;

  if found and not public.dj_gem_better(
       p_score, v_rate, v_fc, v_pp, v_combo,
       v_old.score, v_old.rate, v_old.fc, v_old.pp, v_old.max_combo) then
    return jsonb_build_object('ok', true, 'updated', false,
      'best', jsonb_build_object(
        'song_id', v_old.song_id, 'mode', v_old.mode, 'difficulty', v_old.difficulty,
        'score', v_old.score, 'rate', v_old.rate, 'rank', v_old.rank,
        'max_combo', v_old.max_combo, 'fc', v_old.fc, 'pp', v_old.pp));
  end if;

  insert into public.dj_gem_scores as s
    (owner_hash, song_id, mode, difficulty, score, rate, rank, max_combo, fc, pp, chart_rev, updated_at)
  values
    (v_hash, p_song_id, p_mode, p_difficulty, p_score, v_rate, p_rank, v_combo, v_fc, v_pp, v_rev, now())
  on conflict (owner_hash, song_id, mode, difficulty) do update
    set score = excluded.score, rate = excluded.rate, rank = excluded.rank,
        max_combo = excluded.max_combo, fc = excluded.fc, pp = excluded.pp,
        chart_rev = excluded.chart_rev, updated_at = excluded.updated_at;

  return jsonb_build_object('ok', true, 'updated', true,
    'best', jsonb_build_object(
      'song_id', p_song_id, 'mode', p_mode, 'difficulty', p_difficulty,
      'score', p_score, 'rate', v_rate, 'rank', p_rank,
      'max_combo', v_combo, 'fc', v_fc, 'pp', v_pp));
end;
$$;

-- ── 종합 랭킹: 8곡 최고점 합산 ────────────────────────────
create or replace function public.dj_gem_board_total(p_limit integer default 50)
returns jsonb
language sql stable security definer set search_path = public
as $$
  with per_song as (
    select distinct on (s.owner_hash, s.song_id)
      s.owner_hash, s.song_id, s.score, s.fc, s.pp, s.updated_at
    from public.dj_gem_scores s
    order by s.owner_hash, s.song_id,
      s.score desc, s.rate desc, s.fc desc, s.pp desc, s.max_combo desc, s.updated_at asc
  ),
  totals as (
    select r.owner_hash,
      sum(r.score)::bigint as score,
      count(*)::integer as song_count,
      (count(*) filter (where r.fc))::integer as fc_count,
      (count(*) filter (where r.pp))::integer as pp_count,
      max(r.updated_at) as updated_at
    from per_song r
    group by r.owner_hash
  ),
  ranked as (
    select row_number() over (
        order by t.score desc, t.song_count desc, t.fc_count desc, t.pp_count desc,
          p.nickname_key asc, t.owner_hash asc) as place,
      p.nickname, t.score, t.song_count, t.fc_count, t.pp_count
    from totals t
    join public.dj_gem_players p using (owner_hash)
    where p.nickname is not null
  )
  select jsonb_build_object(
    'ok', true,
    'players', (select count(*) from ranked),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'place', r.place, 'nickname', r.nickname, 'score', r.score,
        'song_count', r.song_count, 'fc_count', r.fc_count, 'pp_count', r.pp_count) order by r.place)
      from (select * from ranked order by place
            limit greatest(1, least(coalesce(p_limit, 50), 200))) r
    ), '[]'::jsonb)
  )
$$;

-- ── 곡별 랭킹: 모드·난이도 필터(둘 다 NULL = 전체) ────────
create or replace function public.dj_gem_board_song(
  p_song_id text,
  p_mode text default null,
  p_difficulty text default null,
  p_limit integer default 50
) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  lim integer := greatest(1, least(coalesce(p_limit, 50), 200));
  out_json jsonb;
begin
  if p_song_id is null or p_song_id not in (
    'chef-rap', 'dream-checkpoint', 'first-greeting-b', 'first-train-a',
    'first-travel', 'one-kind-word-b', 'smokefree-a', 'today-cup-smile'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_song', 'players', 0, 'rows', '[]'::jsonb);
  end if;
  if p_mode is not null and p_mode not in ('4B', '5B', '6B') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_mode', 'players', 0, 'rows', '[]'::jsonb);
  end if;
  if p_difficulty is not null and p_difficulty not in ('NORMAL', 'HARD', 'MAXIMUM') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_difficulty', 'players', 0, 'rows', '[]'::jsonb);
  end if;

  with best as (
    select distinct on (s.owner_hash)
      s.owner_hash, s.score, s.rate, s.rank, s.max_combo, s.fc, s.pp,
      s.mode, s.difficulty, s.chart_rev, s.updated_at
    from public.dj_gem_scores s
    where s.song_id = p_song_id
      and (p_mode is null or s.mode = p_mode)
      and (p_difficulty is null or s.difficulty = p_difficulty)
    order by s.owner_hash,
      s.score desc, s.rate desc, s.fc desc, s.pp desc, s.max_combo desc, s.updated_at asc
  ),
  ranked as (
    select row_number() over (
        order by b.score desc, b.rate desc, b.fc desc, b.pp desc, b.max_combo desc,
          b.updated_at asc, p.nickname_key asc, b.owner_hash asc) as place,
      p.nickname, b.score, b.rate, b.rank as grade, b.max_combo, b.fc, b.pp,
      b.mode, b.difficulty, b.chart_rev
    from best b
    join public.dj_gem_players p using (owner_hash)
    where p.nickname is not null
  )
  select jsonb_build_object(
    'ok', true,
    'players', (select count(*) from ranked),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'place', r.place, 'nickname', r.nickname, 'score', r.score, 'rate', r.rate,
        'rank', r.grade, 'max_combo', r.max_combo, 'fc', r.fc, 'pp', r.pp,
        'mode', r.mode, 'difficulty', r.difficulty, 'chart_rev', r.chart_rev) order by r.place)
      from (select * from ranked order by place limit lim) r
    ), '[]'::jsonb)
  ) into out_json;
  return out_json;
end;
$$;

-- ── 내 순위: 종합(p_song_id NULL) 또는 곡별/필터 ──────────
create or replace function public.dj_gem_my_rank(
  p_token text,
  p_song_id text default null,
  p_mode text default null,
  p_difficulty text default null
) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_hash bytea;
  v_nick text;
  out_json jsonb;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_token');
  end if;
  v_hash := extensions.digest(p_token, 'sha256');
  select nickname into v_nick from public.dj_gem_players where owner_hash = v_hash;

  if p_song_id is null then
    with per_song as (
      select distinct on (s.owner_hash, s.song_id)
        s.owner_hash, s.song_id, s.score, s.fc, s.pp, s.updated_at
      from public.dj_gem_scores s
      order by s.owner_hash, s.song_id,
        s.score desc, s.rate desc, s.fc desc, s.pp desc, s.max_combo desc, s.updated_at asc
    ),
    totals as (
      select r.owner_hash,
        sum(r.score)::bigint as score,
        count(*)::integer as song_count,
        (count(*) filter (where r.fc))::integer as fc_count,
        (count(*) filter (where r.pp))::integer as pp_count,
        max(r.updated_at) as updated_at
      from per_song r
      group by r.owner_hash
    ),
    ranked as (
      select row_number() over (
          order by t.score desc, t.song_count desc, t.fc_count desc, t.pp_count desc,
            p.nickname_key asc, t.owner_hash asc) as place,
        t.owner_hash, p.nickname, t.score, t.song_count, t.fc_count, t.pp_count
      from totals t
      join public.dj_gem_players p using (owner_hash)
      where p.nickname is not null
    )
    select jsonb_build_object(
      'ok', true, 'scope', 'total', 'nickname', v_nick,
      'players', (select count(*) from ranked),
      'ranked', (v_nick is not null and exists (select 1 from ranked where owner_hash = v_hash)),
      'place', (select place from ranked where owner_hash = v_hash),
      'score', (select score from ranked where owner_hash = v_hash),
      'song_count', (select song_count from ranked where owner_hash = v_hash),
      'fc_count', (select fc_count from ranked where owner_hash = v_hash),
      'pp_count', (select pp_count from ranked where owner_hash = v_hash)
    ) into out_json;
    return out_json;
  end if;

  if p_song_id not in (
    'chef-rap', 'dream-checkpoint', 'first-greeting-b', 'first-train-a',
    'first-travel', 'one-kind-word-b', 'smokefree-a', 'today-cup-smile'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_song');
  end if;
  if p_mode is not null and p_mode not in ('4B', '5B', '6B') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_mode');
  end if;
  if p_difficulty is not null and p_difficulty not in ('NORMAL', 'HARD', 'MAXIMUM') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_difficulty');
  end if;

  with best as (
    select distinct on (s.owner_hash)
      s.owner_hash, s.score, s.rate, s.rank, s.max_combo, s.fc, s.pp,
      s.mode, s.difficulty, s.chart_rev, s.updated_at
    from public.dj_gem_scores s
    where s.song_id = p_song_id
      and (p_mode is null or s.mode = p_mode)
      and (p_difficulty is null or s.difficulty = p_difficulty)
    order by s.owner_hash,
      s.score desc, s.rate desc, s.fc desc, s.pp desc, s.max_combo desc, s.updated_at asc
  ),
  ranked as (
    select row_number() over (
        order by b.score desc, b.rate desc, b.fc desc, b.pp desc, b.max_combo desc,
          b.updated_at asc, p.nickname_key asc, b.owner_hash asc) as place,
      b.owner_hash, p.nickname, b.score, b.rate, b.rank as grade, b.max_combo, b.fc, b.pp,
      b.mode, b.difficulty, b.chart_rev
    from best b
    join public.dj_gem_players p using (owner_hash)
    where p.nickname is not null
  )
  select jsonb_build_object(
    'ok', true, 'scope', 'song', 'song_id', p_song_id, 'nickname', v_nick,
    'players', (select count(*) from ranked),
    'ranked', (v_nick is not null and exists (select 1 from ranked where owner_hash = v_hash)),
    'place', (select place from ranked where owner_hash = v_hash),
    'score', (select score from ranked where owner_hash = v_hash),
    'rate', (select rate from ranked where owner_hash = v_hash),
    'rank', (select grade from ranked where owner_hash = v_hash),
    'max_combo', (select max_combo from ranked where owner_hash = v_hash),
    'fc', (select fc from ranked where owner_hash = v_hash),
    'pp', (select pp from ranked where owner_hash = v_hash),
    'mode', (select mode from ranked where owner_hash = v_hash),
    'difficulty', (select difficulty from ranked where owner_hash = v_hash),
    'chart_rev', (select chart_rev from ranked where owner_hash = v_hash)
  ) into out_json;
  return out_json;
end;
$$;

-- ── 권한 ──────────────────────────────────────────────────
revoke all on function public.dj_gem_better(integer, numeric, boolean, boolean, integer, integer, numeric, boolean, boolean, integer) from public, anon, authenticated;
revoke all on function public.dj_gem_profile(text, text) from public, anon, authenticated;
revoke all on function public.dj_gem_submit(text, text, text, text, integer, numeric, text, integer, boolean, boolean, integer) from public, anon, authenticated;
revoke all on function public.dj_gem_board_total(integer) from public, anon, authenticated;
revoke all on function public.dj_gem_board_song(text, text, text, integer) from public, anon, authenticated;
revoke all on function public.dj_gem_my_rank(text, text, text, text) from public, anon, authenticated;

grant execute on function public.dj_gem_profile(text, text) to anon, authenticated;
grant execute on function public.dj_gem_submit(text, text, text, text, integer, numeric, text, integer, boolean, boolean, integer) to anon, authenticated;
grant execute on function public.dj_gem_board_total(integer) to anon, authenticated;
grant execute on function public.dj_gem_board_song(text, text, text, integer) to anon, authenticated;
grant execute on function public.dj_gem_my_rank(text, text, text, text) to anon, authenticated;

commit;
