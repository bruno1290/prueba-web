/*
  DMs de Instagram en el panel

  - ig_config: token de Instagram, App Secret y verify token del webhook.
    Sin políticas RLS: solo las Edge Functions (service role) la leen.
    El panel solo ve el estado con ig_config_status() y guarda datos con ig_config_set().
  - ig_contacts: una fila por persona que escribe al DM (IGSID).
  - ig_messages: cada mensaje, entrante (in) o saliente (out). mid único evita duplicados.
*/

CREATE TABLE IF NOT EXISTS ig_config (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  access_token text,
  token_refreshed_at timestamptz,
  app_secret text,
  verify_token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(16), 'hex'),
  ig_user_id text,
  ig_username text,
  last_sync_at timestamptz,
  last_webhook_at timestamptz,
  last_error text,
  updated_at timestamptz DEFAULT now()
);
INSERT INTO ig_config (id) VALUES (1) ON CONFLICT DO NOTHING;
ALTER TABLE ig_config ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS ig_contacts (
  igsid text PRIMARY KEY,
  username text,
  name text,
  last_message_at timestamptz,
  last_inbound_at timestamptz,
  last_text text,
  unread int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE ig_contacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin todo ig_contacts" ON ig_contacts FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());

CREATE TABLE IF NOT EXISTS ig_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mid text UNIQUE,
  igsid text NOT NULL REFERENCES ig_contacts(igsid) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('in', 'out')),
  text text,
  attachments jsonb,
  sent_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ig_messages_igsid_sent ON ig_messages (igsid, sent_at);
ALTER TABLE ig_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin lee ig_messages" ON ig_messages FOR SELECT TO authenticated USING (is_admin());

-- Estado de la conexión para el panel (sin exponer el token ni el secret).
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
    'last_error', c.last_error
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.ig_config_set(p_token text DEFAULT NULL, p_secret text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'sin acceso'; END IF;
  UPDATE ig_config SET
    access_token = coalesce(nullif(trim(p_token), ''), access_token),
    token_refreshed_at = CASE WHEN nullif(trim(p_token), '') IS NOT NULL THEN now() ELSE token_refreshed_at END,
    app_secret = coalesce(nullif(trim(p_secret), ''), app_secret),
    updated_at = now()
  WHERE id = 1;
END;
$$;

REVOKE ALL ON FUNCTION public.ig_config_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ig_config_set(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ig_config_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ig_config_set(text, text) TO authenticated;

-- Tiempo real: el panel escucha mensajes nuevos.
ALTER PUBLICATION supabase_realtime ADD TABLE ig_messages, ig_contacts;

-- Guarda un mensaje (lo usan las Edge Functions con service role).
-- Devuelve true si el mensaje era nuevo. Suma "no leídos" solo a entrantes nuevos.
CREATE OR REPLACE FUNCTION public.ig_store_message(
  p_igsid text, p_username text, p_name text, p_direction text,
  p_mid text, p_text text, p_attachments jsonb, p_sent_at timestamptz, p_count_unread boolean DEFAULT true
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inserted boolean;
BEGIN
  INSERT INTO ig_contacts (igsid, username, name) VALUES (p_igsid, p_username, p_name)
  ON CONFLICT (igsid) DO UPDATE SET
    username = coalesce(EXCLUDED.username, ig_contacts.username),
    name = coalesce(EXCLUDED.name, ig_contacts.name);

  INSERT INTO ig_messages (mid, igsid, direction, text, attachments, sent_at)
  VALUES (p_mid, p_igsid, p_direction, p_text, p_attachments, coalesce(p_sent_at, now()))
  ON CONFLICT (mid) DO NOTHING;
  inserted := FOUND;

  IF inserted THEN
    UPDATE ig_contacts SET
      last_message_at = greatest(coalesce(last_message_at, p_sent_at), p_sent_at),
      last_text = CASE WHEN last_message_at IS NULL OR p_sent_at >= last_message_at
                       THEN coalesce(p_text, '[adjunto]') ELSE last_text END,
      last_inbound_at = CASE WHEN p_direction = 'in'
                             THEN greatest(coalesce(last_inbound_at, p_sent_at), p_sent_at) ELSE last_inbound_at END,
      unread = CASE WHEN p_direction = 'in' AND p_count_unread THEN unread + 1
                    WHEN p_direction = 'out' THEN 0 ELSE unread END
    WHERE igsid = p_igsid;
  END IF;
  RETURN inserted;
END;
$$;
REVOKE ALL ON FUNCTION public.ig_store_message(text, text, text, text, text, text, jsonb, timestamptz, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ig_store_message(text, text, text, text, text, text, jsonb, timestamptz, boolean) TO service_role;
