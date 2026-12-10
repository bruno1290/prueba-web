import { useState } from 'react';
import { CheckCircle2, Instagram } from 'lucide-react';
import { instagramDmWithRef } from '../lib/contact';
import { clp, fetchMaxPrice, quoteCode, saveWebQuote, toGb, type MaxPrice } from '../lib/quotes';
import { DEVICES, REPLACED_PARTS } from '../data/devices';

type Kind = keyof typeof DEVICES;
const OTHER = 'Otro';
const inputClass =
  'w-full rounded-xl border border-gray-300 bg-white px-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand';
const label = 'block text-sm font-medium text-gray-700 mb-1';

export default function QuoteForm() {
  const [kind, setKind] = useState<Kind>('iPhone');
  const [model, setModel] = useState('');
  const [otherModel, setOtherModel] = useState('');
  const [capacity, setCapacity] = useState('');
  const [battery, setBattery] = useState('');
  const [details, setDetails] = useState('');
  const [replaced, setReplaced] = useState<'' | 'No' | 'Sí'>('');
  const [parts, setParts] = useState<string[]>([]);
  const [otherPart, setOtherPart] = useState('');
  const [igUser, setIgUser] = useState('');
  const [sent, setSent] = useState<'' | 'copied' | 'manual'>('');
  const [message, setMessage] = useState('');
  const [dmLink, setDmLink] = useState('');
  const [code, setCode] = useState('');
  const [price, setPrice] = useState<MaxPrice | null>(null);
  const [loading, setLoading] = useState(false);

  const models = Object.keys(DEVICES[kind]);
  const capacities = model && model !== OTHER ? DEVICES[kind][model] : ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB', '2 TB'];

  const togglePart = (p: string) => setParts((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const modelo = model === OTHER ? otherModel : model;
    const cambiadas = [...parts, otherPart.trim()].filter(Boolean).join(', ');
    const ref = quoteCode();
    const link = instagramDmWithRef(ref);
    setLoading(true);
    const p = await fetchMaxPrice(modelo, toGb(capacity), battery ? Number(battery) : null);
    setLoading(false);
    setPrice(p);
    const lines = [
      `Hola Dropped, quiero vender mi equipo (cotización ${ref}):`,
      `Modelo: ${modelo}`,
      `Capacidad: ${capacity}`,
      kind !== 'MacBook' || battery ? `% Salud batería: ${battery}%` : '',
      `Detalles: ${details.trim() || 'Sin detalles'}`,
      `Piezas cambiadas: ${replaced === 'Sí' ? `Sí (${cambiadas || 'no especificó'})` : 'No'}`,
      p.max ? `La web me cotizó hasta ${clp(p.max)}` : '',
    ].filter(Boolean);
    const text = lines.join('\n');
    saveWebQuote({
      model: modelo,
      storageGb: toGb(capacity),
      battery: battery ? Number(battery) : null,
      details: details.trim() || null,
      igUser: igUser.trim().replace(/^@/, '') || null,
      notes: `${kind} · Piezas cambiadas: ${replaced === 'Sí' ? cambiadas || 'sí, no especificó' : 'No'}${p.max ? ` · Web cotizó hasta ${clp(p.max)}` : ''}`,
      ref,
    });
    setMessage(text);
    setCode(ref);
    setDmLink(link);
    // Instagram no permite precargar el mensaje: lo copiamos y abrimos el chat para que el cliente lo pegue.
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => setSent('manual'));
        copied = true;
      }
    } catch {
      copied = false;
    }
    setSent(copied ? 'copied' : 'manual');
    setTimeout(() => document.getElementById('q-resultado')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };

  return (
    <section id="cotiza" className="bg-white py-20 md:py-28">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="mb-4 text-center text-4xl font-black tracking-tight text-ink md:text-5xl">Cotiza tu equipo</h2>
        <p className="text-center text-gray-600 mb-10">Completa los datos y te mostramos cuánto podemos pagar. Para cerrar, nos escribes por Instagram.</p>

        <form onSubmit={submit} className="space-y-5 rounded-3xl border border-gray-200 bg-gray-50 p-6 shadow-sm sm:p-8">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(DEVICES) as Kind[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => { setKind(k); setModel(''); setCapacity(''); }}
                className={`py-3 rounded-xl font-semibold border ${kind === k ? 'bg-brand text-ink border-brand' : 'bg-white text-gray-700 border-gray-300'}`}
              >
                {k}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label} htmlFor="q-modelo">Modelo</label>
              <select id="q-modelo" required value={model} onChange={(e) => { setModel(e.target.value); setCapacity(''); }} className={inputClass}>
                <option value="" disabled>Elige el modelo</option>
                {models.map((m) => <option key={m}>{m}</option>)}
                <option value={OTHER}>Otro modelo</option>
              </select>
              {model === OTHER && (
                <input required placeholder="Escribe el modelo" value={otherModel} onChange={(e) => setOtherModel(e.target.value)} className={`${inputClass} mt-2`} />
              )}
            </div>
            <div>
              <label className={label} htmlFor="q-capacidad">Capacidad</label>
              <select id="q-capacidad" required value={capacity} onChange={(e) => setCapacity(e.target.value)} className={inputClass}>
                <option value="" disabled>Elige la capacidad</option>
                {capacities.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className={label} htmlFor="q-bateria">% Salud batería</label>
            <input
              id="q-bateria" type="number" min={1} max={100} required={kind !== 'MacBook'}
              placeholder={kind === 'iPhone' ? 'Ajustes > Batería > Estado de la batería' : 'Ej: 90'}
              value={battery} onChange={(e) => setBattery(e.target.value)} className={inputClass}
            />
          </div>

          <div>
            <label className={label} htmlFor="q-ig">Tu usuario de Instagram</label>
            <input
              id="q-ig" required minLength={2} placeholder="@tuusuario" autoCapitalize="none" autoCorrect="off"
              pattern="@?[A-Za-z0-9._]{2,30}" title="Tu usuario de Instagram, sin espacios"
              value={igUser} onChange={(e) => setIgUser(e.target.value)} className={inputClass}
            />
            <p className="mt-1 text-xs text-gray-500">Para encontrar tu mensaje y responderte.</p>
          </div>

          <div>
            <label className={label} htmlFor="q-detalles">Detalles</label>
            <textarea
              id="q-detalles" rows={3} placeholder="Rayas, golpes, si tiene caja, cargador, etc."
              value={details} onChange={(e) => setDetails(e.target.value)} className={inputClass}
            />
          </div>

          <div>
            <span className={label}>¿Tiene piezas cambiadas?</span>
            <div className="grid grid-cols-2 gap-2">
              {(['No', 'Sí'] as const).map((v) => (
                <button
                  key={v} type="button" onClick={() => setReplaced(v)}
                  className={`py-3 rounded-xl font-medium border ${replaced === v ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 border-gray-300'}`}
                >
                  {v}
                </button>
              ))}
            </div>
            {replaced === 'Sí' && (
              <div className="mt-3 space-y-2">
                <p className="text-sm text-gray-600">¿Cuál?</p>
                <div className="flex flex-wrap gap-2">
                  {REPLACED_PARTS.map((p) => (
                    <button
                      key={p} type="button" onClick={() => togglePart(p)}
                      className={`px-3 py-2 rounded-full text-sm border ${parts.includes(p) ? 'bg-brand text-ink border-brand' : 'bg-white text-gray-700 border-gray-300'}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <input placeholder="Otra pieza (opcional)" value={otherPart} onChange={(e) => setOtherPart(e.target.value)} className={inputClass} />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!replaced}
            className="w-full inline-flex items-center justify-center gap-2 bg-brand text-ink font-semibold text-lg px-8 py-4 rounded-full hover:bg-ink hover:text-white transition-colors disabled:opacity-50 disabled:hover:bg-brand disabled:hover:text-ink"
          >
            {loading ? 'Cotizando…' : 'Cotizar'}
          </button>
          {!replaced && <p className="text-xs text-center text-gray-500">Indica si tiene piezas cambiadas para enviar.</p>}
          {sent && (
            <div id="q-resultado" className="rounded-2xl border-2 border-brand bg-brand-soft p-5 text-ink space-y-3">
              {price?.max ? (
                <div className="text-center">
                  <p className="text-sm text-gray-600">Te podemos pagar hasta</p>
                  <p className="text-4xl font-black tracking-tight">{clp(price.max)}</p>
                  <p className="mt-1 text-xs text-gray-500">Precio final según revisión del equipo en persona.</p>
                </div>
              ) : (
                <p className="flex items-center gap-2 text-lg font-bold">
                  <CheckCircle2 className="h-6 w-6 text-brand-dark" />
                  {price?.reason === 'bateria' ? 'Con esa batería lo vemos caso a caso' : 'Este equipo lo cotizamos por Instagram'}
                </p>
              )}
              <p className="text-sm">
                {price?.max ? 'Para cerrar la venta, ' : 'Escríbenos y te damos el precio al tiro: '}
                abre el chat de @dropped.cl,{' '}
                {sent === 'copied' ? 'pega el mensaje (ya está copiado)' : 'copia el texto de abajo'} y envíalo. Código <b>{code}</b>.
              </p>
              {sent === 'manual' && <pre className="whitespace-pre-wrap rounded-xl bg-white p-3 font-sans text-sm text-ink-700">{message}</pre>}
              <a
                href={dmLink} target="_blank" rel="noopener noreferrer"
                onClick={() => { navigator.clipboard?.writeText(message).catch(() => undefined); }}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-4 font-semibold text-white"
              >
                <Instagram className="h-5 w-5" /> Abrir chat de @dropped.cl
              </a>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(message).then(() => setSent('copied'), () => setSent('manual')); }}
                className="w-full text-sm font-semibold text-brand-dark underline"
              >
                Copiar el mensaje otra vez
              </button>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
