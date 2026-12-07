import type { MarketPrice, Settings } from './types';
import { clp, daysAgo } from './format';
import { maxBuyPrice } from './pricing';

export default function PricesTab({ prices, settings }: { prices: MarketPrice[]; settings: Settings }) {
  const last = prices.map((p) => p.ultima_revision).filter(Boolean).sort().pop() ?? null;
  const age = daysAgo(last);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 text-sm">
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

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-600 text-left">
            <tr>
              <th className="p-3">Modelo</th>
              <th className="p-3 text-right">Avisos</th>
              <th className="p-3 text-right">Mínimo</th>
              <th className="p-3 text-right">P25</th>
              <th className="p-3 text-right">Mediana</th>
              <th className="p-3 text-right">P75</th>
              <th className="p-3 text-right">Batería prom.</th>
              <th className="p-3 text-right">Market19</th>
              <th className="p-3 text-right bg-green-50">Compra máx.</th>
            </tr>
          </thead>
          <tbody>
            {prices.map((p) => (
              <tr key={p.model} className="border-t">
                <td className="p-3 font-medium">{p.model}</td>
                <td className="p-3 text-right">{p.avisos}</td>
                <td className="p-3 text-right">{clp(p.minimo)}</td>
                <td className="p-3 text-right">{clp(p.p25)}</td>
                <td className="p-3 text-right font-semibold">{clp(p.mediana)}</td>
                <td className="p-3 text-right">{clp(p.p75)}</td>
                <td className="p-3 text-right">{p.bateria_prom != null ? `${p.bateria_prom}%` : '—'}</td>
                <td className="p-3 text-right">{clp(p.market19_min)}</td>
                <td className="p-3 text-right font-semibold text-green-700 bg-green-50">{clp(maxBuyPrice(p, settings))}</td>
              </tr>
            ))}
            {prices.length === 0 && (
              <tr><td colSpan={9} className="p-6 text-center text-gray-500">Aún no hay avisos vigentes cargados.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Compra máx. = mediana de Marketplace × (1 − margen objetivo), redondeado a miles.
      </p>
    </div>
  );
}
