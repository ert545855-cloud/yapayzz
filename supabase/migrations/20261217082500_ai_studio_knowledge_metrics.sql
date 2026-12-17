-- All new tables deny client access except explicitly granted owner-owned memory data.
create table public.ai_studio_jobs (
 id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('video','background','object')),
 state text not null default 'submitting' check(state in ('submitting','queued','running','complete','failed','unknown')),
 model text not null, provider_id text, result_path text, error text,
 estimated_usd numeric(12,6) not null check(estimated_usd > 0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index ai_studio_jobs_user_time on public.ai_studio_jobs(user_id,created_at desc);
create unique index ai_studio_provider_request on public.ai_studio_jobs(provider_id) where provider_id is not null;
create index ai_studio_jobs_time on public.ai_studio_jobs(created_at);
alter table public.ai_studio_jobs enable row level security;
revoke all on public.ai_studio_jobs from public, anon, authenticated;
grant all on public.ai_studio_jobs to service_role;

-- Atomically reserve a job and estimated spend. Never refund ambiguous provider submissions.
create function public.reserve_studio_job(p_id uuid,p_user uuid,p_kind text,p_model text,p_cost numeric,p_budget numeric,p_limit integer)
returns text language plpgsql security invoker set search_path = '' as $$
declare spent numeric; n bigint; start_day timestamptz := date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
begin
 perform pg_advisory_xact_lock(73297421);
 if exists(select 1 from public.ai_studio_jobs where id=p_id) then return 'duplicate'; end if;
 if p_cost <= 0 or p_budget <= 0 or p_limit < 1 then return 'disabled'; end if;
 select coalesce(sum(estimated_usd),0) into spent from public.ai_studio_jobs where created_at >= start_day;
 if spent+p_cost > p_budget then return 'budget'; end if;
 select count(*) into n from public.ai_studio_jobs where user_id=p_user and created_at >= start_day;
 if n>=p_limit then return 'quota'; end if;
 insert into public.ai_studio_jobs(id,user_id,kind,model,estimated_usd) values(p_id,p_user,p_kind,p_model,p_cost);
 return 'reserved';
end $$;
revoke all on function public.reserve_studio_job(uuid,uuid,text,text,numeric,numeric,integer) from public,anon,authenticated;
grant execute on function public.reserve_studio_job(uuid,uuid,text,text,numeric,numeric,integer) to service_role;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('ai-studio-private','ai-studio-private',false,52428800,array['video/mp4','image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
-- Only the function reads/writes this bucket; it signs only owned job paths.

-- Personal memory: editable, pinned, classified; oldest irrelevant memory no longer crowds out relevant facts.
alter table public.memories add column pinned boolean not null default false,
 add column category text not null default 'general' check(category in ('general','preference','work','personal')),
 add column updated_at timestamptz not null default now();
grant update(content,pinned,category) on public.memories to authenticated;
create function private.memory_touch() returns trigger language plpgsql security invoker set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
create trigger memory_touch before update on public.memories for each row execute function private.memory_touch();

-- Project knowledge is retrieved as overlapping passages. Owner and project are derived from the file.
create table public.project_passages (
 file_id uuid not null references public.files(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid not null, start_at integer not null, name text not null, body text not null,
 terms tsvector generated always as (to_tsvector('simple'::regconfig,name||' '||body)) stored,
 primary key(file_id,start_at),
 foreign key(project_id,user_id) references public.projects(id,user_id) on delete cascade
);
create index passages_scope on public.project_passages(user_id,project_id);
create index passages_terms on public.project_passages using gin(terms);
alter table public.project_passages enable row level security;
revoke all on public.project_passages from public,anon,authenticated;
grant all on public.project_passages to service_role;
-- Private trigger is deliberately privileged; it uses only NEW's RLS-validated file ownership.
create function private.index_project_file() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.project_passages where file_id=new.id;
 if new.project_id is not null and new.kind='text' then
 insert into public.project_passages(file_id,user_id,project_id,start_at,name,body)
 select new.id,new.user_id,new.project_id,i,new.name,substring(new.content from i for 1800)
 from generate_series(1,char_length(new.content),1500) as g(i);
 end if;
 return new;
end $$;
revoke all on function private.index_project_file() from public,anon,authenticated;
create trigger index_project_file after insert or update of content,project_id,name,kind on public.files for each row execute function private.index_project_file();
insert into public.project_passages(file_id,user_id,project_id,start_at,name,body)
select f.id,f.user_id,f.project_id,i,f.name,substring(f.content from i for 1800)
from public.files f cross join lateral generate_series(1,char_length(f.content),1500) g(i)
where f.project_id is not null and f.kind='text';

create function public.search_project_passages(p_user uuid,p_project uuid,p_query text)
returns table(file_id uuid,name text,start_at integer,body text,rank real)
language sql stable security invoker set search_path='' as $$
 with tokens as (
 select distinct t from regexp_split_to_table(lower(left(p_query,1500)), '[^[:alnum:]]+') t where length(t)>2 limit 24
 ), q as (select to_tsquery('simple'::regconfig,coalesce(string_agg(quote_literal(t)||':*',' | '),'') ) query from tokens)
 select f.file_id,f.name,f.start_at,f.body,ts_rank_cd(f.terms,q.query)
 from public.project_passages f cross join q
 where f.user_id=p_user and f.project_id=p_project and f.terms @@ q.query
 order by ts_rank_cd(f.terms,q.query) desc,f.file_id,f.start_at limit 10
$$;
revoke all on function public.search_project_passages(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.search_project_passages(uuid,uuid,text) to service_role;

-- Events store no prompts, files, messages, e-mails or provider secrets.
create table public.ai_telemetry(
 id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
 kind text not null, provider text not null, model text,
 status text not null check(status in ('ok','error','quota','partial')),
 duration_ms integer not null check(duration_ms>=0), input_tokens integer, output_tokens integer,
 cost_usd numeric(12,6) check(cost_usd>=0), created_at timestamptz not null default now()
);
create index ai_telemetry_time on public.ai_telemetry(created_at);
alter table public.ai_telemetry enable row level security;
revoke all on public.ai_telemetry from public,anon,authenticated;
grant all on public.ai_telemetry to service_role;

-- Invoker is service_role only; UI endpoint enforces server-side verified admin.
create function public.ai_metrics(p_hours integer) returns jsonb language sql stable security invoker set search_path='' as $$
 with e as (select * from public.ai_telemetry where created_at>=now()-make_interval(hours=>greatest(1,least(p_hours,720)))),
 j as (select * from public.ai_studio_jobs where created_at>=now()-make_interval(hours=>greatest(1,least(p_hours,720)))),
 g as (select kind,provider,coalesce(model,'—') model,count(*) requests,count(*) filter(where status='ok') successes,
 count(*) filter(where status='quota') quotas,round(percentile_cont(.95) within group(order by duration_ms)::numeric,0) p95_ms,
 sum(cost_usd) known_usd,count(*) filter(where cost_usd is null) unknown_cost,
 coalesce(sum(input_tokens),0) input_tokens,coalesce(sum(output_tokens),0) output_tokens
 from e group by kind,provider,model)
 select jsonb_build_object('total_users',(select count(*) from public.profiles),'active_users',(select count(distinct user_id) from (select user_id from e union select user_id from j) u),
 'requests',(select count(*) from e where kind<>'provider_attempt') ,'successes',(select count(*) from e where kind<>'provider_attempt' and status='ok'),
 'known_usd',(select sum(cost_usd) from e),'unknown_attempts',(select count(*) from e where kind in ('provider_attempt','image','voice','song') and cost_usd is null),
 'studio_reserved_usd',(select coalesce(sum(estimated_usd),0) from j),'studio_jobs',(select count(*) from j),
 'studio_completed',(select count(*) from j where state='complete'),
 'groups',coalesce((select jsonb_agg(to_jsonb(g) order by requests desc) from g),'[]'::jsonb))
$$;
revoke all on function public.ai_metrics(integer) from public,anon,authenticated;
grant execute on function public.ai_metrics(integer) to service_role;
