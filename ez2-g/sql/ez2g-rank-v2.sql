create schema if not exists ez2g_records;
revoke all on schema ez2g_records from public, anon, authenticated;
create table ez2g_records.players (
  id bigint generated always as identity primary key,
  token_hash bytea not null unique,
  nickname text not null,
  nickname_key text generated always as (lower(nickname)) stored unique,
  renamed_at timestamptz
);
create table ez2g_records.charts (
  chart text not null, mode text not null, song text not null,
  note_count int not null, max_bonus int not null,
  primary key(chart,mode)
);
create table ez2g_records.runs (
  run_id uuid primary key, player bigint not null references ez2g_records.players(id),
  chart text not null, mode text not null, score int not null, combo int not null,
  played_at timestamptz not null default now(),
  foreign key(chart,mode) references ez2g_records.charts(chart,mode)
);
create index ez2g_run_owner_recent on ez2g_records.runs(player,played_at desc);
create index ez2g_run_chart_best on ez2g_records.runs(chart,mode,player,score desc);
alter table ez2g_records.players enable row level security;
alter table ez2g_records.charts enable row level security;
alter table ez2g_records.runs enable row level security;
insert into ez2g_records.charts(chart,song,mode,note_count,max_bonus) values ('growing-idol','growing-idol','easy',139,260),
('growing-idol','growing-idol','normal',311,260),
('this-is-the-way','this-is-the-way','easy',141,240),
('this-is-the-way','this-is-the-way','normal',247,240),
('growing-band','growing-band','easy',140,240),
('growing-band','growing-band','normal',291,240),
('growing-idol-bass-pedal','growing-idol','easy',143,260),
('growing-idol-bass-pedal','growing-idol','normal',318,260),
('this-is-the-way-bass-pedal','this-is-the-way','easy',149,360),
('this-is-the-way-bass-pedal','this-is-the-way','normal',262,480),
('growing-band-bass-pedal','growing-band','easy',144,240),
('growing-band-bass-pedal','growing-band','normal',298,240);

-- Server derives ownership from a 256-bit per-browser capability, never from the public nickname.
create function ez2g_records.player_for(p_token text) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare k bytea; pid bigint;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'invalid player token'; end if;
  k := pg_catalog.sha256(pg_catalog.decode(p_token,'hex'));
  insert into ez2g_records.players(token_hash,nickname)
    values(k,'서광DJ-' || translate(substr(encode(k,'hex'),1,10),'0123456789abcdef','ABCDEFGHJKLMNPQR'))
    on conflict(token_hash) do nothing;
  select id into pid from ez2g_records.players where token_hash=k for update;
  return pid;
end $$;
revoke all on function ez2g_records.player_for(text) from public, anon, authenticated;

create function public.ez2g_profile_v2(p_token text,p_nickname text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare pid bigint; label text;
begin
  pid := ez2g_records.player_for(p_token);
  if p_nickname is not null then
    label := regexp_replace(trim(p_nickname),' +',' ','g');
    if label !~ '^[가-힣A-Za-z0-9 _-]{2,16}$' or label !~ '[가-힣A-Za-z]' or label ~ '[0-9]{5}' then
      raise exception 'invalid nickname';
    end if;
    if exists(select 1 from ez2g_records.players where id=pid and renamed_at > now()-interval '10 seconds') then
      raise exception 'rename rate limit';
    end if;
    update ez2g_records.players set nickname=label,renamed_at=now() where id=pid and nickname<>label;
  end if;
  return (select nickname from ez2g_records.players where id=pid);
end $$;

create function public.ez2g_record_v2(p_token text,p_run uuid,p_chart text,p_mode text,p_counts int[],p_bonus int,p_combo int) returns int
language plpgsql security definer set search_path = '' as $$
declare c ez2g_records.charts%rowtype; pid bigint; pts int; saved int; n int;
begin
  select * into c from ez2g_records.charts where chart=p_chart and mode=p_mode;
  if not found or p_run is null or cardinality(p_counts) is distinct from 6 or array_lower(p_counts,1) <> 1
    or p_bonus is null or p_bonus<0 or p_bonus>c.max_bonus or p_bonus%10<>0 or p_combo is null then
    raise exception 'invalid run';
  end if;
  if exists(select 1 from unnest(p_counts) g where g is null or g<0 or g>c.note_count) then raise exception 'invalid judgment counts'; end if;
  select sum(g) into n from unnest(p_counts) g;
  if n<c.note_count-5 or n>c.note_count or p_combo<0 or p_combo>n-p_counts[6] then raise exception 'invalid judgments or combo'; end if;
  pts := p_counts[1]*100+p_counts[2]*85+p_counts[3]*70+p_counts[4]*55+p_counts[5]*40+p_bonus;
  pid := ez2g_records.player_for(p_token);
  select score into saved from ez2g_records.runs where run_id=p_run and player=pid;
  if found then return saved; end if;
  if (select count(*) from (select 1 from ez2g_records.runs where player=pid and played_at>now()-interval '1 minute' limit 12) q)>=12 then
    raise exception 'record rate limit';
  end if;
  insert into ez2g_records.runs(run_id,player,chart,mode,score,combo)
    values(p_run,pid,p_chart,p_mode,pts,p_combo);
  return pts;
end $$;

create function public.ez2g_leaderboard_v2(p_song text default null)
returns table(nickname text,score bigint,played bigint,songs bigint)
language sql stable security definer set search_path = '' as $$
  with best as (
    select r.player,c.song,max(r.score) as score,count(*) as plays
    from ez2g_records.runs r join ez2g_records.charts c using(chart,mode)
    where p_song is null or c.song=p_song group by r.player,c.song
  ), totals as (
    select player,sum(best.score) as score,sum(plays)::bigint as played,count(*) as songs
    from best group by player
  )
  select p.nickname,t.score,t.played,t.songs from totals t join ez2g_records.players p on p.id=t.player
  order by t.score desc,t.songs desc,p.nickname_key,t.player limit 20
$$;
revoke all on function public.ez2g_profile_v2(text,text),public.ez2g_record_v2(text,uuid,text,text,int[],int,int),public.ez2g_leaderboard_v2(text) from public, anon, authenticated;
grant execute on function public.ez2g_profile_v2(text,text),public.ez2g_record_v2(text,uuid,text,text,int[],int,int),public.ez2g_leaderboard_v2(text) to anon, authenticated;
