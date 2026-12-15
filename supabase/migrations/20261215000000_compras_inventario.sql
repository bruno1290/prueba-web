-- Compras y ventas desde el panel: fecha de compra, capacidad, costos extra (reparación, envío) y notas.
-- trade_date sigue siendo la fecha de VENTA. kind 'En stock' = comprado y aún no vendido.
ALTER TABLE trades ADD COLUMN IF NOT EXISTS buy_date date;
ALTER TABLE trades ADD COLUMN IF NOT EXISTS storage_gb int;
ALTER TABLE trades ADD COLUMN IF NOT EXISTS extra_cost numeric NOT NULL DEFAULT 0;
ALTER TABLE trades ADD COLUMN IF NOT EXISTS notes text;
