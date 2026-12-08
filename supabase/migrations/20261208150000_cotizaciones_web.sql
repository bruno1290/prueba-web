-- Cotizaciones hechas desde el cotizador público de dropped.cl.
-- La web (rol anon) no puede leer ni escribir la tabla offers: solo puede llamar a
-- esta función, que valida los datos y guarda una fila con source = 'Web'.
CREATE OR REPLACE FUNCTION public.submit_web_quote(
  p_model text,
  p_storage_gb integer DEFAULT NULL,
  p_battery integer DEFAULT NULL,
  p_details text DEFAULT NULL,
  p_ig_user text DEFAULT NULL,
  p_notes text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_model IS NULL OR length(trim(p_model)) = 0 OR length(p_model) > 60 THEN
    RAISE EXCEPTION 'modelo inválido';
  END IF;
  IF p_battery IS NOT NULL AND (p_battery < 1 OR p_battery > 100) THEN
    RAISE EXCEPTION 'batería inválida';
  END IF;
  IF p_storage_gb IS NOT NULL AND (p_storage_gb < 1 OR p_storage_gb > 8192) THEN
    RAISE EXCEPTION 'capacidad inválida';
  END IF;
  -- Freno simple contra spam: máximo 300 cotizaciones web por día.
  IF (SELECT count(*) FROM offers WHERE source = 'Web' AND received_at = current_date) >= 300 THEN
    RAISE EXCEPTION 'límite diario alcanzado';
  END IF;

  INSERT INTO offers (source, model, storage_gb, battery, details, ig_user, notes, status)
  VALUES (
    'Web',
    trim(p_model),
    p_storage_gb,
    p_battery,
    nullif(left(trim(coalesce(p_details, '')), 500), ''),
    nullif(left(replace(trim(coalesce(p_ig_user, '')), '@', ''), 40), ''),
    nullif(left(trim(coalesce(p_notes, '')), 300), ''),
    'nueva'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_web_quote(text, integer, integer, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_web_quote(text, integer, integer, text, text, text) TO anon, authenticated;
