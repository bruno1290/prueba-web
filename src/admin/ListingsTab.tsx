import { useMemo, useState } from 'react';
import type { Listing } from './types';
import { clp, sourceLabel } from './format';

export default function ListingsTab({ listings, days }: { listings: Listing[]; days: number }) {
  const [model, setModel] = useState('');
  const [source, setSource] = useState('');
  const models = useMemo(() => [...new Set(listings.map((l) => l.model))].sort(), [listings]);
  const rows = listings.filter((l) => (!model || l.model === model) && (!source || l.source === source));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <select value={model} onChange={(e) => setModel(e.target.value)} className="rounded-xl border px-3 py-2 bg-white">
          <option value="">Todos los modelos</option>
          {models.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select value={source} onChange={(e) => setSource(e.target.value)} className="rounded-xl border px-3 py-2 bg-white">
          <option value="">Facebook y Market19</option>
          <option value="marketplace">Facebook</option>
          <option value="market19">Market19</option>
        </select>
        <span className="self-center text-sm text-gray-500">{rows.length} avisos · últimos {days} días</span>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-600 text-left">
            <tr>
              <th className="p-3">Modelo</th>
              <th className="p-3">GB</th>
              <th className="p-3 text-right">Precio</th>
              <th className="p-3 text-right">Batería</th>
              <th className="p-3">Comuna</th>
              <th className="p-3">Título</th>
              <th className="p-3">Fuente</th>
              <th className="p-3">Fecha</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} className="border-t">
                <td className="p-3 font-medium whitespace-nowrap">{l.model}</td>
                <td className="p-3">{l.storage_gb ?? '—'}</td>
                <td className="p-3 text-right">{clp(l.price)}</td>
                <td className="p-3 text-right">{l.battery != null ? `${l.battery}%` : '—'}</td>
                <td className="p-3">{l.comuna ?? '—'}</td>
                <td className="p-3">
                  {l.url ? (
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                      {l.title || 'Ver aviso'}
                    </a>
                  ) : (l.title || l.condition || '—')}
                </td>
                <td className="p-3">{sourceLabel(l.source)}{l.condition === 'VENDIDO' ? ' (vendido)' : ''}</td>
                <td className="p-3 whitespace-nowrap">{l.listed_at ?? l.captured_at}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
