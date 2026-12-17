create table public.sta_solo_tickets_v1 (
 device uuid not null, airport smallint not null check(airport between 1 and 5),
 token uuid not null unique default gen_random_uuid(), week text not null,
 opened_at timestamptz not null default clock_timestamp(), consumed boolean not null default false,
 primary key(device,airport)
);
create table public.sta_solo_scores_v1 (
 week text not null, airport smallint not null check(airport between 1 and 5), device uuid not null,
 nickname text not null check (char_length(nickname) between 2 and 10),
 score integer not null check (score between 1 and 50000), clear integer not null check (clear between 1 and 100),
 saved_at timestamptz not null default clock_timestamp(),
 primary key(week,airport,device)
);
create index sta_solo_order_v1 on public.sta_solo_scores_v1(week,airport,score desc,clear desc,saved_at,device);
alter table public.sta_solo_tickets_v1 enable row level security;
alter table public.sta_solo_scores_v1 enable row level security;
revoke all on public.sta_solo_tickets_v1,public.sta_solo_scores_v1 from public,anon,authenticated;
grant select, insert, update on public.sta_solo_tickets_v1,public.sta_solo_scores_v1 to service_role;

create function public.sta_solo_begin_v1(p_device uuid,p_airport smallint,p_week text)
returns jsonb language sql set search_path='' as $$
insert into public.sta_solo_tickets_v1 as t (device,airport,week) 
 select p_device,p_airport,p_week
 where p_week=to_char(timezone('Asia/Seoul',clock_timestamp()),'IYYY-"W"IW')
on conflict(device,airport) do update
 set token=gen_random_uuid(),week=excluded.week,opened_at=clock_timestamp(),consumed=false
 where t.opened_at <= clock_timestamp()-interval '10 seconds' or t.week<>excluded.week
returning jsonb_build_object('token',token,'week',week)
$$;
create function public.sta_solo_gate_v1(p_device uuid,p_airport smallint,p_week text,p_token uuid)
returns boolean language sql set search_path='' as $$
 select exists (select 1 from public.sta_solo_tickets_v1
 where device=p_device and airport=p_airport and week=p_week and token=p_token
 and not consumed and opened_at between clock_timestamp()-interval '45 minutes' and clock_timestamp()-interval '179 seconds')
$$;
create function public.sta_solo_save_v1(p_device uuid,p_airport smallint,p_week text,p_token uuid,p_nickname text,p_score integer,p_clear integer,p_ticks integer)
returns jsonb language plpgsql set search_path='' as $$
declare changed integer; best integer;
begin
 if p_ticks not between 5400 and 13800 or p_week is distinct from to_char(timezone('Asia/Seoul',clock_timestamp()),'IYYY-"W"IW') then return null; end if;
 update public.sta_solo_tickets_v1 set consumed=true
 where device=p_device and airport=p_airport and week=p_week and token=p_token and not consumed
 and opened_at between clock_timestamp()-interval '45 minutes' and clock_timestamp()-make_interval(secs=>p_ticks/30.0-1);
 if not found then return null; end if;
 insert into public.sta_solo_scores_v1 as s(week,airport,device,nickname,score,clear)
 values(p_week,p_airport,p_device,p_nickname,p_score,p_clear)
 on conflict(week,airport,device) do update set nickname=excluded.nickname,score=excluded.score,clear=excluded.clear,saved_at=clock_timestamp()
 where (excluded.score,excluded.clear)>(s.score,s.clear);
 get diagnostics changed = row_count;
 select score into best from public.sta_solo_scores_v1 where week=p_week and airport=p_airport and device=p_device;
 return jsonb_build_object('saved',changed=1,'score',best);
end
$$;
create function public.sta_solo_board_v1(p_week text,p_airport smallint)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('nickname',nickname,'score',score,'clear',clear) order by score desc,clear desc,saved_at,device),'[]'::jsonb)
 from (select nickname,score,clear,saved_at,device from public.sta_solo_scores_v1 where week=p_week and airport=p_airport order by score desc,clear desc,saved_at,device limit 20) ranked
$$;
revoke all on function public.sta_solo_begin_v1(uuid,smallint,text),public.sta_solo_gate_v1(uuid,smallint,text,uuid),public.sta_solo_save_v1(uuid,smallint,text,uuid,text,integer,integer,integer),public.sta_solo_board_v1(text,smallint) from public,anon,authenticated;
grant execute on function public.sta_solo_begin_v1(uuid,smallint,text),public.sta_solo_gate_v1(uuid,smallint,text,uuid),public.sta_solo_save_v1(uuid,smallint,text,uuid,text,integer,integer,integer),public.sta_solo_board_v1(text,smallint) to service_role;
