-- Yanıt alınamazsa kullanıcının hakkını geri verir. Yalnızca sunucu çağırabilir.
create function public.refund_quota(p_user uuid) returns void
language sql set search_path = '' as $$
  update public.usage_daily set count = greatest(count - 1, 0)
  where user_id = p_user and day = (now() at time zone 'utc')::date;
$$;
revoke all on function public.refund_quota(uuid) from public, anon, authenticated;
grant execute on function public.refund_quota(uuid) to service_role;
