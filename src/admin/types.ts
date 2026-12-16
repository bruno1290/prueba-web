export interface MarketPrice {
  model: string;
  avisos: number;
  minimo: number | null;
  p25: number | null;
  mediana: number | null;
  p75: number | null;
  maximo: number | null;
  bateria_prom: number | null;
  market19_min: number | null;
  market19_avisos: number;
  ultima_revision: string | null;
  market19_mediana?: number | null;
  market19_vendidos?: number | null;
  market19_mediana_vendidos?: number | null;
}

export interface Listing {
  id: string;
  source: 'marketplace' | 'market19';
  model: string;
  storage_gb: number | null;
  price: number;
  battery: number | null;
  comuna: string | null;
  title: string | null;
  condition: string | null;
  url: string | null;
  listed_at: string | null;
  captured_at: string;
}

export type OfferStatus = 'nueva' | 'negociando' | 'comprada' | 'descartada';

export interface Offer {
  id: string;
  received_at: string;
  source: string;
  ig_user: string | null;
  contact: string | null;
  model: string;
  storage_gb: number | null;
  battery: number | null;
  icloud_locked: boolean;
  details: string | null;
  comuna: string | null;
  asking_price: number | null;
  status: OfferStatus;
  notes: string | null;
  ref_code?: string | null;
  ig_igsid?: string | null;
  our_price?: number | null;
  price_at?: string | null;
  accepted_at?: string | null;
  pickup_note?: string | null;
  bought_at?: string | null;
  trade_id?: number | null;
  has_box?: boolean | null;
  suggested_price?: number | null;
  suggested_pass?: boolean;
  auto_step?: string | null;
}

export interface Settings {
  target_margin: number;
  negotiation_tolerance: number;
  min_battery: number;
  max_listing_age_days: number;
}

export interface HistoryPoint {
  model: string;
  captured_at: string;
  avisos: number;
  mediana: number;
  p25: number;
  p75: number;
}

export interface Trade {
  ext_id: number;
  trade_date: string | null;
  product: string;
  model: string | null;
  category?: string | null;
  channel?: string | null;
  kind: string | null;
  buy_price: number | null;
  sell_price: number | null;
  battery?: number | null;
  buy_date?: string | null;
  storage_gb?: number | null;
  extra_cost?: number | null;
  notes?: string | null;
}

export interface MonthlyPrice {
  month: string;
  source: string;
  model: string;
  posts: number | null;
  median_price: number | null;
}
