const steps = [
  { n: 1, title: 'Cuéntanos qué tienes', text: 'Modelo, capacidad, % de batería y si tiene algún detalle.' },
  { n: 2, title: 'Te damos una oferta', text: 'Cotizamos según el precio real del mercado, sin vueltas.' },
  { n: 3, title: 'Nos juntamos y te pagamos', text: 'Revisamos el equipo juntos y te transferimos en el momento.' },
];

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="py-20 bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-4xl md:text-5xl font-bold text-gray-900 text-center mb-12">Cómo funciona</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((s) => (
            <div key={s.n} className="bg-white rounded-2xl p-8 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-[#00D563] text-white text-xl font-bold flex items-center justify-center mb-4">
                {s.n}
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">{s.title}</h3>
              <p className="text-gray-600">{s.text}</p>
            </div>
          ))}
        </div>
        <p className="text-center text-gray-500 mt-10">
          Compramos iPhone 11 en adelante y MacBook con chip M. Equipos sin bloqueo de iCloud.
        </p>
      </div>
    </section>
  );
}
