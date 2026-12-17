// Guarda en Ofertas lo que detectOffers encuentra en los DMs de un cliente.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { analyzeDeal, detectOffers, type ChatMsg } from './offer.ts';

const WINDOW_DAYS = 45; // solo conversaciones recientes (igual que la ventana de precios)
const NOTE = 'Detectada automáticamente desde el chat de Instagram';

/** Revisa los mensajes recibidos de un chat y crea o completa sus ofertas. Devuelve cuántas creó. */
export async function offersFromChat(sb: SupabaseClient, igsid: string): Promise<number> {
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();
  const [{ data: msgs, error }, { data: contact }] = await Promise.all([
    sb.from('ig_messages').select('mid,direction,text,sent_at').eq('igsid', igsid)
      .gte('sent_at', since).not('text', 'is', null).order('sent_at'),
    sb.from('ig_contacts').select('username,name,channel').eq('igsid', igsid).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  const all = (msgs ?? []) as ChatMsg[];
  const found = detectOffers(all.filter((m) => m.direction === 'in'));
  if (!found.length) return 0;
  const timeOf = new Map(all.map((m) => [m.mid, m.sent_at]));
  const msgr = contact?.channel === 'messenger';
  // En Messenger no hay @usuario: se guarda el nombre en las notas y el chat por su ID.
  const username = msgr ? null : contact?.username ?? null;
  let created = 0;

  for (const [i, d] of found.entries()) {
    const fill = (o: Record<string, unknown>) => {
      const patch: Record<string, unknown> = {};
      if (!o.ig_igsid) patch.ig_igsid = igsid;
      if (!o.ig_mid) patch.ig_mid = d.key_mid;
      if (!o.ig_user && username) patch.ig_user = username;
      if (o.storage_gb == null && d.storage_gb) patch.storage_gb = d.storage_gb;
      if (o.battery == null && d.battery) patch.battery = d.battery;
      if (!o.details && d.details) patch.details = d.details;
      if (o.asking_price == null && d.asking_price) patch.asking_price = d.asking_price;
      if (o.has_box == null && d.has_box != null) patch.has_box = d.has_box;
      return patch;
    };
    const cols = 'id,ig_igsid,ig_mid,ig_user,storage_gb,battery,details,asking_price,has_box';

    // 1) Ya existe (misma conversación, mismo mensaje) o viene de una cotización web con código.
    let { data: existing } = await sb.from('offers').select(cols).eq('ig_mid', d.key_mid).maybeSingle();
    if (!existing && d.ref_code) {
      ({ data: existing } = await sb.from('offers').select(cols).eq('ref_code', d.ref_code).maybeSingle());
    }
    // 2) Una oferta abierta del mismo chat y modelo de los últimos 7 días (por ejemplo, creada a mano).
    if (!existing) {
      const week = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
      let q = sb.from('offers').select(cols).eq('model', d.model).in('status', ['nueva', 'negociando'])
        .gte('received_at', week).is('ig_mid', null).limit(1);
      q = username ? q.or(`ig_igsid.eq.${igsid},ig_user.eq.${username},ig_user.eq.@${username}`) : q.eq('ig_igsid', igsid);
      ({ data: existing } = await q.maybeSingle());
    }
    // 3) Una cotización web anónima con los mismos datos (el cliente la mandó y luego escribió por DM).
    if (!existing && d.storage_gb && d.battery) {
      const from = new Date(Date.parse(d.received_at) - 3 * 86_400_000).toISOString().slice(0, 10);
      ({ data: existing } = await sb.from('offers').select(cols).eq('source', 'Web').is('ig_user', null)
        .eq('model', d.model).eq('storage_gb', d.storage_gb).eq('battery', d.battery)
        .gte('received_at', from).limit(1).maybeSingle());
    }
    if (existing) {
      const patch = fill(existing);
      if (Object.keys(patch).length) await sb.from('offers').update(patch).eq('id', existing.id);
      await sb.from('ig_offer_seen').upsert({ mid: d.key_mid });
      await followDeal(sb, existing.id, dealMsgs(all, timeOf, found, i));
      continue;
    }

    // 4) Nueva, salvo que Bruno ya la haya borrado antes.
    const { data: seen } = await sb.from('ig_offer_seen').select('mid').eq('mid', d.key_mid).maybeSingle();
    if (seen) continue;
    const { data: ins, error: insErr } = await sb.from('offers').insert({
      received_at: d.received_at,
      source: msgr ? 'Messenger' : 'DM',
      ig_user: username,
      ig_igsid: igsid,
      ig_mid: d.key_mid,
      model: d.model,
      storage_gb: d.storage_gb,
      battery: d.battery,
      details: d.details,
      asking_price: d.asking_price,
      has_box: d.has_box,
      status: 'nueva',
      notes: msgr ? `Detectada automáticamente desde Messenger${contact?.name ? ` (${contact.name})` : ''}` : NOTE,
    }).select('id').maybeSingle();
    if (insErr && !/duplicate/i.test(insErr.message)) throw new Error(insErr.message);
    await sb.from('ig_offer_seen').upsert({ mid: d.key_mid });
    if (!insErr) created++;
    if (ins?.id) await followDeal(sb, ins.id, dealMsgs(all, timeOf, found, i));
  }
  return created;
}

/**
 * Revisa los chats con mensajes recibidos en la ventana. Con `changedSince` solo los que tuvieron
 * movimiento desde esa fecha (así la sincronización cada 10 minutos no se pasa del tiempo de CPU).
 */
export async function offersFromAllChats(sb: SupabaseClient, changedSince?: string | null, max = 40): Promise<number> {
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();
  let q = sb.from('ig_contacts').select('igsid').gte('last_inbound_at', since);
  if (changedSince) q = q.gte('last_message_at', changedSince);
  const { data } = await q.order('last_message_at', { ascending: false }).limit(max);
  let total = 0;
  for (const c of data ?? []) total += await offersFromChat(sb, c.igsid).catch(() => 0);
  return total;
}

/** Mensajes (de ambos lados) que corresponden a la oferta i: desde que se nombró el equipo hasta el siguiente equipo. */
function dealMsgs(all: ChatMsg[], timeOf: Map<string, string>, found: { key_mid: string }[], i: number): ChatMsg[] {
  const from = timeOf.get(found[i].key_mid) ?? '';
  const to = found[i + 1] ? timeOf.get(found[i + 1].key_mid) ?? '9999' : '9999';
  return all.filter((m) => m.sent_at >= from && m.sent_at < to);
}

/**
 * Sigue el trato de una oferta: precio que ofreció Dropped, si el cliente aceptó y si ya se pagó.
 * Nunca toca ofertas descartadas, y no pisa una compra que Bruno ya cargó.
 */
async function followDeal(sb: SupabaseClient, offerId: string, msgs: ChatMsg[]) {
  const { data: o } = await sb.from('offers')
    .select('id,status,our_price,accepted_at,comuna,pickup_note,trade_id').eq('id', offerId).maybeSingle();
  if (!o || o.status === 'descartada') return;
  const deal = analyzeDeal(msgs);
  const patch: Record<string, unknown> = {};
  if (deal.our_price && deal.our_price !== Number(o.our_price)) {
    patch.our_price = deal.our_price;
    patch.price_at = deal.price_at;
  }
  const acc = deal.accepted_at ? new Date(deal.accepted_at).toISOString() : null;
  const had = o.accepted_at ? new Date(o.accepted_at).toISOString() : null;
  // Una aceptación ya guardada (a mano o de antes) solo se borra si hubo un precio nuevo.
  if (acc ? acc !== had : had && patch.our_price) patch.accepted_at = acc;
  if (deal.comuna && !o.comuna) patch.comuna = deal.comuna;
  if (deal.pickup_note && deal.pickup_note !== o.pickup_note) patch.pickup_note = deal.pickup_note;
  if (deal.our_price && o.status === 'nueva') patch.status = 'negociando';
  if (o.status === 'comprada') delete patch.accepted_at; // ya cerrada: no se mueve
  if (Object.keys(patch).length) await sb.from('offers').update(patch).eq('id', o.id);

  // Pagado (datos bancarios del cliente o aviso de transferencia) y sin compra cargada: se carga sola.
  if (deal.bought_at && !o.trade_id) {
    const { error } = await sb.rpc('offer_to_trade', { p_offer: o.id, p_date: deal.bought_at.slice(0, 10), p_auto: true });
    if (error) throw new Error(error.message);
  }
}
