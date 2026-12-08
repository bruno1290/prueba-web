import { ArrowRight, BadgeCheck, Instagram, MessageCircle } from 'lucide-react';
import { INSTAGRAM_URL, whatsappLink } from '../lib/contact';
import { STATS } from '../data/stats';

const stats = [
  { value: `+${STATS.devices}`, label: 'equipos Apple comprados y vendidos' },
  { value: `+${STATS.clients}`, label: 'clientes' },
  { value: `${STATS.years} años`, label: `de experiencia, desde ${STATS.since}` },
  { value: STATS.sameDay, label: 'respuesta a tu cotización' },
];

const secondary =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-gray-300 bg-white px-4 py-3.5 font-semibold text-ink hover:border-ink transition-colors';

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-white">
      <div className="pointer-events-none absolute right-0 top-0 h-[40rem] w-[40rem] translate-x-1/3 -translate-y-1/4 rounded-full bg-brand/10 blur-3xl" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-16 md:pt-32 md:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <h1 className="text-5xl font-black leading-[1.05] tracking-tight text-ink sm:text-6xl lg:text-7xl">
              Compramos tu <span className="text-brand">iPhone</span> y tu <span className="text-brand">MacBook</span>.
            </h1>
            <p className="mt-6 max-w-lg text-lg text-ink-500 sm:text-xl">
              Sin arriesgarte en Marketplace. Oferta el mismo día y pago por transferencia en el momento.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#cotiza"
                className="group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-brand px-5 py-3.5 font-bold text-ink hover:bg-brand-dark transition-colors"
              >
                Cotiza tu equipo <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </a>
              <a href={whatsappLink('Hola Dropped, quiero vender mi equipo')} target="_blank" rel="noopener noreferrer" className={secondary}>
                <MessageCircle className="h-5 w-5" /> WhatsApp
              </a>
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={secondary}>
                <Instagram className="h-5 w-5" /> Instagram
              </a>
            </div>

            <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 lg:hidden">
              {stats.map((s) => (
                <div key={s.label}>
                  <dt className="text-2xl font-black text-ink">{s.value}</dt>
                  <dd className="text-sm text-ink-500">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-xl pb-10 lg:pb-0">
            <img
              src="/fotos/macbook-air.webp"
              alt="MacBook Air comprado por Dropped"
              className="ml-auto aspect-[4/5] w-[78%] rounded-[2rem] object-cover shadow-2xl shadow-black/15"
            />
            <img
              src="/fotos/iphone-11.webp"
              alt="iPhone comprado por Dropped con la pantalla encendida"
              className="absolute bottom-0 left-0 aspect-[3/4] w-[46%] rounded-[1.75rem] object-cover shadow-2xl shadow-black/25 ring-8 ring-white"
            />
            <div className="absolute right-4 top-6 flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-semibold text-ink shadow-lg sm:right-[-0.5rem]">
              <BadgeCheck className="h-5 w-5 text-brand" /> Pago en el momento
            </div>
          </div>
        </div>

        <dl className="mt-16 hidden grid-cols-2 gap-y-8 rounded-3xl border border-gray-200 bg-white/70 py-8 text-center lg:grid lg:grid-cols-4 lg:divide-x lg:divide-gray-200">
          {stats.map((s) => (
            <div key={s.label} className="px-4">
              <dt className="text-3xl font-black text-ink sm:text-4xl">{s.value}</dt>
              <dd className="mt-1 text-sm text-ink-500">{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
