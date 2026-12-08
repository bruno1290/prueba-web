import { GraduationCap, MapPin, ShieldCheck } from 'lucide-react';
import { STATS } from '../data/stats';

const PHOTO: string | null = '/bruno.jpg';

export default function About() {
  return (
    <section id="quienes-somos" className="bg-white py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 md:grid-cols-[320px_1fr]">
          <div className="relative mx-auto w-64 md:w-full">
            <div className="absolute -inset-3 rotate-3 rounded-[2rem] bg-brand-soft" />
            {PHOTO ? (
              <img src={PHOTO} alt="Bruno Nattino, fundador de Dropped" loading="lazy" className="relative aspect-[4/5] w-full rounded-[2rem] object-cover object-top" />
            ) : (
              <div className="relative flex aspect-[4/5] w-full items-center justify-center rounded-[2rem] bg-brand-soft text-6xl font-black text-brand-dark">BN</div>
            )}
          </div>

          <div>
            <h2 className="text-4xl font-black tracking-tight text-ink md:text-5xl">Quiénes somos</h2>
            <p className="mt-6 text-lg text-ink-500">
              Soy <b className="text-ink">Bruno Nattino</b>, fundador de Dropped. Llevo {STATS.years} años comprando y vendiendo
              equipos Apple usados en Santiago: partí en {STATS.since} y desde entonces he cerrado más de {STATS.devices} tratos
              con más de {STATS.clients} clientes. Creé Dropped para que vender tu iPhone o MacBook sea simple, seguro y a un
              precio justo, sin perder tiempo ni arriesgarte con desconocidos.
            </p>
            <ul className="mt-6 space-y-3 text-ink-700">
              <li className="flex items-start gap-3"><GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-brand-dark" /> Estudiante de Ingeniería Comercial, Pontificia Universidad Católica de Chile</li>
              <li className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-dark" /> Reviso cada equipo contigo y pago en el momento</li>
              <li className="flex items-start gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-dark" /> Santiago, Chile</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
