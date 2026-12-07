import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setMsg({
          type: 'error',
          text: /confirm/i.test(error.message) ? 'Primero confirma tu correo con el enlace que te llegó.' : 'Correo o clave incorrectos.',
        });
      }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/admin` },
      });
      if (error) setMsg({ type: 'error', text: error.message });
      else if (!data.session) setMsg({ type: 'ok', text: 'Listo. Revisa tu correo y confirma la cuenta; después entra con tu clave.' });
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#1f1f1d] flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl p-8 w-full max-w-sm space-y-4 shadow-xl">
        <img src="/logo-header.png" alt="Dropped" className="h-12 mx-auto bg-[#1f1f1d] rounded-lg p-1" />
        <h1 className="text-2xl font-bold text-center">{mode === 'login' ? 'Panel Dropped' : 'Crear tu clave'}</h1>
        <input
          type="email" required placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-gray-300 px-4 py-3"
        />
        <input
          type="password" required minLength={8} placeholder="Clave (mín. 8 caracteres)" value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-gray-300 px-4 py-3"
        />
        {msg && <p className={`text-sm ${msg.type === 'error' ? 'text-red-600' : 'text-green-700'}`}>{msg.text}</p>}
        <button disabled={loading} className="w-full bg-[#00D563] text-white font-semibold py-3 rounded-xl disabled:opacity-50">
          {loading ? 'Un momento…' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
        </button>
        <button
          type="button"
          onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMsg(null); }}
          className="w-full text-sm text-gray-500 hover:text-gray-800"
        >
          {mode === 'login' ? '¿Primera vez? Crea tu clave' : 'Ya tengo clave, entrar'}
        </button>
      </form>
    </div>
  );
}
