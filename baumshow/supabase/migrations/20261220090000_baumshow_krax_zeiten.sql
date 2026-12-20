-- Isolated from the weekly standings. No grants to browser roles.
create table public.baumshow_krax_zeiten (
  player text not null check (player in ('henrik','alica','eric','sophia','fred','selina','jerome','moni')),
  slot smallint not null check (slot between 0 and 8),
  lights smallint not null check (lights between 0 and 3 and (slot > 0 or lights = 0)),
  cs integer not null check (cs between 1 and 360000),
  primary key (player, slot)
);

alter table public.baumshow_krax_zeiten enable row level security;
revoke all on table public.baumshow_krax_zeiten from public, anon, authenticated;
grant select,insert,update on table public.baumshow_krax_zeiten to service_role;

-- Sorted conflict keys avoid taking locks in different orders on two phones.
-- Empty input reads the leaderboard. Only improvements ever replace a row.
create function public.baumshow_krax_times_v1(results jsonb)
returns setof public.baumshow_krax_zeiten
language plpgsql security invoker
set search_path = ''
as $$
begin
  if results is null or jsonb_typeof(results) <> 'array' or jsonb_array_length(results) > 72 then
    raise exception 'Invalid result batch' using errcode = '22023';
  end if;

  insert into public.baumshow_krax_zeiten as current_best(player,slot,lights,cs)
  select distinct on (r.player, r.slot) r.player, r.slot, r.lights, r.cs
  from jsonb_to_recordset(results) as r(player text,slot smallint,lights smallint,cs integer)
  order by r.player,r.slot,r.lights desc,r.cs
  on conflict (player,slot) do update set lights=excluded.lights,cs=excluded.cs
  where excluded.lights > current_best.lights or
    (excluded.lights=current_best.lights and excluded.cs < current_best.cs);

  return query select * from public.baumshow_krax_zeiten order by player,slot;
end;
$$;
revoke all on function public.baumshow_krax_times_v1(jsonb) from public, anon, authenticated;
grant execute on function public.baumshow_krax_times_v1(jsonb) to service_role;
