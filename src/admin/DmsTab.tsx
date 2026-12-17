import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, PlusCircle, RefreshCw, Send, Settings2, Tag } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { SUPABASE_URL } from '../lib/supabaseConfig';

interface Contact {
  igsid: string;
  username: string | null;
  name: string | null;
  last_message_at: string | null;
  last_inbound_at: string | null;
  last_text: string | null;
  unread: number;
  channel: 'instagram' | 'messenger';
}

interface Message {
  id: string;
  igsid: string;
  direction: 'in' | 'out';
  text: string | null;
  attachments: unknown;
  sent_at: string;
}

interface Status {
  has_token: boolean;
  has_secret: boolean;
  verify_token: string;
  ig_username: string | null;
  last_sync_at: string | null;
  last_webhook_at: string | null;
  last_error: string | null;
  has_page_token: boolean;
  page_name: string | null;
  page_last_sync_at: string | null;
}

type Filter = 'todos' | 'instagram' | 'messenger';

const DAY = 86_400_000;
const WEBHOOK_URL = `${SUPABASE_URL}/functions/v1/instagram-webhook`;
const input = 'rounded-xl border px-3 py-2 w-full';

const when = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
};

async function callApi(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('instagram-api', { body });
  if (error) {
    // El mensaje real viene en el cuerpo de la respuesta.
    const ctx = (error as { context?: Response }).context;
    const j = ctx ? await ctx.json().catch(() => null) : null;
    throw new Error(j?.error ?? error.message);
  }
  return data;
}

interface ChatOffer {
  id: string;
  model: string;
  storage_gb: number | null;
  battery: number | null;
  asking_price: number | null;
  status: string;
}

interface Props {
  onNewOffer: (prefill: { ig_user: string; details: string }) => void;
  onUnreadChange: () => void;
  /** Se llama cuando la sincronización detectó ofertas nuevas en los chats. */
  onOffersChange?: () => void;
  onOpenOffers?: () => void;
  /** Chat a abrir al entrar (desde "Ver chat" en Ofertas). */
  openIgsid?: string | null;
}

const gb = (n: number) => (n >= 1024 ? `${n / 1024} TB` : `${n} GB`);

export default function DmsTab({ onNewOffer, onUnreadChange, onOffersChange, onOpenOffers, openIgsid }: Props) {
  const [status, setStatus] = useState<Status | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<string | null>(openIgsid ?? null);
  const [chatOffers, setChatOffers] = useState<ChatOffer[]>([]);
  const [notice, setNotice] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [setup, setSetup] = useState(false);
  const [token, setToken] = useState('');
  const [secret, setSecret] = useState('');
  const [pageToken, setPageToken] = useState('');
  const [pageId, setPageId] = useState('');
  const [filter, setFilter] = useState<Filter>('todos');
  const bottom = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selected;

  const loadStatus = useCallback(async () => {
    const { data, error } = await supabase.rpc('ig_config_status');
    if (error) return setError(error.message);
    setStatus(data as Status);
  }, []);

  const loadContacts = useCallback(async () => {
    const { data } = await supabase.from('ig_contacts').select('*').order('last_message_at', { ascending: false, nullsFirst: false }).limit(300);
    setContacts((data ?? []) as Contact[]);
  }, []);

  const loadMessages = useCallback(async (igsid: string) => {
    const { data } = await supabase.from('ig_messages').select('*').eq('igsid', igsid).order('sent_at').limit(500);
    setMessages((data ?? []) as Message[]);
  }, []);

  const sync = useCallback(async (silent = false) => {
    if (!silent) setBusy(true);
    try {
      const r = await callApi({ action: 'sync' });
      if (r?.ofertas > 0) {
        setNotice(r.ofertas === 1 ? 'Se detectó 1 oferta nueva en los chats.' : `Se detectaron ${r.ofertas} ofertas nuevas en los chats.`);
        onOffersChange?.();
      }
      await loadContacts();
      await loadStatus();
      onUnreadChange();
    } catch (e) {
      if (!silent) setError((e as Error).message);
    } finally {
      if (!silent) setBusy(false);
    }
  }, [loadContacts, loadStatus, onUnreadChange, onOffersChange]);

  useEffect(() => {
    loadStatus();
    loadContacts();
  }, [loadStatus, loadContacts]);

  useEffect(() => {
    if (openIgsid) setSelected(openIgsid);
  }, [openIgsid]);

  // Ofertas que salieron de este chat (se detectan solas al llegar los mensajes).
  useEffect(() => {
    setChatOffers([]);
    if (!selected) return;
    supabase.from('offers').select('id,model,storage_gb,battery,asking_price,status').eq('ig_igsid', selected)
      .order('received_at', { ascending: false })
      .then(({ data }) => setChatOffers((data ?? []) as ChatOffer[]));
  }, [selected, messages.length]);

  // Al abrir la pestaña, trae lo nuevo por si el webhook no avisó.
  const connected = !!status?.ig_username;
  useEffect(() => {
    if (connected) sync(true);
  }, [connected, sync]);

  // Tiempo real: cada mensaje nuevo refresca la lista y el chat abierto.
  useEffect(() => {
    const ch = supabase
      .channel('ig-dms')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ig_messages' }, (p) => {
        loadContacts();
        onUnreadChange();
        const m = p.new as Message;
        if (m.igsid === selectedRef.current) loadMessages(m.igsid);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [loadContacts, loadMessages, onUnreadChange]);

  useEffect(() => {
    if (!selected) return;
    loadMessages(selected);
    const c = contacts.find((x) => x.igsid === selected);
    if (c && c.unread > 0) {
      supabase.from('ig_contacts').update({ unread: 0 }).eq('igsid', selected).then(() => {
        loadContacts();
        onUnreadChange();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [messages]);

  const contact = useMemo(() => contacts.find((c) => c.igsid === selected) ?? null, [contacts, selected]);
  const canReply = !!contact?.last_inbound_at && Date.now() - Date.parse(contact.last_inbound_at) < DAY;
  const isMsgr = contact?.channel === 'messenger';
  const shown = useMemo(() => (filter === 'todos' ? contacts : contacts.filter((c) => c.channel === filter)), [contacts, filter]);
  const msgrCount = useMemo(() => contacts.filter((c) => c.channel === 'messenger').length, [contacts]);
  const handle = (c: Contact) => (c.username ? `@${c.username}` : c.name ?? `Usuario ${c.igsid.slice(-4)}`);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.rpc('ig_config_set', { p_token: token || null, p_secret: secret || null });
      if (error) throw new Error(error.message);
      const r = await callApi({ action: 'connect' });
      if (r?.webhook && r.webhook !== 'ok') setError(`Conectado, pero el aviso automático falló: ${r.webhook}`);
      setToken('');
      setSecret('');
      setSetup(false);
      await loadStatus();
      await loadContacts();
      onUnreadChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const savePage = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.rpc('ig_page_set', { p_token: pageToken || null, p_page_id: pageId || null });
      if (error) throw new Error(error.message);
      const r = await callApi({ action: 'connect_page' });
      if (r?.webhook && r.webhook !== 'ok') setError(`Messenger conectado, pero el aviso automático falló: ${r.webhook}`);
      setPageToken('');
      setPageId('');
      setSetup(false);
      setFilter('messenger');
      await loadStatus();
      await loadContacts();
      onUnreadChange();
      if (r?.ofertas > 0) onOffersChange?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !text.trim()) return;
    setBusy(true);
    setError('');
    try {
      await callApi({ action: 'send', igsid: selected, text });
      setText('');
      await loadMessages(selected);
      await loadContacts();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!status) return <div className="text-gray-500">{error || 'Cargando…'}</div>;

  if (!connected || setup) {
    return (
      <div className="bg-white rounded-2xl shadow-sm p-6 max-w-2xl space-y-4">
        <h2 className="text-lg font-semibold">Conectar Instagram</h2>
        <p className="text-sm text-gray-600">
          Copia estos dos datos en tu app de Meta (Configurar webhooks) y luego pega abajo el token y la clave secreta de la app.
        </p>
        <div className="space-y-2 text-sm">
          <div>
            <div className="text-gray-500">URL de devolución de llamada</div>
            <code className="block bg-gray-100 rounded-lg p-2 break-all select-all">{WEBHOOK_URL}</code>
          </div>
          <div>
            <div className="text-gray-500">Token de verificación</div>
            <code className="block bg-gray-100 rounded-lg p-2 break-all select-all">{status.verify_token}</code>
          </div>
        </div>
        <form onSubmit={saveConfig} className="space-y-3">
          <input
            type="password" autoComplete="off" className={input}
            placeholder={status.has_token ? 'Token de acceso (ya guardado, pega uno nuevo para cambiarlo)' : 'Token de acceso de Instagram'}
            value={token} onChange={(e) => setToken(e.target.value)} required={!status.has_token}
          />
          <input
            type="password" autoComplete="off" className={input}
            placeholder={status.has_secret ? 'Clave secreta de la app (ya guardada)' : 'Clave secreta de la app'}
            value={secret} onChange={(e) => setSecret(e.target.value)} required={!status.has_secret}
          />
          <div className="flex gap-2">
            <button disabled={busy} className="bg-[#00D563] text-white font-medium px-4 py-2 rounded-xl disabled:opacity-50">
              {busy ? 'Conectando…' : 'Guardar y conectar'}
            </button>
            {connected && (
              <button type="button" onClick={() => setSetup(false)} className="px-4 py-2 rounded-xl border">Cancelar</button>
            )}
          </div>
        </form>
        {connected && (
          <form onSubmit={savePage} className="space-y-3 border-t pt-4">
            <h3 className="font-semibold">Messenger (página de Facebook)</h3>
            <p className="text-sm text-gray-600">
              {status.page_name
                ? <>Conectada: <b>{status.page_name}</b>. Pega un token nuevo solo si quieres cambiarlo.</>
                : 'En tu app de Meta: caso de uso de Messenger > Configuración de la API > Generar tokens de acceso. Pega aquí el token de la página y su ID.'}
            </p>
            <input
              type="password" autoComplete="off" className={input}
              placeholder={status.has_page_token ? 'Token de la página (ya guardado)' : 'Token de acceso de la página (EAA…)'}
              value={pageToken} onChange={(e) => setPageToken(e.target.value)} required={!status.has_page_token}
            />
            <input
              inputMode="numeric" autoComplete="off" className={input}
              placeholder="ID de la página (opcional)"
              value={pageId} onChange={(e) => setPageId(e.target.value.replace(/\D/g, ''))}
            />
            <button disabled={busy} className="bg-[#2F6BDB] text-white font-medium px-4 py-2 rounded-xl disabled:opacity-50">
              {busy ? 'Conectando…' : status.page_name ? 'Guardar y sincronizar' : 'Conectar Messenger'}
            </button>
          </form>
        )}
        {error && <div className="rounded-xl bg-red-50 text-red-700 p-3 text-sm">{error}</div>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
        <span>Conectado como <b className="text-gray-800">@{status.ig_username}</b></span>
        {status.page_name
          ? <span>· Messenger: <b className="text-gray-800">{status.page_name}</b></span>
          : <button onClick={() => setSetup(true)} className="text-[#2F6BDB] hover:underline">· Conectar Messenger</button>}
        {status.last_sync_at && <span title="Se sincroniza solo a las 9, 14 y 20 h">· sincronizado {when(status.last_sync_at)} (automático 3 veces al día: 9, 14 y 20 h)</span>}
        <span>· {status.last_webhook_at ? `último aviso en vivo ${when(status.last_webhook_at)}` : 'aún no llegan avisos en vivo'}</span>
        <button onClick={() => sync()} disabled={busy} className="inline-flex items-center gap-1 text-gray-700 hover:text-[#00D563] disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> Sincronizar
        </button>
        <button onClick={() => setSetup(true)} className="inline-flex items-center gap-1 text-gray-700 hover:text-[#00D563]">
          <Settings2 className="h-4 w-4" /> Conexión
        </button>
      </div>
      {error && <div className="rounded-xl bg-red-50 text-red-700 p-3 text-sm">{error}</div>}
      {notice && (
        <div className="rounded-xl bg-green-50 text-green-800 p-3 text-sm flex items-center justify-between gap-2">
          <span>{notice}</span>
          {onOpenOffers && <button onClick={onOpenOffers} className="underline">Ver ofertas</button>}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm grid md:grid-cols-[300px_1fr] h-[70vh] overflow-hidden">
        <ul className={`border-r overflow-y-auto ${selected ? 'hidden md:block' : ''}`}>
          {(status.page_name || msgrCount > 0) && (
            <li className="flex gap-1 p-2 border-b sticky top-0 bg-white z-10">
              {(['todos', 'instagram', 'messenger'] as Filter[]).map((f) => (
                <button
                  key={f} onClick={() => setFilter(f)}
                  className={`flex-1 rounded-lg px-2 py-1 text-xs capitalize ${filter === f ? 'bg-[#1f1f1d] text-white' : 'bg-gray-100 text-gray-600'}`}
                >
                  {f}
                </button>
              ))}
            </li>
          )}
          {shown.map((c) => (
            <li key={c.igsid}>
              <button
                onClick={() => setSelected(c.igsid)}
                className={`w-full text-left px-4 py-3 border-b hover:bg-gray-50 ${selected === c.igsid ? 'bg-green-50' : ''}`}
              >
                <div className="flex justify-between gap-2">
                  <span className={`truncate ${c.unread ? 'font-semibold' : ''}`}>
                    {c.channel === 'messenger' && <span className="mr-1 rounded bg-blue-50 px-1 text-[10px] font-medium text-[#2F6BDB]">Messenger</span>}
                    {handle(c)}
                  </span>
                  <span className="text-xs text-gray-400 whitespace-nowrap">{when(c.last_message_at)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-sm text-gray-500 truncate">{c.last_text}</span>
                  {c.unread > 0 && <span className="bg-[#00D563] text-white text-xs rounded-full px-2">{c.unread}</span>}
                </div>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="p-6 text-center text-gray-500 text-sm">Todavía no hay mensajes.</li>}
        </ul>

        <div className={`flex flex-col min-h-0 ${selected ? '' : 'hidden md:flex'}`}>
          {contact ? (
            <>
              <div className="flex items-center justify-between gap-2 px-4 py-3 border-b">
                <div className="flex items-center gap-2 min-w-0">
                  <button onClick={() => setSelected(null)} className="md:hidden text-gray-500">←</button>
                  <span className="font-semibold truncate">{handle(contact)}</span>
                  {isMsgr && <span className="rounded bg-blue-50 px-1.5 text-xs text-[#2F6BDB]">Messenger</span>}
                  {!isMsgr && contact.username && (
                    <a href={`https://ig.me/m/${contact.username}`} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-[#00D563]" title="Abrir en Instagram">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
                <button
                  onClick={() => onNewOffer({
                    ig_user: isMsgr ? '' : contact.username ?? '',
                    details: messages.filter((m) => m.direction === 'in' && m.text).slice(-3).map((m) => m.text).join(' / ').slice(0, 300),
                  })}
                  className="inline-flex items-center gap-1 text-sm bg-[#1f1f1d] text-white px-3 py-1.5 rounded-xl"
                >
                  <PlusCircle className="h-4 w-4" /> Crear oferta
                </button>
              </div>
              {chatOffers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b bg-green-50/60 text-xs">
                  <Tag className="h-3.5 w-3.5 text-[#00A84E]" />
                  {chatOffers.map((o) => (
                    <button key={o.id} onClick={onOpenOffers} className="rounded-full bg-white border border-green-200 px-2.5 py-1 hover:border-[#00D563]" title="Ver en Ofertas">
                      <b>{o.model}</b>
                      {o.storage_gb ? ` · ${gb(o.storage_gb)}` : ''}
                      {o.battery != null ? ` · ${o.battery}%` : ''}
                      {o.asking_price != null ? ` · pide $${o.asking_price.toLocaleString('es-CL')}` : ''}
                      <span className="text-gray-400"> · {o.status}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-gray-50">
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.direction === 'out' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${m.direction === 'out' ? 'bg-[#00D563] text-white' : 'bg-white border'}`}>
                      <div className="whitespace-pre-wrap break-words">{m.text ?? (m.attachments ? `📎 Adjunto (ver en ${isMsgr ? 'Messenger' : 'Instagram'})` : '')}</div>
                      <div className={`text-[10px] mt-1 ${m.direction === 'out' ? 'text-green-100' : 'text-gray-400'}`}>
                        {new Date(m.sent_at).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={bottom} />
              </div>
              {canReply ? (
                <form onSubmit={send} className="flex gap-2 p-3 border-t">
                  <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe una respuesta…" className={input} maxLength={900} />
                  <button disabled={busy || !text.trim()} className="bg-[#00D563] text-white rounded-xl px-4 disabled:opacity-50" title="Enviar">
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              ) : (
                <div className="p-3 border-t text-sm text-gray-500">
                  Pasaron más de 24 horas desde su último mensaje, así que {isMsgr ? 'Messenger' : 'Instagram'} solo deja responder desde la app.{' '}
                  {!isMsgr && contact.username && (
                    <a href={`https://ig.me/m/${contact.username}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Abrir chat</a>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">Elige una conversación</div>
          )}
        </div>
      </div>
    </div>
  );
}
