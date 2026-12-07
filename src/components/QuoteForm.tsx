import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { whatsappLink } from '../lib/contact';

const inputClass =
  'w-full rounded-xl border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#00D563]';

export default function QuoteForm() {
  const [form, setForm] = useState({ equipo: 'iPhone', modelo: '', capacidad: '', bateria: '', detalles: '', comuna: '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = [
      'Hola Dropped, quiero vender mi equipo:',
      `• Equipo: ${form.equipo} ${form.modelo}`.trim(),
      form.capacidad && `• Capacidad: ${form.capacidad}`,
      form.bateria && `• Batería: ${form.bateria}%`,
      form.comuna && `• Comuna: ${form.comuna}`,
      form.detalles && `• Detalles: ${form.detalles}`,
    ].filter(Boolean);
    window.open(whatsappLink(lines.join('\n')), '_blank', 'noopener');
  };

  return (
    <section id="cotiza" className="py-20 bg-white">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-4xl md:text-5xl font-bold text-gray-900 text-center mb-4">Cotiza tu equipo</h2>
        <p className="text-center text-gray-600 mb-10">Completa los datos y te llega el mensaje listo a WhatsApp.</p>

        <form onSubmit={submit} className="bg-gray-50 rounded-2xl p-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select value={form.equipo} onChange={set('equipo')} className={inputClass}>
              <option>iPhone</option>
              <option>MacBook</option>
              <option>iPad</option>
            </select>
            <input required placeholder="Modelo (ej: 14 Pro)" value={form.modelo} onChange={set('modelo')} className={inputClass} />
            <input placeholder="Capacidad (ej: 128 GB)" value={form.capacidad} onChange={set('capacidad')} className={inputClass} />
            <input type="number" min={0} max={100} placeholder="Batería %" value={form.bateria} onChange={set('bateria')} className={inputClass} />
          </div>
          <input placeholder="Comuna" value={form.comuna} onChange={set('comuna')} className={inputClass} />
          <textarea rows={3} placeholder="Detalles (golpes, pantalla cambiada, etc.)" value={form.detalles} onChange={set('detalles')} className={inputClass} />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 bg-[#00D563] text-white font-semibold text-lg px-8 py-4 rounded-full hover:shadow-xl transition-shadow"
          >
            <MessageCircle className="h-5 w-5" /> Enviar por WhatsApp
          </button>
        </form>
      </div>
    </section>
  );
}
