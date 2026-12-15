import type { Trade } from './types';

// Meta de utilidad anual de Bruno (Excel Dropped 2026, celda F73).
export const META_ANUAL = 5_000_000;

// Tipos de operación. 'En stock' = comprado y aún no vendido (no cuenta como gasto ni utilidad).
export const KINDS = ['En stock', 'Venta', 'Pérdida', 'Uso personal', 'Publicidad', 'Gasto'] as const;
export const SALE_CHANNELS = ['Anuncio', 'Instagram', 'Marketplace', 'Referido', 'Cliente', 'Cartel vecinos', 'Sin registrar'];
export const CATEGORIES = ['iPhone', 'MacBook', 'iPad', 'Accesorios', 'Otro'];

export const isStock = (t: Trade) => t.kind === 'En stock';

/** Ganancia de una operación: venta − compra − costos extra (reparación, envío, etc.). */
export const profit = (t: Trade) =>
  Number(t.sell_price ?? 0) - Number(t.buy_price ?? 0) - Number(t.extra_cost ?? 0);

export const categoryOf = (model: string) => {
  const m = model.toLowerCase();
  if (m.includes('iphone')) return 'iPhone';
  if (m.includes('macbook')) return 'MacBook';
  if (m.includes('ipad')) return 'iPad';
  return 'Otro';
};

export const gbLabel = (gb: number | null | undefined) =>
  gb ? (gb >= 1024 ? `${gb / 1024} TB` : `${gb} GB`) : '';

/** Nombre que se guarda en "product" si Bruno no escribe uno: "iPhone 13 128gb 88%". */
export const productName = (model: string, gb: number | null, battery: number | null) =>
  [model, gb ? (gb >= 1024 ? `${gb / 1024}tb` : `${gb}gb`) : '', battery != null ? `${battery}%` : ''].filter(Boolean).join(' ');

export const daysBetween = (a: string | null | undefined, b: string | null | undefined) =>
  a && b ? Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 86_400_000) : null;

export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
