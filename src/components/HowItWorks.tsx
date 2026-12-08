const steps = [
  { n: '1', title: 'Cuéntanos qué tienes', text: 'Modelo, capacidad, % de batería y detalles. El cotizador te arma el mensaje.' },
  { n: '2', title: 'Te damos una oferta', text: 'Según el precio real del mercado, el mismo día.' },
  { n: '3', title: 'Revisamos y te pagamos', text: 'Nos juntamos, revisamos el equipo contigo y te transferimos al tiro.' },
];

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="bg-white py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-4xl font-black tracking-tight text-ink md:text-5xl">Cómo funciona</h2>
        <div className="mt-14 grid gap-10 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-2xl font-black text-brand-dark">
                {s.n}
              </div>
              <h3 className="mt-5 text-xl font-bold text-ink">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-ink-500">{s.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-14 text-center text-sm text-ink-500">
          Compramos iPhone 11 en adelante, MacBook con chip M e iPad, sin bloqueo de iCloud.
        </p>
      </div>
    </section>
  );
}
