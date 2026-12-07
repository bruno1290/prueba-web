import { Menu } from 'lucide-react';
import { useState } from 'react';

const links = [
  { id: 'como-funciona', label: 'Cómo funciona' },
  { id: 'cotiza', label: 'Cotiza tu equipo' },
  { id: 'quienes-somos', label: 'Quiénes somos' },
  { id: 'contact', label: 'Contacto' },
];

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    setIsMenuOpen(false);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#1f1f1d] shadow-sm text-white">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <img src="/logo-header.png" alt="Dropped" className="h-12 w-auto" />

          <div className="hidden md:flex items-center space-x-8">
            {links.map((l) => (
              <button
                key={l.id}
                onClick={() => scrollToSection(l.id)}
                className="text-white hover:text-[#00D563] transition-colors font-medium"
              >
                {l.label}
              </button>
            ))}
          </div>

          <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="md:hidden text-white" aria-label="Menú">
            <Menu className="h-6 w-6" />
          </button>
        </div>

        {isMenuOpen && (
          <div className="md:hidden py-4 space-y-3">
            {links.map((l) => (
              <button
                key={l.id}
                onClick={() => scrollToSection(l.id)}
                className="block w-full text-left text-white hover:text-[#00D563] transition-colors font-medium"
              >
                {l.label}
              </button>
            ))}
          </div>
        )}
      </nav>
    </header>
  );
}
