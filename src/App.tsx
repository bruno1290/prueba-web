import { lazy, Suspense } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import HowItWorks from './components/HowItWorks';
import Gallery from './components/Gallery';
import Faq from './components/Faq';
import QuoteForm from './components/QuoteForm';
import About from './components/About';
import Contact from './components/Contact';
import Footer from './components/Footer';
import { DataDeletionPage, PrivacyPage } from './components/LegalPage';

const AdminApp = lazy(() => import('./admin/AdminApp'));

function App() {
  if (window.location.pathname.startsWith('/admin')) {
    return (
      <Suspense fallback={<div className="p-8 text-gray-500">Cargando…</div>}>
        <AdminApp />
      </Suspense>
    );
  }

  if (window.location.pathname.startsWith('/privacidad')) return <PrivacyPage />;
  if (window.location.pathname.startsWith('/eliminar-datos')) return <DataDeletionPage />;

  return (
    <div className="min-h-screen bg-white font-sans text-ink antialiased">
      <Header />
      <Hero />
      <HowItWorks />
      <Gallery />
      <QuoteForm />
      <About />
      <Faq />
      <Contact />
      <Footer />
    </div>
  );
}

export default App;
