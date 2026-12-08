import { useEffect, useMemo, useState } from 'react';
import type { MarketPrice, Settings } from './types';
import { clp, daysAgo } from './format';
import { maxBuyPrice } from './pricing';

type Col = {
  key: string;
  label: string;
  title?: string;
  value: (p: MarketPrice, s: Settings) => number | null | undefined;
  money?: boolean;
  pct?: boolean;
  highlight?: boolean;
};

const COLS: Col[] = [
  { key: 'avisos', label: 'Avisos Facebook', value: (p) => p.avisos },
  { key: 'minimo', label: 'Mínimo', title: 'Precio más bajo publicado en Facebook', value: (p) => p.minimo, money: true },
  { key: 'p25', label: 'P25', title: 'El 25% de los avisos de Facebook está bajo este precio', value: (p) => p.p25, money: true },
  { key: 'mediana', label: 'Mediana', title: 'Precio del medio de los avisos de Facebook', value: (p) => p.mediana, money: true },
  { key: 'p75', label: 'P75', title: 'El 75% de los avisos de Facebook está bajo este precio', value: (p) => p.p75, money: true },
  { key: 'maximo', label: 'Máximo', value: (p) => p.maximo, money: true },
  { key: 'bateria', label: 'Batería prom.', value: (p) => p.bateria_prom, pct: true },
  { key: 'm19_min', label: 'Market19 disponible', title: 'Precio más bajo de lo que Market19 tiene a la venta en Instagram', value: (p) => p.market19_min, money: true },
  { key: 'm19_med', label: 'Market19 mediana', title: 'Mediana de las publicaciones de Market19 en Instagram (disponibles y vendidas)', value: (p) => p.market19_mediana, money: true },
  { key: 'm19_vend_med', label: 'Market19 vendidos', title: 'Mediana de lo que Market19 marcó como VENDIDO', value: (p) => p.market19_mediana_vendidos, money: true },
  { key: 'm19_n', label: 'Publicaciones Market19', value: (p) => p.market19_avisos },
  { key: 'm19_vend_n', label: 'Vendidos Market19', value: (p) => p.market19_vendidos },
  { key: 'compra', label: 'Compra máx.', title: 'Mediana Facebook × (1 − margen objetivo), redondeado a miles', value: (p, s) => maxBuyPrice(p, s), money: true, highlight: true },
];

const DEFAULT = ['avisos', 'p25', 'mediana', 'p75', 'm19_min', 'm19_med', 'compra'];
const STORE = 'dropped.precios.columnas';

const category = (m: string) => (m.startsWith('MacBook') ? 'MacBook' : m.startsWith('iPad') ? 'iPad' : 'iPhone');

export default function PricesTab({ prices, settings }: { prices: MarketPrice[]; settings: Settings }) {
  const last = prices.map((p) => p.ultima_revision).filter(Boolean).sort().pop() ?? null;
  const age = daysAgo(last);

  const [visible, setVisible] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (Array.isArray(saved)) return saved.filter((k) => COLS.some((c) => c.key === k));
    } catch { /* usa las columnas por defecto */ }
    return DEFAULT;
  });
  useEffect(() => localStorage.setItem(STORE, JSON.stringify(visible)), [visible]);

  const [picker, setPicker] = useState(false);
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: 'model', dir: 1 });

  const cols = COLS.filter((c) => visible.includes(c.key));
  const toggle = (k: string) =>
    setVisible((v) => (v.includes(k) ? v.filter((x) => x !== k) : COLS.map((c) => c.key).filter((x) => x === k || v.includes(x))));

  const rows = useMemo(() => {
    const r = prices.filter((p) => (!cat || category(p.model) === cat) && (!q || p.model.toLowerCase().includes(q.toLowerCase())));
    const col = COLS.find((c) => c.key === sort.key);
    return [...r].sort((a, b) => {
      if (!col) return a.model.localeCompare(b.model, 'es', { numeric: true }) * sort.dir;
      const va = col.value(a, settings), vb = col.value(b, settings);
      if (va == null) return 1;
      if (vb == null) return -1;
      return (Number(va) - Number(vb)) * sort.dir;
    });
  }, [prices, cat, q, sort, settings]);

  const head = (key: string, label: string, title?: string, extra = '') => (
    <th
      key={key}
      title={title}
      onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }))}
      className={`p-3 cursor-pointer select-none whitespace-nowrap ${extra}`}
    >
      {label}
      {sort.key === key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
    </th>
  );

  const cell = (c: Col, p: MarketPrice) => {
    const v = c.value(p, settings);
    if (c.money) return clp(v);
    if (c.pct) return v != null ? `${v}%` : '—';
    return v ?? '—';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 text-sm items-center">
        <span className="bg-white border rounded-full px-3 py-1">
          Solo avisos de los últimos <b>{settings.max_listing_age_days} días</b>
        </span>
        <span className="bg-white border rounded-full px-3 py-1">
          Margen objetivo <b>{Math.round(settings.target_margin * 100)}%</b>
        </span>
        <span className={`rounded-full px-3 py-1 ${age != null && age > 7 ? 'bg-yellow-100 text-yellow-800' : 'bg-white border'}`}>
          Última revisión: <b>{last ?? '—'}</b>
          {age != null && ` (hace ${age} día${age === 1 ? '' : 's'})`}
        </span>
      </div>

      <div className="flex flex-wrap gap-3 items-start">
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-xl border px-3 py-2 bg-white">
          <option value="">iPhone, MacBook y iPad</option>
          <option>iPhone</option>
          <option>MacBook</option>
          <option>iPad</option>
        </select>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar modelo"
          className="rounded-xl border px-3 py-2 bg-white"
        />
        <div className="relative">
          <button onClick={() => setPicker((o) => !o)} className="rounded-xl border px-3 py-2 bg-white hover:bg-gray-50">
            Columnas ({cols.length}) ▾
          </button>
          {picker && (
            <div className="absolute z-10 mt-2 w-64 bg-white border rounded-xl shadow-lg p-3 space-y-1">
              {COLS.map((c) => (
                <label key={c.key} className="flex items-center gap-2 text-sm cursor-pointer" title={c.title}>
                  <input type="checkbox" checked={visible.includes(c.key)} onChange={() => toggle(c.key)} />
                  {c.label}
                </label>
              ))}
              <button onClick={() => setVisible(DEFAULT)} className="text-xs text-blue-600 hover:underline pt-2">
                Volver a las columnas por defecto
              </button>
            </div>
          )}
        </div>
        <span className="self-center text-sm text-gray-500">{rows.length} modelos</span>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-600 text-left">
            <tr>
              {head('model', 'Modelo')}
              {cols.map((c) => head(c.key, c.label, c.title, `text-right ${c.highlight ? 'bg-green-50' : ''}`))}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.model} className="border-t">
                <td className="p-3 font-medium whitespace-nowrap">{p.model}</td>
                {cols.map((c) => (
                  <td
                    key={c.key}
                    className={`p-3 text-right ${c.key === 'mediana' ? 'font-semibold' : ''} ${c.highlight ? 'font-semibold text-green-700 bg-green-50' : ''}`}
                  >
                    {cell(c, p)}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={cols.length + 1} className="p-6 text-center text-gray-500">No hay modelos con avisos vigentes.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Compra máx. = mediana de Facebook × (1 − margen objetivo {Math.round(settings.target_margin * 100)}%), redondeado a miles.
        Ejemplo: si la mediana es $680.000, compra máx. = $680.000 × {(1 - settings.target_margin).toFixed(2).replace('.', ',')} ={' '}
        {clp(Math.round((680000 * (1 - settings.target_margin)) / 1000) * 1000)}. Market19 sale de sus publicaciones en Instagram.
        Haz clic en un encabezado para ordenar.
      </p>
    </div>
  );
}
