const photos = [
  { src: '/fotos/macbook-air-dorado.webp', alt: 'MacBook Air dorado con su caja y cargador' },
  { src: '/fotos/iphone-14-pro-pantalla.webp', alt: 'iPhone 14 Pro encendido con su caja' },
  { src: '/fotos/cajas-iphone.webp', alt: 'Cajas de iPhone comprados por Dropped' },
  { src: '/fotos/iphone-13-pro.webp', alt: 'iPhone 13 Pro encendido con su caja' },
  { src: '/fotos/macbook-air-gris.webp', alt: 'MacBook Air gris con su caja y cargador' },
  { src: '/fotos/iphone-15.webp', alt: 'iPhone con su caja y carcasa' },
];

export default function Gallery() {
  return (
    <section id="equipos" className="bg-gray-50 py-20 md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-4xl font-black tracking-tight text-ink md:text-5xl">Equipos que hemos comprado</h2>
        <p className="mx-auto mt-4 max-w-md text-center text-ink-500">Fotos reales de iPhone y MacBook que pasaron por Dropped.</p>
        <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">
          {photos.map((p) => (
            <div key={p.src} className="aspect-[4/5] overflow-hidden rounded-3xl bg-gray-200">
              <img src={p.src} alt={p.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
