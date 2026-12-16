import { useEffect, useState } from 'react';
import { MessageCircle, Pencil, Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { MarketPrice, Offer, OfferStatus, Settings } from './types';
import type { QuoteQuery } from './quote';
import { clp } from './format';
import { findPrice, maxBuyPrice, verdict } from './pricing';
import PickupList from './PickupList';
import { callApi } from './igApi';

const STATUSES: OfferStatus[] = ['nueva', 'negociando', 'comprada', 'descartada'];
const empty = {
  received_at: new Date().toISOString().slice(0, 10),
  source: 'DM', ig_user: '', contact: '', model: '', storage_gb: '', battery: '',
  icloud_locked: false, details: '', comuna: '', asking_price: '', notes: '',
};
const input = 'rounded-xl border px-3 py-2 w-full';

interface Props {
  offers: Offer[]; prices: MarketPrice[]; settings: Settings; onChange: () => void; onQuote: (q: QuoteQuery) => void;
  prefill?: { ig_user: string; details: string } | null; onPrefillUsed?: () => void;
  onOpenChat?: (igsid: string) => void;
  onCalc?: (p: { model: string; buy: number | null; sell: number | null }) => void;
  onBought?: (p: { model: string; storage_gb: number | null; battery: number | null; buy_price: number | null; notes: string }) => void;
}

export default function OffersTab({ offers, prices, settings, onChange, onQuote, prefill, onPrefillUsed, onOpenChat, onCalc, onBought }: Props) {
  const [filter, setFilter] = useState<OfferStatus | ''>('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Viene desde la pestaña DMs: abre el formulario con el usuario y lo que escribió.
  useEffect(() => {
    if (!prefill) return;
    setForm({ ...empty, received_at: new Date().toISOString().slice(0, 10), source: 'DM', ig_user: prefill.ig_user, details: prefill.details });
    setOpen(true);
    onPrefillUsed?.();
  }, [prefill, onPrefillUsed]);

  const rows = offers.filter((o) => !filter || o.status === filter);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });
  const num = (v: string) => (v === '' ? null : Number(v));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      ...form,
      storage_gb: num(form.storage_gb),
      battery: num(form.battery),
      asking_price: num(form.asking_price),
      ig_user: form.ig_user || null, contact: form.contact || null,
      details: form.details || null, comuna: form.comuna || null, notes: form.notes || null,
    };
    const { error } = editId
      ? await supabase.from('offers').update(payload).eq('id', editId)
      : await supabase.from('offers').insert(payload);
    setSaving(false);
    if (error) return setError(error.message);
    setForm(empty);
    setEditId(null);
    setOpen(false);
    onChange();
  };

  const edit = (o: Offer) => {
    const str = (v: number | null | undefined) => (v == null ? '' : String(v));
    setForm({
      received_at: o.received_at.slice(0, 10), source: o.source, ig_user: o.ig_user ?? '', contact: o.contact ?? '',
      model: o.model, storage_gb: str(o.storage_gb), battery: str(o.battery), icloud_locked: o.icloud_locked,
      details: o.details ?? '', comuna: o.comuna ?? '', asking_price: str(o.asking_price), notes: o.notes ?? '',
    });
    setEditId(o.id);
    setOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [sending, setSending] = useState<string | null>(null);
  const [priceEdit, setPriceEdit] = useState<Record<string, string>>({});
  const sendSuggestion = async (o: Offer) => {
    const raw = priceEdit[o.id];
    const price = raw != null && raw.trim() !== '' ? Number(raw.replace(/\D/g, '')) : null;
    const what = price ?? o.suggested_price;
    if (!window.confirm(what ? `¿Enviar el precio ${clp(what)} por DM?` : '¿Enviar "pasamos, muchas gracias" por DM?')) return;
    setSending(o.id);
    setError('');
    try {
      await callApi({ action: 'send_suggestion', offer_id: o.id, price });
      onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(null);
    }
  };

  const setStatus = async (id: string, status: OfferStatus) => {
    const { error } = await supabase.from('offers').update({ status }).eq('id', id);
    if (error) setError(error.message);
    else onChange();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <select value={filter} onChange={(e) => setFilter(e.target.value as OfferStatus | '')} className="rounded-xl border px-3 py-2 bg-white">
          <option value="">Todas</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button onClick={() => { setOpen(!open || !!editId); setEditId(null); setForm(empty); }} className="inline-flex items-center gap-2 bg-[#00D563] text-white font-medium px-4 py-2 rounded-xl">
          <Plus className="h-4 w-4" /> Nueva oferta
        </button>
      </div>

      {error && <div className="rounded-xl bg-red-50 text-red-700 p-3">{error}</div>}

      <PickupList offers={offers} onChange={onChange} onOpenChat={onOpenChat} />

      {open && (
        <form onSubmit={save} className="bg-white rounded-2xl shadow-sm p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          <input type="date" value={form.received_at} onChange={set('received_at')} className={input} />
          <select value={form.source} onChange={set('source')} className={input}>
            <option>DM</option><option>Messenger</option><option>Formulario</option><option>WhatsApp</option><option>Web</option>
          </select>
          <input placeholder="Usuario IG" value={form.ig_user} onChange={set('ig_user')} className={input} />
          <input placeholder="Teléfono / contacto" value={form.contact} onChange={set('contact')} className={input} />
          <input required list="modelos" placeholder="Modelo (ej: iPhone 13 Pro)" value={form.model} onChange={set('model')} className={input} />
          <datalist id="modelos">{prices.map((p) => <option key={p.model} value={p.model} />)}</datalist>
          <input type="number" placeholder="GB" value={form.storage_gb} onChange={set('storage_gb')} className={input} />
          <input type="number" placeholder="Batería %" value={form.battery} onChange={set('battery')} className={input} />
          <input type="number" placeholder="Precio pedido" value={form.asking_price} onChange={set('asking_price')} className={input} />
          <input placeholder="Comuna" value={form.comuna} onChange={set('comuna')} className={input} />
          <input placeholder="Detalles" value={form.details} onChange={set('details')} className={`${input} col-span-2`} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.icloud_locked} onChange={set('icloud_locked')} /> Bloqueado / iCloud
          </label>
          <input placeholder="Notas" value={form.notes} onChange={set('notes')} className={`${input} col-span-2 md:col-span-3`} />
          <button disabled={saving} className="bg-[#1f1f1d] text-white rounded-xl py-2 disabled:opacity-50">
            {saving ? 'Guardando…' : editId ? 'Guardar cambios' : 'Guardar'}
          </button>
        </form>
      )}

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-600 text-left">
            <tr>
              <th className="p-3">Fecha</th>
              <th className="p-3">Contacto</th>
              <th className="p-3">Equipo</th>
              <th className="p-3 text-right">Batería</th>
              <th className="p-3 text-right">Pide</th>
              <th className="p-3 text-right">Venta hoy</th>
              <th className="p-3 text-right">Compra máx.</th>
              <th className="p-3 text-right">Margen</th>
              <th className="p-3">Veredicto</th>
              <th className="p-3">Estado</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const p = findPrice(prices, o.model);
              const max = maxBuyPrice(p, settings);
              const margin = p?.mediana && o.asking_price ? (p.mediana - o.asking_price) / p.mediana : null;
              const v = verdict(o, prices, settings);
              return (
                <tr key={o.id} className="border-t align-top">
                  <td className="p-3 whitespace-nowrap">{o.received_at}</td>
                  <td className="p-3">
                    {o.ig_user && (
                      <a href={`https://instagram.com/${o.ig_user.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                        @{o.ig_user.replace('@', '')}
                      </a>
                    )}
                    {o.contact && <div className="text-gray-500">{o.contact}</div>}
                    <div className="text-xs text-gray-400">{o.source}{o.ref_code ? ` · ${o.ref_code}` : ''}{o.comuna ? ` · ${o.comuna}` : ''}</div>
                    {o.ig_igsid && onOpenChat && (
                      <button onClick={() => onOpenChat(o.ig_igsid!)} className="mt-1 inline-flex items-center gap-1 text-xs text-[#00A84E] hover:underline">
                        <MessageCircle className="h-3.5 w-3.5" /> Ver chat
                      </button>
                    )}
                  </td>
                  <td className="p-3">
                    <div className="font-medium">{o.model}{o.storage_gb ? (o.storage_gb >= 1024 ? ` ${o.storage_gb / 1024} TB` : ` ${o.storage_gb} GB`) : ''}</div>
                    {o.details && <div className="text-xs text-gray-500">{o.details}</div>}
                    {o.notes && <div className="text-xs text-gray-400 italic">{o.notes}</div>}
                    <button
                      onClick={() => onQuote({
                        model: findPrice(prices, o.model)?.model ?? o.model,
                        gb: o.storage_gb ? String(o.storage_gb) : '',
                        battery: o.battery != null ? String(o.battery) : '',
                        asking: o.asking_price != null ? String(o.asking_price) : '',
                      })}
                      className="text-xs text-blue-600 hover:underline mt-1"
                    >
                      Ver comparables
                    </button>
                    {onCalc && (
                      <button onClick={() => onCalc({ model: p?.model ?? o.model, buy: o.asking_price, sell: p?.mediana ?? null })} className="text-xs text-blue-600 hover:underline mt-1 ml-3">
                        Calcular
                      </button>
                    )}
                    <button onClick={() => edit(o)} className="text-xs text-gray-500 hover:text-gray-900 mt-1 ml-3 inline-flex items-center gap-1">
                      <Pencil className="h-3 w-3" /> Editar
                    </button>
                  </td>
                  <td className="p-3 text-right">{o.battery != null ? `${o.battery}%` : '—'}</td>
                  <td className="p-3 text-right font-semibold">{clp(o.asking_price)}</td>
                  <td className="p-3 text-right">{clp(p?.mediana)}</td>
                  <td className="p-3 text-right text-green-700">{clp(max)}</td>
                  <td className="p-3 text-right">{margin != null ? `${Math.round(margin * 100)}%` : '—'}</td>
                  <td className="p-3"><span className={`rounded-full px-2 py-1 text-xs whitespace-nowrap ${v.color}`}>{v.label}</span></td>
                  <td className="p-3">
                    <select value={o.status} onChange={(e) => setStatus(o.id, e.target.value as OfferStatus)} className="rounded-lg border px-2 py-1">
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {o.our_price != null && (
                      <div className="text-xs text-gray-500 mt-1 whitespace-nowrap">
                        Ofreciste {clp(Number(o.our_price))}{o.accepted_at ? ' · aceptó ✓' : ''}
                        {(o.auto_step === 'precio' || o.auto_step === 'pasamos') && <span className="ml-1 text-[#00A84E]" title="Respuesta del panel">· auto</span>}
                      </div>
                    )}
                    {o.our_price == null && o.auto_step === 'falta' && <div className="text-xs text-gray-500 mt-1">Pedí los datos que faltan</div>}
                    {o.our_price == null && o.auto_step === 'caja' && <div className="text-xs text-gray-500 mt-1">Pregunté si tiene caja</div>}
                    {o.our_price == null && o.ig_igsid && o.status !== 'descartada' && o.status !== 'comprada' && (o.suggested_price != null || o.suggested_pass) && (
                      <div className="mt-2 rounded-lg bg-[#00D563]/10 p-2 space-y-1 min-w-40">
                        <div className="text-xs text-[#00A84E] font-medium">
                          Sugerido: {o.suggested_pass ? 'pasamos' : clp(o.suggested_price)}
                        </div>
                        <div className="flex gap-1">
                          {!o.suggested_pass && (
                            <input
                              placeholder={o.suggested_price != null ? Number(o.suggested_price).toLocaleString('es-CL') : ''}
                              value={priceEdit[o.id] ?? ''}
                              onChange={(e) => setPriceEdit({ ...priceEdit, [o.id]: e.target.value })}
                              className="w-24 rounded border px-1.5 py-0.5 text-xs"
                            />
                          )}
                          <button
                            disabled={sending === o.id}
                            onClick={() => sendSuggestion(o)}
                            className="rounded bg-[#00D563] text-white text-xs font-medium px-2 py-0.5 disabled:opacity-50"
                          >
                            {sending === o.id ? 'Enviando…' : 'Enviar'}
                          </button>
                        </div>
                      </div>
                    )}
                    {o.trade_id != null && <div className="text-xs text-[#00A84E] whitespace-nowrap">Compra N° {o.trade_id}</div>}
                    {o.status === 'comprada' && o.trade_id == null && onBought && (
                      <button
                        onClick={() => onBought({
                          model: p?.model ?? o.model, storage_gb: o.storage_gb, battery: o.battery, buy_price: o.our_price ?? o.asking_price,
                          notes: o.ig_user ? `Oferta de @${o.ig_user.replace('@', '')}` : '',
                        })}
                        className="block mt-1 text-xs text-[#00A84E] hover:underline whitespace-nowrap"
                      >
                        Cargar compra
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={10} className="p-6 text-center text-gray-500">No hay ofertas.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
