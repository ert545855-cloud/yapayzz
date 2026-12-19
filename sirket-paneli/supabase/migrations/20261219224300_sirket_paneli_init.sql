create extension if not exists pg_net;
create table public.panel_admins (email text primary key check (email = lower(email)), created_at timestamptz not null default now());
alter table public.panel_admins enable row level security;
revoke all on public.panel_admins from anon, authenticated;
create or replace function public.panel_is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.panel_admins a where a.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.panel_is_admin() from public;
grant execute on function public.panel_is_admin() to authenticated, service_role;
create table public.panel_snapshots (source text primary key, ok boolean not null default false, data jsonb not null default '{}'::jsonb, error text,
  origin text not null default 'auto' check (origin in ('auto','manual')), fetched_at timestamptz not null default now());
alter table public.panel_snapshots enable row level security;
revoke all on public.panel_snapshots from anon;
revoke insert, update, delete on public.panel_snapshots from authenticated;
create policy panel_snapshots_read on public.panel_snapshots for select to authenticated using (public.panel_is_admin());
create table public.panel_tasks (id uuid primary key default gen_random_uuid(), project text not null default 'panama',
  title text not null check (length(title) between 1 and 300), done boolean not null default false,
  note text check (note is null or length(note) <= 4000), due_date date, sort integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.panel_tasks enable row level security;
revoke all on public.panel_tasks from anon;
create policy panel_tasks_all on public.panel_tasks for all to authenticated using (public.panel_is_admin()) with check (public.panel_is_admin());
create or replace function public.panel_touch() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end $$;
create trigger panel_tasks_touch before update on public.panel_tasks for each row execute function public.panel_touch();
create or replace function public.panel_secret(p_name text) returns text language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'panel_' || p_name limit 1;
$$;
revoke all on function public.panel_secret(text) from public, anon, authenticated;
grant execute on function public.panel_secret(text) to service_role;
insert into public.panel_admins(email) values ('ert545855@gmail.com');
-- Panama kuruluş listesi başlangıç maddeleri ayrıca eklendi.
