import { useState } from 'react';
import { CheckCircle2, ExternalLink, MapPin, MessageCircle, PackageCheck, XCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Offer } from './types';
import { clp } from './format';
import { gbLabel } from './trades';

interface Props {
  offers: Offer[];
  onChange: () => void;
  onOpenChat?: (igsid: string) => void;
}

const ago = (iso: string) => {
  const h = Math.round((Date.now() - Date.parse(iso)) / 3_600_000);
  if (h < 1) return 'recién';
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ayer' : `hace ${d} días`;
};

/** Clientes que aceptaron el precio y falta ir a buscar el equipo. */
export default function PickupList({ offers, onChange, onOpenChat }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const pending = offers
    .filter((o) => o.accepted_at && !o.trade_id && (o.status === 'nueva' || o.status === 'negociando'))
    .sort((a, b) => (a.accepted_at ?? '').localeCompare(b.accepted_at ?? ''));
  const recent = offers
    .filter((o) => o.trade_id && o.bought_at && Date.now() - Date.parse(o.bought_at) < 3 * 86_400_000)
    .sort((a, b) => (b.bought_at ?? '').localeCompare(a.bought_at ?? ''));

  if (!pending.length && !recent.length) return null;

  const bought = async (o: Offer) => {
    setBusy(o.id);
    setError('');
    const { error } = await supabase.rpc('offer_to_trade', { p_offer: o.id });
    setBusy(null);
    if (error) setError(error.message);
    else onChange();
  };

  const fell = async (o: Offer) => {
    setBusy(o.id);
    const { error } = await supabase.from('offers').update({ status: 'descartada' }).eq('id', o.id);
    setBusy(null);
    if (error) setError(error.message);
    else onChange();
  };

  return (
    <section className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
      <div className="flex items-center gap-2">
        <PackageCheck className="h-5 w-5 text-[#00A84E]" />
        <h3 className="font-semibold">Por retirar</h3>
        <span className="text-sm text-gray-500">{pending.length ? `${pending.length} aceptaron tu precio` : 'nada pendiente'}</span>
      </div>
      {error && <div className="rounded-xl bg-red-50 text-red-700 p-2 text-sm">{error}</div>}

      {pending.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {pending.map((o) => {
            const user = o.ig_user?.replace('@', '');
            return (
              <div key={o.id} className="rounded-xl border border-green-200 bg-green-50/40 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">
                      {o.model}{o.storage_gb ? ` · ${gbLabel(o.storage_gb)}` : ''}{o.battery != null ? ` · ${o.battery}%` : ''}
                    </div>
                    <div className="text-sm text-gray-600">
                      {user ? `@${user}` : 'Sin usuario'} · aceptó {ago(o.accepted_at!)}
                    </div>
                  </div>
                  {o.our_price != null && <div className="text-lg font-bold text-[#00A84E] whitespace-nowrap">{clp(Number(o.our_price))}</div>}
                </div>
                {(o.comuna || o.pickup_note) && (
                  <div className="text-sm text-gray-700 flex gap-1.5">
                    <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-gray-400" />
                    <span>{o.comuna ? <b>{o.comuna}</b> : null}{o.comuna && o.pickup_note ? ' · ' : ''}{o.pickup_note ? `“${o.pickup_note}”` : ''}</span>
                  </div>
                )}
                <div className="flex flex-wrap gap-2 text-sm">
                  {o.ig_igsid && onOpenChat && (
                    <button onClick={() => onOpenChat(o.ig_igsid!)} className="inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 hover:border-[#00D563]">
                      <MessageCircle className="h-4 w-4" /> Ver chat
                    </button>
                  )}
                  {user && (
                    <a href={`https://ig.me/m/${user}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 hover:border-[#00D563]">
                      <ExternalLink className="h-4 w-4" /> Instagram
                    </a>
                  )}
                  <button disabled={busy === o.id} onClick={() => bought(o)} className="inline-flex items-center gap-1 rounded-lg bg-[#00D563] text-white px-2.5 py-1 disabled:opacity-50">
                    <CheckCircle2 className="h-4 w-4" /> Ya lo compré
                  </button>
                  <button disabled={busy === o.id} onClick={() => fell(o)} className="inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 text-gray-600 disabled:opacity-50">
                    <XCircle className="h-4 w-4" /> Se cayó
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {recent.length > 0 && (
        <div className="text-sm text-gray-600 space-y-1">
          <div className="font-medium text-gray-700">Compras cargadas en los últimos 3 días</div>
          {recent.map((o) => (
            <div key={o.id}>
              ✓ {o.model}{o.storage_gb ? ` ${gbLabel(o.storage_gb)}` : ''} de @{o.ig_user?.replace('@', '')}
              {o.our_price != null ? ` · ${clp(Number(o.our_price))}` : ''} · Compra N° {o.trade_id} en Compras y ventas
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
