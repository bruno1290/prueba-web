/*
  Sincronización automática de DMs (Instagram + Messenger) cada 10 minutos.
  pg_cron llama a la Edge Function instagram-api con la acción 'sync' y una clave propia (ig_config.cron_key).
  La clave anónima es pública (ya está en el sitio); solo sirve para pasar la verificación de JWT de la función.
*/
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

ALTER TABLE ig_config ADD COLUMN IF NOT EXISTS cron_key text NOT NULL DEFAULT encode(extensions.gen_random_bytes(24), 'hex');

CREATE OR REPLACE FUNCTION public.ig_cron_sync() RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k text; rid bigint;
BEGIN
  SELECT cron_key INTO k FROM ig_config WHERE id = 1 AND access_token IS NOT NULL;
  IF k IS NULL THEN RETURN NULL; END IF;
  SELECT net.http_post(
    url := 'https://elsjishqbtmgulevitwm.supabase.co/functions/v1/instagram-api',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVsc2ppc2hxYnRtZ3VsZXZpdHdtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NzI3NjUsImV4cCI6MjExMjI0ODc2NX0.PX8e4mGPertD_KSoE0mjDO9gDb9KcDwmTyxeiPBFFLA',
      'x-cron-key', k
    ),
    body := '{"action":"sync"}'::jsonb,
    timeout_milliseconds := 120000
  ) INTO rid;
  RETURN rid;
END;
$$;
REVOKE ALL ON FUNCTION public.ig_cron_sync() FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('dms-sync', '*/10 * * * *', 'SELECT public.ig_cron_sync()');
