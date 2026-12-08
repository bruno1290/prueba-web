-- Market19 ahora sale solo de sus publicaciones en Instagram (disponibles y vendidas).
-- market19_min pasa a ser el mínimo de lo que está DISPONIBLE y se agregan mediana y vendidos.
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
  min(price) FILTER (WHERE source = 'market19' AND coalesce(condition, '') <> 'VENDIDO') AS market19_min,
  count(*) FILTER (WHERE source = 'market19')                                           AS market19_avisos,
  max(captured_at)                                                                      AS ultima_revision,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY price) FILTER (WHERE source = 'market19') AS market19_mediana,
  count(*) FILTER (WHERE source = 'market19' AND condition = 'VENDIDO')                 AS market19_vendidos,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY price) FILTER (WHERE source = 'market19' AND condition = 'VENDIDO') AS market19_mediana_vendidos
FROM fresh
GROUP BY model;
