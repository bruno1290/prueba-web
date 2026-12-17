// Acciones del panel: conectar la cuenta, sincronizar conversaciones y responder DMs.
// Solo para el admin del panel (se revisa is_admin() con la sesión del usuario).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, freshToken, getConfig, graph, isFacebookToken, json, sendText, serviceClient, setError, storeMessage } from '../_shared/ig.ts';
import { offersFromAllChats } from '../_shared/offer-store.ts';
import { runAutoReplies, sendSuggestion } from '../_shared/auto-reply.ts';

const DAY = 86_400_000;

type Channel = 'instagram' | 'messenger';

async function sync(sb: ReturnType<typeof serviceClient>, token: string, me: string, channel: Channel = 'instagram', pages = 4) {
  let url = `/${me}/conversations?platform=${channel}&limit=25&fields=id,updated_time,participants,messages.limit(25){id,created_time,from,to,message,attachments}`;
  let nuevos = 0;
  for (let page = 0; page < pages && url; page++) {
    const res = await graph(url, token);
    for (const conv of res.data ?? []) {
      const other = (conv.participants?.data ?? []).find((p: any) => String(p.id) !== me);
      if (!other) continue;
      for (const msg of conv.messages?.data ?? []) {
        const out = String(msg.from?.id) === me;
        const sentAt = msg.created_time ? new Date(msg.created_time).toISOString() : new Date().toISOString();
        const ok = await storeMessage(sb, {
          igsid: String(other.id),
          username: channel === 'instagram' ? other.username ?? null : null,
          name: other.name ?? null,
          channel,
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
  const col = channel === 'messenger' ? 'page_last_sync_at' : 'last_sync_at';
  await sb.from('ig_config').update({ [col]: new Date().toISOString(), last_error: null }).eq('id', 1);
  return nuevos;
}

/** Messenger de la página de Facebook: usa el token de la página (no el de Instagram). */
async function syncMessenger(sb: ReturnType<typeof serviceClient>, cfg: Awaited<ReturnType<typeof getConfig>>) {
  if (!cfg.page_token || !cfg.page_id) return 0;
  return await sync(sb, cfg.page_token, cfg.page_id, 'messenger');
}

/** Después de sincronizar, busca ofertas nuevas en los chats (un error aquí no corta la sincronización). */
async function syncAndDetect(sb: ReturnType<typeof serviceClient>, token: string | null, me: string | null, cfg?: Awaited<ReturnType<typeof getConfig>>) {
  // Solo se revisan los chats con movimiento desde la sincronización anterior (con 15 min de margen).
  const prev = [cfg?.last_sync_at, cfg?.page_last_sync_at].filter(Boolean).sort()[0];
  const changedSince = prev ? new Date(Date.parse(prev as string) - 15 * 60_000).toISOString() : null;
  let nuevos = token && me ? await sync(sb, token, me) : 0;
  let messenger: string | null = null;
  if (cfg?.page_token) {
    try { nuevos += await syncMessenger(sb, cfg); } catch (e) { messenger = (e as Error).message; }
  }
  const ofertas = await offersFromAllChats(sb, changedSince).catch(() => 0);
  if (messenger) await setError(sb, `Messenger: ${messenger}`);
  // Precios sugeridos (sin mandar nada: los envíos automáticos solo salen en la revisión automática).
  if (cfg) await runAutoReplies(sb, cfg, { send: false }).catch(() => null);
  return { nuevos, ofertas, messenger };
}

/** Lo que corre cada 5 minutos con las respuestas automáticas encendidas: sincroniza los últimos chats, detecta ofertas y responde las seguras. */
async function cron(sb: ReturnType<typeof serviceClient>, cfg: Awaited<ReturnType<typeof getConfig>>) {
  const out: Record<string, unknown> = {};
  // Solo los chats con movimiento desde la revisión anterior (con 15 min de margen), para no pasarse del tiempo de CPU.
  const prev = [cfg.last_sync_at, cfg.page_last_sync_at].filter(Boolean).sort()[0];
  const changedSince = prev ? new Date(Date.parse(prev as string) - 15 * 60_000).toISOString() : null;
  try {
    if (cfg.access_token && cfg.ig_user_id) {
      const token = await freshToken(sb, cfg);
      out.nuevos = await sync(sb, token, cfg.ig_user_id, 'instagram', 1);
    }
  } catch (e) { out.error_ig = (e as Error).message; }
  try {
    if (cfg.page_token && cfg.page_id) out.nuevos_msgr = await sync(sb, cfg.page_token, cfg.page_id, 'messenger', 1);
  } catch (e) { out.error_msgr = (e as Error).message; }
  out.ofertas = await offersFromAllChats(sb, changedSince, 20).catch(() => 0);
  out.auto = await runAutoReplies(sb, cfg, { send: true }).catch((e) => ({ error: (e as Error).message }));
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  let body: any = {};
  try { body = await req.json(); } catch { /* vacío */ }
  const sb = serviceClient();

  // Revisiones automáticas (pg_cron: dms-sync 3 veces al día, auto-respuestas cada 5 min si está encendido): 'sync' o 'cron', con la clave guardada en ig_config.
  // 'cron' sincroniza los últimos chats, detecta ofertas y manda las respuestas automáticas.
  const cronKey = req.headers.get('x-cron-key');
  if (cronKey) {
    const { data: k } = await sb.from('ig_config').select('cron_key').eq('id', 1).single();
    if (!k?.cron_key || k.cron_key !== cronKey || !['sync', 'cron'].includes(body.action)) return json({ error: 'Sin acceso' }, 403);
    if (body.action === 'cron') {
      try { return json(await cron(sb, await getConfig(sb))); } catch (e) { return json({ error: (e as Error).message }, 400); }
    }
  } else {
    const user = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false },
    });
    const { data: admin } = await user.rpc('is_admin');
    if (admin !== true) return json({ error: 'Sin acceso' }, 403);
  }

  try {
    const cfg = await getConfig(sb);

    if (body.action === 'connect_page') {
      if (!cfg.page_token) throw new Error('Falta el token de la página (pégalo en Conexión > Messenger).');
      const me = await graph('/me?fields=id,name', cfg.page_token);
      const pageId = String(cfg.page_id || me.id || '');
      if (!pageId) throw new Error('No se pudo leer el ID de la página.');
      const page = await graph(`/${pageId}?fields=id,name`, cfg.page_token).catch(() => me);
      await sb.from('ig_config').update({ page_id: pageId, page_name: page.name ?? me.name ?? pageId }).eq('id', 1);
      cfg.page_id = pageId;
      let webhook = 'ok';
      try {
        await graph(`/${pageId}/subscribed_apps?subscribed_fields=messages,message_echoes`, cfg.page_token, { method: 'POST' });
      } catch (e) { webhook = (e as Error).message; }
      const r = await syncAndDetect(sb, null, null, cfg);
      if (r.messenger) throw new Error(r.messenger);
      return json({ page: page.name ?? pageId, webhook, ...r });
    }

    if (body.action === 'sync' && !cfg.access_token && cfg.page_token) {
      return json(await syncAndDetect(sb, null, null, cfg));
    }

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
      return json({ username, webhook, ...(await syncAndDetect(sb, token, igId, cfg)) });
    }

    if (body.action === 'sync') {
      if (!cfg.ig_user_id) throw new Error('Primero conecta la cuenta.');
      return json(await syncAndDetect(sb, token, cfg.ig_user_id, cfg));
    }

    if (body.action === 'send') {
      await sendText(sb, cfg, String(body.igsid ?? ''), String(body.text ?? '').trim());
      return json({ ok: true });
    }

    // Manda la respuesta sugerida de una oferta (o un precio que Bruno ajustó).
    if (body.action === 'send_suggestion') {
      return json(await sendSuggestion(sb, cfg, String(body.offer_id ?? ''), body.price != null ? Number(body.price) : null));
    }

    return json({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    const msg = (e as Error).message;
    await setError(sb, msg);
    return json({ error: msg }, 400);
  }
});
