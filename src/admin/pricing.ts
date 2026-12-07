import type { MarketPrice, Offer, Settings } from './types';

export const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

export const findPrice = (prices: MarketPrice[], model: string) =>
  prices.find((p) => norm(p.model) === norm(model));

export const maxBuyPrice = (p: MarketPrice | undefined, s: Settings) =>
  p?.mediana ? Math.round((p.mediana * (1 - s.target_margin)) / 1000) * 1000 : null;

export type Verdict = { label: string; color: string };

export function verdict(o: Offer, prices: MarketPrice[], s: Settings): Verdict {
  if (o.icloud_locked) return { label: 'Descartar (bloqueado)', color: 'bg-red-100 text-red-700' };
  if (o.battery != null && o.battery < s.min_battery)
    return { label: `Descartar (batería < ${s.min_battery}%)`, color: 'bg-red-100 text-red-700' };
  const max = maxBuyPrice(findPrice(prices, o.model), s);
  if (max == null) return { label: 'Sin precio de mercado', color: 'bg-gray-100 text-gray-600' };
  if (o.asking_price == null) return { label: 'Pedir precio', color: 'bg-gray-100 text-gray-600' };
  if (o.asking_price <= max) return { label: 'Comprar', color: 'bg-green-100 text-green-700' };
  if (o.asking_price <= max * (1 + s.negotiation_tolerance)) return { label: 'Negociar', color: 'bg-yellow-100 text-yellow-800' };
  return { label: 'Caro', color: 'bg-orange-100 text-orange-700' };
}
