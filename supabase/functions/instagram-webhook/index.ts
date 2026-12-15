// Webhook de Instagram: Meta llama aquí cada vez que llega (o se envía) un DM.
// GET = verificación del webhook. POST = eventos, firmados con el App Secret.
import { getConfig, graph, freshToken, serviceClient, storeMessage } from '../_shared/ig.ts';
import { offersFromChat } from '../_shared/offer-store.ts';

async function validSignature(secret: string, body: string, header: string | null) {
  if (!header?.startsWith('sha256=')) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)));
  const hex = Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
  const got = header.slice(7);
  if (got.length !== hex.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  const sb = serviceClient();
  const cfg = await getConfig(sb);
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const ok = url.searchParams.get('hub.mode') === 'subscribe' && url.searchParams.get('hub.verify_token') === cfg.verify_token;
    return ok ? new Response(url.searchParams.get('hub.challenge') ?? '', { status: 200 }) : new Response('forbidden', { status: 403 });
  }
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  const raw = await req.text();
  if (!cfg.app_secret || !(await validSignature(cfg.app_secret, raw, req.headers.get('x-hub-signature-256')))) {
    return new Response('bad signature', { status: 401 });
  }

  let body: any;
  try { body = JSON.parse(raw); } catch { return new Response('bad json', { status: 400 }); }
  await sb.from('ig_config').update({ last_webhook_at: new Date().toISOString() }).eq('id', 1);

  const isPage = body.object === 'page';
  const inbound = new Set<string>();
  const names = new Map<string, { username?: string; name?: string }>();
  for (const entry of body.entry ?? []) {
    const ownerId = String(entry.id ?? (isPage ? cfg.page_id : cfg.ig_user_id) ?? '');
    for (const ev of entry.messaging ?? []) {
      const m = ev.message;
      if (!m?.mid || m.is_deleted) continue;
      const sender = String(ev.sender?.id ?? '');
      const recipient = String(ev.recipient?.id ?? '');
      const self = isPage ? cfg.page_id : cfg.ig_user_id;
      const echo = m.is_echo === true || (!!self && sender === self) || sender === ownerId;
      const igsid = echo ? recipient : sender;
      if (!igsid) continue;

      let who = names.get(igsid);
      if (!who && isPage && cfg.page_token) {
        try { who = await graph(`/${igsid}?fields=name`, cfg.page_token); } catch { who = {}; }
        names.set(igsid, who ?? {});
      } else if (!who && !isPage && cfg.access_token) {
        try {
          const token = await freshToken(sb, cfg);
          who = await graph(`/${igsid}?fields=username,name`, token);
        } catch { who = {}; }
        names.set(igsid, who ?? {});
      }
      if (!echo && m.text) inbound.add(igsid);
      try {
        await storeMessage(sb, {
          igsid,
          username: who?.username ?? null,
          name: who?.name ?? null,
          direction: echo ? 'out' : 'in',
          mid: m.mid,
          text: m.text ?? null,
          attachments: m.attachments ?? null,
          sentAt: new Date(Number(ev.timestamp) || Date.now()).toISOString(),
          channel: isPage ? 'messenger' : 'instagram',
        });
      } catch (e) {
        await sb.from('ig_config').update({ last_error: `webhook: ${(e as Error).message}` }).eq('id', 1);
      }
    }
  }
  // Busca ofertas en los chats que recibieron texto (modelo, capacidad, batería...).
  for (const igsid of inbound) {
    try { await offersFromChat(sb, igsid); } catch (e) {
      await sb.from('ig_config').update({ last_error: `ofertas: ${(e as Error).message}` }).eq('id', 1);
    }
  }
  // Meta reintenta si no recibe 200 rápido.
  return new Response('EVENT_RECEIVED', { status: 200 });
});
