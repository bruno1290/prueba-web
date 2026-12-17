/*
  Respuestas automáticas a ofertas por DM

  - price_rules: tabla de precios de Bruno (modelo, capacidad, batería, caja).
    price NULL = "no compramos ese modelo". auto = se responde solo; si no, queda como sugerencia.
  - auto_reply_config: interruptor general, dirección y textos de los mensajes.
  - auto_reply_log: cada mensaje que mandó el sistema (o el error).
  - offers: has_box (si tiene caja), precio sugerido y en qué paso va la respuesta automática.
  - Job 'auto-respuestas' cada 5 minutos, solo con el interruptor encendido: llama la acción 'cron'
    (sincroniza, detecta ofertas y responde). No depende del webhook ni del modo en vivo de Meta.
    La sincronización general (dms-sync, 3 veces al día) no cambia.
*/

CREATE TABLE IF NOT EXISTS price_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model text NOT NULL,
  storage_gb int,                 -- NULL = cualquier capacidad
  battery_min int,                -- NULL = sin mínimo
  battery_max int,                -- NULL = sin máximo
  box text NOT NULL DEFAULT 'cualquiera' CHECK (box IN ('con', 'sin', 'cualquiera')),
  price int,                      -- NULL = no compramos (responde "pasamos")
  auto boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  note text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE price_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin todo price_rules" ON price_rules;
CREATE POLICY "admin todo price_rules" ON price_rules FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE TABLE IF NOT EXISTS auto_reply_config (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  enabled_at timestamptz,
  address text,
  quiet_seconds int NOT NULL DEFAULT 90,     -- espera a que el cliente termine de escribir
  max_age_hours int NOT NULL DEFAULT 20,     -- no responde ofertas más viejas que esto
  tpl_price text NOT NULL DEFAULT 'Hola {nombre}! Gracias por la info

Según las condiciones, nosotros podríamos recibirlo en {precio}, transferencia en el minuto. Puedes venir a {direccion} o dependiendo el lugar nosotros ir a buscarlo.',
  tpl_pass text NOT NULL DEFAULT 'Hola {nombre}! Gracias por el contacto. De momento no estamos comprando ese modelo, pasamos muchas gracias',
  tpl_missing text NOT NULL DEFAULT 'Hola {nombre}! Gracias por la info. Me falta {falta} para poder darte un valor',
  tpl_box text NOT NULL DEFAULT 'Hola {nombre}! Gracias por la info. ¿Tienes la caja?',
  updated_at timestamptz DEFAULT now()
);
INSERT INTO auto_reply_config (id) VALUES (1) ON CONFLICT DO NOTHING;
ALTER TABLE auto_reply_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin todo auto_reply_config" ON auto_reply_config;
CREATE POLICY "admin todo auto_reply_config" ON auto_reply_config FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE TABLE IF NOT EXISTS auto_reply_log (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  offer_id uuid REFERENCES offers(id) ON DELETE SET NULL,
  igsid text,
  kind text NOT NULL,             -- precio, pasamos, falta, caja, sugerencia, error
  text text,
  mid text,
  error text
);
CREATE INDEX IF NOT EXISTS idx_auto_reply_log_at ON auto_reply_log(at DESC);
ALTER TABLE auto_reply_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin lee auto_reply_log" ON auto_reply_log;
CREATE POLICY "admin lee auto_reply_log" ON auto_reply_log FOR SELECT TO authenticated USING (is_admin());

ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS has_box boolean,
  ADD COLUMN IF NOT EXISTS suggested_price int,
  ADD COLUMN IF NOT EXISTS suggested_rule uuid REFERENCES price_rules(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS suggested_pass boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_step text,
  ADD COLUMN IF NOT EXISTS auto_at timestamptz;

-- Tabla inicial, sacada de los precios que Bruno ofreció del 8 al 16 de dic 2026.
-- Automáticas: las que Bruno dio como regla y los modelos que no compra. El resto, sugerencia.
INSERT INTO price_rules (model, storage_gb, battery_min, battery_max, box, price, auto, note)
SELECT * FROM (VALUES
  ('iPhone 11', 64, NULL::int, NULL::int, 'cualquiera', 50000, true, 'Regla de Bruno'),
  ('iPhone 12 mini', 64, NULL, NULL, 'cualquiera', 50000, true, 'Siempre ofreció 50.000'),
  ('iPhone 12', 64, NULL, 85, 'con', 100000, true, 'Regla de Bruno'),
  ('iPhone 12', 128, NULL, 85, 'sin', 100000, true, 'Regla de Bruno'),
  ('iPhone 12', 128, 86, NULL, 'cualquiera', 120000, false, 'Ofreció 120.000 con 90%'),
  ('iPhone 16e', NULL, NULL, NULL, 'cualquiera', NULL, true, 'No compramos'),
  ('iPhone 17e', NULL, NULL, NULL, 'cualquiera', NULL, true, 'No compramos'),
  ('iPhone Air', NULL, NULL, NULL, 'cualquiera', NULL, true, 'No compramos'),
  ('iPhone 17 Pro Max', NULL, NULL, NULL, 'cualquiera', NULL, true, 'No compramos'),
  ('iPhone 13', 128, NULL, 79, 'cualquiera', 120000, false, 'Ofreció entre 100.000 y 160.000'),
  ('iPhone 13', 128, 80, NULL, 'cualquiera', 170000, false, 'Ofreció 180.000 con caja y 87%'),
  ('iPhone 13', 256, NULL, 79, 'cualquiera', 170000, false, NULL),
  ('iPhone 13 Pro', NULL, NULL, 79, 'cualquiera', 250000, false, NULL),
  ('iPhone 13 Pro Max', 128, NULL, 79, 'cualquiera', 280000, false, NULL),
  ('iPhone 14', 128, 80, 85, 'cualquiera', 230000, false, 'Ofreció 220.000 a 250.000'),
  ('iPhone 14', 256, NULL, NULL, 'cualquiera', 260000, false, NULL),
  ('iPhone 14 Pro', 256, NULL, 85, 'cualquiera', 330000, false, NULL),
  ('iPhone 14 Pro Max', 128, NULL, 85, 'cualquiera', 300000, false, NULL),
  ('iPhone 14 Pro Max', 256, NULL, 79, 'cualquiera', 350000, false, NULL),
  ('iPhone 14 Pro Max', 256, 80, 85, 'cualquiera', 400000, false, NULL),
  ('iPhone 15', 128, 85, NULL, 'cualquiera', 330000, false, 'Ofreció 315.000 a 340.000'),
  ('iPhone 15 Pro', NULL, 80, 85, 'cualquiera', 450000, false, NULL),
  ('iPhone 16', 128, 88, NULL, 'cualquiera', 410000, false, 'Ofreció 400.000 a 430.000'),
  ('iPhone 16 Pro', 256, 88, NULL, 'cualquiera', 550000, false, NULL),
  ('iPhone 16 Pro Max', 256, 85, NULL, 'cualquiera', 560000, false, 'Ofreció 550.000 a 580.000'),
  ('iPhone 17', 256, 90, NULL, 'cualquiera', 520000, false, 'Ofreció 500.000 a 540.000')
) AS v(model, storage_gb, battery_min, battery_max, box, price, auto, note)
WHERE NOT EXISTS (SELECT 1 FROM price_rules);

-- Respuestas automáticas: el job dms-sync (3 veces al día, como pidió Bruno) no se toca.
-- Aparte, 'auto-respuestas' corre cada 5 minutos pero solo llama a la función si el interruptor
-- de respuestas automáticas está encendido. Apagado, no hace nada.
CREATE OR REPLACE FUNCTION public.ig_cron_auto() RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k text; rid bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auto_reply_config WHERE id = 1 AND enabled) THEN RETURN NULL; END IF;
  SELECT cron_key INTO k FROM ig_config WHERE id = 1 AND (access_token IS NOT NULL OR page_token IS NOT NULL);
  IF k IS NULL THEN RETURN NULL; END IF;
  SELECT net.http_post(
    url := 'https://elsjishqbtmgulevitwm.supabase.co/functions/v1/instagram-api',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVsc2ppc2hxYnRtZ3VsZXZpdHdtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NzI3NjUsImV4cCI6MjExMjI0ODc2NX0.PX8e4mGPertD_KSoE0mjDO9gDb9KcDwmTyxeiPBFFLA',
      'x-cron-key', k
    ),
    body := '{"action":"cron"}'::jsonb,
    timeout_milliseconds := 120000
  ) INTO rid;
  RETURN rid;
END;
$$;
REVOKE ALL ON FUNCTION public.ig_cron_auto() FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('auto-respuestas', '*/5 * * * *', 'SELECT public.ig_cron_auto()');
