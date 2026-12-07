import { Instagram, Phone, MessageCircle } from 'lucide-react';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, PHONE_DISPLAY, WHATSAPP_NUMBER, whatsappLink } from '../lib/contact';

export default function Contact() {
  return (
    <section id="contact" className="py-20 bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-4xl md:text-5xl font-bold text-gray-900 text-center mb-12">Contáctanos</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-gradient-to-br from-purple-600 via-pink-600 to-orange-500 rounded-2xl p-8 text-center hover:shadow-2xl transition-all transform hover:scale-105"
          >
            <Instagram className="h-12 w-12 text-white mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">Instagram</h3>
            <p className="text-white opacity-90">{INSTAGRAM_HANDLE}</p>
          </a>
          <a
            href={whatsappLink('Hola Dropped, quiero vender mi equipo')}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-green-600 rounded-2xl p-8 text-center hover:shadow-2xl transition-all transform hover:scale-105"
          >
            <MessageCircle className="h-12 w-12 text-white mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">WhatsApp</h3>
            <p className="text-white opacity-90">Envíanos un mensaje</p>
          </a>
          <a
            href={`tel:+${WHATSAPP_NUMBER}`}
            className="bg-[#00D563] rounded-2xl p-8 text-center hover:shadow-2xl transition-all transform hover:scale-105"
          >
            <Phone className="h-12 w-12 text-white mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">Teléfono</h3>
            <p className="text-white opacity-90">{PHONE_DISPLAY}</p>
          </a>
        </div>
      </div>
    </section>
  );
}
