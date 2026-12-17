// Páginas que pide Meta para publicar la app: política de privacidad e instrucciones para borrar datos.
const IG = 'https://ig.me/m/dropped.cl';

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white font-sans text-ink antialiased">
      <header className="border-b">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center">
          <a href="/"><img src="/logo-light.png" alt="Dropped" className="h-10" /></a>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-10 space-y-4 text-gray-700 leading-relaxed">
        <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
        {children}
        <p className="text-sm text-gray-400 pt-6">Última actualización: 16 de diciembre de 2026.</p>
      </main>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <Shell title="Política de privacidad">
      <p>
        Dropped.cl compra iPhone, iPad y MacBook usados en Santiago de Chile. Esta política explica qué datos usamos cuando nos
        escribes por Instagram, Facebook Messenger o el cotizador de este sitio.
      </p>
      <h2 className="text-xl font-semibold text-gray-900 pt-2">Qué datos recibimos</h2>
      <ul className="list-disc pl-6 space-y-1">
        <li>Tu nombre y usuario de Instagram o Facebook, tal como Meta nos los entrega.</li>
        <li>Los mensajes que nos envías y las fotos que adjuntas.</li>
        <li>Los datos del equipo que quieres vender: modelo, capacidad, batería, estado y precio.</li>
        <li>Si cerramos la compra, los datos necesarios para pagarte y coordinar la entrega.</li>
      </ul>
      <h2 className="text-xl font-semibold text-gray-900 pt-2">Para qué los usamos</h2>
      <p>
        Solo para responder tu consulta, darte un precio por tu equipo, coordinar la compra y llevar nuestro registro de compras.
        Algunas respuestas se envían de forma automática según una tabla de precios. No vendemos ni compartimos tus datos con
        terceros, salvo los proveedores que usamos para guardar la información (Supabase) y Meta, que transmite los mensajes.
      </p>
      <h2 className="text-xl font-semibold text-gray-900 pt-2">Cuánto tiempo los guardamos</h2>
      <p>Mientras sean útiles para la conversación o la compra, y lo que exija la ley para respaldar compras realizadas.</p>
      <h2 className="text-xl font-semibold text-gray-900 pt-2">Tus derechos</h2>
      <p>
        Puedes pedir ver, corregir o borrar tus datos en cualquier momento. Revisa cómo en{' '}
        <a href="/eliminar-datos" className="text-[#00A84E] underline">Eliminación de datos</a> o escríbenos por{' '}
        <a href={IG} className="text-[#00A84E] underline">Instagram @dropped.cl</a>.
      </p>
    </Shell>
  );
}

export function DataDeletionPage() {
  return (
    <Shell title="Eliminación de datos">
      <p>Si quieres que borremos los datos que tenemos de ti (mensajes, nombre de usuario y datos de tu equipo):</p>
      <ol className="list-decimal pl-6 space-y-1">
        <li>Escríbenos por <a href={IG} className="text-[#00A84E] underline">Instagram @dropped.cl</a> o por Messenger a la página de Dropped.</li>
        <li>Envía el mensaje "Borrar mis datos" desde la misma cuenta con la que nos escribiste.</li>
        <li>Borramos tus datos dentro de 30 días y te confirmamos por el mismo chat.</li>
      </ol>
      <p>
        Solo conservaremos lo que la ley nos obligue a guardar de una compra ya realizada. También puedes quitarle el acceso a
        nuestra app desde la configuración de tu cuenta de Facebook o Instagram, en "Apps y sitios web".
      </p>
    </Shell>
  );
}
