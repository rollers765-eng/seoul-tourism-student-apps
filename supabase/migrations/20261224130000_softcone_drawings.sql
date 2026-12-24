-- 5번 소프트콘: 똑같은 그림은 순위에 한 번만 올린다.
-- 기존 기록과 기존 함수(softcone_public_save)는 바꾸지 않는다.
begin;

create table softcone_public_rank.drawings (
 drawing text primary key check (drawing ~ '^[0-9a-f]{64}$'),
 device uuid not null,
 attempt uuid not null
);
alter table softcone_public_rank.drawings enable row level security;
revoke all on softcone_public_rank.drawings from public, anon, authenticated;

create function public.softcone_public_save_drawing(
 p_week date,p_month date,p_device uuid,p_attempt uuid,p_nickname text,
 p_height integer,p_price integer,p_shape_score integer,p_drawing text
) returns text
language plpgsql security definer set search_path = ''
as $$
begin
 insert into softcone_public_rank.drawings (drawing,device,attempt)
 values (p_drawing,p_device,p_attempt) on conflict (drawing) do nothing;
 -- 같은 판을 다시 보낸 것(응답을 못 받았을 때)은 중복이 아니다.
 if not found and not exists (select 1 from softcone_public_rank.drawings d
   where d.drawing=p_drawing and d.device=p_device and d.attempt=p_attempt) then
  return 'duplicate';
 end if;
 return case when public.softcone_public_save(p_week,p_month,p_device,p_attempt,p_nickname,
  p_height,p_price,p_shape_score) then 'saved' else 'kept' end;
end;
$$;
revoke all on function public.softcone_public_save_drawing(date,date,uuid,uuid,text,integer,integer,integer,text)
 from public, anon, authenticated;
grant execute on function public.softcone_public_save_drawing(date,date,uuid,uuid,text,integer,integer,integer,text)
 to service_role;

commit;
