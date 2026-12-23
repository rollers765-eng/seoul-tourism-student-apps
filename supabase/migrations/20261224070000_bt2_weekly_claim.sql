-- Adds one function. Existing tables, records and functions are not changed.
-- Moves one finished, unused round to another participant number (shared devices).
create or replace function public.bt2_weekly_claim(p_round_id uuid, p_player uuid, p_new_player uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_round_id is null or p_player is null or p_new_player is null then
    return false;
  end if;
  update block_tower_2_private.rounds as r
     set player_id = p_new_player
   where r.round_id = p_round_id
     and r.player_id in (p_player, p_new_player) -- a repeated request succeeds again
     and r.used_at is null
     and r.expires_at > clock_timestamp();
  return found;
end;
$$;

revoke all on function public.bt2_weekly_claim(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.bt2_weekly_claim(uuid, uuid, uuid) to service_role;
