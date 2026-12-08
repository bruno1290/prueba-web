import { Instagram, MessageCircle, Phone } from 'lucide-react';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, PHONE_DISPLAY, WHATSAPP_NUMBER, whatsappLink } from '../lib/contact';

const channels = [
  { href: whatsappLink('Hola Dropped, quiero vender mi equipo'), icon: MessageCircle, title: 'WhatsApp', text: 'Escríbenos y te respondemos hoy', primary: true, external: true },
  { href: INSTAGRAM_URL, icon: Instagram, title: 'Instagram', text: INSTAGRAM_HANDLE, primary: false, external: true },
  { href: `tel:+${WHATSAPP_NUMBER}`, icon: Phone, title: 'Teléfono', text: PHONE_DISPLAY, primary: false, external: false },
];

export default function Contact() {
  return (
    <section id="contacto" className="bg-gray-50 py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-ink px-6 py-14 text-white sm:px-12 md:py-20">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand/25 blur-3xl" />
          <div className="relative text-center">
            <h2 className="text-4xl font-black tracking-tight md:text-5xl">¿Listo para vender tu equipo?</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">Escríbenos por donde te acomode y recibe tu oferta hoy mismo.</p>
          </div>
          <div className="relative mt-10 grid gap-4 md:grid-cols-3">
            {channels.map(({ href, icon: Icon, title, text, primary, external }) => (
              <a
                key={title}
                href={href}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className={`group flex items-center gap-4 rounded-2xl p-5 transition-colors ${
                  primary ? 'bg-brand text-ink hover:bg-white' : 'border border-white/15 bg-white/5 hover:bg-white/10'
                }`}
              >
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${primary ? 'bg-ink text-brand' : 'bg-white text-ink'}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-bold">{title}</p>
                  <p className={`text-sm ${primary ? 'text-ink/70' : 'text-white/60'}`}>{text}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
