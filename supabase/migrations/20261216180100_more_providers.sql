-- Yeni eklentiler
alter table public.connections
  drop constraint connections_provider_check,
  add constraint connections_provider_check check (provider in ('google', 'notion', 'github', 'todoist', 'airtable', 'linear'));
