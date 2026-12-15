import { useEffect, useMemo, useState } from 'react';
import { Calculator, Pencil, Plus, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { MarketPrice, Trade } from './types';
import { clp } from './format';
import { findPrice } from './pricing';
import { DEVICES } from '../data/devices';
import { CATEGORIES, KINDS, SALE_CHANNELS, categoryOf, daysBetween, gbLabel, isStock, productName, profit, today } from './trades';

const input = 'rounded-xl border px-3 py-2 w-full bg-white';
const ALL_MODELS = Object.values(DEVICES).flatMap((c) => Object.keys(c));

type Form = {
  ext_id: number | null;
  model: string; category: string; storage_gb: string; battery: string;
  buy_price: string; buy_date: string; extra_cost: string;
  sold: boolean; trade_date: string; sell_price: string; channel: string;
  kind: string; product: string; notes: string;
};

const emptyForm = (): Form => ({
  ext_id: null, model: '', category: '', storage_gb: '', battery: '',
  buy_price: '', buy_date: today(), extra_cost: '',
  sold: false, trade_date: today(), sell_price: '', channel: '',
  kind: 'En stock', product: '', notes: '',
});

const fromTrade = (t: Trade): Form => ({
  ext_id: t.ext_id,
  model: t.model ?? '', category: t.category ?? '', storage_gb: t.storage_gb ? String(t.storage_gb) : '',
  battery: t.battery != null ? String(t.battery) : '',
  buy_price: t.buy_price != null ? String(t.buy_price) : '', buy_date: t.buy_date ?? '',
  extra_cost: t.extra_cost ? String(t.extra_cost) : '',
  sold: t.kind === 'Venta', trade_date: t.trade_date ?? today(), sell_price: t.sell_price != null ? String(t.sell_price) : '',
  channel: t.channel ?? '', kind: t.kind ?? 'En stock', product: t.product ?? '', notes: t.notes ?? '',
});

export type TradePrefill = { model: string; storage_gb: number | null; battery: number | null; buy_price: number | null; notes: string };

interface Props {
  trades: Trade[];
  prices: MarketPrice[];
  onChange: () => void;
  onCalc: (p: { model: string; buy: number | null; sell: number | null }) => void;
  prefill?: TradePrefill | null;
  onPrefillUsed?: () => void;
}

type Filter = 'stock' | 'vendidas' | 'todo';

export default function TradesTab({ trades, prices, onChange, onCalc, prefill, onPrefillUsed }: Props) {
  const [filter, setFilter] = useState<Filter>('stock');
  const [q, setQ] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState<number | null>(null);

  // Viene desde Ofertas ("Cargar compra"): abre el formulario con los datos de la oferta.
  useEffect(() => {
    if (!prefill) return;
    setForm({
      ...emptyForm(),
      model: prefill.model, category: categoryOf(prefill.model),
      storage_gb: prefill.storage_gb ? String(prefill.storage_gb) : '',
      battery: prefill.battery != null ? String(prefill.battery) : '',
      buy_price: prefill.buy_price != null ? String(prefill.buy_price) : '',
      notes: prefill.notes,
    });
    onPrefillUsed?.();
  }, [prefill, onPrefillUsed]);

  const models = useMemo(
    () => [...new Set([...ALL_MODELS, ...trades.map((t) => t.model ?? '').filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })),
    [trades],
  );

  const stock = trades.filter(isStock);
  const capital = stock.reduce((a, t) => a + Number(t.buy_price ?? 0) + Number(t.extra_cost ?? 0), 0);
  const stockValue = stock.reduce((a, t) => a + Number(findPrice(prices, t.model ?? '')?.mediana ?? 0), 0);
  const stockPriced = stock.filter((t) => findPrice(prices, t.model ?? '')?.mediana).length;
  const month = today().slice(0, 7);
  const monthSales = trades.filter((t) => t.kind === 'Venta' && t.trade_date?.startsWith(month));
  const monthProfit = monthSales.reduce((a, t) => a + profit(t), 0);
  const recent = trades.filter((t) => t.kind === 'Venta' && t.buy_date && t.trade_date);
  const avgDays = recent.length ? Math.round(recent.reduce((a, t) => a + (daysBetween(t.buy_date, t.trade_date) ?? 0), 0) / recent.length) : null;

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return trades
      .filter((t) => (filter === 'stock' ? isStock(t) : filter === 'vendidas' ? t.kind === 'Venta' : true))
      .filter((t) => !s || `${t.product} ${t.model} ${t.channel} ${t.notes}`.toLowerCase().includes(s))
      .sort((a, b) => b.ext_id - a.ext_id);
  }, [trades, filter, q]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    if (!form) return;
    const v = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
    const next = { ...form, [k]: v } as Form;
    if (k === 'model' && !form.category) next.category = categoryOf(String(v));
    if (k === 'sold') next.kind = v ? 'Venta' : 'En stock';
    if (k === 'kind') next.sold = v === 'Venta';
    setForm(next);
  };
  const num = (v: string) => (v.trim() === '' ? null : Number(v));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError('');
    const gb = num(form.storage_gb), bat = num(form.battery);
    const sold = form.kind === 'Venta';
    const ext_id = form.ext_id ?? Math.max(0, ...trades.map((t) => t.ext_id)) + 1;
    const row = {
      ext_id,
      model: form.model || null,
      category: form.category || categoryOf(form.model),
      storage_gb: gb,
      battery: bat,
      buy_price: num(form.buy_price),
      buy_date: form.buy_date || null,
      extra_cost: num(form.extra_cost) ?? 0,
      kind: form.kind,
      trade_date: form.kind === 'En stock' ? null : form.trade_date || null,
      sell_price: form.kind === 'En stock' ? null : num(form.sell_price),
      channel: form.channel || null,
      product: form.product.trim() || productName(form.model, gb, bat),
      notes: form.notes.trim() || null,
    };
    if (sold && (row.sell_price == null || !row.trade_date)) {
      setSaving(false);
      return setError('Para marcarla como vendida pon el precio y la fecha de venta.');
    }
    const { error } = await supabase.from('trades').upsert(row, { onConflict: 'ext_id' });
    setSaving(false);
    if (error) return setError(error.message);
    setForm(null);
    onChange();
  };

  const del = async (id: number) => {
    if (confirmDel !== id) return setConfirmDel(id);
    setConfirmDel(null);
    const { error } = await supabase.from('trades').delete().eq('ext_id', id);
    if (error) setError(error.message);
    else onChange();
  };

  const formProfit = form ? (num(form.sell_price) ?? 0) - (num(form.buy_price) ?? 0) - (num(form.extra_cost) ?? 0) : 0;
  const formMarket = form ? findPrice(prices, form.model)?.mediana ?? null : null;

  const Kpi = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
    <div className="bg-white rounded-2xl border p-4">
      <div className="text-sm text-gray-500">{label}</div>
      <div className="text-2xl font-bold text-gray-900 mt-1">{value}</div>
      {hint && <div className="text-xs text-gray-500 mt-1">{hint}</div>}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Equipos en stock" value={String(stock.length)} hint={`${clp(capital)} invertidos`} />
        <Kpi
          label="Valor del stock a precio de mercado"
          value={clp(stockValue || null)}
          hint={stockPriced ? `Ganancia posible ${clp(stockValue - stock.filter((t) => findPrice(prices, t.model ?? '')?.mediana).reduce((a, t) => a + Number(t.buy_price ?? 0) + Number(t.extra_cost ?? 0), 0))} · ${stockPriced} de ${stock.length} con precio` : 'Sin precio de mercado para estos modelos'}
        />
        <Kpi label="Vendido este mes" value={String(monthSales.length)} hint={`Ganancia ${clp(monthProfit)}`} />
        <Kpi label="Días promedio hasta vender" value={avgDays != null ? String(avgDays) : '—'} hint={avgDays != null ? `${recent.length} ventas con fecha de compra` : 'Se calcula con las compras que cargues aquí'} />
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {(['stock', 'vendidas', 'todo'] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium ${filter === f ? 'bg-gray-900 text-white' : 'bg-white border text-gray-700'}`}
          >
            {f === 'stock' ? `En stock (${stock.length})` : f === 'vendidas' ? 'Vendidas' : 'Todo'}
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" className="rounded-xl border px-3 py-1.5 bg-white text-sm" />
        <button onClick={() => { setForm(emptyForm()); setError(''); }} className="ml-auto inline-flex items-center gap-2 bg-[#00D563] text-white font-medium px-4 py-2 rounded-xl">
          <Plus className="h-4 w-4" /> Nueva compra
        </button>
      </div>

      {error && <div className="rounded-xl bg-red-50 text-red-700 p-3">{error}</div>}

      {form && (
        <form onSubmit={save} className="bg-white rounded-2xl border p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{form.ext_id ? `Editar N° ${form.ext_id}` : 'Nueva compra'}</h3>
            <button type="button" onClick={() => setForm(null)} className="text-gray-500 hover:text-gray-900"><X className="h-5 w-5" /></button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <label className="col-span-2">
              <div className="text-gray-500 mb-1">Modelo</div>
              <input required list="trade-models" value={form.model} onChange={set('model')} placeholder="ej: iPhone 13 Pro" className={input} />
              <datalist id="trade-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
            </label>
            <label>
              <div className="text-gray-500 mb-1">Capacidad (GB)</div>
              <input type="number" value={form.storage_gb} onChange={set('storage_gb')} placeholder="128" className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1">Batería %</div>
              <input type="number" min={0} max={100} value={form.battery} onChange={set('battery')} placeholder="88" className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1">Precio de compra</div>
              <input type="number" value={form.buy_price} onChange={set('buy_price')} placeholder="250000" className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1">Fecha de compra</div>
              <input type="date" value={form.buy_date} onChange={set('buy_date')} className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1">Costos extra</div>
              <input type="number" value={form.extra_cost} onChange={set('extra_cost')} placeholder="reparación, envío…" className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1">Categoría</div>
              <select value={form.category} onChange={set('category')} className={input}>
                <option value="">Automática</option>
                {[...new Set([...CATEGORIES, form.category].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={form.kind === 'Venta'} onChange={set('sold')} /> Ya la vendí
          </label>

          {form.kind !== 'En stock' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <label>
                <div className="text-gray-500 mb-1">{form.kind === 'Venta' ? 'Precio de venta' : 'Monto recuperado'}</div>
                <input type="number" value={form.sell_price} onChange={set('sell_price')} placeholder={formMarket ? `mercado ${formMarket}` : ''} className={input} />
              </label>
              <label>
                <div className="text-gray-500 mb-1">Fecha</div>
                <input type="date" value={form.trade_date} onChange={set('trade_date')} className={input} />
              </label>
              <label>
                <div className="text-gray-500 mb-1">Canal de venta</div>
                <input list="trade-channels" value={form.channel} onChange={set('channel')} className={input} />
                <datalist id="trade-channels">{SALE_CHANNELS.map((c) => <option key={c} value={c} />)}</datalist>
              </label>
              <div className="rounded-xl bg-gray-50 p-3">
                <div className="text-gray-500">Ganancia</div>
                <div className={`text-lg font-semibold ${formProfit < 0 ? 'text-red-600' : 'text-green-700'}`}>{clp(formProfit)}</div>
                {num(form.buy_price) ? <div className="text-xs text-gray-500">{Math.round((formProfit / (num(form.buy_price)! + (num(form.extra_cost) ?? 0))) * 100)}% sobre lo invertido</div> : null}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <label className="col-span-2">
              <div className="text-gray-500 mb-1">Nombre (opcional)</div>
              <input value={form.product} onChange={set('product')} placeholder={productName(form.model, num(form.storage_gb), num(form.battery)) || 'se arma solo'} className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1">Tipo</div>
              <select value={form.kind} onChange={set('kind')} className={input}>
                {KINDS.map((k) => <option key={k}>{k}</option>)}
              </select>
            </label>
            <label>
              <div className="text-gray-500 mb-1">Notas</div>
              <input value={form.notes} onChange={set('notes')} placeholder="a quién, detalles…" className={input} />
            </label>
          </div>

          <div className="flex gap-2">
            <button disabled={saving} className="bg-[#1f1f1d] text-white rounded-xl px-5 py-2 disabled:opacity-50">
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
            <button type="button" onClick={() => setForm(null)} className="rounded-xl border px-5 py-2">Cancelar</button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-600 text-left">
            <tr>
              <th className="p-3">N°</th>
              <th className="p-3">Equipo</th>
              <th className="p-3">Compra</th>
              <th className="p-3">Venta</th>
              <th className="p-3 text-right">Ganancia</th>
              <th className="p-3">Canal</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const stockRow = isStock(t);
              const market = findPrice(prices, t.model ?? '')?.mediana ?? null;
              const days = stockRow ? daysBetween(t.buy_date, today()) : daysBetween(t.buy_date, t.trade_date);
              return (
                <tr key={t.ext_id} className="border-t align-top">
                  <td className="p-3 text-gray-400 tabular-nums">{t.ext_id}</td>
                  <td className="p-3">
                    <div className="font-medium">{t.product || t.model}</div>
                    <div className="text-xs text-gray-500">
                      {[t.model !== t.product ? t.model : '', gbLabel(t.storage_gb), t.kind !== 'Venta' ? t.kind : ''].filter(Boolean).join(' · ')}
                    </div>
                    {t.notes && <div className="text-xs text-gray-400 italic">{t.notes}</div>}
                  </td>
                  <td className="p-3 whitespace-nowrap tabular-nums">
                    <div>{clp(t.buy_price)}{t.extra_cost ? <span className="text-xs text-gray-500"> + {clp(t.extra_cost)}</span> : null}</div>
                    <div className="text-xs text-gray-500">{t.buy_date ?? ''}</div>
                  </td>
                  <td className="p-3 whitespace-nowrap tabular-nums">
                    {stockRow ? (
                      <div className="text-xs text-gray-500">
                        {market ? <>Mercado {clp(market)}</> : 'Sin vender'}
                        {days != null && <div>{days} días en stock</div>}
                      </div>
                    ) : (
                      <>
                        <div>{clp(t.sell_price)}</div>
                        <div className="text-xs text-gray-500">{t.trade_date ?? ''}{days != null ? ` · ${days} días` : ''}</div>
                      </>
                    )}
                  </td>
                  <td className={`p-3 text-right tabular-nums font-semibold ${stockRow ? 'text-gray-400' : profit(t) < 0 ? 'text-red-600' : 'text-green-700'}`}>
                    {stockRow ? (market && t.buy_price ? `~${clp(market - Number(t.buy_price) - Number(t.extra_cost ?? 0))}` : '—') : clp(profit(t))}
                  </td>
                  <td className="p-3">{t.channel ?? ''}</td>
                  <td className="p-3 whitespace-nowrap text-right">
                    {stockRow && (
                      <button
                        onClick={() => { setForm({ ...fromTrade(t), kind: 'Venta', sold: true, trade_date: today(), sell_price: market ? String(market) : '' }); setError(''); }}
                        className="mr-2 rounded-lg bg-[#00D563] text-white px-2.5 py-1 text-xs font-medium"
                      >
                        Vendí
                      </button>
                    )}
                    <button title="Calcular" onClick={() => onCalc({ model: t.model ?? '', buy: t.buy_price, sell: t.sell_price ?? market })} className="p-1 text-gray-500 hover:text-gray-900"><Calculator className="h-4 w-4" /></button>
                    <button title="Editar" onClick={() => { setForm(fromTrade(t)); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="p-1 text-gray-500 hover:text-gray-900"><Pencil className="h-4 w-4" /></button>
                    <button
                      title="Borrar"
                      onClick={() => del(t.ext_id)}
                      onBlur={() => setConfirmDel(null)}
                      className={`p-1 ${confirmDel === t.ext_id ? 'text-red-600 font-medium text-xs' : 'text-gray-400 hover:text-red-600'}`}
                    >
                      {confirmDel === t.ext_id ? '¿Borrar?' : <Trash2 className="h-4 w-4" />}
                    </button>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="p-6 text-center text-gray-500">{filter === 'stock' ? 'No tienes equipos en stock. Carga tu próxima compra con "Nueva compra".' : 'No hay operaciones.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
