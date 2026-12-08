const photos = [
  { src: '/fotos/cajas-iphone.webp', alt: 'Cajas de iPhone comprados por Dropped', className: 'row-span-2' },
  { src: '/fotos/iphone-14-pro-negro.webp', alt: 'iPhone 14 Pro negro con su caja' },
  { src: '/fotos/macbook-air-dorado.webp', alt: 'MacBook Air dorado con cargador' },
  { src: '/fotos/iphone-12-blanco.webp', alt: 'iPhone 12 blanco con su caja' },
  { src: '/fotos/macbook-air-gris.webp', alt: 'MacBook Air gris con su caja', className: 'row-span-2' },
  { src: '/fotos/iphone-13-pro.webp', alt: 'iPhone 13 Pro con su caja' },
  { src: '/fotos/iphone-11.webp', alt: 'iPhone 11 con su caja' },
  { src: '/fotos/macbook-air-teclado.webp', alt: 'Teclado de MacBook Air' },
  { src: '/fotos/iphone-15.webp', alt: 'iPhone con su caja y carcasa' },
  { src: '/fotos/iphone-14-pro-pantalla.webp', alt: 'iPhone 14 Pro encendido con su caja' },
];

export default function Gallery() {
  return (
    <section id="equipos" className="bg-ink py-20 text-white md:py-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-brand">Equipos reales</p>
            <h2 className="mt-2 max-w-2xl text-4xl font-black tracking-tight md:text-5xl">Algunos de los equipos que hemos comprado.</h2>
          </div>
          <p className="max-w-sm text-white/60">iPhone, MacBook e iPad que pasaron por Dropped. Revisamos cada uno en persona antes de pagar.</p>
        </div>

        <div className="mt-12 grid grid-flow-dense auto-rows-[11rem] grid-cols-2 gap-3 sm:auto-rows-[14rem] md:grid-cols-4 md:gap-4">
          {photos.map((p) => (
            <div key={p.src} className={`overflow-hidden rounded-2xl bg-ink-700 ${p.className ?? ''}`}>
              <img src={p.src} alt={p.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
