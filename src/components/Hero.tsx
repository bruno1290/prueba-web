import { ArrowRight, BadgeCheck, Instagram, MessageCircle } from 'lucide-react';
import { INSTAGRAM_URL, whatsappLink } from '../lib/contact';
import { STATS } from '../data/stats';

const stats = [
  { value: `+${STATS.devices}`, label: 'equipos Apple comprados y vendidos' },
  { value: `+${STATS.clients}`, label: 'clientes' },
  { value: `${STATS.years} años`, label: `de experiencia, desde ${STATS.since}` },
  { value: STATS.sameDay, label: 'respuesta a tu cotización' },
];

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-ink text-white">
      <div className="pointer-events-none absolute -top-40 -right-40 h-[36rem] w-[36rem] rounded-full bg-brand/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -left-32 h-96 w-96 rounded-full bg-brand/10 blur-3xl" />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-16 md:pt-36 md:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/40 bg-brand/10 px-4 py-1.5 text-sm font-semibold text-brand">
              <BadgeCheck className="h-4 w-4" /> Compra de equipos Apple en Santiago
            </span>
            <h1 className="mt-6 text-5xl font-black leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
              Compramos tu <span className="text-brand">iPhone</span> y tu <span className="text-brand">MacBook</span>.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/70 sm:text-xl">
              No te arriesgues en Marketplace. Cuéntanos qué equipo tienes, te damos una oferta el mismo día y te pagamos
              por transferencia en el momento.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#cotiza"
                className="group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-brand px-7 py-4 text-lg font-bold text-ink hover:bg-white transition-colors"
              >
                Cotiza tu equipo <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </a>
              <a
                href={whatsappLink('Hola Dropped, quiero vender mi equipo')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/20 px-6 py-4 text-lg font-semibold hover:bg-white/10 transition-colors"
              >
                <MessageCircle className="h-5 w-5" /> WhatsApp
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/20 px-6 py-4 text-lg font-semibold hover:bg-white/10 transition-colors"
              >
                <Instagram className="h-5 w-5" /> Instagram
              </a>
            </div>

            <dl className="mt-8 grid grid-cols-2 gap-3 lg:hidden">
              {stats.map((s) => (
                <div key={s.label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4">
                  <dt className="text-2xl font-black text-brand">{s.value}</dt>
                  <dd className="text-xs text-white/60">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto h-[26rem] w-full max-w-md sm:h-[30rem]">
            <img
              src="/fotos/iphone-14-pro-morado.webp"
              alt="iPhone 14 Pro comprado por Dropped"
              className="absolute left-0 top-6 h-72 w-52 -rotate-6 rounded-3xl object-cover shadow-2xl ring-1 ring-white/10 sm:h-80 sm:w-60"
            />
            <img
              src="/fotos/macbook-air.webp"
              alt="MacBook Air comprado por Dropped"
              className="absolute right-0 top-0 h-64 w-48 rotate-6 rounded-3xl object-cover shadow-2xl ring-1 ring-white/10 sm:h-72 sm:w-56"
            />
            <img
              src="/fotos/iphone-13-azul.webp"
              alt="iPhone 13 comprado por Dropped"
              className="absolute bottom-0 left-1/2 h-60 w-44 -translate-x-1/2 rounded-3xl object-cover shadow-2xl ring-4 ring-ink sm:h-64 sm:w-48"
            />
          </div>
        </div>

        <dl className="mt-16 hidden gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 lg:grid lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-ink px-6 py-6 text-center sm:py-8">
              <dt className="text-3xl font-black text-brand sm:text-4xl">{s.value}</dt>
              <dd className="mt-1 text-sm text-white/60">{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
