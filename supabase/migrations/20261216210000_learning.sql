-- Yanıtlara verilen geri bildirim. Yalnızca "learn" fonksiyonu yazar.
create table public.feedback (
  message_id uuid primary key references public.messages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  reason text not null default '' check (char_length(reason) <= 40),
  note text not null default '' check (char_length(note) <= 300),
  skill text,
  model text,
  reviewed boolean not null default false, -- öneri çıkarılırken okundu
  created_at timestamptz not null default now()
);
create index feedback_user_idx on public.feedback (user_id);
create index feedback_created_idx on public.feedback (created_at desc);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select (message_id, user_id, vote) on public.feedback to authenticated;
grant all on public.feedback to service_role;
create policy "kendi geri bildirimin" on public.feedback for select to authenticated using (user_id = (select auth.uid()));

-- Geri bildirimlerden çıkan kurallar. Yönetici onaylamadan sohbetlere uygulanmaz.
create table public.improvements (
  id uuid primary key default gen_random_uuid(),
  rule text not null check (char_length(rule) between 1 and 240),
  why text not null default '' check (char_length(why) <= 300),
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.improvements enable row level security;
revoke all on public.improvements from anon, authenticated;
grant all on public.improvements to service_role;

-- Yeni model adları
create function pg_temp.yeni_ad2(t text) returns text language sql immutable as $$
  select case t when 'Consilia Mini' then 'Consilia Nota' when 'Consilia Vizyon' then 'Consilia Verso'
    when 'Consilia Pro' then 'Consilia Canto' when 'Consilia Max' then 'Consilia Epos' else t end;
$$;
update public.messages set meta = jsonb_set(meta, '{model}', to_jsonb(pg_temp.yeni_ad2(meta ->> 'model'))) where meta ->> 'model' is not null;
update public.messages set meta = jsonb_set(meta, '{council}', (
  select jsonb_agg(jsonb_set(o, '{model}', to_jsonb(pg_temp.yeni_ad2(o ->> 'model'))) order by n)
  from jsonb_array_elements(meta -> 'council') with ordinality as x(o, n)))
where jsonb_typeof(meta -> 'council') = 'array' and jsonb_array_length(meta -> 'council') > 0;
