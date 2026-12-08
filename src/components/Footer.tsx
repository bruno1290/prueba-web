import { INSTAGRAM_HANDLE, INSTAGRAM_URL, PHONE_DISPLAY, whatsappLink } from '../lib/contact';

export default function Footer() {
  return (
    <footer className="bg-ink py-10 text-white">
      <div className="max-w-6xl mx-auto flex flex-col items-center justify-between gap-6 px-4 sm:px-6 md:flex-row lg:px-8">
        <div className="text-center md:text-left">
          <img src="/logo-header.png" alt="Dropped" className="mx-auto h-10 w-auto md:mx-0" />
          <p className="mt-2 text-sm text-white/50">Compramos tu iPhone y MacBook de forma segura.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-6 text-sm text-white/70">
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="hover:text-brand">{PHONE_DISPLAY}</a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-brand">{INSTAGRAM_HANDLE}</a>
        </div>
        <p className="text-sm text-white/40">© {new Date().getFullYear()} Dropped</p>
      </div>
    </footer>
  );
}
