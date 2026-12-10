/*
  Ofertas detectadas automáticamente en los DMs de Instagram.
  - offers.ig_igsid: chat de origen (para abrirlo desde la oferta).
  - offers.ig_mid: mensaje donde se nombró el equipo (evita duplicados).
  - ig_offer_seen: mensajes ya convertidos en oferta. Si Bruno borra la oferta, no se vuelve a crear.
*/
ALTER TABLE offers ADD COLUMN IF NOT EXISTS ig_igsid text;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS ig_mid text UNIQUE;
CREATE INDEX IF NOT EXISTS offers_ig_igsid_idx ON offers (ig_igsid);

CREATE TABLE IF NOT EXISTS ig_offer_seen (
  mid text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE ig_offer_seen ENABLE ROW LEVEL SECURITY; -- solo las funciones (service role)
