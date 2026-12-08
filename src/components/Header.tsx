import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { whatsappLink } from '../lib/contact';

const links = [
  { id: 'como-funciona', label: 'Cómo funciona' },
  { id: 'equipos', label: 'Equipos' },
  { id: 'cotiza', label: 'Cotiza' },
  { id: 'quienes-somos', label: 'Quiénes somos' },
  { id: 'contacto', label: 'Contacto' },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    setOpen(false);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 text-white transition-colors ${
        scrolled || open ? 'bg-ink/90 backdrop-blur border-b border-white/10' : 'bg-transparent'
      }`}
    >
      <nav className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Inicio">
            <img src="/logo-header.png" alt="Dropped" className="h-10 w-auto" />
          </button>

          <div className="hidden md:flex items-center gap-8">
            {links.map((l) => (
              <button key={l.id} onClick={() => go(l.id)} className="text-sm font-medium text-white/80 hover:text-white transition-colors">
                {l.label}
              </button>
            ))}
            <a
              href={whatsappLink('Hola Dropped, quiero vender mi equipo')}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-brand px-5 py-2 text-sm font-bold text-ink hover:bg-white transition-colors"
            >
              Vender mi equipo
            </a>
          </div>

          <button onClick={() => setOpen(!open)} className="md:hidden" aria-label="Menú">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {open && (
          <div className="md:hidden pb-5 space-y-1">
            {links.map((l) => (
              <button key={l.id} onClick={() => go(l.id)} className="block w-full py-2 text-left font-medium text-white/90">
                {l.label}
              </button>
            ))}
          </div>
        )}
      </nav>
    </header>
  );
}
