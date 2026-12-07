import { GraduationCap, ShieldCheck } from 'lucide-react';
import { STATS } from '../data/stats';

// Para poner tu foto: súbela a /public/bruno.jpg y cambia PHOTO a '/bruno.jpg'.
const PHOTO: string | null = '/bruno.jpg';

export default function About() {
  return (
    <section id="quienes-somos" className="py-20 bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-4xl md:text-5xl font-bold text-gray-900 text-center mb-12">Quiénes somos</h2>

        <div className="bg-white rounded-2xl shadow-sm p-8 md:p-10 grid grid-cols-1 md:grid-cols-[180px_1fr] gap-8 items-center">
          <div className="mx-auto">
            {PHOTO ? (
              <img src={PHOTO} alt="Bruno Nattino" className="w-40 h-40 rounded-full object-cover object-top" />
            ) : (
              <div className="w-40 h-40 rounded-full bg-[#00D563] text-white text-5xl font-bold flex items-center justify-center">BN</div>
            )}
          </div>
          <div>
            <h3 className="text-2xl font-bold text-gray-900">Bruno Nattino</h3>
            <p className="text-[#00D563] font-semibold mb-4">Fundador de Dropped</p>
            <p className="text-gray-600 mb-4">
              Llevo {STATS.years} años comprando y vendiendo equipos Apple usados en Santiago. Partí en {STATS.since} y desde
              entonces he cerrado más de {STATS.devices} tratos. Creé Dropped para que vender tu iPhone o MacBook sea simple,
              seguro y a un precio justo, sin perder tiempo ni arriesgarte con desconocidos.
            </p>
            <ul className="space-y-2 text-gray-700">
              <li className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-[#00D563]" /> Estudiante de Ingeniería Comercial, Pontificia Universidad Católica de Chile</li>
              <li className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-[#00D563]" /> Revisamos cada equipo contigo y pagamos en el momento</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-center">
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="text-4xl font-bold text-gray-900">+{STATS.devices}</div>
            <p className="text-gray-600 mt-1">equipos Apple comprados y vendidos</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="text-4xl font-bold text-gray-900">+{STATS.clients}</div>
            <p className="text-gray-600 mt-1">clientes que nos compraron o vendieron</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="text-4xl font-bold text-gray-900">{STATS.years} años</div>
            <p className="text-gray-600 mt-1">de experiencia, desde {STATS.since}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="text-4xl font-bold text-gray-900">{STATS.sameDay}</div>
            <p className="text-gray-600 mt-1">respuesta a tu cotización</p>
          </div>
        </div>
      </div>
    </section>
  );
}
