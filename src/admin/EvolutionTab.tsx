import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { HistoryPoint, MonthlyPrice, Trade } from './types';
import { clp, sourceLabel } from './format';

// Paleta categórica validada (orden fijo; máx. 4 modelos a la vez).
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600'];
const GRID = '#e5e7eb';
const AXIS = { fontSize: 12, fill: '#666666' };
const legendText = (v: string) => <span style={{ color: '#374151' }}>{v}</span>;
const kclp = (v: number) => `$${Math.round(v / 1000)}k`;

const DAY = 86_400_000;
const t = (d: string) => new Date(d + 'T00:00:00').getTime();

/** Pendiente por día (regresión lineal) de la mediana; null con menos de 3 puntos. */
function slope(points: { x: number; y: number }[]) {
  if (points.length < 3) return null;
  const n = points.length;
  const mx = points.reduce((a, p) => a + p.x, 0) / n;
  const my = points.reduce((a, p) => a + p.y, 0) / n;
  const num = points.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
  const den = points.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  return den ? num / den : null;
}

const pctText = (v: number | null) => (v == null ? '—' : `${v > 0 ? '+' : ''}${(v * 100).toFixed(1)}%`);

export default function EvolutionTab({ history, trades, monthly }: { history: HistoryPoint[]; trades: Trade[]; monthly: MonthlyPrice[] }) {
  const models = useMemo(
    () => [...new Set([...history.map((h) => h.model), ...monthly.map((m) => m.model)])].sort(),
    [history, monthly],
  );
  const dates = useMemo(() => [...new Set(history.map((h) => h.captured_at))].sort(), [history]);
  const lastDate = dates[dates.length - 1];
  const [selected, setSelected] = useState<string[]>(() => ['iPhone 13', 'iPhone 14', 'iPhone 15', 'iPhone 16']);
  const active = selected.filter((m) => models.includes(m));

  const toggle = (m: string) =>
    setSelected((s) => (s.includes(m) ? s.filter((x) => x !== m) : s.length >= 4 ? s : [...s, m]));

  // Serie de medianas por fecha, una columna por modelo.
  const lineData = useMemo(
    () => dates.map((d) => {
      const row: Record<string, number | string> = { fecha: d };
      for (const h of history) if (h.captured_at === d && active.includes(h.model)) row[h.model] = Math.round(h.mediana);
      return row;
    }),
    [dates, history, active],
  );

  // Precio mediano mensual (ej.: Market19 en Instagram durante 2026).
  const months = useMemo(() => [...new Set(monthly.map((m) => m.month))].sort(), [monthly]);
  const monthlyData = useMemo(
    () => months.map((mo) => {
      const row: Record<string, number | string> = { mes: mo.slice(0, 7) };
      for (const m of monthly) {
        if (m.month === mo && active.includes(m.model) && m.median_price != null) row[m.model] = Math.round(m.median_price);
      }
      return row;
    }),
    [months, monthly, active],
  );
  const monthlySources = [...new Set(monthly.map((m) => sourceLabel(m.source)))].join(' y ');

  // Avisos por modelo en la última revisión (qué se publica más).
  const volume = useMemo(
    () => history.filter((h) => h.captured_at === lastDate).sort((a, b) => b.avisos - a.avisos),
    [history, lastDate],
  );

  // Tabla de variación: mensual (≈30 días) y proyección a 30 días.
  const table = useMemo(() => models.filter((m) => history.some((h) => h.model === m)).map((m) => {
    const pts = history.filter((h) => h.model === m).sort((a, b) => a.captured_at.localeCompare(b.captured_at));
    const last = pts[pts.length - 1];
    const ref = [...pts].reverse().find((p) => t(last.captured_at) - t(p.captured_at) >= 25 * DAY);
    const monthly = ref ? last.mediana / ref.mediana - 1 : null;
    const s = slope(pts.map((p) => ({ x: t(p.captured_at) / DAY, y: p.mediana })));
    const forecast = s == null ? null : last.mediana + s * 30;
    return { model: m, hoy: last.mediana, avisos: last.avisos, monthly, forecast, n: pts.length };
  }), [history, models]);

  // Tus operaciones: precio de compra y venta por mes para los modelos elegidos.
  const tradeData = useMemo(() => {
    const byMonth = new Map<string, { mes: string; compra: number[]; venta: number[] }>();
    for (const tr of trades) {
      if (!tr.trade_date || !tr.model || !active.includes(tr.model) || tr.kind !== 'Venta') continue;
      const mes = tr.trade_date.slice(0, 7);
      const e = byMonth.get(mes) ?? { mes, compra: [], venta: [] };
      if (tr.buy_price) e.compra.push(tr.buy_price);
      if (tr.sell_price) e.venta.push(tr.sell_price);
      byMonth.set(mes, e);
    }
    const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : undefined);
    return [...byMonth.values()].sort((a, b) => a.mes.localeCompare(b.mes))
      .map((e) => ({ mes: e.mes, 'Compra promedio': avg(e.compra), 'Venta promedio': avg(e.venta), ops: e.venta.length }));
  }, [trades, active]);

  const card = 'bg-white rounded-2xl shadow-sm p-4';

  return (
    <div className="space-y-6">
      <div className={card}>
        <p className="text-sm text-gray-600 mb-2">Elige hasta 4 modelos:</p>
        <div className="flex flex-wrap gap-2">
          {models.map((m) => {
            const i = active.indexOf(m);
            return (
              <button
                key={m}
                onClick={() => toggle(m)}
                className={`px-3 py-1 rounded-full text-sm border inline-flex items-center gap-2 ${i >= 0 ? 'border-gray-800 bg-gray-50' : 'border-gray-200 text-gray-600'}`}
              >
                {i >= 0 && <span className="w-2.5 h-2.5 rounded-full" style={{ background: SERIES[i] }} />}
                {m}
              </button>
            );
          })}
        </div>
      </div>

      <div className={card}>
        <h3 className="font-semibold">Mediana publicada en Facebook (sector oriente)</h3>
        <p className="text-xs text-gray-500 mb-3">
          Un punto por revisión semanal. {dates.length < 3 && `Hoy hay ${dates.length} revisión${dates.length === 1 ? '' : 'es'}; la curva se arma cada lunes.`}
        </p>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={lineData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="fecha" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
            <YAxis tickFormatter={kclp} tick={AXIS} tickLine={false} axisLine={false} width={56} />
            <Tooltip formatter={(v) => clp(Number(v))} cursor={{ stroke: '#9ca3af', strokeDasharray: '3 3' }} />
            <Legend formatter={legendText} />
            {active.map((m, i) => (
              <Line key={m} dataKey={m} stroke={SERIES[i]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: SERIES[i] }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {monthly.length > 0 && (
        <div className={card}>
          <h3 className="font-semibold">Precio mediano por mes ({monthlySources})</h3>
          <p className="text-xs text-gray-500 mb-3">Sirve para ver cuánto se desvaloriza cada modelo mes a mes durante 2026.</p>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={monthlyData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="mes" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
              <YAxis tickFormatter={kclp} tick={AXIS} tickLine={false} axisLine={false} width={56} />
              <Tooltip formatter={(v) => clp(Number(v))} cursor={{ stroke: '#9ca3af', strokeDasharray: '3 3' }} />
              <Legend formatter={legendText} />
              {active.map((m, i) => (
                <Line key={m} dataKey={m} stroke={SERIES[i]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: SERIES[i] }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={card}>
          <h3 className="font-semibold">Qué modelo se publica más</h3>
          <p className="text-xs text-gray-500 mb-3">Avisos vigentes por modelo · revisión del {lastDate ?? '—'}</p>
          <ResponsiveContainer width="100%" height={Math.max(220, volume.length * 22)}>
            <BarChart data={volume} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }} >
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="model" tick={AXIS} tickLine={false} axisLine={false} width={120} />
              <Tooltip formatter={(v) => [`${v} avisos`, "Avisos"]} cursor={{ fill: '#f3f4f6' }} />
              <Bar dataKey="avisos" fill={SERIES[0]} barSize={14} radius={[0, 4, 4, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className={card}>
          <h3 className="font-semibold">Tus operaciones por mes</h3>
          <p className="text-xs text-gray-500 mb-3">
            Promedio de compra y venta de los modelos elegidos, desde tu historial 2024–2026 (importa "Reventa Dropped - Analisis 2026.xlsx").
          </p>
          {tradeData.length === 0 ? (
            <p className="text-sm text-gray-500 py-12 text-center">Sin operaciones de estos modelos (o falta importar tu historial).</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={tradeData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="mes" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
                <YAxis tickFormatter={kclp} tick={AXIS} tickLine={false} axisLine={false} width={56} />
                <Tooltip formatter={(v) => clp(Number(v))} cursor={{ stroke: '#9ca3af', strokeDasharray: '3 3' }} />
                <Legend formatter={legendText} />
                <Line dataKey="Compra promedio" stroke={SERIES[1]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: SERIES[1] }} connectNulls isAnimationActive={false} />
                <Line dataKey="Venta promedio" stroke={SERIES[2]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: SERIES[2] }} connectNulls isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-600 text-left">
            <tr>
              <th className="p-3">Modelo</th>
              <th className="p-3 text-right">Mediana hoy</th>
              <th className="p-3 text-right">Avisos</th>
              <th className="p-3 text-right">Variación mensual</th>
              <th className="p-3 text-right">Proyección 30 días</th>
              <th className="p-3 text-right">Revisiones</th>
            </tr>
          </thead>
          <tbody>
            {table.map((r) => (
              <tr key={r.model} className="border-t">
                <td className="p-3 font-medium">{r.model}</td>
                <td className="p-3 text-right">{clp(r.hoy)}</td>
                <td className="p-3 text-right">{r.avisos}</td>
                <td className={`p-3 text-right ${r.monthly != null && r.monthly < 0 ? 'text-red-600' : ''}`}>{pctText(r.monthly)}</td>
                <td className="p-3 text-right">{r.forecast == null ? 'faltan datos' : clp(r.forecast)}</td>
                <td className="p-3 text-right">{r.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Variación mensual: mediana de hoy contra la revisión de hace ~4 semanas o más. Proyección: tendencia lineal de todas las revisiones (requiere 3 o más); es una guía, no una certeza.
      </p>
    </div>
  );
}
