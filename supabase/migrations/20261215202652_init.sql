-- Consilia: ilk şema
-- Kural: kullanıcı yalnızca kendi verisini görür. Mesajları sadece "chat" fonksiyonu yazar.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  created_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'Yeni sohbet' check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_user_updated_idx on public.conversations (user_id, updated_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at);

create table public.usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  count integer not null default 0,
  primary key (user_id, day)
);

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.usage_daily enable row level security;

revoke all on public.profiles, public.conversations, public.messages, public.usage_daily from anon, authenticated;
grant select on public.profiles, public.conversations, public.messages, public.usage_daily to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant insert (title), update (title), delete on public.conversations to authenticated;
grant all on public.profiles, public.conversations, public.messages, public.usage_daily to service_role;

create policy "kendi profilini gör" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "kendi profilini güncelle" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "kendi sohbetini gör" on public.conversations for select to authenticated
  using (user_id = (select auth.uid()));
create policy "sohbet aç" on public.conversations for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "kendi sohbetini güncelle" on public.conversations for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "kendi sohbetini sil" on public.conversations for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "kendi mesajını gör" on public.messages for select to authenticated
  using (exists (
    select 1 from public.conversations c
    where c.id = conversation_id and c.user_id = (select auth.uid())
  ));

create policy "kendi kullanımını gör" on public.usage_daily for select to authenticated
  using (user_id = (select auth.uid()));

-- Dışarıya kapalı şema: tetikleyici fonksiyonlar
create schema if not exists private;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80));
  return new;
end $$;
revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.touch_conversation() returns trigger
language plpgsql set search_path = '' as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end $$;

create trigger on_message_created after insert on public.messages
  for each row execute function private.touch_conversation();
grant usage on schema private to service_role;
grant execute on function private.touch_conversation() to service_role;

-- Günlük hakkı bir azaltır. Hak bittiyse false döner. Yalnızca sunucu çağırabilir.
create function public.consume_quota(p_user uuid, p_limit integer) returns boolean
language plpgsql set search_path = '' as $$
begin
  if p_limit < 1 then return false; end if;
  insert into public.usage_daily as u (user_id, count) values (p_user, 1)
  on conflict (user_id, day) do update set count = u.count + 1 where u.count < p_limit;
  return found;
end $$;
revoke all on function public.consume_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_quota(uuid, integer) to service_role;
