import { ChevronDown } from 'lucide-react';

const faqs = [
  { q: '¿Qué equipos compran?', a: 'iPhone desde el 11 en adelante, MacBook con chip M (desde 2020) e iPad. Deben estar sin bloqueo de iCloud.' },
  { q: '¿Cómo calculan la oferta?', a: 'Según el precio real de mercado del modelo, la capacidad, la salud de la batería y el estado del equipo (rayas, golpes, piezas cambiadas, si tiene caja).' },
  { q: '¿Cómo y cuándo me pagan?', a: 'Por transferencia, en el momento en que revisamos el equipo juntos y cerramos el trato.' },
  { q: '¿Dónde nos juntamos?', a: 'En Santiago. Coordinamos un punto cómodo y seguro para los dos cuando aceptes la oferta.' },
  { q: '¿Qué hago antes de vender?', a: 'Respalda tu información, cierra sesión de iCloud y desactiva "Buscar mi iPhone". Si tienes la caja y el cargador, tráelos.' },
];

export default function Faq() {
  return (
    <section id="preguntas" className="bg-white py-20 md:py-28">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-center text-sm font-bold uppercase tracking-widest text-brand-dark">Preguntas frecuentes</p>
        <h2 className="mt-2 text-center text-4xl font-black tracking-tight text-ink md:text-5xl">Lo que más nos preguntan.</h2>
        <div className="mt-10 divide-y divide-gray-200 rounded-3xl border border-gray-200">
          {faqs.map((f) => (
            <details key={f.q} className="group p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-ink">
                {f.q}
                <ChevronDown className="h-5 w-5 shrink-0 text-gray-400 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-gray-600">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
