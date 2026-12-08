import { INSTAGRAM_HANDLE, INSTAGRAM_URL, PHONE_DISPLAY, whatsappLink } from '../lib/contact';

export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-white py-10">
      <div className="max-w-6xl mx-auto flex flex-col items-center justify-between gap-6 px-4 sm:px-6 md:flex-row lg:px-8">
        <img src="/logo-light.png" alt="Dropped" className="h-7 w-auto" />
        <div className="flex flex-wrap justify-center gap-6 text-sm text-ink-500">
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="hover:text-ink">{PHONE_DISPLAY}</a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink">{INSTAGRAM_HANDLE}</a>
        </div>
        <p className="text-sm text-ink-500">© {new Date().getFullYear()} Dropped</p>
      </div>
    </footer>
  );
}
