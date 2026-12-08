import { useMemo, useState } from 'react';
import type { Listing, Settings } from './types';
import { clp, sourceLabel } from './format';
import type { QuoteQuery } from './quote';


// Batería: si escribes 90 busca 85–95 (± este valor).
const BAT_RANGE = 5;

const pct = (v: number[], p: number) => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const k = (s.length - 1) * p, f = Math.floor(k), c = Math.min(f + 1, s.length - 1);
  return s[f] + (s[c] - s[f]) * (k - f);
};
const round1000 = (n: number) => Math.round(n / 1000) * 1000;
const input = 'rounded-xl border px-3 py-2 bg-white';

interface Props {
  listings: Listing[];
  settings: Settings;
  query: QuoteQuery;
  onQuery: (q: QuoteQuery) => void;
}

export default function QuoteTab({ listings, settings, query, onQuery }: Props) {
  const [withUnknown, setWithUnknown] = useState(false);
  const set = (k: keyof QuoteQuery) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onQuery({ ...query, [k]: e.target.value });

  const models = useMemo(() => [...new Set(listings.map((l) => l.model))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })), [listings]);
  const capacities = useMemo(
    () => [...new Set(listings.filter((l) => l.model === query.model && l.storage_gb).map((l) => l.storage_gb as number))].sort((a, b) => a - b),
    [listings, query.model],
  );

  const bat = query.battery === '' ? null : Number(query.battery);
  const gb = query.gb === '' ? null : Number(query.gb);
  const asking = query.asking === '' ? null : Number(query.asking);

  const rows = useMemo(() => {
    if (!query.model) return [];
    return listings
      .filter((l) => l.model === query.model)
      .filter((l) => gb == null || (l.storage_gb == null ? withUnknown : l.storage_gb === gb))
      .filter((l) => bat == null || (l.battery == null ? withUnknown : Math.abs(l.battery - bat) <= BAT_RANGE))
      .sort((a, b) => a.price - b.price);
  }, [listings, query.model, gb, bat, withUnknown]);

  const fb = rows.filter((r) => r.source === 'marketplace').map((r) => r.price);
  const m19 = rows.filter((r) => r.source === 'market19');
  const m19sold = m19.filter((r) => r.condition === 'VENDIDO').map((r) => r.price);
  const m19avail = m19.filter((r) => r.condition !== 'VENDIDO').map((r) => r.price);
  const median = pct(fb, 0.5);
  const max = median != null ? round1000(median * (1 - settings.target_margin)) : null;

  let verdict: { label: string; color: string } | null = null;
  if (asking != null && max != null) {
    if (asking <= max) verdict = { label: 'Comprar', color: 'bg-green-100 text-green-700' };
    else if (asking <= max * (1 + settings.negotiation_tolerance)) verdict = { label: 'Negociar', color: 'bg-yellow-100 text-yellow-800' };
    else verdict = { label: 'Caro', color: 'bg-orange-100 text-orange-700' };
  }

  const stat = (label: string, value: string, sub?: string, strong = false) => (
    <div className={`rounded-2xl p-4 ${strong ? 'bg-green-50' : 'bg-white'} shadow-sm`}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-xl font-semibold ${strong ? 'text-green-700' : ''}`}>{value}</div>
      {sub && <div className="text-xs text-gray-400">{sub}</div>}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm p-4 flex flex-wrap gap-3 items-end">
        <label className="text-sm">
          <div className="text-gray-500 mb-1">Modelo</div>
          <select value={query.model} onChange={(e) => onQuery({ ...query, model: e.target.value, gb: '' })} className={input}>
            <option value="">Elige un modelo</option>
            {models.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <div className="text-gray-500 mb-1">Capacidad</div>
          <select value={query.gb} onChange={set('gb')} className={input}>
            <option value="">Todas</option>
            {capacities.map((c) => <option key={c} value={c}>{c >= 1024 ? `${c / 1024} TB` : `${c} GB`}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <div className="text-gray-500 mb-1">Batería %</div>
          <input type="number" min={0} max={100} value={query.battery} onChange={set('battery')} placeholder="ej: 90" className={`${input} w-28`} />
        </label>
        <label className="text-sm">
          <div className="text-gray-500 mb-1">Precio que piden</div>
          <input type="number" value={query.asking} onChange={set('asking')} placeholder="opcional" className={`${input} w-36`} />
        </label>
        <label className="flex items-center gap-2 text-sm pb-2">
          <input type="checkbox" checked={withUnknown} onChange={(e) => setWithUnknown(e.target.checked)} />
          Incluir avisos sin capacidad o batería informada
        </label>
      </div>

      {!query.model && <p className="text-gray-500">Elige un modelo para ver los avisos comparables.</p>}

      {query.model && (
        <>
          <p className="text-sm text-gray-600">
            {query.model}
            {gb != null && ` · ${gb >= 1024 ? `${gb / 1024} TB` : `${gb} GB`}`}
            {bat != null && ` · batería ${Math.max(0, bat - BAT_RANGE)}–${Math.min(100, bat + BAT_RANGE)}%`}
            {` · ${rows.length} avisos de los últimos ${settings.max_listing_age_days} días`}
          </p>

          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            {stat('Avisos Facebook', String(fb.length))}
            {stat('Mínimo Facebook', clp(fb.length ? Math.min(...fb) : null))}
            {stat('Mediana Facebook', clp(median), fb.length ? `P25 ${clp(pct(fb, 0.25))} · P75 ${clp(pct(fb, 0.75))}` : undefined)}
            {stat('Market19 disponible', clp(m19avail.length ? Math.min(...m19avail) : null), `${m19avail.length} a la venta`)}
            {stat('Market19 vendidos', clp(pct(m19sold, 0.5)), `${m19sold.length} vendidos (mediana)`)}
            {stat(
              'Compra máx.',
              clp(max),
              median != null ? `${clp(median)} × ${(1 - settings.target_margin).toFixed(2).replace('.', ',')}` : 'sin avisos de Facebook',
              true,
            )}
          </div>

          {verdict && asking != null && (
            <div className="flex items-center gap-3 text-sm">
              <span className={`rounded-full px-3 py-1 font-medium ${verdict.color}`}>{verdict.label}</span>
              <span>
                Piden {clp(asking)}
                {median != null && ` · margen si vendes a la mediana: ${Math.round(((median - asking) / median) * 100)}%`}
              </span>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100 text-gray-600 text-left">
                <tr>
                  <th className="p-3">Fuente</th>
                  <th className="p-3 text-right">Precio</th>
                  <th className="p-3">GB</th>
                  <th className="p-3 text-right">Batería</th>
                  <th className="p-3">Comuna / estado</th>
                  <th className="p-3">Aviso</th>
                  <th className="p-3">Publicado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className={`border-t ${l.condition === 'VENDIDO' ? 'text-gray-500' : ''}`}>
                    <td className="p-3 whitespace-nowrap">{sourceLabel(l.source)}</td>
                    <td className="p-3 text-right font-semibold">{clp(l.price)}</td>
                    <td className="p-3">{l.storage_gb ?? '—'}</td>
                    <td className="p-3 text-right">{l.battery != null ? `${l.battery}%` : '—'}</td>
                    <td className="p-3">{l.source === 'market19' ? (l.condition === 'VENDIDO' ? 'Vendido' : 'Disponible') : (l.comuna ?? '—')}</td>
                    <td className="p-3">
                      {l.url ? (
                        <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                          {l.title || 'Ver aviso'}
                        </a>
                      ) : (l.title || '—')}
                    </td>
                    <td className="p-3 whitespace-nowrap">{l.listed_at ?? l.captured_at}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={7} className="p-6 text-center text-gray-500">No hay avisos con esos filtros. Prueba sin capacidad o activa "Incluir avisos sin dato".</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500">
            Compra máx. = mediana de los avisos de Facebook de esta lista × (1 − margen objetivo {Math.round(settings.target_margin * 100)}%), redondeado a miles.
            Market19 sale de sus publicaciones en Instagram y se muestra aparte.
          </p>
        </>
      )}
    </div>
  );
}
