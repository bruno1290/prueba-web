/*
  Panel privado de Dropped.cl

  - admins: correos que pueden entrar al panel (solo Bruno).
  - market_listings: avisos de Marketplace (sector oriente) y Market19.
  - offers: ofertas recibidas por Instagram (DM / formulario de Meta).
  - settings: margen objetivo, tolerancia, batería mínima y ventana de días.
  - market_prices (vista): precios por modelo con avisos de los últimos N días.

  Todo con RLS: solo un correo en `admins` puede leer o escribir.
  La tabla antigua `products` no se toca.
*/

CREATE TABLE IF NOT EXISTS admins (
  email text PRIMARY KEY
);
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM admins WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

CREATE POLICY "admins ven su fila" ON admins FOR SELECT TO authenticated USING (is_admin());

CREATE TABLE IF NOT EXISTS settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  target_margin numeric NOT NULL DEFAULT 0.25,
  negotiation_tolerance numeric NOT NULL DEFAULT 0.10,
  min_battery int NOT NULL DEFAULT 80,
  max_listing_age_days int NOT NULL DEFAULT 45,
  updated_at timestamptz DEFAULT now()
);
INSERT INTO settings (id) VALUES (1) ON CONFLICT DO NOTHING;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin lee settings" ON settings FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY "admin edita settings" ON settings FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE TABLE IF NOT EXISTS market_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL CHECK (source IN ('marketplace', 'market19')),
  model text NOT NULL,
  storage_gb int,
  price numeric NOT NULL CHECK (price > 0),
  battery int,
  comuna text,
  title text,
  condition text,
  url text,
  listed_at date,                         -- fecha de publicación del aviso (si se conoce)
  captured_at date NOT NULL DEFAULT current_date, -- día en que se revisó
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  UNIQUE (source, url, captured_at)
);
CREATE INDEX IF NOT EXISTS idx_listings_model ON market_listings(model);
CREATE INDEX IF NOT EXISTS idx_listings_dates ON market_listings(captured_at, listed_at);
ALTER TABLE market_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin todo listings" ON market_listings FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE TABLE IF NOT EXISTS offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  received_at date NOT NULL DEFAULT current_date,
  source text NOT NULL DEFAULT 'DM',      -- DM, Formulario, WhatsApp, Web
  ig_user text,
  contact text,
  model text NOT NULL,
  storage_gb int,
  battery int,
  icloud_locked boolean DEFAULT false,
  details text,
  comuna text,
  asking_price numeric,
  status text NOT NULL DEFAULT 'nueva' CHECK (status IN ('nueva', 'negociando', 'comprada', 'descartada')),
  notes text,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_offers_received ON offers(received_at DESC);
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin todo offers" ON offers FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- Precios por modelo, solo con avisos vigentes (máx. N días desde publicación o revisión).
CREATE OR REPLACE VIEW market_prices WITH (security_invoker = true) AS
WITH s AS (SELECT max_listing_age_days AS d FROM settings WHERE id = 1),
fresh AS (
  SELECT l.* FROM market_listings l, s
  WHERE l.active
    AND coalesce(l.listed_at, l.captured_at) >= current_date - s.d
)
SELECT
  model,
  count(*) FILTER (WHERE source = 'marketplace')                                        AS avisos,
  min(price) FILTER (WHERE source = 'marketplace')                                      AS minimo,
  percentile_cont(0.25) WITHIN GROUP (ORDER BY price) FILTER (WHERE source = 'marketplace') AS p25,
  percentile_cont(0.5)  WITHIN GROUP (ORDER BY price) FILTER (WHERE source = 'marketplace') AS mediana,
  percentile_cont(0.75) WITHIN GROUP (ORDER BY price) FILTER (WHERE source = 'marketplace') AS p75,
  max(price) FILTER (WHERE source = 'marketplace')                                      AS maximo,
  round(avg(battery) FILTER (WHERE source = 'marketplace'))                             AS bateria_prom,
  min(price) FILTER (WHERE source = 'market19')                                         AS market19_min,
  count(*) FILTER (WHERE source = 'market19')                                           AS market19_avisos,
  max(captured_at)                                                                      AS ultima_revision
FROM fresh
GROUP BY model;
