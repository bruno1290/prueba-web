// Guarda en Ofertas lo que detectOffers encuentra en los DMs de un cliente.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { detectOffers } from './offer.ts';

const WINDOW_DAYS = 45; // solo conversaciones recientes (igual que la ventana de precios)
const NOTE = 'Detectada automáticamente desde el chat de Instagram';

/** Revisa los mensajes recibidos de un chat y crea o completa sus ofertas. Devuelve cuántas creó. */
export async function offersFromChat(sb: SupabaseClient, igsid: string): Promise<number> {
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();
  const [{ data: msgs, error }, { data: contact }] = await Promise.all([
    sb.from('ig_messages').select('mid,text,sent_at').eq('igsid', igsid).eq('direction', 'in')
      .gte('sent_at', since).not('text', 'is', null).order('sent_at'),
    sb.from('ig_contacts').select('username').eq('igsid', igsid).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  const found = detectOffers(msgs ?? []);
  if (!found.length) return 0;
  const username = contact?.username ?? null;
  let created = 0;

  for (const d of found) {
    const fill = (o: Record<string, unknown>) => {
      const patch: Record<string, unknown> = {};
      if (!o.ig_igsid) patch.ig_igsid = igsid;
      if (!o.ig_mid) patch.ig_mid = d.key_mid;
      if (!o.ig_user && username) patch.ig_user = username;
      if (o.storage_gb == null && d.storage_gb) patch.storage_gb = d.storage_gb;
      if (o.battery == null && d.battery) patch.battery = d.battery;
      if (!o.details && d.details) patch.details = d.details;
      if (o.asking_price == null && d.asking_price) patch.asking_price = d.asking_price;
      return patch;
    };
    const cols = 'id,ig_igsid,ig_mid,ig_user,storage_gb,battery,details,asking_price';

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
      continue;
    }

    // 4) Nueva, salvo que Bruno ya la haya borrado antes.
    const { data: seen } = await sb.from('ig_offer_seen').select('mid').eq('mid', d.key_mid).maybeSingle();
    if (seen) continue;
    const { error: insErr } = await sb.from('offers').insert({
      received_at: d.received_at,
      source: 'DM',
      ig_user: username,
      ig_igsid: igsid,
      ig_mid: d.key_mid,
      model: d.model,
      storage_gb: d.storage_gb,
      battery: d.battery,
      details: d.details,
      asking_price: d.asking_price,
      status: 'nueva',
      notes: NOTE,
    });
    if (insErr && !/duplicate/i.test(insErr.message)) throw new Error(insErr.message);
    await sb.from('ig_offer_seen').upsert({ mid: d.key_mid });
    if (!insErr) created++;
  }
  return created;
}

/** Revisa todos los chats con mensajes recibidos en la ventana. */
export async function offersFromAllChats(sb: SupabaseClient): Promise<number> {
  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();
  const { data } = await sb.from('ig_contacts').select('igsid').gte('last_inbound_at', since);
  let total = 0;
  for (const c of data ?? []) total += await offersFromChat(sb, c.igsid).catch(() => 0);
  return total;
}
