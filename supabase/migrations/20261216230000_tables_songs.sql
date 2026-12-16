-- Tablolar Python ile eksiksiz hesaplanabilsin diye daha büyük metin saklanır
alter table public.files drop constraint files_content_check;
alter table public.files add constraint files_content_check check (char_length(content) <= 1000000);

-- Gerçek sesle söylenen şarkılar (ücretli servis, SARKI_LIMIT ile açılır)
alter table public.usage_daily add column songs integer not null default 0;
create function public.consume_song(p_user uuid, p_limit integer) returns boolean
language plpgsql set search_path = '' as $$
begin
  if p_limit < 1 then return false; end if;
  insert into public.usage_daily as u (user_id, songs) values (p_user, 1)
  on conflict (user_id, day) do update set songs = u.songs + 1 where u.songs < p_limit;
  return found;
end $$;
create function public.refund_song(p_user uuid) returns void language sql set search_path = '' as $$
  update public.usage_daily set songs = greatest(songs - 1, 0) where user_id = p_user and day = (now() at time zone 'utc')::date;
$$;
revoke all on function public.consume_song(uuid, integer), public.refund_song(uuid) from public, anon, authenticated;
grant execute on function public.consume_song(uuid, integer), public.refund_song(uuid) to service_role;
update storage.buckets set file_size_limit = 12582912, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg'] where id = 'dosyalar';
