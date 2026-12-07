import { ShieldCheck, Zap, BadgeDollarSign, Instagram, MessageCircle } from 'lucide-react';
import { INSTAGRAM_URL, whatsappLink } from '../lib/contact';
import { STATS } from '../data/stats';

const features = [
  { icon: ShieldCheck, title: 'Venta segura', text: 'Sin desconocidos de Marketplace. Revisamos el equipo y pagamos al momento.' },
  { icon: Zap, title: 'Cotización rápida', text: 'Mándanos modelo, capacidad y batería y te respondemos el mismo día.' },
  { icon: BadgeDollarSign, title: 'Pago inmediato', text: 'Transferencia en el acto cuando cerramos el trato.' },
];

export default function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center bg-white pt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-10">
          <h1 className="text-5xl md:text-7xl font-bold text-[#00D563]">Compramos tu iPhone</h1>
          <p className="text-3xl md:text-4xl font-semibold text-gray-900 mt-4">y tu MacBook</p>
        </div>

        <p className="text-xl md:text-2xl text-gray-600 mb-10 max-w-3xl mx-auto text-center">
          Véndelo sin riesgos y sin perder tiempo en Marketplace.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <a
            href={whatsappLink('Hola Dropped, quiero vender mi equipo')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 bg-[#00D563] text-white font-semibold text-lg px-8 py-4 rounded-full hover:shadow-xl transition-shadow"
          >
            <MessageCircle className="h-5 w-5" /> Cotizar por WhatsApp
          </a>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 via-pink-600 to-orange-500 text-white font-semibold text-lg px-8 py-4 rounded-full hover:shadow-xl transition-shadow"
          >
            <Instagram className="h-5 w-5" /> Escríbenos en Instagram
          </a>
        </div>

        <p className="mt-8 text-center text-gray-500">
          <b className="text-gray-900">+{STATS.devices} equipos</b> comprados · <b className="text-gray-900">+{STATS.clients} clientes</b> · <b className="text-gray-900">{STATS.years} años</b> de experiencia
        </p>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-gray-50 rounded-2xl p-8 text-center hover:shadow-xl transition-shadow">
              <div className="w-16 h-16 bg-[#00D563] rounded-full flex items-center justify-center mx-auto mb-4">
                <Icon className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
              <p className="text-gray-600">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
