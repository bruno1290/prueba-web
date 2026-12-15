/*
  Seguimiento de tratos desde los DMs.
  - offers.our_price / price_at: último precio que ofreció Dropped en el chat.
  - offers.accepted_at: cuándo el cliente dijo que sí (lista "Por retirar").
  - offers.pickup_note: lo último que dijo el cliente sobre dónde o cuándo.
  - offers.bought_at / trade_id: compra cargada en Compras y ventas (a mano o sola).
  - offer_to_trade(): carga la compra (o la une a una que Bruno ya cargó a mano) y marca la oferta como comprada.
*/
ALTER TABLE offers ADD COLUMN IF NOT EXISTS our_price numeric;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS price_at timestamptz;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS pickup_note text;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS bought_at timestamptz;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS trade_id int;

CREATE OR REPLACE FUNCTION offer_to_trade(p_offer uuid, p_date date DEFAULT current_date, p_auto boolean DEFAULT false)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o offers;
  t_id int;
  price numeric;
BEGIN
  IF NOT (is_admin() OR coalesce(auth.role(), '') = 'service_role') THEN
    RAISE EXCEPTION 'Sin acceso';
  END IF;
  SELECT * INTO o FROM offers WHERE id = p_offer FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Oferta no encontrada'; END IF;
  IF o.trade_id IS NOT NULL THEN RETURN o.trade_id; END IF;
  price := coalesce(o.our_price, o.asking_price);

  -- Si Bruno ya la cargó a mano (mismo modelo, precio parecido, fecha cercana), se une a esa.
  SELECT t.ext_id INTO t_id FROM trades t
  WHERE t.model = o.model
    AND t.buy_date BETWEEN p_date - 4 AND p_date + 4
    AND (price IS NULL OR t.buy_price BETWEEN price * 0.9 AND price * 1.1)
    AND NOT EXISTS (SELECT 1 FROM offers x WHERE x.trade_id = t.ext_id)
  ORDER BY abs(t.buy_date - p_date)
  LIMIT 1;

  IF t_id IS NULL THEN
    LOCK TABLE trades IN SHARE ROW EXCLUSIVE MODE;
    SELECT coalesce(max(ext_id), 0) + 1 INTO t_id FROM trades;
    INSERT INTO trades (ext_id, product, category, model, kind, battery, buy_price, buy_date, storage_gb, extra_cost, notes)
    VALUES (
      t_id,
      concat_ws(' ', o.model,
        CASE WHEN o.storage_gb >= 1024 THEN (o.storage_gb / 1024) || 'tb' WHEN o.storage_gb IS NOT NULL THEN o.storage_gb || 'gb' END,
        CASE WHEN o.battery IS NOT NULL THEN o.battery || '%' END),
      CASE WHEN o.model ILIKE '%iphone%' THEN 'iPhone' WHEN o.model ILIKE '%macbook%' THEN 'MacBook'
           WHEN o.model ILIKE '%ipad%' THEN 'iPad' ELSE 'Otro' END,
      o.model, 'En stock', o.battery, price, p_date, o.storage_gb, 0,
      CASE WHEN p_auto THEN 'Cargada automáticamente desde el chat' ELSE 'Desde la oferta' END
        || coalesce(' de @' || ltrim(o.ig_user, '@'), '')
    );
  END IF;

  UPDATE offers SET trade_id = t_id, status = 'comprada', bought_at = coalesce(bought_at, now()) WHERE id = p_offer;
  RETURN t_id;
END $$;

REVOKE ALL ON FUNCTION offer_to_trade(uuid, date, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION offer_to_trade(uuid, date, boolean) TO authenticated, service_role;
