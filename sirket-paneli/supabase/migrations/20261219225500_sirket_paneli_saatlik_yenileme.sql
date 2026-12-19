create extension if not exists pg_cron;
-- Her saatin 7. dakikasında panel-data fonksiyonunu çağırır. Anahtar Vault'tan okunur.
select cron.schedule('sirket-paneli-yenile', '7 * * * *', $job$
  select net.http_post(
    url := 'https://hzdgexespetqktkekhco.supabase.co/functions/v1/panel-data',
    headers := jsonb_build_object('Content-Type','application/json','x-panel-key',(select decrypted_secret from vault.decrypted_secrets where name='panel_internal_key')),
    body := '{"action":"refresh"}'::jsonb, timeout_milliseconds := 30000);
$job$);
