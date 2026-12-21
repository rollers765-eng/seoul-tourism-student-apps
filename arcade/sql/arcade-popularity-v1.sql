create schema arcade_popularity;
revoke all on schema arcade_popularity from public, anon, authenticated;
create table arcade_popularity.launches (
  hour_at timestamptz not null,
  game smallint not null check (game between 1 and 14),
  launches bigint not null check (launches > 0),
  primary key (hour_at,game)
);
alter table arcade_popularity.launches enable row level security;

create function public.arcade_launch_v1(p_game integer) returns void
language sql volatile security definer set search_path='' as $$
  insert into arcade_popularity.launches(hour_at,game,launches)
  select date_trunc('hour',now()),p_game,1 where p_game between 1 and 14
  on conflict(hour_at,game)
  do update set launches=arcade_popularity.launches.launches+1;
$$;

create function public.arcade_top_v1()
returns table(game smallint,launches bigint)
language sql stable security definer set search_path='' as $$
  select l.game, sum(l.launches)::bigint
  from arcade_popularity.launches l
  where l.hour_at>date_trunc('hour',now())-interval '7 days'
  group by l.game
  order by sum(l.launches) desc, l.game asc;
$$;

revoke all on function public.arcade_launch_v1(integer),public.arcade_top_v1() from public,anon,authenticated;
grant execute on function public.arcade_launch_v1(integer),public.arcade_top_v1() to anon,authenticated;
