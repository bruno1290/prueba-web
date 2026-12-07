import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error } = await supabase!.auth.signInWithPassword({ email, password });
    if (error) setError('Correo o clave incorrectos.');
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
          type="password" required placeholder="Clave" value={password} onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-gray-300 px-4 py-3"
        />
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button disabled={loading} className="w-full bg-[#00D563] text-white font-semibold py-3 rounded-xl disabled:opacity-50">
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
