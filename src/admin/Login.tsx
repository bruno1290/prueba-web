import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setMsg('Correo o clave incorrectos.');
    } else {
      // Solo los correos de la tabla admins pueden quedarse con sesión abierta.
      const { data: ok } = await supabase.rpc('is_admin');
      if (!ok) {
        await supabase.auth.signOut();
        setMsg('Correo o clave incorrectos.');
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#1f1f1d] flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl p-8 w-full max-w-sm space-y-4 shadow-xl">
        <img src="/logo-header.png" alt="Dropped" className="h-12 mx-auto bg-[#1f1f1d] rounded-lg p-1" />
        <h1 className="text-2xl font-bold text-center">Panel Dropped</h1>
        <input
          type="email" required placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-gray-300 px-4 py-3"
        />
        <input
          type="password" required placeholder="Clave" value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-gray-300 px-4 py-3"
        />
        {msg && <p className="text-sm text-red-600">{msg}</p>}
        <button disabled={loading} className="w-full bg-[#00D563] text-white font-semibold py-3 rounded-xl disabled:opacity-50">
          {loading ? 'Un momento…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
