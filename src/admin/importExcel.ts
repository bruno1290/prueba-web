// Importa las planillas de Dropped (estudio de precios y ofertas de Instagram) a Supabase.
// Corre en el navegador con la sesión del admin, así respeta RLS.
// Solo se usa con archivos propios de Bruno (xlsx 0.18 no debe abrir archivos de terceros).
import * as XLSX from 'xlsx';
import { supabase } from '../lib/supabase';

type Cell = XLSX.CellObject | undefined;

const gb = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const s = String(v);
  const m = s.match(/(\d+)\s*(GB|TB)/i) || s.match(/^\s*(\d+)\s*()$/);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2].toUpperCase() === 'TB' || n === 1 || n === 2 ? n * 1024 : n;
};

const pct = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = Number(v);
  if (Number.isNaN(n)) return null;
  return Math.round(n <= 1 ? n * 100 : n);
};

const toDate = (v: unknown): string | null => {
  if (v == null || v === '') return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number') {
    const d = XLSX.SSF.parse_date_code(v);
    return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  }
  const m = String(v).match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
};

const SUFFIX: Record<string, string> = { 'pro max': ' Pro Max', pro: ' Pro', plus: ' Plus', mini: ' mini', air: ' Air', e: 'e' };
export const modelFrom = (text: string): string | null => {
  const m = text.match(/iPhone\s*(\d{2}|SE|XR|XS|X)\s*(Pro Max|Pro|Plus|mini|Air|e)?\b/i);
  if (!m) return null;
  return `iPhone ${m[1].toUpperCase()}${m[2] ? SUFFIX[m[2].toLowerCase()] ?? '' : ''}`;
};

const cell = (ws: XLSX.WorkSheet, r: number, c: number): Cell => ws[XLSX.utils.encode_cell({ r, c })];
const val = (ws: XLSX.WorkSheet, r: number, c: number) => cell(ws, r, c)?.v ?? null;
const link = (ws: XLSX.WorkSheet, r: number, c: number): string | null => {
  const x = cell(ws, r, c);
  if (x?.l?.Target) return x.l.Target;
  return typeof x?.v === 'string' && x.v.startsWith('http') ? x.v : null;
};
const lastRow = (ws: XLSX.WorkSheet) => (ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']).e.r : 0);

async function importPrices(wb: XLSX.WorkBook): Promise<string> {
  const title = String(val(wb.Sheets['Resumen'] ?? {}, 0, 0) ?? '');
  const captured = toDate(title) ?? new Date().toISOString().slice(0, 10);
  const rows: Record<string, unknown>[] = [];

  const av = wb.Sheets['Avisos'];
  // Columna opcional "Publicado" (fecha del aviso) para respetar la ventana de 45 días.
  let listedCol = -1;
  for (let c = 0; c < 12 && listedCol < 0; c++) if (/^publicado$/i.test(String(val(av, 0, c) ?? '').trim())) listedCol = c;
  for (let r = 1; r <= lastRow(av); r++) {
    const model = val(av, r, 0);
    const price = Number(val(av, r, 2));
    if (!model || !price) continue;
    const title = val(av, r, 5);
    rows.push({
      source: 'marketplace', model: String(model).trim(), storage_gb: gb(val(av, r, 1)), price,
      battery: pct(val(av, r, 3)), comuna: val(av, r, 4), title,
      url: link(av, r, 6) ?? `sin-link:marketplace:${model}:${price}:${title}`, captured_at: captured, active: true,
      listed_at: listedCol >= 0 ? toDate(val(av, r, listedCol)) : null,
    });
  }

  const m19 = wb.Sheets['Market19'];
  if (m19) {
    for (let r = 1; r <= lastRow(m19); r++) {
      const prod = String(val(m19, r, 0) ?? '');
      const price = Number(val(m19, r, 1));
      const estado = String(val(m19, r, 4) ?? '').toLowerCase();
      if (!prod || !price || estado.includes('vend')) continue;
      rows.push({
        source: 'market19', model: modelFrom(prod) ?? prod, storage_gb: gb(prod), price,
        battery: pct(val(m19, r, 2)), title: prod, condition: val(m19, r, 3),
        url: link(m19, r, 5) ?? `sin-link:market19:${prod}:${price}`, captured_at: captured, active: true,
        listed_at: toDate(val(m19, r, 6)),
      });
    }
  }

  // Posts de Instagram de Market19: Fecha post, Estado, Equipo, Precio, Batería %, Post.
  const m19ig = wb.Sheets['Market19 Instagram'];
  if (m19ig) {
    for (let r = 1; r <= lastRow(m19ig); r++) {
      const equipo = String(val(m19ig, r, 2) ?? '');
      const price = Number(val(m19ig, r, 3));
      const estado = String(val(m19ig, r, 1) ?? '').toLowerCase();
      if (!equipo || !price || estado.includes('vend')) continue;
      const post = link(m19ig, r, 5);
      rows.push({
        source: 'market19', model: modelFrom(equipo) ?? equipo, storage_gb: gb(equipo), price,
        battery: pct(val(m19ig, r, 4)), title: equipo, condition: 'Instagram',
        url: post ?? `sin-link:market19ig:${equipo}:${price}:${val(m19ig, r, 0)}`, captured_at: captured, active: true,
        listed_at: toDate(val(m19ig, r, 0)),
      });
    }
  }

  // Avisos de revisiones anteriores dejan de contar; los de hoy se insertan o actualizan.
  // También desactiva una importación anterior del mismo día, por si la planilla se corrigió.
  const off = await supabase.from('market_listings').update({ active: false }).lte('captured_at', captured).eq('active', true);
  if (off.error) throw off.error;
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase
      .from('market_listings')
      .upsert(rows.slice(i, i + 200), { onConflict: 'source,url,captured_at' });
    if (error) throw error;
  }
  let extra = '';
  const ev = wb.Sheets['Evolución mensual'];
  if (ev) {
    // Columnas: Mes (AAAA-MM), Fuente, Modelo, Publicaciones, Precio mediano.
    const hist: Record<string, unknown>[] = [];
    for (let r = 1; r <= lastRow(ev); r++) {
      const mes = String(val(ev, r, 0) ?? '').slice(0, 7);
      const model = val(ev, r, 2);
      if (!/^\d{4}-\d{2}$/.test(mes) || !model) continue;
      hist.push({
        month: `${mes}-01`, source: String(val(ev, r, 1) ?? 'market19').toLowerCase(), model: String(model).trim(),
        posts: val(ev, r, 3) == null ? null : Number(val(ev, r, 3)),
        median_price: val(ev, r, 4) == null ? null : Number(val(ev, r, 4)),
      });
    }
    if (hist.length) {
      const { error } = await supabase.from('monthly_prices').upsert(hist, { onConflict: 'month,source,model' });
      if (error) throw error;
      extra = ` y ${hist.length} filas de evolución mensual`;
    }
  }
  return `${rows.length} avisos del ${captured}${extra} cargados.`;
}

async function importOffers(wb: XLSX.WorkBook): Promise<string> {
  const ws = wb.Sheets['Ofertas'];
  const existing = await supabase.from('offers').select('received_at, ig_user, model, asking_price');
  if (existing.error) throw existing.error;
  const key = (o: { received_at: unknown; ig_user: unknown; model: unknown; asking_price: unknown }) =>
    [o.received_at, o.ig_user ?? '', o.model, o.asking_price ?? ''].join('|').toLowerCase();
  const seen = new Set((existing.data ?? []).map(key));

  const rows: Record<string, unknown>[] = [];
  for (let r = 4; r <= lastRow(ws); r++) {
    const model = val(ws, r, 3);
    const notes = val(ws, r, 15);
    if (!model || String(notes ?? '').toLowerCase().includes('ejemplo')) continue;
    const row = {
      received_at: toDate(val(ws, r, 0)) ?? new Date().toISOString().slice(0, 10),
      source: val(ws, r, 1) ?? 'DM',
      ig_user: val(ws, r, 2),
      model: String(model).trim(),
      storage_gb: gb(val(ws, r, 4)),
      battery: pct(val(ws, r, 5)),
      icloud_locked: ['sí', 'si', 'yes', 'true', '1'].includes(String(val(ws, r, 6) ?? '').trim().toLowerCase()),
      details: val(ws, r, 7),
      comuna: val(ws, r, 8),
      asking_price: val(ws, r, 9) == null ? null : Number(val(ws, r, 9)),
      notes,
    };
    if (seen.has(key(row))) continue;
    seen.add(key(row));
    rows.push(row);
  }
  if (rows.length) {
    const { error } = await supabase.from('offers').insert(rows);
    if (error) throw error;
  }
  return `${rows.length} ofertas nuevas cargadas.`;
}

async function importTrades(wb: XLSX.WorkBook): Promise<string> {
  const ws = wb.Sheets['Ventas'];
  const rows: Record<string, unknown>[] = [];
  for (let r = 4; r <= lastRow(ws); r++) {
    const n = Number(val(ws, r, 0));
    const product = val(ws, r, 3);
    if (!n || !product) continue;
    const num = (c: number) => (val(ws, r, c) == null || val(ws, r, c) === '' ? null : Number(val(ws, r, c)));
    rows.push({
      ext_id: n,
      trade_date: toDate(val(ws, r, 2)),
      product: String(product),
      category: val(ws, r, 4),
      model: val(ws, r, 5),
      channel: val(ws, r, 6),
      kind: val(ws, r, 7),
      battery: pct(val(ws, r, 8)),
      buy_price: num(9),
      sell_price: num(10),
    });
  }
  const { error } = await supabase.from('trades').upsert(rows, { onConflict: 'ext_id' });
  if (error) throw error;
  return `${rows.length} operaciones propias cargadas.`;
}

export async function importWorkbook(file: File): Promise<string> {
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  if (wb.Sheets['Avisos']) return importPrices(wb);
  if (wb.Sheets['Ofertas']) return importOffers(wb);
  if (wb.Sheets['Ventas']) return importTrades(wb);
  throw new Error('No reconozco esta planilla: debe tener la hoja "Avisos" (estudio de precios), "Ofertas" o "Ventas" (tu historial).');
}
