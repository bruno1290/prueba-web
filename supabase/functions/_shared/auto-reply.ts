// Respuestas automáticas a ofertas: precio sugerido para todas, y envío solo en los casos seguros.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { sendText, type IgConfig } from './ig.ts';
import {
  boxAnswer, clpText, fillTemplate, firstName, hasDamage, matchRule, missingText, type Missing, type PriceRule,
} from './auto-rules.ts';

interface AutoConfig {
  enabled: boolean;
  enabled_at: string | null;
  address: string | null;
  quiet_seconds: number;
  max_age_hours: number;
  tpl_price: string;
  tpl_pass: string;
  tpl_missing: string;
  tpl_box: string;
}

interface OfferRow {
  id: string;
  status: string;
  source: string;
  model: string;
  storage_gb: number | null;
  battery: number | null;
  has_box: boolean | null;
  details: string | null;
  asking_price: number | null;
  icloud_locked: boolean;
  ig_igsid: string | null;
  ig_mid: string | null;
  our_price: number | null;
  suggested_price: number | null;
  suggested_rule: string | null;
  suggested_pass: boolean;
  auto_step: string | null;
  auto_at: string | null;
}

const OFFER_COLS =
  'id,status,source,model,storage_gb,battery,has_box,details,asking_price,icloud_locked,ig_igsid,ig_mid,our_price,suggested_price,suggested_rule,suggested_pass,auto_step,auto_at';

// Mensajes salientes que no cuentan como "Bruno ya respondió" (respuestas automáticas de Instagram).
const IG_AUTOMATION = /env[ií]anos la siguiente info|estamos reactivando la p[aá]gina|gracias por el contacto!?$/i;

async function loadAll(sb: SupabaseClient) {
  const [{ data: conf, error: e1 }, { data: rules, error: e2 }] = await Promise.all([
    sb.from('auto_reply_config').select('*').eq('id', 1).single(),
    sb.from('price_rules').select('*').eq('active', true),
  ]);
  if (e1) throw new Error(e1.message);
  if (e2) throw new Error(e2.message);
  return { conf: conf as AutoConfig, rules: (rules ?? []) as PriceRule[] };
}

function priceMessages(conf: AutoConfig, name: string, price: number) {
  return fillTemplate(conf.tpl_price, { nombre: name, precio: clpText(price), direccion: conf.address || 'Las Condes' });
}

async function sendAll(sb: SupabaseClient, cfg: IgConfig, o: OfferRow, kind: string, texts: string[]) {
  for (const text of texts) {
    try {
      const mid = await sendText(sb, cfg, o.ig_igsid!, text);
      await sb.from('auto_reply_log').insert({ offer_id: o.id, igsid: o.ig_igsid, kind, text, mid });
    } catch (e) {
      await sb.from('auto_reply_log').insert({ offer_id: o.id, igsid: o.ig_igsid, kind: 'error', text, error: (e as Error).message });
      throw e;
    }
  }
}

export interface AutoSummary {
  sugeridas: number;
  enviadas: number;
  detalle: string[];
}

/**
 * Recorre las ofertas abiertas sin precio: guarda el precio sugerido y, si `send` y el interruptor
 * está encendido, responde solas las que calzan con una regla automática.
 */
export async function runAutoReplies(sb: SupabaseClient, cfg: IgConfig, opts: { send: boolean }): Promise<AutoSummary> {
  const { conf, rules } = await loadAll(sb);
  const week = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await sb.from('offers').select(OFFER_COLS)
    .in('status', ['nueva', 'negociando']).is('our_price', null).gte('received_at', week).order('received_at', { ascending: false }).limit(120);
  if (error) throw new Error(error.message);
  const offers = (data ?? []) as OfferRow[];
  const sum: AutoSummary = { sugeridas: 0, enviadas: 0, detalle: [] };

  // Solo la oferta más reciente de cada chat puede recibir respuesta automática.
  const keyTimes = new Map<string, string>();
  const mids = offers.map((o) => o.ig_mid).filter(Boolean) as string[];
  if (mids.length) {
    const { data: km } = await sb.from('ig_messages').select('mid,sent_at').in('mid', mids);
    for (const m of km ?? []) keyTimes.set(m.mid, m.sent_at);
  }
  const latestByChat = new Map<string, string>();
  for (const o of offers) {
    if (!o.ig_igsid || !o.ig_mid) continue;
    const t = keyTimes.get(o.ig_mid) ?? '';
    const prev = latestByChat.get(o.ig_igsid);
    if (!prev || t > (keyTimes.get(offers.find((x) => x.id === prev)!.ig_mid!) ?? '')) latestByChat.set(o.ig_igsid, o.id);
  }

  for (const o of offers) {
    // 1) ¿Respondió "sí" o "no" a "¿Tienes la caja?"
    if (o.auto_step === 'caja' && o.has_box == null && o.ig_igsid && o.auto_at) {
      const { data: ans } = await sb.from('ig_messages').select('text').eq('igsid', o.ig_igsid).eq('direction', 'in')
        .gt('sent_at', o.auto_at).not('text', 'is', null).order('sent_at').limit(5);
      for (const a of ans ?? []) {
        const b = boxAnswer(a.text);
        if (b != null) {
          o.has_box = b;
          await sb.from('offers').update({ has_box: b }).eq('id', o.id);
          break;
        }
      }
    }

    // 2) Precio sugerido (para todas, aunque el envío automático esté apagado).
    const m = matchRule(o, rules);
    const sug = {
      suggested_price: m.rule?.price ?? null,
      suggested_rule: m.rule?.id ?? null,
      suggested_pass: !!m.rule && m.rule.price == null,
    };
    if (sug.suggested_price !== o.suggested_price || sug.suggested_rule !== o.suggested_rule || sug.suggested_pass !== o.suggested_pass) {
      await sb.from('offers').update(sug).eq('id', o.id);
      if (m.rule) sum.sugeridas++;
    }

    // 3) ¿Se puede responder solo?
    if (!opts.send || !conf.enabled || !conf.enabled_at) continue;
    if (o.status !== 'nueva' || !o.ig_igsid || !o.ig_mid || !['DM', 'Messenger'].includes(o.source)) continue;
    if (o.auto_step === 'precio' || o.auto_step === 'pasamos') continue;
    if (latestByChat.get(o.ig_igsid) !== o.id) continue;
    const keyAt = keyTimes.get(o.ig_mid);
    if (!keyAt || keyAt < conf.enabled_at) continue; // solo ofertas que llegaron después de encender
    if (Date.now() - Date.parse(keyAt) > conf.max_age_hours * 3_600_000) continue;

    const { data: chat } = await sb.from('ig_messages').select('mid,direction,text,sent_at').eq('igsid', o.ig_igsid)
      .gte('sent_at', keyAt).order('sent_at');
    const msgs = chat ?? [];
    const lastIn = [...msgs].reverse().find((x) => x.direction === 'in');
    if (lastIn && Date.now() - Date.parse(lastIn.sent_at) < conf.quiet_seconds * 1000) continue; // sigue escribiendo
    // Si Bruno ya escribió algo a mano en este trato, no se mete.
    const { data: logs } = await sb.from('auto_reply_log').select('mid').eq('igsid', o.ig_igsid).not('mid', 'is', null);
    const ours = new Set((logs ?? []).map((l) => l.mid));
    const manual = msgs.some((x) => x.direction === 'out' && !ours.has(x.mid) && !(x.text && IG_AUTOMATION.test(x.text.trim())));
    if (manual) continue;
    // Si lo último es un mensaje nuestro (pregunta o respuesta automática de Instagram), se espera al cliente.
    const lastMsg = msgs[msgs.length - 1];
    if (lastMsg && lastMsg.direction === 'out') continue;

    const { data: contact } = await sb.from('ig_contacts').select('name,username').eq('igsid', o.ig_igsid).maybeSingle();
    const name = firstName(contact?.name);

    try {
      if (m.rule && m.rule.auto && m.rule.price == null) {
        await sendAll(sb, cfg, o, 'pasamos', fillTemplate(conf.tpl_pass, { nombre: name }));
        await sb.from('offers').update({ auto_step: 'pasamos', auto_at: new Date().toISOString(), status: 'descartada' }).eq('id', o.id);
        sum.enviadas++;
        sum.detalle.push(`${o.model}: pasamos`);
      } else if (m.rule && m.rule.auto && m.rule.price != null) {
        if (hasDamage(o.details) || o.icloud_locked || o.asking_price != null) continue; // eso lo ve Bruno
        await sendAll(sb, cfg, o, 'precio', priceMessages(conf, name, m.rule.price));
        const now = new Date().toISOString();
        await sb.from('offers').update({ auto_step: 'precio', auto_at: now, status: 'negociando', our_price: m.rule.price, price_at: now }).eq('id', o.id);
        sum.enviadas++;
        sum.detalle.push(`${o.model}: ${clpText(m.rule.price)}`);
      } else if (!m.rule && m.autoModel && m.missing.length) {
        const data: Missing[] = m.missing.filter((x) => x !== 'caja');
        if (data.length && !o.auto_step) {
          await sendAll(sb, cfg, o, 'falta', fillTemplate(conf.tpl_missing, { nombre: name, falta: missingText(data) }));
          await sb.from('offers').update({ auto_step: 'falta', auto_at: new Date().toISOString() }).eq('id', o.id);
          sum.enviadas++;
          sum.detalle.push(`${o.model}: pidió ${missingText(data)}`);
        } else if (!data.length && m.missing.includes('caja') && o.auto_step !== 'caja') {
          await sendAll(sb, cfg, o, 'caja', fillTemplate(conf.tpl_box, { nombre: name }));
          await sb.from('offers').update({ auto_step: 'caja', auto_at: new Date().toISOString() }).eq('id', o.id);
          sum.enviadas++;
          sum.detalle.push(`${o.model}: preguntó por la caja`);
        }
      }
    } catch (e) {
      sum.detalle.push(`${o.model}: error ${(e as Error).message}`);
    }
  }
  return sum;
}

/** Botón "Enviar" de una sugerencia en el panel (Bruno puede cambiar el precio antes). */
export async function sendSuggestion(sb: SupabaseClient, cfg: IgConfig, offerId: string, price: number | null) {
  const { conf } = await loadAll(sb);
  const { data, error } = await sb.from('offers').select(OFFER_COLS).eq('id', offerId).single();
  if (error) throw new Error(error.message);
  const o = data as OfferRow;
  if (!o.ig_igsid) throw new Error('Esta oferta no viene de un chat.');
  const { data: contact } = await sb.from('ig_contacts').select('name').eq('igsid', o.ig_igsid).maybeSingle();
  const name = firstName(contact?.name);
  const now = new Date().toISOString();
  const p = price ?? o.suggested_price;
  if (p == null && o.suggested_pass) {
    await sendAll(sb, cfg, o, 'pasamos', fillTemplate(conf.tpl_pass, { nombre: name }));
    await sb.from('offers').update({ auto_step: 'pasamos', auto_at: now, status: 'descartada' }).eq('id', o.id);
    return { ok: true, kind: 'pasamos' };
  }
  if (!p || p < 10_000) throw new Error('Falta el precio.');
  await sendAll(sb, cfg, o, 'sugerencia', priceMessages(conf, name, p));
  await sb.from('offers').update({ auto_step: 'precio', auto_at: now, status: 'negociando', our_price: p, price_at: now }).eq('id', o.id);
  return { ok: true, kind: 'precio', price: p };
}
