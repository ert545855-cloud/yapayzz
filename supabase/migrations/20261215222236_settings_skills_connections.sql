-- Kişisel ayarlar (tema, yanıt tercihleri, kapalı beceriler)
alter table public.profiles add column settings jsonb not null default '{}'::jsonb
  check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 16000);
grant update (settings) on public.profiles to authenticated;

-- Yanıtta hangi becerinin ve kaynağın kullanıldığı
alter table public.messages add column meta jsonb not null default '{}'::jsonb;

-- Kullanıcının kendi becerileri
create table public.skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 200),
  instructions text not null check (char_length(instructions) between 1 and 6000),
  created_at timestamptz not null default now()
);
create index skills_user_idx on public.skills (user_id, created_at);
alter table public.skills enable row level security;
revoke all on public.skills from anon, authenticated;
grant select, delete on public.skills to authenticated;
grant insert (name, description, instructions), update (name, description, instructions) on public.skills to authenticated;
grant all on public.skills to service_role;
create policy "kendi becerini gör" on public.skills for select to authenticated using (user_id = (select auth.uid()));
create policy "beceri ekle" on public.skills for insert to authenticated with check (user_id = (select auth.uid()));
create policy "kendi becerini güncelle" on public.skills for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "kendi becerini sil" on public.skills for delete to authenticated using (user_id = (select auth.uid()));

create function private.limit_skills() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.skills where user_id = new.user_id) >= 30 then
    raise exception 'beceri_siniri' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.limit_skills() from public;
create trigger limit_skills before insert on public.skills for each row execute function private.limit_skills();

-- Entegrasyon bağlantıları. "secret" sunucuda şifrelenir, tarayıcı hiçbir zaman okuyamaz.
create table public.connections (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('google', 'notion')),
  account text not null default '',
  secret text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, provider)
);
alter table public.connections enable row level security;
revoke all on public.connections from anon, authenticated;
grant select (user_id, provider, account, created_at) on public.connections to authenticated;
grant all on public.connections to service_role;
create policy "kendi bağlantını gör" on public.connections for select to authenticated using (user_id = (select auth.uid()));

-- Google girişinin yarım kalan adımı. Yalnızca sunucu görür.
create table private.oauth_states (
  state text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  verifier text not null,
  created_at timestamptz not null default now()
);
revoke all on private.oauth_states from public;

create function public.oauth_begin(p_user uuid, p_state text, p_verifier text) returns void
language sql security definer set search_path = '' as $$
  delete from private.oauth_states where user_id = p_user or created_at < now() - interval '15 minutes';
  insert into private.oauth_states (state, user_id, verifier) values (p_state, p_user, p_verifier);
$$;
create function public.oauth_finish(p_user uuid, p_state text) returns text
language sql security definer set search_path = '' as $$
  delete from private.oauth_states
  where state = p_state and user_id = p_user and created_at > now() - interval '15 minutes'
  returning verifier;
$$;
revoke all on function public.oauth_begin(uuid, text, text), public.oauth_finish(uuid, text) from public, anon, authenticated;
grant execute on function public.oauth_begin(uuid, text, text), public.oauth_finish(uuid, text) to service_role;
