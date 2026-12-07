/*
  Evolución de precios
  - market_history (vista): mediana y cantidad de avisos por modelo y por día de revisión
    (incluye revisiones antiguas, para ver la tendencia).
  - trades: operaciones propias de Dropped (compras/ventas 2024–2026) desde la hoja "Ventas".
*/

CREATE OR REPLACE VIEW market_history WITH (security_invoker = true) AS
SELECT
  model,
  captured_at,
  count(*) AS avisos,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS mediana,
  percentile_cont(0.25) WITHIN GROUP (ORDER BY price) AS p25,
  percentile_cont(0.75) WITHIN GROUP (ORDER BY price) AS p75
FROM market_listings
WHERE source = 'marketplace'
GROUP BY model, captured_at;

CREATE TABLE IF NOT EXISTS trades (
  ext_id int PRIMARY KEY,           -- N° de la hoja Ventas
  trade_date date,
  product text,
  category text,
  model text,
  channel text,
  kind text,                        -- Venta / Publicidad / Gasto / Pérdida / Sin vender
  battery int,
  buy_price numeric,
  sell_price numeric,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin todo trades" ON trades FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
