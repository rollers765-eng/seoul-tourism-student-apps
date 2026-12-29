-- 2번 애니팡팡고와 1번의 옛 게임(1탄 60초 블록 탑) 누적 순위.
-- 두 게임의 순위는 저장소 밖 서버가 주마다 새로 시작했다. 같은 요청과 응답을 받는 서버 함수
-- arcade-classic-rank로 옮기고, 기록은 여기에 초기화 없이 쌓는다. 새 표와 함수만 더하고 다른 게임은 건드리지 않는다.
create schema arcade_classic_private;
revoke all on schema arcade_classic_private from public, anon, authenticated;

create table arcade_classic_private.rounds (
  token uuid primary key default gen_random_uuid(),
  game text not null check (game in ('pop','tower')),
  player uuid not null,
  seed bigint not null check (seed between 1 and 21474836479),
  issued_at timestamptz not null default clock_timestamp()
);
create index arcade_classic_rounds_player on arcade_classic_private.rounds (player, issued_at);
create index arcade_classic_rounds_age on arcade_classic_private.rounds (issued_at);

-- 한 기기를 여럿이 쓰면 별명마다 한 줄씩 남겨, 뒤에 한 친구가 앞 친구 기록을 지우지 않는다.
create table arcade_classic_private.scores (
  game text not null check (game in ('pop','tower')),
  player uuid not null,
  nickname text not null check (nickname ~ '^[가-힣A-Za-z0-9_-]{2,12}$'),
  score integer not null check (score between 1 and 1000000),
  achieved timestamptz not null default clock_timestamp(),
  primary key (game, player, nickname)
);
create index arcade_classic_scores_order on arcade_classic_private.scores (game, score desc, achieved);

alter table arcade_classic_private.rounds enable row level security;
alter table arcade_classic_private.scores enable row level security;
revoke all on all tables in schema arcade_classic_private from public, anon, authenticated;

create function public.arcade_classic_start(p_game text, p_player uuid, p_seed bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare issued uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('arcade_classic:' || p_player::text, 0));
  -- 지난 시작표만 치운다. 점수는 어디에서도 지우지 않는다.
  delete from arcade_classic_private.rounds where token in (
    select token from arcade_classic_private.rounds where issued_at < clock_timestamp() - interval '1 day'
    order by issued_at limit 200 for update skip locked
  );
  if (select count(*) from arcade_classic_private.rounds where player = p_player and issued_at > clock_timestamp() - interval '1 hour') >= 90 then
    return null;
  end if;
  insert into arcade_classic_private.rounds (game, player, seed) values (p_game, p_player, p_seed) returning token into issued;
  return issued;
end $$;

-- 시작표는 2시간 동안 쓸 수 있다. 같은 판에서 단계를 더 깨면 같은 표로 더 높은 점수를 다시 올릴 수 있다.
create function public.arcade_classic_round(p_game text, p_token uuid, p_player uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('seed', r.seed, 'elapsed_ms', floor(extract(epoch from clock_timestamp() - r.issued_at) * 1000)::bigint)
  from arcade_classic_private.rounds r
  where r.token = p_token and r.game = p_game and r.player = p_player
    and r.issued_at > clock_timestamp() - interval '2 hours'
$$;

create function public.arcade_classic_board(p_game text, p_player uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with ranked as (
    select row_number() over (order by s.score desc, s.achieved, s.player, s.nickname) as rank, s.player, s.nickname, s.score
    from arcade_classic_private.scores s where s.game = p_game
  )
  select jsonb_build_object(
    'entries', coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'nickname', nickname, 'score', score) order by rank) from ranked where rank <= 20), '[]'::jsonb),
    'mine', (select jsonb_build_object('rank', rank, 'nickname', nickname, 'score', score) from ranked where player = p_player order by rank limit 1)
  )
$$;

create function public.arcade_classic_save(p_game text, p_token uuid, p_player uuid, p_nickname text, p_score integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare changed integer; own integer; own_at timestamptz; place bigint;
begin
  if public.arcade_classic_round(p_game, p_token, p_player) is null then return null; end if;
  insert into arcade_classic_private.scores as s (game, player, nickname, score) values (p_game, p_player, p_nickname, p_score)
  on conflict (game, player, nickname) do update set score = excluded.score, achieved = clock_timestamp()
  where excluded.score > s.score;
  get diagnostics changed = row_count;
  select s.score, s.achieved into own, own_at from arcade_classic_private.scores s where s.game = p_game and s.player = p_player and s.nickname = p_nickname;
  select count(*) + 1 into place from arcade_classic_private.scores s
  where s.game = p_game and (s.player, s.nickname) <> (p_player, p_nickname)
    and (s.score > own or (s.score = own and (s.achieved, s.player, s.nickname) < (own_at, p_player, p_nickname)));
  return jsonb_build_object('saved', changed = 1, 'mine', jsonb_build_object('rank', place, 'nickname', p_nickname, 'score', own));
end $$;

revoke all on function public.arcade_classic_start(text, uuid, bigint), public.arcade_classic_round(text, uuid, uuid),
  public.arcade_classic_board(text, uuid), public.arcade_classic_save(text, uuid, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.arcade_classic_start(text, uuid, bigint), public.arcade_classic_round(text, uuid, uuid),
  public.arcade_classic_board(text, uuid), public.arcade_classic_save(text, uuid, uuid, text, integer) to service_role;
