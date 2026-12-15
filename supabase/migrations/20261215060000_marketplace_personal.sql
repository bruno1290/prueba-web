-- Marketplace del perfil personal de Bruno (no hay API de Meta para perfiles personales).
-- Se carga leyendo facebook.com/marketplace/inbox y /marketplace/you/selling desde el
-- Chrome de Bruno; la carga llama fb_ingest() con el MCP de Supabase (rol postgres).

CREATE TABLE IF NOT EXISTS fb_chats (
  key text PRIMARY KEY,                 -- side|contacto|artículo
  side text NOT NULL CHECK (side IN ('Venta', 'Compra')),
  contact text NOT NULL,
  item text,
  last_text text,
  last_label text,                      -- hora o fecha tal como la muestra Facebook
  last_at timestamptz,                  -- fecha aproximada del último mensaje
  unread boolean NOT NULL DEFAULT false,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fb_chats_last_at ON fb_chats (last_at DESC);

-- Historial: una fila cada vez que cambia el último mensaje de un chat.
CREATE TABLE IF NOT EXISTS fb_chat_events (
  id bigserial PRIMARY KEY,
  chat_key text NOT NULL REFERENCES fb_chats(key) ON DELETE CASCADE,
  captured_at timestamptz NOT NULL DEFAULT now(),
  last_text text,
  last_at timestamptz,
  unread boolean
);
CREATE INDEX IF NOT EXISTS fb_chat_events_chat ON fb_chat_events (chat_key, captured_at DESC);

CREATE TABLE IF NOT EXISTS fb_listings (
  key text PRIMARY KEY,                 -- título|fecha de publicación
  title text NOT NULL,
  price integer,
  old_price integer,                    -- precio tachado (rebaja)
  status text,                          -- Activo, Vendido, Agotado, ...
  listed_label text,
  listed_on date,
  clicks integer,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sold_at timestamptz                   -- primera vez que se vio como Vendido/Agotado
);

-- Historial de precio, estado y clics por publicación.
CREATE TABLE IF NOT EXISTS fb_listing_history (
  id bigserial PRIMARY KEY,
  listing_key text NOT NULL REFERENCES fb_listings(key) ON DELETE CASCADE,
  captured_at timestamptz NOT NULL DEFAULT now(),
  price integer,
  status text,
  clicks integer
);
CREATE INDEX IF NOT EXISTS fb_listing_history_key ON fb_listing_history (listing_key, captured_at);

CREATE TABLE IF NOT EXISTS fb_sync_log (
  id bigserial PRIMARY KEY,
  captured_at timestamptz NOT NULL DEFAULT now(),
  chats integer,
  listings integer,
  new_messages integer
);

ALTER TABLE fb_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE fb_chat_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE fb_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE fb_listing_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE fb_sync_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin lee fb_chats" ON fb_chats FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY "admin lee fb_chat_events" ON fb_chat_events FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY "admin lee fb_listings" ON fb_listings FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY "admin lee fb_listing_history" ON fb_listing_history FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY "admin lee fb_sync_log" ON fb_sync_log FOR SELECT TO authenticated USING (is_admin());

-- p_chats: [{side, contact, item, last_text, last_label, last_at, unread}]
-- p_listings: [{title, price, old_price, status, listed_label, listed_on, clicks}]
CREATE OR REPLACE FUNCTION fb_ingest(p_chats jsonb, p_listings jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r jsonb;
  k text;
  n_new int := 0;
  old fb_chats%ROWTYPE;
  oldl fb_listings%ROWTYPE;
  had boolean;
BEGIN
  FOR r IN SELECT * FROM jsonb_array_elements(coalesce(p_chats, '[]'::jsonb)) LOOP
    k := (r->>'side') || '|' || (r->>'contact') || '|' || coalesce(r->>'item', '');
    SELECT * INTO old FROM fb_chats WHERE key = k;
    IF NOT FOUND THEN
      INSERT INTO fb_chats (key, side, contact, item, last_text, last_label, last_at, unread)
      VALUES (k, r->>'side', r->>'contact', r->>'item', r->>'last_text', r->>'last_label',
              (r->>'last_at')::timestamptz, coalesce((r->>'unread')::boolean, false));
      INSERT INTO fb_chat_events (chat_key, last_text, last_at, unread)
      VALUES (k, r->>'last_text', (r->>'last_at')::timestamptz, coalesce((r->>'unread')::boolean, false));
      n_new := n_new + 1;
    ELSE
      IF old.last_text IS DISTINCT FROM r->>'last_text' THEN
        INSERT INTO fb_chat_events (chat_key, last_text, last_at, unread)
        VALUES (k, r->>'last_text', (r->>'last_at')::timestamptz, coalesce((r->>'unread')::boolean, false));
        n_new := n_new + 1;
      END IF;
      UPDATE fb_chats SET
        last_text = r->>'last_text',
        last_label = r->>'last_label',
        -- Una fecha vaga ("lun") nunca retrocede una fecha ya conocida.
        last_at = CASE WHEN old.last_text IS DISTINCT FROM r->>'last_text'
                       THEN coalesce((r->>'last_at')::timestamptz, old.last_at)
                       ELSE coalesce(old.last_at, (r->>'last_at')::timestamptz) END,
        unread = coalesce((r->>'unread')::boolean, false),
        updated_at = now()
      WHERE key = k;
    END IF;
  END LOOP;

  FOR r IN SELECT * FROM jsonb_array_elements(coalesce(p_listings, '[]'::jsonb)) LOOP
    k := (r->>'title') || '|' || coalesce(r->>'listed_label', '');
    SELECT * INTO oldl FROM fb_listings WHERE key = k;
    had := FOUND;
    INSERT INTO fb_listings AS l (key, title, price, old_price, status, listed_label, listed_on, clicks, sold_at)
    VALUES (k, r->>'title', (r->>'price')::int, (r->>'old_price')::int, r->>'status', r->>'listed_label',
            (r->>'listed_on')::date, (r->>'clicks')::int,
            CASE WHEN r->>'status' IN ('Vendido', 'Agotado') THEN now() END)
    ON CONFLICT (key) DO UPDATE SET
      price = excluded.price, old_price = excluded.old_price, status = excluded.status,
      clicks = excluded.clicks, listed_on = excluded.listed_on, updated_at = now(),
      sold_at = CASE WHEN excluded.status IN ('Vendido', 'Agotado') THEN coalesce(l.sold_at, now()) ELSE NULL END;
    IF NOT had OR oldl.price IS DISTINCT FROM (r->>'price')::int OR oldl.status IS DISTINCT FROM r->>'status'
       OR oldl.clicks IS DISTINCT FROM (r->>'clicks')::int THEN
      INSERT INTO fb_listing_history (listing_key, price, status, clicks)
      VALUES (k, (r->>'price')::int, r->>'status', (r->>'clicks')::int);
    END IF;
  END LOOP;

  INSERT INTO fb_sync_log (chats, listings, new_messages)
  VALUES (jsonb_array_length(coalesce(p_chats, '[]'::jsonb)), jsonb_array_length(coalesce(p_listings, '[]'::jsonb)), n_new);
  RETURN jsonb_build_object('chats', jsonb_array_length(coalesce(p_chats, '[]'::jsonb)),
                            'listings', jsonb_array_length(coalesce(p_listings, '[]'::jsonb)), 'new_messages', n_new);
END $$;
REVOKE ALL ON FUNCTION fb_ingest(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
