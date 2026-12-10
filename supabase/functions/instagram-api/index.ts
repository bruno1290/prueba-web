// Acciones del panel: conectar la cuenta, sincronizar conversaciones y responder DMs.
// Solo para el admin del panel (se revisa is_admin() con la sesión del usuario).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, freshToken, getConfig, graph, isFacebookToken, json, serviceClient, setError, storeMessage } from '../_shared/ig.ts';
import { offersFromAllChats } from '../_shared/offer-store.ts';

const DAY = 86_400_000;

async function sync(sb: ReturnType<typeof serviceClient>, token: string, me: string) {
  let url = `/${me}/conversations?platform=instagram&limit=25&fields=id,updated_time,participants,messages.limit(25){id,created_time,from,to,message,attachments}`;
  let nuevos = 0;
  for (let page = 0; page < 4 && url; page++) {
    const res = await graph(url, token);
    for (const conv of res.data ?? []) {
      const other = (conv.participants?.data ?? []).find((p: any) => String(p.id) !== me);
      if (!other) continue;
      for (const msg of conv.messages?.data ?? []) {
        const out = String(msg.from?.id) === me;
        const sentAt = msg.created_time ? new Date(msg.created_time).toISOString() : new Date().toISOString();
        const ok = await storeMessage(sb, {
          igsid: String(other.id),
          username: other.username ?? null,
          direction: out ? 'out' : 'in',
          mid: msg.id,
          text: msg.message || null,
          attachments: msg.attachments?.data ?? null,
          sentAt,
          // Mensajes viejos que se traen por primera vez no cuentan como "no leídos".
          countUnread: Date.now() - Date.parse(sentAt) < DAY,
        });
        if (ok) nuevos++;
      }
    }
    const next: string | undefined = res.paging?.next;
    url = next ? next.replace(/^https:\/\/graph\.(instagram|facebook)\.com\/v[\d.]+/, '').replace(/([?&])access_token=[^&]*&?/, '$1') : '';
  }
  await sb.from('ig_config').update({ last_sync_at: new Date().toISOString(), last_error: null }).eq('id', 1);
  return nuevos;
}

/** Después de sincronizar, busca ofertas nuevas en los chats (un error aquí no corta la sincronización). */
async function syncAndDetect(sb: ReturnType<typeof serviceClient>, token: string, me: string) {
  const nuevos = await sync(sb, token, me);
  const ofertas = await offersFromAllChats(sb).catch(() => 0);
  return { nuevos, ofertas };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const user = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  });
  const { data: admin } = await user.rpc('is_admin');
  if (admin !== true) return json({ error: 'Sin acceso' }, 403);

  const sb = serviceClient();
  let body: any = {};
  try { body = await req.json(); } catch { /* vacío */ }

  try {
    const cfg = await getConfig(sb);
    const token = await freshToken(sb, cfg);

    if (body.action === 'connect') {
      let igId: string;
      let username: string | null = null;
      if (isFacebookToken(token)) {
        // Inicio de sesión unificado: /me es el usuario de sistema, la cuenta de IG viene asignada.
        const acc = await graph('/me/assigned_instagram_accounts', token);
        const first = acc.data?.[0];
        if (!first?.id) throw new Error('El token no tiene una cuenta de Instagram asignada.');
        igId = String(first.id);
        const info = await graph(`/${igId}?fields=username`, token).catch(() => ({}));
        username = info.username ?? first.username ?? null;
      } else {
        const me = await graph('/me?fields=user_id,username', token);
        igId = String(me.user_id ?? me.id);
        username = me.username ?? null;
      }
      await sb.from('ig_config').update({ ig_user_id: igId, ig_username: username ?? igId }).eq('id', 1);
      let webhook = 'ok';
      try {
        await graph(`/${igId}/subscribed_apps?subscribed_fields=messages,messaging_referral`, token, { method: 'POST' });
      } catch {
        try {
          await graph(`/${igId}/subscribed_apps?subscribed_fields=messages`, token, { method: 'POST' });
        } catch (e) {
          webhook = (e as Error).message;
        }
      }
      return json({ username, webhook, ...(await syncAndDetect(sb, token, igId)) });
    }

    if (body.action === 'sync') {
      if (!cfg.ig_user_id) throw new Error('Primero conecta la cuenta.');
      return json(await syncAndDetect(sb, token, cfg.ig_user_id));
    }

    if (body.action === 'send') {
      const igsid = String(body.igsid ?? '');
      const text = String(body.text ?? '').trim();
      if (!igsid || !text) throw new Error('Falta el destinatario o el texto.');
      if (new TextEncoder().encode(text).length > 1000) throw new Error('El mensaje es muy largo (máx. 1000 caracteres).');
      const { data: c } = await sb.from('ig_contacts').select('last_inbound_at').eq('igsid', igsid).maybeSingle();
      if (!c?.last_inbound_at || Date.now() - Date.parse(c.last_inbound_at) > DAY) {
        throw new Error('Pasaron más de 24 horas desde su último mensaje: Instagram solo deja responder desde la app.');
      }
      if (!cfg.ig_user_id) throw new Error('Primero conecta la cuenta.');
      const r = await graph(`/${cfg.ig_user_id}/messages`, token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: { id: igsid }, message: { text } }),
      });
      await storeMessage(sb, {
        igsid, direction: 'out', mid: r.message_id ?? crypto.randomUUID(), text, sentAt: new Date().toISOString(),
      });
      return json({ ok: true });
    }

    return json({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    const msg = (e as Error).message;
    await setError(sb, msg);
    return json({ error: msg }, 400);
  }
});
