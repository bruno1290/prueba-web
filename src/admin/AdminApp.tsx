import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import Login from './Login';
import Dashboard from './Dashboard';

export default function AdminApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 text-center text-gray-600">
        Falta configurar Supabase (VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en Vercel).
      </div>
    );
  }
  if (!ready) return <div className="p-8 text-gray-500">Cargando…</div>;
  return session ? <Dashboard email={session.user.email ?? ''} /> : <Login />;
}
