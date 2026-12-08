-- Optional but recommended: run the AI-answer job every 10 minutes from Supabase.
-- (Vercel's free Hobby plan only allows cron once a day, so this does the frequent runs.)
-- Before running: deploy the site, then replace the two placeholders below.
--   YOUR-SITE-URL     e.g. https://proshnokorun.com
--   YOUR-CRON-SECRET  the same value as CRON_SECRET in your Vercel env vars
-- Then paste into Supabase SQL Editor and Run.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('proshno-ai-answers')
where exists (select 1 from cron.job where jobname = 'proshno-ai-answers');

select cron.schedule(
  'proshno-ai-answers',
  '*/10 * * * *',
  $$
  select net.http_get(
    url := 'https://YOUR-SITE-URL/api/cron/ai-answers',
    headers := jsonb_build_object('Authorization', 'Bearer YOUR-CRON-SECRET'),
    timeout_milliseconds := 60000
  );
  $$
);
