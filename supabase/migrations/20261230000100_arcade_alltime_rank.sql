-- 오락실 순위를 주간 초기화 없이 누적으로 바꾼다(선생님 말씀, 2026-12-29).
-- 표와 기록은 그대로 두고 함수가 읽는 방법만 바꾼다. 지우거나 고치는 기록은 없다.
-- 함수 이름과 인자, 응답 모양이 같아서 지금 학생용 화면과 서버 함수도 그대로 동작한다.
-- 주(week)와 달(month) 칸에는 앞으로도 언제 세운 기록인지 남는다. 순위에서는 기기마다 최고 기록 하나만 쓴다.

-- ── 1번 60초 블록 탑: 리뉴얼 ─────────────────────────────────────────
create or replace function public.bt2_weekly_board(p_week_start date)
 returns table(player_id uuid, nickname text, score integer, floors integer, created_at timestamp with time zone)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select b.player_id, b.nickname, b.score, b.floors, b.created_at
    from (
      select distinct on (s.player_id) s.player_id, s.nickname, s.score, s.floors, s.created_at
        from block_tower_2_private.weekly_scores as s
       order by s.player_id, s.score desc, s.floors desc, s.created_at asc
    ) as b
   order by b.score desc, b.floors desc, b.created_at asc
   limit 20;
$function$;

create or replace function public.bt2_weekly_personal(p_player uuid, p_week_start date)
 returns table(nickname text, score integer, floors integer, created_at timestamp with time zone)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select s.nickname, s.score, s.floors, s.created_at
    from block_tower_2_private.weekly_scores as s
   where s.player_id = p_player
   order by s.score desc, s.floors desc, s.created_at asc
   limit 1;
$function$;

create or replace function public.bt2_weekly_submit(p_round_id uuid, p_player uuid, p_nickname text, p_score integer, p_floors integer)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_round block_tower_2_private.rounds%rowtype;
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_now timestamptz := clock_timestamp();
  v_old_score integer;
  v_old_floors integer;
  v_rank integer;
begin
  select r.* into v_round
    from block_tower_2_private.rounds as r
   where r.round_id = p_round_id and r.player_id = p_player
   for update;
  if not found then
    return jsonb_build_object('saved', false, 'reason', 'round');
  end if;
  if v_round.used_at is not null then
    return jsonb_build_object('saved', false, 'reason', 'used');
  end if;
  if v_round.expires_at <= v_now then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'expired');
  end if;
  if not public.bt2_weekly_nickname_ok(v_nickname) then
    return jsonb_build_object('saved', false, 'reason', 'nickname');
  end if;
  if p_score is null or p_score < 1 or p_score > 1000000 or p_floors is null or p_floors < 0 or p_floors > 1000 then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'score');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('bt2:' || p_player::text, 0));
  -- 내 최고 기록은 모든 주를 통틀어 비교한다.
  select s.score, s.floors into v_old_score, v_old_floors
    from block_tower_2_private.weekly_scores as s
   where s.player_id = p_player
   order by s.score desc, s.floors desc
   limit 1;
  if found and (p_score < v_old_score or (p_score = v_old_score and p_floors <= v_old_floors)) then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'personal');
  end if;

  select count(distinct s.player_id)::integer + 1 into v_rank
    from block_tower_2_private.weekly_scores as s
   where s.player_id <> p_player
     and (
       s.score > p_score
       or (s.score = p_score and s.floors > p_floors)
       or (s.score = p_score and s.floors = p_floors and s.created_at <= v_round.issued_at)
     );
  if v_rank > 20 then
    update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
    return jsonb_build_object('saved', false, 'reason', 'rank');
  end if;

  insert into block_tower_2_private.weekly_scores (player_id, week_start, nickname, score, floors, created_at)
  values (p_player, v_round.week_start, v_nickname, p_score, p_floors, v_now)
  on conflict (player_id, week_start) do update
     set nickname = excluded.nickname,
         score = excluded.score,
         floors = excluded.floors,
         created_at = excluded.created_at
   where excluded.score > block_tower_2_private.weekly_scores.score
      or (excluded.score = block_tower_2_private.weekly_scores.score and excluded.floors > block_tower_2_private.weekly_scores.floors);

  update block_tower_2_private.rounds set used_at = v_now where round_id = v_round.round_id;
  return jsonb_build_object('saved', true, 'rank', v_rank);
end;
$function$;

-- ── 4번 서광 타워: 5공항 누적 점수 순위 ──────────────────────────────
-- 관제 일정은 주마다 새로 짜이므로 등록 확인(주 번호)은 그대로 두고, 순위판만 모든 주를 합친다.
create or replace function public.sta_campaign_board_v8(p_week text)
 returns table(rank integer, entry_id uuid, nickname text, score integer, clear integer)
 language sql
 stable security definer
 set search_path to ''
as $function$
 select (row_number() over(order by b.score desc,b.achieved,b.entry_id))::int,b.entry_id,b.nickname,b.score,b.clear
 from (
  select distinct on (s.device) s.entry_id,s.nickname,s.score,s.clear,s.achieved
  from arcade_sta.campaign_v8_scores s
  order by s.device,s.score desc,s.achieved,s.entry_id
 ) b
 order by b.score desc,b.achieved,b.entry_id limit 20
$function$;

create or replace function public.sta_campaign_save_v8(p_token uuid, p_device uuid, p_week text, p_nickname text, p_score integer, p_clear integer)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare t arcade_sta.campaign_v8_tokens; eid uuid; best integer; saved boolean:=false; output jsonb;
begin
 if p_week is distinct from to_char(timezone('Asia/Seoul',statement_timestamp()),'IYYY-"W"IW') then return null; end if;
 select * into t from arcade_sta.campaign_v8_tokens where token=p_token and device=p_device and week=p_week for update;
 if not found or t.checked is null or t.checked<statement_timestamp()-interval '30 seconds' then return null; end if;
 if t.result is not null then return t.result; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('sta-campaign-v8-save'),pg_catalog.hashtext(p_device::text));
 -- 내 최고 기록은 모든 주를 통틀어 비교한다.
 select s.score,s.entry_id into best,eid from arcade_sta.campaign_v8_scores s where s.device=t.device order by s.score desc,s.achieved,s.entry_id limit 1;
 if best is null or p_score>best then
  insert into arcade_sta.campaign_v8_scores as s(week,device,nickname,score,clear)
  values(t.week,t.device,p_nickname,p_score,p_clear)
  on conflict(week,device) do update set nickname=excluded.nickname,score=excluded.score,clear=excluded.clear,achieved=clock_timestamp()
  returning s.entry_id into eid;
  saved:=true;
 end if;
 output:=jsonb_build_object('saved',saved,'entry_id',eid,'score',p_score,'clear',p_clear,'week',t.week);
 update arcade_sta.campaign_v8_tokens set result=output where token=t.token;
 return output;
end $function$;

-- ── 4번 서광 타워: 공항별 단판 순위 ─────────────────────────────────
create or replace function public.sta_solo_board_v1(p_week text, p_airport smallint)
 returns jsonb
 language sql
 stable
 set search_path to ''
as $function$
 select coalesce(jsonb_agg(jsonb_build_object('nickname',nickname,'score',score,'clear',clear) order by score desc,clear desc,saved_at,device),'[]'::jsonb)
 from (
  select nickname,score,clear,saved_at,device from (
   select distinct on (s.device) s.nickname,s.score,s.clear,s.saved_at,s.device
   from public.sta_solo_scores_v1 s where s.airport=p_airport
   order by s.device,s.score desc,s.clear desc,s.saved_at
  ) best order by score desc,clear desc,saved_at,device limit 20
 ) ranked
$function$;

create or replace function public.sta_solo_save_v1(p_device uuid, p_airport smallint, p_week text, p_token uuid, p_nickname text, p_score integer, p_clear integer, p_ticks integer)
 returns jsonb
 language plpgsql
 set search_path to ''
as $function$
declare prev record; changed boolean:=false; best integer;
begin
 if p_ticks not between 5400 and 13800 or p_week is distinct from to_char(timezone('Asia/Seoul',clock_timestamp()),'IYYY-"W"IW') then return null; end if;
 update public.sta_solo_tickets_v1 set consumed=true
 where device=p_device and airport=p_airport and week=p_week and token=p_token and not consumed
 and opened_at between clock_timestamp()-interval '45 minutes' and clock_timestamp()-make_interval(secs=>p_ticks/30.0-1);
 if not found then return null; end if;
 -- 내 최고 기록은 모든 주를 통틀어 비교한다.
 select s.score,s.clear into prev from public.sta_solo_scores_v1 s where s.airport=p_airport and s.device=p_device order by s.score desc,s.clear desc limit 1;
 if not found or (p_score,p_clear)>(prev.score,prev.clear) then
  insert into public.sta_solo_scores_v1 as s(week,airport,device,nickname,score,clear)
  values(p_week,p_airport,p_device,p_nickname,p_score,p_clear)
  on conflict(week,airport,device) do update set nickname=excluded.nickname,score=excluded.score,clear=excluded.clear,saved_at=clock_timestamp();
  changed:=true;
 end if;
 select max(score) into best from public.sta_solo_scores_v1 where airport=p_airport and device=p_device;
 return jsonb_build_object('saved',changed,'score',best);
end
$function$;

-- ── 5번 소프트콘 ───────────────────────────────────────────────────
-- 'week'는 로비의 20위까지, 'month'는 게임 안의 5위까지다. 둘 다 이제 모든 기간의 최고 기록을 준다.
create or replace function public.softcone_public_board(p_period text, p_start date)
 returns table(nickname text, price integer, height integer, shape_score integer)
 language sql
 stable security definer
 set search_path to ''
as $function$
 select b.nickname,b.price,b.height,b.shape_score from (
  select distinct on (r.device) r.device,r.nickname,r.price,r.height,r.shape_score,r.sequence
  from softcone_public_rank.records as r
  order by r.device,r.price desc,r.shape_score desc,r.sequence asc
 ) b
 order by b.price desc,b.shape_score desc,b.sequence asc
 limit (case when p_period='week' then 20 else 5 end);
$function$;

create or replace function public.softcone_public_save(p_week date, p_month date, p_device uuid, p_attempt uuid, p_nickname text, p_height integer, p_price integer, p_shape_score integer)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
 changed boolean;
begin
 insert into softcone_public_rank.attempts (device,attempt)
 values (p_device,p_attempt) on conflict do nothing;
 if not found then
  return (select a.saved from softcone_public_rank.attempts a
   where a.device=p_device and a.attempt=p_attempt);
 end if;

 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('softcone:'||p_device::text,0));
 -- 누적 최고를 넘었는지로 답한다. 주와 달 칸에는 전처럼 그 기간의 최고 기록도 남긴다.
 changed:=not exists (select 1 from softcone_public_rank.records r
  where r.device=p_device and (r.price,r.shape_score)>=(p_price,p_shape_score));

 insert into softcone_public_rank.records as r
  (period,starts_on,device,nickname,height,price,shape_score)
 select period,starts_on,p_device,p_nickname,p_height,p_price,p_shape_score
 from (values ('month',p_month),('week',p_week)) as buckets(period,starts_on)
 order by period
 on conflict (period,starts_on,device) do update set
  nickname=excluded.nickname,height=excluded.height,price=excluded.price,
  shape_score=excluded.shape_score,sequence=excluded.sequence
 where (excluded.price,excluded.shape_score)>(r.price,r.shape_score);
 update softcone_public_rank.attempts set saved=changed
 where device=p_device and attempt=p_attempt;
 return changed;
end;
$function$;

-- ── 16번 블록 삼총사 ───────────────────────────────────────────────
create or replace function block_trio_private.submit_at(p_owner text, p_ticket uuid, p_nickname text, p_score integer, p_now timestamp with time zone)
 returns jsonb
 language plpgsql
 set search_path to ''
as $function$
declare
  h bytea; t block_trio_private.tickets%rowtype; mine record; cap record;
  this_week date := block_trio_private.week_of(p_now); placement bigint;
begin
  if p_owner is null or p_owner !~ '^[a-f0-9]{64}$' or p_ticket is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  h := extensions.digest(p_owner, 'sha256');
  perform pg_advisory_xact_lock(hashtextextended('block_trio:' || p_owner, 0));
  select * into t from block_trio_private.tickets where ticket = p_ticket and owner_hash = h for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;

  -- 이미 쓴 ticket은 응답이 끊겨 다시 보낸 판이다: 저장하지 않고 지금 기록으로 답한다.
  if not t.used then
    if p_now > t.started_at + interval '2 hours' then return jsonb_build_object('ok', false, 'reason', 'invalid_round'); end if;
    select * into cap from block_trio_private.limits(t.game);
    -- 확인이 놀이보다 조금 늦게 발급될 수 있어 10초를 더 쳐 준다.
    if p_score is null or p_score < 1 or p_score > cap.top
       or p_score > cap.per_second * (extract(epoch from p_now - t.started_at) + 10) then
      return jsonb_build_object('ok', false, 'reason', 'invalid_round');
    end if;
    if not block_trio_private.valid_nickname(p_nickname) then return jsonb_build_object('ok', false, 'reason', 'nickname_invalid'); end if;
    begin
      insert into block_trio_private.players (owner_hash, nickname) values (h, p_nickname)
      on conflict (owner_hash) do update set nickname = excluded.nickname;
    exception when unique_violation then
      return jsonb_build_object('ok', false, 'reason', 'nickname_in_use');
    end;
    insert into block_trio_private.scores as s (week, game, owner_hash, score, updated_at)
    values (this_week, t.game, h, p_score, p_now)
    on conflict (week, game, owner_hash) do update
      set score = excluded.score, updated_at = excluded.updated_at
      where excluded.score > s.score;
    update block_trio_private.tickets set used = true, used_week = this_week where ticket = p_ticket;
  end if;

  -- 누적 순위: 모든 주를 통틀어 기기마다 가장 높은 기록 하나로 줄을 세운다.
  select s.score, s.updated_at into mine from block_trio_private.scores s
  where s.game = t.game and s.owner_hash = h order by s.score desc, s.updated_at limit 1;
  select count(*) + 1 into placement from (
    select distinct on (s.owner_hash) s.owner_hash, s.score, s.updated_at from block_trio_private.scores s
    where s.game = t.game and s.owner_hash <> h order by s.owner_hash, s.score desc, s.updated_at
  ) o
  where o.score > mine.score or (o.score = mine.score and (o.updated_at, o.owner_hash) < (mine.updated_at, h));
  return jsonb_build_object('ok', true, 'best', mine.score, 'place', placement,
    'nickname', (select nickname from block_trio_private.players where owner_hash = h));
end;
$function$;

create or replace function public.block_trio_board(p_game text)
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  select coalesce(jsonb_agg(jsonb_build_object('place', r.place, 'nickname', r.nickname, 'score', r.score) order by r.place), '[]'::jsonb)
  from (
    select row_number() over (order by b.score desc, b.updated_at, b.owner_hash) as place, p.nickname, b.score
    from (
      select distinct on (s.owner_hash) s.owner_hash, s.score, s.updated_at from block_trio_private.scores s
      where s.game = p_game order by s.owner_hash, s.score desc, s.updated_at
    ) b
    join block_trio_private.players p using (owner_hash)
    order by place limit 20
  ) r
$function$;

create or replace function public.block_trio_tops()
 returns jsonb
 language sql
 stable security definer
 set search_path to ''
as $function$
  select coalesce(jsonb_object_agg(r.game, jsonb_build_object('nickname', r.nickname, 'score', r.score)), '{}'::jsonb)
  from (
    select distinct on (s.game) s.game, p.nickname, s.score
    from block_trio_private.scores s
    join block_trio_private.players p using (owner_hash)
    order by s.game, s.score desc, s.updated_at, s.owner_hash
  ) r
$function$;
