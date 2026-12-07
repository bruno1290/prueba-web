-- Historial mensual de precios por modelo y fuente (ej.: posts de Instagram de Market19 de 2026).
CREATE TABLE IF NOT EXISTS monthly_prices (
  month date NOT NULL,          -- primer día del mes
  source text NOT NULL,         -- 'market19' o 'marketplace'
  model text NOT NULL,
  posts int,
  median_price numeric,
  PRIMARY KEY (month, source, model)
);
ALTER TABLE monthly_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin todo monthly_prices" ON monthly_prices FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
