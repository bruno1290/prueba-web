import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { clp } from './format';

// Marketplace del perfil personal de Bruno. Lo carga una pasada periódica desde su
// Chrome (no hay API de Meta para perfiles personales): solo la lista de chats de
// venta y sus publicaciones, sin abrir los chats.

interface FbChat {
  key: string;
  contact: string;
  item: string | null;
  last_text: string | null;
  last_label: string | null;
  last_at: string | null;
  unread: boolean;
  first_seen_at: string;
}

interface FbEvent {
  id: number;
  chat_key: string;
  captured_at: string;
  last_text: string | null;
  last_at: string | null;
}

interface FbListing {
  key: string;
  title: string;
  price: number | null;
  old_price: number | null;
  status: string | null;
  listed_on: string | null;
  clicks: number | null;
  sold_at: string | null;
}

interface FbHistory {
  listing_key: string;
  captured_at: string;
  price: number | null;
  status: string | null;
  clicks: number | null;
}

const INBOX = 'https://www.facebook.com/marketplace/inbox/?targetTab=SELLER';
const SELLING = 'https://www.facebook.com/marketplace/you/selling';

const fecha = (iso: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const hoy = new Date().toDateString() === d.toDateString();
  return hoy
    ? d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : '2-digit' });
};

const statusColor = (s: string | null) =>
  s === 'Activo' ? 'bg-green-50 text-green-700' : s === 'Vendido' || s === 'Agotado' ? 'bg-gray-100 text-gray-600' : 'bg-amber-50 text-amber-700';

export default function MarketplaceTab() {
  const [chats, setChats] = useState<FbChat[]>([]);
  const [listings, setListings] = useState<FbListing[]>([]);
  const [history, setHistory] = useState<FbHistory[]>([]);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [item, setItem] = useState('');
  const [q, setQ] = useState('');
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [events, setEvents] = useState<FbEvent[]>([]);
  const [limit, setLimit] = useState(60);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [c, l, h, s] = await Promise.all([
      supabase.from('fb_chats').select('*').order('last_at', { ascending: false, nullsFirst: false }).limit(3000),
      supabase.from('fb_listings').select('*').order('listed_on', { ascending: false, nullsFirst: false }),
      supabase.from('fb_listing_history').select('listing_key,captured_at,price,status,clicks').order('captured_at').limit(5000),
      supabase.from('fb_sync_log').select('captured_at').order('captured_at', { ascending: false }).limit(1),
    ]);
    const err = c.error || l.error || h.error || s.error;
    if (err) setError(err.message);
    setChats((c.data ?? []) as FbChat[]);
    setListings((l.data ?? []) as FbListing[]);
    setHistory((h.data ?? []) as FbHistory[]);
    setLastSync((s.data?.[0] as { captured_at: string } | undefined)?.captured_at ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (key: string) => {
    if (open === key) return setOpen(null);
    setOpen(key);
    setEvents([]);
    const { data } = await supabase.from('fb_chat_events').select('*').eq('chat_key', key).order('captured_at', { ascending: false });
    setEvents((data ?? []) as FbEvent[]);
  };

  const chatsPorItem = useMemo(() => {
    const m = new Map<string, number>();
    chats.forEach((c) => c.item && m.set(c.item, (m.get(c.item) ?? 0) + 1));
    return m;
  }, [chats]);
  const items = useMemo(() => [...chatsPorItem.entries()].sort((a, b) => b[1] - a[1]), [chatsPorItem]);

  const qq = q.trim().toLowerCase();
  const rows = chats.filter(
    (c) =>
      (!item || c.item === item) &&
      (!onlyUnread || c.unread) &&
      (!qq || `${c.contact} ${c.item} ${c.last_text}`.toLowerCase().includes(qq)),
  );
  const unread = chats.filter((c) => c.unread).length;
  const activos = listings.filter((l) => l.status === 'Activo');
  const vendidos = listings.filter((l) => l.status === 'Vendido' || l.status === 'Agotado');
  const priceChanges = (key: string) => {
    const h = history.filter((x) => x.listing_key === key && x.price != null);
    return h.filter((x, i) => i === 0 || x.price !== h[i - 1].price);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
        <span>
          Última lectura: <b className="text-gray-800">{lastSync ? new Date(lastSync).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' }) : 'aún no hay'}</b>
        </span>
        <span>· Se actualiza sola cada 2 horas si tu computador y Chrome están encendidos.</span>
        <button onClick={load} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 hover:bg-gray-100" title="Recargar">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Recargar
        </button>
      </div>
      {error && <div className="rounded-xl bg-red-50 text-red-700 p-4">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          ['Publicaciones activas', activos.length],
          ['Vendidas', vendidos.length],
          ['Chats de venta', chats.length],
          ['Sin leer', unread],
        ].map(([label, n]) => (
          <div key={label as string} className="bg-white rounded-2xl border p-4">
            <div className="text-xs text-gray-500">{label}</div>
            <div className="text-2xl font-bold text-gray-900">{n}</div>
          </div>
        ))}
      </div>

      <section className="bg-white rounded-2xl border overflow-x-auto">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="font-semibold text-gray-900">Tus publicaciones</h2>
          <a href={SELLING} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 inline-flex items-center gap-1 hover:underline">
            Abrir en Facebook <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-gray-600 text-left">
            <tr>
              <th className="p-3">Artículo</th>
              <th className="p-3 text-right">Precio</th>
              <th className="p-3">Estado</th>
              <th className="p-3">Publicado</th>
              <th className="p-3 text-right">Clics</th>
              <th className="p-3 text-right">Chats</th>
              <th className="p-3">Cambios de precio</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => {
              const pc = priceChanges(l.key);
              return (
                <tr key={l.key} className="border-t">
                  <td className="p-3 font-medium">{l.title}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {clp(l.price)}
                    {l.old_price != null && <span className="ml-1 text-gray-400 line-through">{clp(l.old_price)}</span>}
                  </td>
                  <td className="p-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor(l.status)}`}>{l.status ?? '—'}</span>
                  </td>
                  <td className="p-3 whitespace-nowrap">{l.listed_on ? new Date(l.listed_on + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}</td>
                  <td className="p-3 text-right">{l.clicks ?? '—'}</td>
                  <td className="p-3 text-right">
                    {chatsPorItem.get(l.title) ? (
                      <button className="text-blue-600 hover:underline" onClick={() => setItem(l.title)}>
                        {chatsPorItem.get(l.title)}
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="p-3 text-gray-500 whitespace-nowrap">{pc.length > 1 ? pc.map((x) => clp(x.price)).join(' → ') : '—'}</td>
                </tr>
              );
            })}
            {!listings.length && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-gray-400">Aún no hay publicaciones cargadas.</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="bg-white rounded-2xl border">
        <div className="flex flex-wrap items-center gap-3 p-4 border-b">
          <h2 className="font-semibold text-gray-900 mr-auto">Chats de venta</h2>
          <select value={item} onChange={(e) => setItem(e.target.value)} className="rounded-xl border px-3 py-2 bg-white text-sm max-w-64">
            <option value="">Todos los artículos</option>
            {items.map(([it, n]) => (
              <option key={it} value={it}>
                {it} ({n})
              </option>
            ))}
          </select>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nombre o mensaje" className="rounded-xl border px-3 py-2 text-sm" />
          <label className="text-sm text-gray-600 inline-flex items-center gap-1.5">
            <input type="checkbox" checked={onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} /> Sin leer
          </label>
          <a href={INBOX} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 inline-flex items-center gap-1 hover:underline">
            Responder en Facebook <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <ul className="divide-y">
          {rows.slice(0, limit).map((c) => (
            <li key={c.key}>
              <button onClick={() => toggle(c.key)} className="w-full text-left px-4 py-3 hover:bg-gray-50 flex gap-3 items-start">
                <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${c.unread ? 'bg-[#00D563]' : 'bg-transparent'}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={`truncate ${c.unread ? 'font-semibold text-gray-900' : 'font-medium text-gray-800'}`}>{c.contact}</span>
                    <span className="text-xs text-gray-400 truncate">· {c.item}</span>
                  </span>
                  <span className="block text-sm text-gray-500 truncate">{c.last_text || '—'}</span>
                </span>
                <span className="text-xs text-gray-400 whitespace-nowrap">{c.last_at ? fecha(c.last_at) : c.last_label}</span>
              </button>
              {open === c.key && (
                <div className="px-9 pb-4 text-sm">
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">Historial de últimos mensajes vistos</div>
                  {events.length ? (
                    <ul className="space-y-1">
                      {events.map((e) => (
                        <li key={e.id} className="flex gap-3">
                          <span className="text-gray-400 w-24 shrink-0">{fecha(e.last_at ?? e.captured_at)}</span>
                          <span className="text-gray-700">{e.last_text || '—'}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-gray-400">Cargando…</div>
                  )}
                  <div className="mt-2 text-xs text-gray-400">Primer mensaje visto: {fecha(c.first_seen_at)}. Para la conversación completa, ábrela en Facebook.</div>
                </div>
              )}
            </li>
          ))}
          {!rows.length && <li className="p-6 text-center text-gray-400">No hay chats con ese filtro.</li>}
        </ul>
        {rows.length > limit && (
          <button onClick={() => setLimit(limit + 100)} className="w-full p-3 text-sm text-blue-600 hover:bg-gray-50 border-t">
            Ver más ({rows.length - limit} restantes)
          </button>
        )}
      </section>
    </div>
  );
}
