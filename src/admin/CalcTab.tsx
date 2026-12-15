import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { MarketPrice, Settings, Trade } from './types';
import { clp } from './format';
import { findPrice, norm } from './pricing';
import { DEVICES } from '../data/devices';
import { META_ANUAL, daysBetween, profit } from './trades';

const input = 'rounded-xl border px-3 py-2 w-full bg-white';
const cell = 'rounded-lg border px-2 py-1 w-full bg-white text-right tabular-nums';
const ALL_MODELS = Object.values(DEVICES).flatMap((c) => Object.keys(c));
const STORE = 'dropped-calc-escenarios';
const pct = (v: number | null) => (v == null || !isFinite(v) ? '—' : `${Math.round(v * 100)}%`);
const n = (v: string) => (v.trim() === '' ? 0 : Number(v));
const round1000 = (v: number) => Math.floor(v / 1000) * 1000;

export type CalcSeed = { model: string; buy: number | null; sell: number | null };
type Scenario = { id: string; model: string; buy: string; sell: string; extra: string; qty: string };

interface Props {
  prices: MarketPrice[];
  trades: Trade[];
  settings: Settings;
  seed?: CalcSeed | null;
  onSeedUsed?: () => void;
}

export default function CalcTab({ prices, trades, settings, seed, onSeedUsed }: Props) {
  const sales = trades.filter((t) => t.kind === 'Venta');
  const adsTotal = trades.filter((t) => t.kind === 'Publicidad').reduce((a, t) => a - profit(t), 0);
  const adsPerSale = sales.length ? Math.round(adsTotal / sales.length / 1000) * 1000 : 0;

  const [model, setModel] = useState('');
  const [buy, setBuy] = useState('');
  const [sell, setSell] = useState('');
  const [extra, setExtra] = useState('');
  const [ads, setAds] = useState(String(adsPerSale));
  const [goalPct, setGoalPct] = useState(String(Math.round(settings.target_margin * 100)));
  const [goalAmount, setGoalAmount] = useState('50000');
  const [scenarios, setScenarios] = useState<Scenario[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORE) ?? '[]'); } catch { return []; }
  });

  useEffect(() => { localStorage.setItem(STORE, JSON.stringify(scenarios)); }, [scenarios]);

  // Viene desde otra pestaña (Ofertas o Compras y ventas).
  useEffect(() => {
    if (!seed) return;
    setModel(seed.model);
    setBuy(seed.buy != null ? String(seed.buy) : '');
    const m = findPrice(prices, seed.model)?.mediana;
    setSell(seed.sell != null ? String(seed.sell) : m ? String(m) : '');
    onSeedUsed?.();
  }, [seed, onSeedUsed, prices]);

  const models = useMemo(
    () => [...new Set([...prices.map((p) => p.model), ...ALL_MODELS])].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })),
    [prices],
  );

  const market = findPrice(prices, model);
  const mine = sales.filter((t) => t.model && model && norm(t.model) === norm(model));
  const avg = (f: (t: Trade) => number) => (mine.length ? mine.reduce((a, t) => a + f(t), 0) / mine.length : null);
  const withDays = mine.filter((t) => t.buy_date && t.trade_date);
  const avgDays = withDays.length ? Math.round(withDays.reduce((a, t) => a + (daysBetween(t.buy_date, t.trade_date) ?? 0), 0) / withDays.length) : null;

  const B = n(buy), S = n(sell), X = n(extra), A = n(ads);
  const cost = B + X + A;
  const gain = S - cost;
  const has = buy !== '' && sell !== '';
  const maxByPct = S ? round1000(S * (1 - n(goalPct) / 100) - X - A) : null;
  const maxByAmount = S ? round1000(S - X - A - n(goalAmount)) : null;
  const salesForGoal = has && gain > 0 ? Math.ceil(META_ANUAL / gain) : null;

  const addScenario = () =>
    setScenarios([...scenarios, { id: crypto.randomUUID(), model: model || 'Equipo', buy, sell, extra: String(X + A || ''), qty: '1' }]);
  const upd = (id: string, k: keyof Scenario, v: string) => setScenarios(scenarios.map((s) => (s.id === id ? { ...s, [k]: v } : s)));
  const scen = scenarios.map((s) => {
    const unit = n(s.sell) - n(s.buy) - n(s.extra);
    const qty = n(s.qty) || 0;
    return { ...s, unit, total: unit * qty, invest: (n(s.buy) + n(s.extra)) * qty, margin: n(s.sell) ? unit / n(s.sell) : null };
  });
  const totGain = scen.reduce((a, s) => a + s.total, 0);
  const totInvest = scen.reduce((a, s) => a + s.invest, 0);

  const Box = ({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'good' | 'bad' }) => (
    <div className={`rounded-2xl p-4 ${tone === 'good' ? 'bg-green-50' : tone === 'bad' ? 'bg-red-50' : 'bg-gray-50'}`}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-xl font-semibold tabular-nums ${tone === 'good' ? 'text-green-700' : tone === 'bad' ? 'text-red-600' : ''}`}>{value}</div>
      {sub && <div className="text-xs text-gray-500 mt-0.5">{sub}</div>}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border p-4 space-y-4">
          <h3 className="font-semibold">¿Cuánto me deja?</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
            <label className="col-span-2 md:col-span-3">
              <div className="text-gray-500 mb-1">Modelo</div>
              <input list="calc-models" value={model} onChange={(e) => setModel(e.target.value)} placeholder="ej: iPhone 14 Pro" className={input} />
              <datalist id="calc-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
            </label>
            <label>
              <div className="text-gray-500 mb-1">Lo compro en</div>
              <input type="number" value={buy} onChange={(e) => setBuy(e.target.value)} placeholder="350000" className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1 flex justify-between">
                <span>Lo vendo en</span>
                {market?.mediana && (
                  <button type="button" onClick={() => setSell(String(market.mediana))} className="text-xs text-blue-600 hover:underline">usar mercado</button>
                )}
              </div>
              <input type="number" value={sell} onChange={(e) => setSell(e.target.value)} placeholder={market?.mediana ? String(market.mediana) : '450000'} className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1">Costos extra</div>
              <input type="number" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="reparación, envío" className={input} />
            </label>
            <label>
              <div className="text-gray-500 mb-1">Anuncios por venta</div>
              <input type="number" value={ads} onChange={(e) => setAds(e.target.value)} className={input} />
              <div className="text-xs text-gray-400 mt-1">Tu promedio histórico: {clp(adsPerSale)}</div>
            </label>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Box label="Ganancia" value={has ? clp(gain) : '—'} tone={has ? (gain >= 0 ? 'good' : 'bad') : undefined} sub={has ? `Inviertes ${clp(cost)}` : undefined} />
            <Box label="Margen sobre venta" value={has && S ? pct(gain / S) : '—'} sub={`Tu meta: ${goalPct}%`} />
            <Box label="Retorno sobre lo invertido" value={has && cost ? pct(gain / cost) : '—'} />
            <Box label="Ventas así para la meta anual" value={salesForGoal ? String(salesForGoal) : '—'} sub={`Meta ${clp(META_ANUAL)}`} />
          </div>

          <div className="border-t pt-4 space-y-2 text-sm">
            <div className="font-medium">Precio máximo para comprar (si vendes en {S ? clp(S) : '…'})</div>
            <div className="grid md:grid-cols-2 gap-3">
              <div className="flex items-center gap-2">
                <span className="text-gray-500 whitespace-nowrap">Para ganar el</span>
                <input type="number" value={goalPct} onChange={(e) => setGoalPct(e.target.value)} className="rounded-lg border px-2 py-1 w-16 text-right" />
                <span className="text-gray-500">%:</span>
                <span className="font-semibold text-green-700 tabular-nums">{clp(maxByPct)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500 whitespace-nowrap">Para ganar</span>
                <input type="number" value={goalAmount} onChange={(e) => setGoalAmount(e.target.value)} className="rounded-lg border px-2 py-1 w-28 text-right" />
                <span className="text-gray-500">:</span>
                <span className="font-semibold text-green-700 tabular-nums">{clp(maxByAmount)}</span>
              </div>
            </div>
            <div className="text-xs text-gray-400">Ya descuenta costos extra y anuncios. Redondeado hacia abajo a miles.</div>
          </div>

          <button onClick={addScenario} disabled={!has} className="inline-flex items-center gap-2 bg-[#1f1f1d] text-white rounded-xl px-4 py-2 disabled:opacity-40">
            <Plus className="h-4 w-4" /> Agregar al comparador
          </button>
        </div>

        <div className="bg-white rounded-2xl border p-4 space-y-4 text-sm">
          <h3 className="font-semibold">{model || 'Elige un modelo'}</h3>
          <div>
            <div className="text-gray-500 mb-1">Mercado (Facebook, últimos {settings.max_listing_age_days} días)</div>
            {market?.mediana ? (
              <div className="space-y-0.5 tabular-nums">
                <div>Mediana <b>{clp(market.mediana)}</b> · {market.avisos} avisos</div>
                <div className="text-gray-500">Barato {clp(market.p25)} · Caro {clp(market.p75)}</div>
                {market.market19_mediana_vendidos ? <div className="text-gray-500">Market19 vendidos: {clp(market.market19_mediana_vendidos)}</div> : null}
              </div>
            ) : (
              <div className="text-gray-400">Sin avisos de este modelo.</div>
            )}
          </div>
          <div>
            <div className="text-gray-500 mb-1">Tu historial</div>
            {mine.length ? (
              <div className="space-y-0.5 tabular-nums">
                <div><b>{mine.length}</b> vendidos · ganancia prom. <b>{clp(avg(profit))}</b></div>
                <div className="text-gray-500">Compra prom. {clp(avg((t) => Number(t.buy_price ?? 0)))} · Venta prom. {clp(avg((t) => Number(t.sell_price ?? 0)))}</div>
                {avgDays != null && <div className="text-gray-500">{avgDays} días promedio en venderse</div>}
              </div>
            ) : (
              <div className="text-gray-400">No has vendido este modelo.</div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Comparador de escenarios</h3>
          <button
            onClick={() => setScenarios([...scenarios, { id: crypto.randomUUID(), model: '', buy: '', sell: '', extra: '', qty: '1' }])}
            className="inline-flex items-center gap-1 text-sm text-[#00A84E] hover:underline"
          >
            <Plus className="h-4 w-4" /> Fila vacía
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-gray-500 text-left border-b">
              <tr>
                <th className="py-2 pr-2 font-medium">Modelo</th>
                <th className="py-2 px-1 font-medium text-right">Compra</th>
                <th className="py-2 px-1 font-medium text-right">Venta</th>
                <th className="py-2 px-1 font-medium text-right">Costos + anuncio</th>
                <th className="py-2 px-1 font-medium text-right">Cantidad</th>
                <th className="py-2 px-1 font-medium text-right">Ganancia c/u</th>
                <th className="py-2 px-1 font-medium text-right">Margen</th>
                <th className="py-2 px-1 font-medium text-right">Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {scen.map((s) => (
                <tr key={s.id} className="border-b last:border-0">
                  <td className="py-1.5 pr-2 min-w-40">
                    <input list="calc-models" value={s.model} onChange={(e) => upd(s.id, 'model', e.target.value)} className="rounded-lg border px-2 py-1 w-full" />
                  </td>
                  <td className="py-1.5 px-1 w-28"><input type="number" value={s.buy} onChange={(e) => upd(s.id, 'buy', e.target.value)} className={cell} /></td>
                  <td className="py-1.5 px-1 w-28"><input type="number" value={s.sell} onChange={(e) => upd(s.id, 'sell', e.target.value)} className={cell} /></td>
                  <td className="py-1.5 px-1 w-28"><input type="number" value={s.extra} onChange={(e) => upd(s.id, 'extra', e.target.value)} className={cell} /></td>
                  <td className="py-1.5 px-1 w-20"><input type="number" min={0} value={s.qty} onChange={(e) => upd(s.id, 'qty', e.target.value)} className={cell} /></td>
                  <td className={`py-1.5 px-1 text-right tabular-nums ${s.unit < 0 ? 'text-red-600' : ''}`}>{clp(s.unit)}</td>
                  <td className="py-1.5 px-1 text-right tabular-nums">{pct(s.margin)}</td>
                  <td className={`py-1.5 px-1 text-right tabular-nums font-semibold ${s.total < 0 ? 'text-red-600' : 'text-green-700'}`}>{clp(s.total)}</td>
                  <td className="py-1.5 pl-1">
                    <button onClick={() => setScenarios(scenarios.filter((x) => x.id !== s.id))} className="text-gray-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
              {scen.length === 0 && (
                <tr><td colSpan={9} className="py-6 text-center text-gray-500">Prueba un equipo arriba y apriétale "Agregar al comparador" para ver varios modelos lado a lado.</td></tr>
              )}
            </tbody>
            {scen.length > 0 && (
              <tfoot>
                <tr className="font-semibold">
                  <td className="pt-3" colSpan={7}>Total: inviertes {clp(totInvest)} · {pct(totInvest ? totGain / totInvest : null)} de retorno · {pct(totGain / META_ANUAL)} de la meta anual</td>
                  <td className={`pt-3 text-right tabular-nums ${totGain < 0 ? 'text-red-600' : 'text-green-700'}`}>{clp(totGain)}</td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <div className="text-xs text-gray-400">Los escenarios se guardan en este navegador.</div>
      </div>
    </div>
  );
}
