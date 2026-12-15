import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Trade } from './types';
import { clp } from './format';
import { META_ANUAL, profit } from './trades';

const GREEN = '#00D563';
const RED = '#e5484d';
const GRID = '#e5e7eb';
const AXIS = { fontSize: 12, fill: '#666666' };
const kclp = (v: number) => `$${Math.round(v / 1000)}k`;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const pct = (v: number | null) => (v == null || !isFinite(v) ? '—' : `${Math.round(v * 100)}%`);

/** Año de cada operación; las que no tienen fecha toman el año de la anterior por N°. */
function withYear(trades: Trade[]) {
  const sorted = [...trades].sort((a, b) => a.ext_id - b.ext_id);
  let last: number | null = null;
  return sorted.map((t) => {
    const y = t.trade_date ? Number(t.trade_date.slice(0, 4)) : last;
    if (t.trade_date) last = y;
    return { ...t, year: y };
  });
}

type Row = { key: string; ventas: number; vendido: number; utilidad: number };
function groupBy(sales: Trade[], key: (t: Trade) => string): Row[] {
  const m = new Map<string, Row>();
  for (const t of sales) {
    const k = key(t) || 'Sin dato';
    const r = m.get(k) ?? { key: k, ventas: 0, vendido: 0, utilidad: 0 };
    r.ventas += 1;
    r.vendido += Number(t.sell_price ?? 0);
    r.utilidad += profit(t);
    m.set(k, r);
  }
  return [...m.values()].sort((a, b) => b.utilidad - a.utilidad);
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-white rounded-2xl border p-4">
      <div className="text-sm text-gray-500">{label}</div>
      <div className="text-2xl font-bold text-gray-900 mt-1">{value}</div>
      {hint && <div className="text-xs text-gray-500 mt-1">{hint}</div>}
    </div>
  );
}

function Table({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div className="bg-white rounded-2xl border p-4">
      <h3 className="font-semibold mb-3">{title}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-500 border-b">
            <th className="py-2 font-medium">Nombre</th>
            <th className="py-2 font-medium text-right">Ventas</th>
            <th className="py-2 font-medium text-right">Utilidad</th>
            <th className="py-2 font-medium text-right">Promedio</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b last:border-0">
              <td className="py-2">{r.key}</td>
              <td className="py-2 text-right tabular-nums">{r.ventas}</td>
              <td className={`py-2 text-right tabular-nums ${r.utilidad < 0 ? 'text-red-600' : ''}`}>{clp(r.utilidad)}</td>
              <td className="py-2 text-right tabular-nums">{clp(r.utilidad / r.ventas)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function StatsTab({ trades }: { trades: Trade[] }) {
  // Los equipos en stock (comprados y sin vender) no cuentan como gasto ni utilidad.
  const all = useMemo(() => withYear(trades.filter((t) => t.kind !== 'En stock')), [trades]);
  const years = useMemo(() => [...new Set(all.map((t) => t.year).filter((y): y is number => y != null))].sort(), [all]);
  const [year, setYear] = useState<number | 'todos'>('todos');

  const rows = useMemo(() => (year === 'todos' ? all : all.filter((t) => t.year === year)), [all, year]);
  const sales = rows.filter((t) => t.kind === 'Venta');
  const costs = rows.filter((t) => t.kind !== 'Venta');

  const vendido = sales.reduce((a, t) => a + Number(t.sell_price ?? 0), 0);
  const invertido = sales.reduce((a, t) => a + Number(t.buy_price ?? 0) + Number(t.extra_cost ?? 0), 0);
  const bruta = vendido - invertido;
  const publicidad = costs.filter((t) => t.kind === 'Publicidad').reduce((a, t) => a - profit(t), 0);
  const otros = costs.filter((t) => t.kind !== 'Publicidad').reduce((a, t) => a - profit(t), 0);
  const neta = bruta - publicidad - otros;
  const conPerdida = sales.filter((t) => profit(t) < 0).length;

  // Utilidad neta por mes (solo operaciones con fecha).
  const monthly = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of rows) {
      if (!t.trade_date) continue;
      const k = t.trade_date.slice(0, 7);
      m.set(k, (m.get(k) ?? 0) + profit(t));
    }
    return [...m.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => ({ mes: `${MESES[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`, utilidad: v }));
  }, [rows]);

  const metaYear = year === 'todos' ? years[years.length - 1] : year;
  const metaRows = all.filter((t) => t.year === metaYear);
  const metaNeta = metaRows.reduce((a, t) => a + profit(t), 0);
  const metaPct = Math.max(0, Math.min(1, metaNeta / META_ANUAL));

  const porModelo = groupBy(sales, (t) => t.model ?? '');
  const porCanal = groupBy(sales, (t) => t.channel ?? '');
  const porCategoria = groupBy(sales, (t) => t.category ?? '');
  const ultimas = [...sales].filter((t) => t.trade_date).sort((a, b) => (b.trade_date ?? '').localeCompare(a.trade_date ?? '')).slice(0, 10);

  if (!trades.length) {
    return <div className="bg-white rounded-2xl border p-6 text-gray-600">Aún no hay operaciones cargadas. Sube tu Excel con la hoja "Ventas" usando "Importar Excel".</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2 flex-wrap">
        {(['todos', ...years] as const).map((y) => (
          <button
            key={y}
            onClick={() => setYear(y)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium ${year === y ? 'bg-gray-900 text-white' : 'bg-white border text-gray-700'}`}
          >
            {y === 'todos' ? 'Todo' : y}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Utilidad neta" value={clp(neta)} hint="Ventas menos compras, anuncios y gastos" />
        <Kpi label="Equipos vendidos" value={String(sales.length)} hint={conPerdida ? `${conPerdida} con pérdida` : 'Ninguno con pérdida'} />
        <Kpi label="Ganancia promedio por venta" value={clp(sales.length ? bruta / sales.length : null)} hint={`Margen ${pct(vendido ? bruta / vendido : null)} sobre venta`} />
        <Kpi label="Retorno sobre compra" value={pct(invertido ? bruta / invertido : null)} hint={`${clp(invertido)} invertidos en equipos`} />
        <Kpi label="Total vendido" value={clp(vendido)} />
        <Kpi label="Ganancia bruta" value={clp(bruta)} hint="Antes de anuncios y gastos" />
        <Kpi label="Gastado en anuncios" value={clp(publicidad)} hint={sales.length ? `${clp(publicidad / sales.length)} por venta` : undefined} />
        <Kpi label="Otros gastos y pérdidas" value={clp(otros)} hint="Producto falso, dominio, equipo de uso personal" />
      </div>

      {metaYear && (
        <div className="bg-white rounded-2xl border p-4">
          <div className="flex justify-between items-baseline mb-2">
            <h3 className="font-semibold">Meta {metaYear}: {clp(META_ANUAL)} de utilidad</h3>
            <span className="text-sm text-gray-600">{clp(metaNeta)} · {pct(metaNeta / META_ANUAL)}</span>
          </div>
          <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${metaPct * 100}%`, background: GREEN }} />
          </div>
          <div className="text-xs text-gray-500 mt-2">Faltan {clp(Math.max(0, META_ANUAL - metaNeta))}.</div>
        </div>
      )}

      <div className="bg-white rounded-2xl border p-4">
        <h3 className="font-semibold mb-3">Utilidad neta por mes</h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={monthly} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="mes" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis tickFormatter={kclp} tick={AXIS} tickLine={false} axisLine={false} width={56} />
            <Tooltip formatter={(v) => clp(Number(v))} cursor={{ fill: '#f3f4f6' }} />
            <Bar dataKey="utilidad" name="Utilidad" radius={[4, 4, 0, 0]}>
              {monthly.map((m) => (
                <Cell key={m.mes} fill={m.utilidad < 0 ? RED : GREEN} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="text-xs text-gray-500 mt-2">No incluye los anuncios y gastos que no tienen fecha.</div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Table title="Por modelo" rows={porModelo} />
        <div className="space-y-4">
          <Table title="Por canal" rows={porCanal} />
          <Table title="Por categoría" rows={porCategoria} />
        </div>
      </div>

      <div className="bg-white rounded-2xl border p-4">
        <h3 className="font-semibold mb-3">Últimas ventas</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b">
              <th className="py-2 font-medium">Fecha</th>
              <th className="py-2 font-medium">Equipo</th>
              <th className="py-2 font-medium text-right">Compra</th>
              <th className="py-2 font-medium text-right">Venta</th>
              <th className="py-2 font-medium text-right">Ganancia</th>
            </tr>
          </thead>
          <tbody>
            {ultimas.map((t) => (
              <tr key={t.ext_id} className="border-b last:border-0">
                <td className="py-2 whitespace-nowrap">{t.trade_date}</td>
                <td className="py-2">{t.product}</td>
                <td className="py-2 text-right tabular-nums">{clp(t.buy_price)}</td>
                <td className="py-2 text-right tabular-nums">{clp(t.sell_price)}</td>
                <td className={`py-2 text-right tabular-nums ${profit(t) < 0 ? 'text-red-600' : ''}`}>{clp(profit(t))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
