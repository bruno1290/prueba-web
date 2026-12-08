import { Instagram, MessageCircle, Phone } from 'lucide-react';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, PHONE_DISPLAY, WHATSAPP_NUMBER, whatsappLink } from '../lib/contact';

const channels = [
  { href: whatsappLink('Hola Dropped, quiero vender mi equipo'), icon: MessageCircle, title: 'WhatsApp', text: 'Te respondemos hoy', external: true },
  { href: INSTAGRAM_URL, icon: Instagram, title: 'Instagram', text: INSTAGRAM_HANDLE, external: true },
  { href: `tel:+${WHATSAPP_NUMBER}`, icon: Phone, title: 'Teléfono', text: PHONE_DISPLAY, external: false },
];

export default function Contact() {
  return (
    <section id="contacto" className="bg-white py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-[2.5rem] bg-brand-soft px-6 py-14 sm:px-12 md:py-20">
          <div className="text-center">
            <h2 className="text-4xl font-black tracking-tight text-ink md:text-5xl">¿Listo para vender tu equipo?</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-ink-500">Escríbenos por donde te acomode y recibe tu oferta hoy mismo.</p>
          </div>
          <div className="mx-auto mt-10 grid max-w-4xl gap-4 md:grid-cols-3">
            {channels.map(({ href, icon: Icon, title, text, external }) => (
              <a
                key={title}
                href={href}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm transition-shadow hover:shadow-lg"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-ink">
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-bold text-ink">{title}</p>
                  <p className="text-sm text-ink-500">{text}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
