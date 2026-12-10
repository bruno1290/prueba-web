import { SUPABASE_ANON_KEY, SUPABASE_URL } from './supabaseConfig';

export interface WebQuote {
  model: string;
  storageGb: number | null;
  battery: number | null;
  details: string | null;
  igUser: string | null;
  notes: string | null;
  ref: string;
}

// "256 GB" -> 256, "1 TB" -> 1024
export const toGb = (capacity: string): number | null => {
  const m = capacity.match(/([\d.]+)\s*(GB|TB)/i);
  if (!m) return null;
  return Math.round(Number(m[1]) * (m[2].toUpperCase() === 'TB' ? 1024 : 1));
};

// Guarda la cotización en la pestaña Ofertas del panel (source = 'Web').
// Usa fetch directo (sin cargar supabase-js en la web pública) y keepalive para que
// el envío no se corte cuando se abre Instagram. Si falla, no molesta al cliente.
export function saveWebQuote(q: WebQuote): void {
  try {
    void fetch(`${SUPABASE_URL}/rest/v1/rpc/submit_web_quote_v2`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_model: q.model,
        p_storage_gb: q.storageGb,
        p_battery: q.battery,
        p_details: q.details,
        p_ig_user: q.igUser,
        p_notes: q.notes,
        p_ref: q.ref,
      }),
    }).catch(() => undefined);
  } catch {
    // sin conexión: la cotización igual se copia y se abre Instagram
  }
}

// Código corto para identificar la cotización en el DM (sin letras que se confunden: O/0, I/1).
export function quoteCode(): string {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => abc[b % abc.length]).join('');
}

export type MaxPrice = { max: number | null; reason?: 'instagram' | 'bateria' | 'pocos_datos'; samples?: number };

// Compra máxima según el estudio de precios. Si falla o no hay datos suficientes, devuelve max = null.
export async function fetchMaxPrice(model: string, storageGb: number | null, battery: number | null): Promise<MaxPrice> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_max_price`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_model: model, p_storage_gb: storageGb, p_battery: battery }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return { max: null };
    return (await r.json()) as MaxPrice;
  } catch {
    return { max: null };
  }
}

export const clp = (n: number) => `$${n.toLocaleString('es-CL')}`;
