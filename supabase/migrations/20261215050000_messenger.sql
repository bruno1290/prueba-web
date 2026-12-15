/*
  Messenger de la página de Facebook en la misma bandeja de DMs.
  - ig_contacts.channel: 'instagram' (IGSID) o 'messenger' (PSID de la página).
  - ig_config: token y datos de la página de Facebook (solo los lee el service role).
  - ig_config_status() suma el estado de Messenger; ig_page_set() guarda el token de la página.
*/
ALTER TABLE ig_contacts ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'instagram'
  CHECK (channel IN ('instagram', 'messenger'));

ALTER TABLE ig_config
  ADD COLUMN IF NOT EXISTS page_id text,
  ADD COLUMN IF NOT EXISTS page_token text,
  ADD COLUMN IF NOT EXISTS page_name text,
  ADD COLUMN IF NOT EXISTS page_last_sync_at timestamptz;

CREATE OR REPLACE FUNCTION public.ig_config_status() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c ig_config;
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'sin acceso'; END IF;
  SELECT * INTO c FROM ig_config WHERE id = 1;
  RETURN jsonb_build_object(
    'has_token', c.access_token IS NOT NULL,
    'has_secret', c.app_secret IS NOT NULL,
    'verify_token', c.verify_token,
    'ig_username', c.ig_username,
    'token_refreshed_at', c.token_refreshed_at,
    'last_sync_at', c.last_sync_at,
    'last_webhook_at', c.last_webhook_at,
    'last_error', c.last_error,
    'has_page_token', c.page_token IS NOT NULL,
    'page_name', c.page_name,
    'page_last_sync_at', c.page_last_sync_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.ig_page_set(p_token text, p_page_id text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'sin acceso'; END IF;
  UPDATE ig_config SET
    page_token = coalesce(nullif(trim(p_token), ''), page_token),
    page_id = coalesce(nullif(trim(p_page_id), ''), page_id),
    updated_at = now()
  WHERE id = 1;
END;
$$;
REVOKE ALL ON FUNCTION public.ig_page_set(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ig_page_set(text, text) TO authenticated;
