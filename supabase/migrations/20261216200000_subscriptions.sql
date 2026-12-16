-- Abonelikler. Satırı olmayan veya süresi geçmiş kullanıcı ücretsiz plandadır.
-- Yalnızca sunucu yazar; kullanıcı kendi planını "plan" fonksiyonundan öğrenir.
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'premium' check (plan in ('premium')),
  until timestamptz, -- boşsa süresiz
  created_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;
create policy "kendi aboneliğin" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));

-- Yönetici ekranı için: e-postayla abonelik verme, kaldırma ve listeleme. Yalnızca sunucu çağırır.
create function public.grant_premium(p_email text, p_months integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  select id into target from auth.users where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if target is null then return false; end if;
  -- Süren aboneliğin üzerine eklenir; p_months boşsa süresiz olur
  insert into public.subscriptions as s (user_id, until)
  values (target, now() + make_interval(months => p_months))
  on conflict (user_id) do update set until = case
    when p_months is null or (s.until is null) then null
    else greatest(s.until, now()) + make_interval(months => p_months) end;
  return true;
end $$;
create function public.revoke_premium(p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.subscriptions s using auth.users u where u.id = s.user_id and lower(u.email) = lower(trim(p_email));
  return found;
end $$;
create function public.list_premium() returns table (email text, until timestamptz)
language sql stable security definer set search_path = '' as $$
  select u.email::text, s.until from public.subscriptions s join auth.users u on u.id = s.user_id order by s.created_at desc limit 200;
$$;
revoke all on function public.grant_premium(text, integer), public.revoke_premium(text), public.list_premium() from public, anon, authenticated;
grant execute on function public.grant_premium(text, integer), public.revoke_premium(text), public.list_premium() to service_role;

-- Eski yanıtlarda da Consilia model adları görünsün
create function pg_temp.yeni_ad(t text) returns text language sql immutable as $$
  select case when t like 'Gemma%' then 'Consilia Mini' when t = 'Nemotron 3.5 VL' then 'Consilia Vizyon'
    when t = 'Nemotron 3 Ultra' then 'Consilia Max' when t like 'GLM%' then 'Consilia Pro' else t end;
$$;
update public.messages set meta = jsonb_set(meta, '{model}', to_jsonb(pg_temp.yeni_ad(meta ->> 'model'))) where meta ->> 'model' is not null;
update public.messages set meta = jsonb_set(meta, '{council}', (
  select jsonb_agg(jsonb_set(o, '{model}', to_jsonb(pg_temp.yeni_ad(o ->> 'model'))) order by n)
  from jsonb_array_elements(meta -> 'council') with ordinality as x(o, n)))
where jsonb_typeof(meta -> 'council') = 'array' and jsonb_array_length(meta -> 'council') > 0;
