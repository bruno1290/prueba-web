import { ShieldCheck, Zap, Banknote } from 'lucide-react';

const steps = [
  { n: '01', title: 'Cuéntanos qué tienes', text: 'Modelo, capacidad, % de batería y si tiene algún detalle. Usa el cotizador y te llega el mensaje listo.' },
  { n: '02', title: 'Te damos una oferta', text: 'Cotizamos según el precio real del mercado y te respondemos el mismo día, sin vueltas.' },
  { n: '03', title: 'Revisamos y te pagamos', text: 'Nos juntamos, revisamos el equipo contigo y te transferimos en el momento.' },
];

const perks = [
  { icon: ShieldCheck, title: 'Venta segura', text: 'Sin desconocidos ni estafas de Marketplace.' },
  { icon: Zap, title: 'Rápido', text: 'Oferta el mismo día que nos escribes.' },
  { icon: Banknote, title: 'Pago inmediato', text: 'Transferencia en el acto al cerrar el trato.' },
];

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="bg-white py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <p className="text-sm font-bold uppercase tracking-widest text-brand-dark">Cómo funciona</p>
        <h2 className="mt-2 max-w-2xl text-4xl font-black tracking-tight text-ink md:text-5xl">Vende tu equipo en 3 pasos.</h2>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="rounded-3xl border border-gray-200 p-8 transition-shadow hover:shadow-xl">
              <span className="text-5xl font-black text-brand">{s.n}</span>
              <h3 className="mt-4 text-xl font-bold text-ink">{s.title}</h3>
              <p className="mt-2 text-gray-600">{s.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 rounded-3xl bg-gray-50 p-8 sm:grid-cols-3">
          {perks.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-brand">
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-bold text-ink">{title}</h3>
                <p className="text-sm text-gray-600">{text}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-gray-500">
          Compramos iPhone 11 en adelante, MacBook con chip M e iPad. Equipos sin bloqueo de iCloud.
        </p>
      </div>
    </section>
  );
}
