-- Hourly warranty-reminder schedule.
--
-- Run in the Supabase SQL editor (Database → SQL Editor). Safe to re-run: the
-- secret is only created if missing, and any existing job is replaced.
-- Kept separate from schema.sql because it embeds a project-specific function
-- URL and a secret.
--
-- Before running, replace:
--   <PROJECT_REF>   — your Supabase project ref (from Project Settings → General)
--   <CRON_SECRET>   — a random value, e.g. generated with `openssl rand -hex 32`.
--                     Use the SAME value here and for the edge function's env:
--                       supabase secrets set CRON_SECRET=<CRON_SECRET>
--                     These are two independent stores; nothing syncs them
--                     automatically, so a mismatch here means every cron
--                     invocation gets a 401 from the function.
--                     To change an existing secret, use
--                     vault.update_secret(<id>, '<new value>') instead.

create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

select vault.create_secret(
  '<CRON_SECRET>',
  'cron_secret',
  'Shared secret checked by send-warranty-notifications'
)
where not exists (select 1 from vault.secrets where name = 'cron_secret');

-- cron.schedule errors on a duplicate job name, so clear out any earlier
-- version first, including the old once-a-day job.
select cron.unschedule(jobname)
from cron.job
where jobname in ('send-warranty-notifications-daily', 'send-warranty-notifications-hourly');

select cron.schedule(
  'send-warranty-notifications-hourly',
  -- Every hour, on the hour. Each user picks their own local reminder time in
  -- the app; the function only sends to users whose time has come.
  '0 * * * *',
  $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-warranty-notifications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Verification:
--   select * from cron.job;
--   select * from cron.job_run_details order by start_time desc limit 5;
