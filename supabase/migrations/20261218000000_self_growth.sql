-- Kendi kendine gelişme: ücretsiz modelleri bulur, yanıtları puanlar, haftalık öz değerlendirme yapar.
-- Tabloların hiçbirinde istem, mesaj metni veya kişisel bilgi tutulmaz. Hepsi yalnızca sunucuya açıktır.

-- OpenRouter'da görülen ücretsiz modeller. Bir taramada görünmeyen model "active = false" olur.
create table public.model_pool (
  slug text primary key check (char_length(slug) <= 160),
  name text not null default '' check (char_length(name) <= 160),
  vision boolean not null default false,
  context integer not null default 0,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  active boolean not null default true
);

-- Hangi yanıtı hangi modelin verdiği. Kullanıcıya gösterilen mesaj kaydından ayrı tutulur,
-- böylece arkadaki modelin adı kullanıcıya görünmez.
create table public.answer_models (
  message_id uuid primary key references public.messages (id) on delete cascade,
  model text not null check (char_length(model) <= 160),
  category text not null check (category in ('genel', 'kod', 'foto')),
  ms integer not null default 0 check (ms >= 0),
  created_at timestamptz not null default now()
);
create index answer_models_time on public.answer_models (created_at);

-- Modellerin kategori başına puanı (0-1). category '*' yalnızca hata oranından hesaplanır.
create table public.model_scores (
  category text not null,
  model text not null,
  score real not null,
  answers integer not null default 0,
  up integer not null default 0,
  down integer not null default 0,
  fails integer not null default 0,
  ms integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (category, model)
);

-- Arka plan işlerinin son çalışma zamanı. Aynı işi iki sunucu aynı anda yapmasın diye kullanılır.
create table public.self_tasks (
  name text primary key,
  last_run timestamptz,
  note jsonb not null default '{}'::jsonb
);

alter table public.model_pool enable row level security;
alter table public.answer_models enable row level security;
alter table public.model_scores enable row level security;
alter table public.self_tasks enable row level security;
revoke all on public.model_pool, public.answer_models, public.model_scores, public.self_tasks from public, anon, authenticated;
grant all on public.model_pool, public.answer_models, public.model_scores, public.self_tasks to service_role;

-- İş zamanı geldiyse sahiplenir ve true döner; gelmediyse false.
create function public.claim_self_task(p_name text, p_every interval) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.self_tasks (name, last_run) values (p_name, now())
  on conflict (name) do update set last_run = now()
  where public.self_tasks.last_run is null or public.self_tasks.last_run < now() - p_every;
  return found;
end $$;

-- Son 14 günün yanıtlarından puan çıkarır:
-- %50 kullanıcı memnuniyeti (oylar), %35 güvenilirlik (son 3 günün hata oranı), %15 hız.
-- Az veriyle aşırı uç puan çıkmasın diye her orana başlangıç değeri eklenir.
create function public.rank_models() returns integer
language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  with t as (
    select regexp_replace(regexp_replace(model, ':free$', ''), '-20[0-9]{6}$', '') as model,
      count(*) filter (where status in ('ok', 'partial')) as ok,
      count(*) filter (where status = 'error') as fails
    from public.ai_telemetry
    where kind = 'provider_attempt' and provider = 'openrouter' and model is not null and created_at > now() - interval '3 days'
    group by 1
  ), a as (
    select am.category, am.model, count(*) as answers,
      count(*) filter (where f.vote > 0) as up, count(*) filter (where f.vote < 0) as down,
      coalesce(percentile_cont(0.5) within group (order by am.ms), 0) as ms
    from public.answer_models am left join public.feedback f on f.message_id = am.message_id
    where am.created_at > now() - interval '14 days'
    group by 1, 2
  ), s as (
    select a.category, a.model,
      0.5 * ((a.up + 1.0) / (a.up + a.down + 2)) + 0.35 * ((coalesce(t.ok, 0) + 3.0) / (coalesce(t.ok, 0) + coalesce(t.fails, 0) + 4)) + 0.15 * (1 / (1 + a.ms / 20000.0)) as score,
      a.answers, a.up, a.down, coalesce(t.fails, 0) as fails, a.ms
    from a left join t on t.model = a.model
    union all
    select '*', t.model, (t.ok + 3.0) / (t.ok + t.fails + 4), 0, 0, 0, t.fails, 0 from t
  )
  insert into public.model_scores (category, model, score, answers, up, down, fails, ms, updated_at)
  select category, model, score, answers, up, down, fails, ms::integer, now() from s
  on conflict (category, model) do update set score = excluded.score, answers = excluded.answers, up = excluded.up,
    down = excluded.down, fails = excluded.fails, ms = excluded.ms, updated_at = now();
  get diagnostics n = row_count;
  delete from public.model_scores where updated_at < now() - interval '30 days';
  delete from public.answer_models where created_at < now() - interval '60 days';
  return n;
end $$;

revoke all on function public.claim_self_task(text, interval) from public, anon, authenticated;
revoke all on function public.rank_models() from public, anon, authenticated;
grant execute on function public.claim_self_task(text, interval) to service_role;
grant execute on function public.rank_models() to service_role;
