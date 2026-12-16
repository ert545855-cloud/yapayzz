-- Sesli konuşmada yazıya çevirme hakkı (mesaj hakkından ayrı sayılır)
alter table public.usage_daily add column voice integer not null default 0;
create function public.consume_voice(p_user uuid, p_limit integer) returns boolean
language plpgsql set search_path = '' as $$
begin
  if p_limit < 1 then return false; end if;
  insert into public.usage_daily as u (user_id, voice) values (p_user, 1)
  on conflict (user_id, day) do update set voice = u.voice + 1 where u.voice < p_limit;
  return found;
end $$;
revoke all on function public.consume_voice(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_voice(uuid, integer) to service_role;
