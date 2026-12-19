-- Consilia projesine (sdauprnbqfdikkrbcdcj) uygulandı. Panel yalnızca özet sayıları okur.
-- Anahtarın düz hali burada yok; Consilia'da yalnızca SHA-256 özeti tutulur.
create schema if not exists panel_private;
revoke all on schema panel_private from public, anon, authenticated;
create table panel_private.keys (name text primary key, key_hash text not null, created_at timestamptz not null default now());
-- insert into panel_private.keys(name, key_hash) values ('sirket_paneli', '<sha256>');
create or replace function public.panel_stats(p_key text) returns jsonb language plpgsql stable security definer set search_path = public, panel_private, extensions as $$
begin
  if p_key is null or not exists (select 1 from panel_private.keys k where k.name = 'sirket_paneli' and k.key_hash = encode(extensions.digest(p_key, 'sha256'), 'hex')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'users_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'conversations', (select count(*) from public.conversations),
    'messages', (select count(*) from public.messages),
    'messages_24h', (select count(*) from public.messages where created_at > now() - interval '24 hours'),
    'ai_calls_7d', (select count(*) from public.ai_telemetry where created_at > now() - interval '7 days'),
    'ai_errors_7d', (select count(*) from public.ai_telemetry where created_at > now() - interval '7 days' and status = 'error'),
    'at', now());
end $$;
revoke all on function public.panel_stats(text) from public;
grant execute on function public.panel_stats(text) to anon, authenticated;
