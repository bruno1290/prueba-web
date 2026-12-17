import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Rule {
  id: string;
  model: string;
  storage_gb: number | null;
  battery_min: number | null;
  battery_max: number | null;
  box: 'con' | 'sin' | 'cualquiera';
  price: number | null;
  auto: boolean;
  active: boolean;
  note: string | null;
}

interface Config {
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

interface Log {
  id: number;
  at: string;
  kind: string;
  text: string | null;
  error: string | null;
  igsid: string | null;
}

const input = 'rounded-lg border px-2 py-1 w-full';
const KIND: Record<string, string> = {
  precio: 'Precio automático', pasamos: 'Pasamos', falta: 'Pidió datos', caja: 'Preguntó caja', sugerencia: 'Sugerencia enviada', error: 'Error',
};
const numOrNull = (v: string) => (v.trim() === '' ? null : Number(v.replace(/\./g, '')));
const modelOrder = (m: string) => {
  const n = Number(m.match(/\d+/)?.[0] ?? 99);
  return n * 10 + (/pro max/i.test(m) ? 3 : /pro/i.test(m) ? 2 : /mini|e$/i.test(m) ? 0 : 1);
};

interface Props {
  onOpenChat?: (igsid: string) => void;
}

export default function AutoTab({ onOpenChat }: Props) {
  const [rules, setRules] = useState<Rule[]>([]);
  const [conf, setConf] = useState<Config | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const load = useCallback(async () => {
    const [r, c, l] = await Promise.all([
      supabase.from('price_rules').select('*'),
      supabase.from('auto_reply_config').select('*').eq('id', 1).maybeSingle(),
      supabase.from('auto_reply_log').select('id,at,kind,text,error,igsid').order('at', { ascending: false }).limit(40),
    ]);
    const err = r.error || c.error || l.error;
    if (err) setError(err.message.includes('does not exist') ? 'Falta aplicar la migración de respuestas automáticas en Supabase.' : err.message);
    setRules(((r.data ?? []) as Rule[]).sort((a, b) => modelOrder(a.model) - modelOrder(b.model) || a.model.localeCompare(b.model) || (a.storage_gb ?? 0) - (b.storage_gb ?? 0) || (a.battery_min ?? 0) - (b.battery_min ?? 0)));
    setConf(c.data as Config | null);
    setLogs((l.data ?? []) as Log[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const flash = (m: string) => { setSaved(m); setTimeout(() => setSaved(''), 2000); };

  const saveConf = async (patch: Partial<Config>) => {
    if (!conf) return;
    const next = { ...conf, ...patch };
    if (patch.enabled && !conf.enabled) next.enabled_at = new Date().toISOString();
    setConf(next);
    const { error } = await supabase.from('auto_reply_config').update({ ...patch, enabled_at: next.enabled_at, updated_at: new Date().toISOString() }).eq('id', 1);
    if (error) setError(error.message);
    else flash('Guardado');
  };

  const updateRule = async (id: string, patch: Partial<Rule>) => {
    setRules((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { error } = await supabase.from('price_rules').update(patch).eq('id', id);
    if (error) setError(error.message);
    else flash('Guardado');
  };

  const addRule = async () => {
    const { data, error } = await supabase.from('price_rules')
      .insert({ model: 'iPhone ', box: 'cualquiera', price: null, auto: false }).select('*').single();
    if (error) return setError(error.message);
    setRules((rs) => [data as Rule, ...rs]);
  };

  const removeRule = async (id: string) => {
    if (!window.confirm('¿Borrar esta regla?')) return;
    const { error } = await supabase.from('price_rules').delete().eq('id', id);
    if (error) return setError(error.message);
    setRules((rs) => rs.filter((r) => r.id !== id));
  };

  if (!conf) return <div className="text-gray-500">{error || 'Cargando…'}</div>;

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl bg-red-50 text-red-700 p-3">{error}</div>}
      {saved && <div className="fixed bottom-4 right-4 rounded-xl bg-gray-900 text-white px-4 py-2 text-sm shadow-lg">{saved}</div>}

      <section className="bg-white rounded-2xl border p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-gray-900">Responder solo los casos seguros</div>
            <p className="text-sm text-gray-500 mt-1">
              Con esto encendido, el panel revisa tus DMs cada 5 minutos (apagado, solo 3 veces al día). Si una oferta calza con una regla marcada "Auto", manda el precio (o "pasamos") con tus palabras.
              Si falta la capacidad, la batería o si tiene caja, lo pregunta una vez. Nunca responde si ya escribiste tú en ese chat,
              si el cliente menciona detalles (trizaduras, piezas cambiadas, bloqueo) o si pide un precio.
            </p>
          </div>
          <button
            onClick={() => saveConf({ enabled: !conf.enabled })}
            className={`shrink-0 relative h-8 w-14 rounded-full transition-colors ${conf.enabled ? 'bg-[#00D563]' : 'bg-gray-300'}`}
            title={conf.enabled ? 'Apagar' : 'Encender'}
          >
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${conf.enabled ? 'left-7' : 'left-1'}`} />
          </button>
        </div>
        <div className="text-sm">
          {conf.enabled
            ? <span className="text-[#00A84E]">Encendido desde {conf.enabled_at ? new Date(conf.enabled_at).toLocaleString('es-CL') : '—'}. Solo responde ofertas que llegaron después de esa hora.</span>
            : <span className="text-gray-500">Apagado. Igual verás el precio sugerido en Ofertas, con un botón para enviarlo.</span>}
        </div>
        <div className="grid md:grid-cols-3 gap-3 text-sm">
          <label className="space-y-1">
            <span className="text-gray-500">Dirección para recibir ({'{direccion}'})</span>
            <input className={input} defaultValue={conf.address ?? ''} onBlur={(e) => e.target.value !== (conf.address ?? '') && saveConf({ address: e.target.value || null })} />
          </label>
          <label className="space-y-1">
            <span className="text-gray-500">Esperar a que termine de escribir (segundos)</span>
            <input type="number" className={input} defaultValue={conf.quiet_seconds} onBlur={(e) => saveConf({ quiet_seconds: Number(e.target.value) || 90 })} />
          </label>
          <label className="space-y-1">
            <span className="text-gray-500">No responder ofertas con más de (horas)</span>
            <input type="number" className={input} defaultValue={conf.max_age_hours} onBlur={(e) => saveConf({ max_age_hours: Math.min(23, Number(e.target.value) || 20) })} />
          </label>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-gray-600 font-medium">Textos de los mensajes</summary>
          <p className="text-gray-500 mt-2">Usa {'{nombre}'}, {'{precio}'}, {'{direccion}'} y {'{falta}'}. Una línea en blanco separa burbujas.</p>
          <div className="grid md:grid-cols-2 gap-3 mt-3">
            {([['tpl_price', 'Precio'], ['tpl_pass', 'No compramos'], ['tpl_missing', 'Falta un dato'], ['tpl_box', '¿Tiene caja?']] as const).map(([k, label]) => (
              <label key={k} className="space-y-1">
                <span className="text-gray-500">{label}</span>
                <textarea rows={4} className={input} defaultValue={conf[k]} onBlur={(e) => e.target.value !== conf[k] && saveConf({ [k]: e.target.value } as Partial<Config>)} />
              </label>
            ))}
          </div>
        </details>
      </section>

      <section className="bg-white rounded-2xl border overflow-x-auto">
        <div className="flex items-center justify-between p-4">
          <div>
            <div className="font-semibold text-gray-900">Tabla de precios</div>
            <p className="text-sm text-gray-500">Vacío = cualquiera. Sin precio = no compramos ("pasamos"). Sin "Auto" queda solo como sugerencia en Ofertas.</p>
          </div>
          <button onClick={addRule} className="inline-flex items-center gap-2 bg-[#00D563] text-white font-medium px-3 py-2 rounded-xl text-sm">
            <Plus className="h-4 w-4" /> Regla
          </button>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-gray-600 text-left">
            <tr>
              <th className="p-2 pl-4">Modelo</th>
              <th className="p-2 w-24">GB</th>
              <th className="p-2 w-20">Bat. mín</th>
              <th className="p-2 w-20">Bat. máx</th>
              <th className="p-2 w-32">Caja</th>
              <th className="p-2 w-32">Precio</th>
              <th className="p-2 text-center">Auto</th>
              <th className="p-2 text-center">Activa</th>
              <th className="p-2">Nota</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id} className={`border-t ${r.active ? '' : 'opacity-50'}`}>
                <td className="p-2 pl-4"><input className={input} defaultValue={r.model} onBlur={(e) => e.target.value !== r.model && updateRule(r.id, { model: e.target.value.trim() })} /></td>
                <td className="p-2">
                  <select className={input} value={r.storage_gb ?? ''} onChange={(e) => updateRule(r.id, { storage_gb: numOrNull(e.target.value) })}>
                    <option value="">Cualq.</option>
                    {[64, 128, 256, 512, 1024].map((g) => <option key={g} value={g}>{g === 1024 ? '1 TB' : g}</option>)}
                  </select>
                </td>
                <td className="p-2"><input type="number" className={input} defaultValue={r.battery_min ?? ''} onBlur={(e) => updateRule(r.id, { battery_min: numOrNull(e.target.value) })} /></td>
                <td className="p-2"><input type="number" className={input} defaultValue={r.battery_max ?? ''} onBlur={(e) => updateRule(r.id, { battery_max: numOrNull(e.target.value) })} /></td>
                <td className="p-2">
                  <select className={input} value={r.box} onChange={(e) => updateRule(r.id, { box: e.target.value as Rule['box'] })}>
                    <option value="cualquiera">Cualquiera</option>
                    <option value="con">Con caja</option>
                    <option value="sin">Sin caja</option>
                  </select>
                </td>
                <td className="p-2">
                  <input
                    className={input}
                    placeholder="Pasamos"
                    defaultValue={r.price != null ? Number(r.price).toLocaleString('es-CL') : ''}
                    onBlur={(e) => { const v = numOrNull(e.target.value); if (v !== r.price) updateRule(r.id, { price: v }); }}
                  />
                </td>
                <td className="p-2 text-center"><input type="checkbox" checked={r.auto} onChange={(e) => updateRule(r.id, { auto: e.target.checked })} /></td>
                <td className="p-2 text-center"><input type="checkbox" checked={r.active} onChange={(e) => updateRule(r.id, { active: e.target.checked })} /></td>
                <td className="p-2"><input className={input} defaultValue={r.note ?? ''} onBlur={(e) => e.target.value !== (r.note ?? '') && updateRule(r.id, { note: e.target.value || null })} /></td>
                <td className="p-2 pr-4">
                  <button onClick={() => removeRule(r.id)} className="text-gray-400 hover:text-red-600" title="Borrar"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="bg-white rounded-2xl border p-4">
        <div className="font-semibold text-gray-900 mb-3">Últimos mensajes automáticos</div>
        {logs.length === 0 && <div className="text-sm text-gray-500">Todavía no se ha mandado ninguno.</div>}
        <ul className="divide-y text-sm">
          {logs.map((l) => (
            <li key={l.id} className="py-2 flex gap-3">
              <span className="text-gray-400 whitespace-nowrap w-28">{new Date(l.at).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              <span className={`whitespace-nowrap w-36 ${l.kind === 'error' ? 'text-red-600' : 'text-gray-700'}`}>{KIND[l.kind] ?? l.kind}</span>
              <span className="flex-1 text-gray-600">{l.error ? `${l.error} · ` : ''}{l.text}</span>
              {l.igsid && onOpenChat && <button onClick={() => onOpenChat(l.igsid!)} className="text-[#00A84E] hover:underline whitespace-nowrap">Ver chat</button>}
            </li>
          ))}
        </ul>
      </section>
      <p className="text-xs text-gray-400">Las reglas iniciales salen de lo que ofreciste por DM del 8 al 16 de diciembre.</p>
    </div>
  );
}
