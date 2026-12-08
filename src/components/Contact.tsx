import { Instagram } from 'lucide-react';
import { INSTAGRAM_DM, INSTAGRAM_HANDLE } from '../lib/contact';

export default function Contact() {
  return (
    <section id="contacto" className="bg-white py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-[2.5rem] bg-brand-soft px-6 py-14 text-center sm:px-12 md:py-20">
          <h2 className="text-4xl font-black tracking-tight text-ink md:text-5xl">¿Listo para vender tu equipo?</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-ink-500">Escríbenos por Instagram y recibe tu oferta hoy mismo.</p>
          <a
            href={INSTAGRAM_DM}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-auto mt-10 inline-flex items-center gap-4 rounded-2xl bg-white p-5 pr-8 text-left shadow-sm transition-shadow hover:shadow-lg"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-ink">
              <Instagram className="h-6 w-6" />
            </div>
            <div>
              <p className="font-bold text-ink">Mándanos un DM</p>
              <p className="text-sm text-ink-500">{INSTAGRAM_HANDLE}</p>
            </div>
          </a>
        </div>
      </div>
    </section>
  );
}
