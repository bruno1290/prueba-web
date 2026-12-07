/*
  Carga automática de la revisión diaria (sin pasar por el panel).
  - ingest_keys: guarda solo el hash SHA-256 de la clave de carga (nadie puede leer la tabla).
  - ingest_market(clave, fecha, avisos, mensual): función que valida la clave y carga los avisos.
    Se llama por REST: POST /rest/v1/rpc/ingest_market con la anon key.
*/
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS ingest_keys (
  key_hash text PRIMARY KEY,
  label text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE ingest_keys ENABLE ROW LEVEL SECURITY; -- sin políticas: inaccesible por la API

CREATE TABLE IF NOT EXISTS ingest_log (
  id bigserial PRIMARY KEY,
  captured_at date,
  listings int,
  monthly int,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE ingest_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin lee ingest_log" ON ingest_log FOR SELECT TO authenticated USING (is_admin());

CREATE OR REPLACE FUNCTION ingest_market(p_key text, p_captured date, p_listings jsonb, p_monthly jsonb DEFAULT '[]'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  n_list int := 0;
  n_month int := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM ingest_keys WHERE key_hash = encode(digest(p_key, 'sha256'), 'hex')) THEN
    RAISE EXCEPTION 'clave de carga inválida' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_listings) <> 'array' OR jsonb_array_length(p_listings) > 5000 THEN
    RAISE EXCEPTION 'p_listings debe ser un arreglo de hasta 5000 avisos';
  END IF;

  IF jsonb_array_length(p_listings) > 0 THEN
    UPDATE market_listings SET active = false WHERE captured_at <= p_captured AND active;

    INSERT INTO market_listings (source, model, storage_gb, price, battery, comuna, title, condition, url, listed_at, captured_at, active)
    SELECT
      coalesce(x->>'source', 'marketplace'),
      x->>'model',
      nullif(x->>'storage_gb', '')::int,
      (x->>'price')::numeric,
      nullif(x->>'battery', '')::int,
      x->>'comuna',
      x->>'title',
      x->>'condition',
      coalesce(nullif(x->>'url', ''), 'sin-link:' || coalesce(x->>'source','') || ':' || coalesce(x->>'model','') || ':' || coalesce(x->>'price','') || ':' || coalesce(x->>'title','')),
      nullif(x->>'listed_at', '')::date,
      p_captured,
      true
    FROM jsonb_array_elements(p_listings) x
    WHERE x->>'model' IS NOT NULL AND (x->>'price')::numeric > 0
    ON CONFLICT (source, url, captured_at) DO UPDATE
      SET price = EXCLUDED.price, battery = EXCLUDED.battery, listed_at = EXCLUDED.listed_at, active = true;
    GET DIAGNOSTICS n_list = ROW_COUNT;
  END IF;

  IF p_monthly IS NOT NULL AND jsonb_typeof(p_monthly) = 'array' AND jsonb_array_length(p_monthly) > 0 THEN
    INSERT INTO monthly_prices (month, source, model, posts, median_price)
    SELECT (left(x->>'month', 7) || '-01')::date, lower(coalesce(x->>'source', 'market19')), x->>'model',
           nullif(x->>'posts', '')::int, nullif(x->>'median_price', '')::numeric
    FROM jsonb_array_elements(p_monthly) x
    WHERE x->>'model' IS NOT NULL
    ON CONFLICT (month, source, model) DO UPDATE SET posts = EXCLUDED.posts, median_price = EXCLUDED.median_price;
    GET DIAGNOSTICS n_month = ROW_COUNT;
  END IF;

  INSERT INTO ingest_log (captured_at, listings, monthly) VALUES (p_captured, n_list, n_month);
  RETURN jsonb_build_object('avisos', n_list, 'mensual', n_month, 'fecha', p_captured);
END;
$$;

REVOKE ALL ON FUNCTION ingest_market(text, date, jsonb, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION ingest_market(text, date, jsonb, jsonb) TO anon, authenticated;
