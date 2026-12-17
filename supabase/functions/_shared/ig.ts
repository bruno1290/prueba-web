// Utilidades compartidas para la API de Instagram.
// Sirve con las dos configuraciones de Meta:
// - Inicio de sesión con Instagram: token "IG..." contra graph.instagram.com (se renueva cada 60 días).
// - Inicio de sesión unificado: token "EAA..." contra graph.facebook.com.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const VERSION = 'v24.0';
export const isFacebookToken = (token: string) => token.startsWith('EAA');
export const graphBase = (token: string) =>
  `https://graph.${isFacebookToken(token) ? 'facebook' : 'instagram'}.com/${VERSION}`;

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

export function serviceClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
}

export interface IgConfig {
  access_token: string | null;
  token_refreshed_at: string | null;
  app_secret: string | null;
  verify_token: string;
  ig_user_id: string | null;
  ig_username: string | null;
  page_id: string | null;
  page_token: string | null;
  page_name: string | null;
  cron_key?: string | null;
  last_sync_at: string | null;
  page_last_sync_at: string | null;
}

export async function getConfig(sb: SupabaseClient): Promise<IgConfig> {
  const { data, error } = await sb.from('ig_config').select('*').eq('id', 1).single();
  if (error) throw new Error(error.message);
  return data as IgConfig;
}

export async function setError(sb: SupabaseClient, msg: string | null) {
  await sb.from('ig_config').update({ last_error: msg }).eq('id', 1);
}

/** El token largo dura 60 días: se renueva solo si tiene más de 7 días. */
export async function freshToken(sb: SupabaseClient, cfg: IgConfig): Promise<string> {
  if (!cfg.access_token) throw new Error('Falta el token de Instagram (pégalo en la pestaña DMs).');
  const age = cfg.token_refreshed_at ? Date.now() - Date.parse(cfg.token_refreshed_at) : Infinity;
  // Los tokens del inicio de sesión unificado no se renuevan con este endpoint.
  if (isFacebookToken(cfg.access_token) || age < 7 * 86_400_000) return cfg.access_token;
  const r = await fetch(
    `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(cfg.access_token)}`,
  );
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) return cfg.access_token; // si falla, se sigue usando el actual
  await sb.from('ig_config').update({ access_token: j.access_token, token_refreshed_at: new Date().toISOString() }).eq('id', 1);
  cfg.access_token = j.access_token;
  return j.access_token;
}

export async function graph(path: string, token: string, init?: RequestInit) {
  const sep = path.includes('?') ? '&' : '?';
  const r = await fetch(`${graphBase(token)}${path}${sep}access_token=${encodeURIComponent(token)}`, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error?.message ?? `Instagram respondió ${r.status}`);
  return j;
}

export interface StoreArgs {
  igsid: string;
  username?: string | null;
  name?: string | null;
  direction: 'in' | 'out';
  mid: string;
  text?: string | null;
  attachments?: unknown;
  sentAt: string;
  countUnread?: boolean;
  /** 'messenger' marca el contacto como chat de la página de Facebook. */
  channel?: 'instagram' | 'messenger';
}

export async function storeMessage(sb: SupabaseClient, m: StoreArgs): Promise<boolean> {
  const { data, error } = await sb.rpc('ig_store_message', {
    p_igsid: m.igsid,
    p_username: m.username ?? null,
    p_name: m.name ?? null,
    p_direction: m.direction,
    p_mid: m.mid,
    p_text: m.text ?? null,
    p_attachments: m.attachments ?? null,
    p_sent_at: m.sentAt,
    p_count_unread: m.countUnread ?? true,
  });
  if (error) throw new Error(error.message);
  if (m.channel === 'messenger') {
    await sb.from('ig_contacts').update({ channel: 'messenger' }).eq('igsid', m.igsid).neq('channel', 'messenger');
  }
  return data === true;
}

/**
 * Manda un DM (Instagram o Messenger según el contacto) y lo guarda en el chat.
 * Meta solo deja escribir dentro de 24 horas desde el último mensaje del cliente.
 */
export async function sendText(sb: SupabaseClient, cfg: IgConfig, igsid: string, text: string): Promise<string> {
  if (!igsid || !text.trim()) throw new Error('Falta el destinatario o el texto.');
  if (new TextEncoder().encode(text).length > 1000) throw new Error('El mensaje es muy largo (máx. 1000 caracteres).');
  const { data: c } = await sb.from('ig_contacts').select('last_inbound_at,channel').eq('igsid', igsid).maybeSingle();
  const isMsgr = c?.channel === 'messenger';
  if (!c?.last_inbound_at || Date.now() - Date.parse(c.last_inbound_at) > 86_400_000) {
    throw new Error(`Pasaron más de 24 horas desde su último mensaje: ${isMsgr ? 'Messenger' : 'Instagram'} solo deja responder desde la app.`);
  }
  let r: any;
  if (isMsgr) {
    if (!cfg.page_token || !cfg.page_id) throw new Error('Primero conecta la página de Facebook.');
    r = await graph(`/${cfg.page_id}/messages`, cfg.page_token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient: { id: igsid }, messaging_type: 'RESPONSE', message: { text } }),
    });
  } else {
    if (!cfg.ig_user_id) throw new Error('Primero conecta la cuenta.');
    const token = await freshToken(sb, cfg);
    r = await graph(`/${cfg.ig_user_id}/messages`, token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient: { id: igsid }, message: { text } }),
    });
  }
  const mid = r.message_id ?? crypto.randomUUID();
  await storeMessage(sb, {
    igsid, direction: 'out', mid, text, sentAt: new Date().toISOString(), channel: isMsgr ? 'messenger' : 'instagram',
  });
  return mid;
}
