import { useState } from 'react';
import { CheckCircle2, Instagram } from 'lucide-react';
import { INSTAGRAM_DM } from '../lib/contact';
import { saveWebQuote, toGb } from '../lib/quotes';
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

  const models = Object.keys(DEVICES[kind]);
  const capacities = model && model !== OTHER ? DEVICES[kind][model] : ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB', '2 TB'];

  const togglePart = (p: string) => setParts((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const modelo = model === OTHER ? otherModel : model;
    const cambiadas = [...parts, otherPart.trim()].filter(Boolean).join(', ');
    const lines = [
      'Hola Dropped, quiero vender mi equipo:',
      `Modelo: ${modelo}`,
      `Capacidad: ${capacity}`,
      kind !== 'MacBook' || battery ? `% Salud batería: ${battery}%` : '',
      `Detalles: ${details.trim() || 'Sin detalles'}`,
      `Piezas cambiadas: ${replaced === 'Sí' ? `Sí (${cambiadas || 'no especificó'})` : 'No'}`,
    ].filter(Boolean);
    const text = lines.join('\n');
    saveWebQuote({
      model: modelo,
      storageGb: toGb(capacity),
      battery: battery ? Number(battery) : null,
      details: details.trim() || null,
      igUser: igUser.trim() || null,
      notes: `${kind} · Piezas cambiadas: ${replaced === 'Sí' ? cambiadas || 'sí, no especificó' : 'No'}`,
    });
    setMessage(text);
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
    window.open(INSTAGRAM_DM, '_blank', 'noopener');
  };

  return (
    <section id="cotiza" className="bg-white py-20 md:py-28">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="mb-4 text-center text-4xl font-black tracking-tight text-ink md:text-5xl">Cotiza tu equipo</h2>
        <p className="text-center text-gray-600 mb-10">Completa los datos, copiamos tu cotización y se abre nuestro Instagram para que la pegues en el chat.</p>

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
            <label className={label} htmlFor="q-ig">Tu usuario de Instagram <span className="font-normal text-gray-400">(opcional)</span></label>
            <input id="q-ig" placeholder="@tuusuario" value={igUser} onChange={(e) => setIgUser(e.target.value)} className={inputClass} />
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
            <Instagram className="h-5 w-5" /> Enviar por Instagram
          </button>
          {!replaced && <p className="text-xs text-center text-gray-500">Indica si tiene piezas cambiadas para enviar.</p>}
          {sent && (
            <div className="rounded-2xl border border-brand/40 bg-brand-soft p-4 text-sm text-ink">
              <p className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-5 w-5 text-brand-dark" />
                {sent === 'copied' ? 'Cotización copiada. Pégala en el chat de Instagram y envíala.' : 'Copia este texto y pégalo en el chat de Instagram:'}
              </p>
              {sent === 'manual' && <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-white p-3 font-sans text-ink-700">{message}</pre>}
              <a href={INSTAGRAM_DM} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-brand-dark underline">
                ¿No se abrió? Abrir chat de @dropped.cl
              </a>
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
