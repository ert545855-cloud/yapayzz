-- Projeler: sohbetleri gruplar, ortak talimat ve dosya taşır
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  instructions text not null default '' check (char_length(instructions) <= 6000),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index projects_user_idx on public.projects (user_id, created_at);
alter table public.projects enable row level security;
revoke all on public.projects from anon, authenticated;
grant select, delete on public.projects to authenticated;
grant insert (name, instructions), update (name, instructions) on public.projects to authenticated;
grant all on public.projects to service_role;
create policy "kendi projelerin" on public.projects for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.conversations add column project_id uuid;
-- Sohbet yalnızca aynı kullanıcının projesine bağlanabilir
alter table public.conversations add constraint conversations_project_fk
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null (project_id);
create index conversations_project_idx on public.conversations (project_id);
alter table public.conversations add constraint conversations_id_user_key unique (id, user_id);
grant insert (project_id), update (project_id) on public.conversations to authenticated;

-- Yüklenen dosyaların okunan metni. Fotoğrafların kendisi Storage'da, yolu "path" alanında.
create table public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid,
  conversation_id uuid,
  name text not null check (char_length(name) between 1 and 200),
  kind text not null check (kind in ('text', 'image')),
  content text not null default '' check (char_length(content) <= 200000),
  path text check (char_length(path) <= 300),
  created_at timestamptz not null default now(),
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete cascade,
  foreign key (conversation_id, user_id) references public.conversations (id, user_id) on delete cascade
);
create index files_user_idx on public.files (user_id);
create index files_project_idx on public.files (project_id);
create index files_conversation_idx on public.files (conversation_id);
alter table public.files enable row level security;
revoke all on public.files from anon, authenticated;
grant select, delete on public.files to authenticated;
grant insert (project_id, name, kind, content, path) on public.files to authenticated;
grant all on public.files to service_role;
create policy "kendi dosyaların" on public.files for select to authenticated using (user_id = (select auth.uid()));
create policy "dosya ekle" on public.files for insert to authenticated
  with check (user_id = (select auth.uid()) and (path is null or split_part(path, '/', 1) = (select auth.uid())::text));
create policy "kendi dosyanı sil" on public.files for delete to authenticated using (user_id = (select auth.uid()));

-- Hafıza: sohbetler arasında hatırlanan kısa bilgiler
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 300),
  created_at timestamptz not null default now()
);
create index memories_user_idx on public.memories (user_id, created_at);
alter table public.memories enable row level security;
revoke all on public.memories from anon, authenticated;
grant select, delete, insert (content) on public.memories to authenticated;
grant all on public.memories to service_role;
create policy "kendi hafızan" on public.memories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Kişi başı üst sınırlar
create function private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into n using new.user_id;
  if n >= tg_argv[0]::int then raise exception 'sinir_doldu' using errcode = 'P0001'; end if;
  return new;
end $$;
revoke all on function private.limit_rows() from public;
create trigger limit_rows before insert on public.projects for each row execute function private.limit_rows('50');
create trigger limit_rows before insert on public.files for each row execute function private.limit_rows('300');
create trigger limit_rows before insert on public.memories for each row execute function private.limit_rows('100');

-- Paylaşılan sohbetlerin o anki kopyası. Yalnızca bağlantıdaki rastgele adresi bilen okuyabilir.
create table public.shares (
  token text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  user_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null unique references public.conversations (id) on delete cascade,
  title text not null,
  content jsonb not null,
  created_at timestamptz not null default now()
);
create index shares_user_idx on public.shares (user_id);
alter table public.shares enable row level security;
revoke all on public.shares from anon, authenticated;
grant select (token, user_id, conversation_id, title, created_at), delete on public.shares to authenticated;
grant all on public.shares to service_role;
create policy "kendi paylaşımların" on public.shares for select to authenticated using (user_id = (select auth.uid()));
create policy "paylaşımı kapat" on public.shares for delete to authenticated using (user_id = (select auth.uid()));

create function public.share_conversation(p_conversation uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare result text;
begin
  insert into public.shares as s (user_id, conversation_id, title, content)
  select c.user_id, c.id, c.title, coalesce((
    select jsonb_agg(jsonb_build_object('role', m.role, 'content', m.content) order by m.created_at)
    from public.messages m where m.conversation_id = c.id), '[]'::jsonb)
  from public.conversations c where c.id = p_conversation and c.user_id = (select auth.uid())
  on conflict (conversation_id) do update set title = excluded.title, content = excluded.content, created_at = now()
  returning s.token into result;
  if result is null then raise exception 'sohbet_yok' using errcode = 'P0001'; end if;
  return result;
end $$;
create function public.read_share(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', title, 'messages', content, 'created_at', created_at) from public.shares where token = p_token;
$$;
revoke all on function public.share_conversation(uuid), public.read_share(text) from public, anon, authenticated;
grant execute on function public.share_conversation(uuid) to authenticated;
grant execute on function public.read_share(text) to anon, authenticated;

-- Birden fazla model çağıran istekler (kurul) daha çok hak harcar; görseller ayrı sayılır
alter table public.usage_daily add column images integer not null default 0;
create function public.consume_many(p_user uuid, p_limit integer, p_amount integer) returns boolean
language plpgsql set search_path = '' as $$
begin
  if p_amount < 1 or p_limit < p_amount then return false; end if;
  insert into public.usage_daily as u (user_id, count) values (p_user, p_amount)
  on conflict (user_id, day) do update set count = u.count + p_amount where u.count + p_amount <= p_limit;
  return found;
end $$;
create function public.refund_many(p_user uuid, p_amount integer) returns void
language sql set search_path = '' as $$
  update public.usage_daily set count = greatest(count - p_amount, 0)
  where user_id = p_user and day = (now() at time zone 'utc')::date;
$$;
create function public.consume_image(p_user uuid, p_limit integer) returns boolean
language plpgsql set search_path = '' as $$
begin
  if p_limit < 1 then return false; end if;
  insert into public.usage_daily as u (user_id, images) values (p_user, 1)
  on conflict (user_id, day) do update set images = u.images + 1 where u.images < p_limit;
  return found;
end $$;
revoke all on function public.consume_many(uuid, integer, integer), public.refund_many(uuid, integer), public.consume_image(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_many(uuid, integer, integer), public.refund_many(uuid, integer), public.consume_image(uuid, integer) to service_role;

-- Fotoğraf ve üretilen görseller: herkes yalnızca kendi klasörüne erişir
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dosyalar', 'dosyalar', false, 6291456, array['image/jpeg', 'image/png', 'image/webp']);
create policy "kendi klasörünü gör" on storage.objects for select to authenticated
  using (bucket_id = 'dosyalar' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "kendi klasörüne yükle" on storage.objects for insert to authenticated
  with check (bucket_id = 'dosyalar' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "kendi klasöründen sil" on storage.objects for delete to authenticated
  using (bucket_id = 'dosyalar' and (storage.foldername(name))[1] = (select auth.uid())::text);
