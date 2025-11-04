'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Route } from 'next';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pwd, setPwd] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string|null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ email, password: pwd }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Error de acceso');
      // redirige SIN abrir nueva pestaña
      router.replace('/' as Route);
    } catch (e:any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className=" grid place-items-center bg-gray-50">
      <form onSubmit={onSubmit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow">
        <h1 className="text-xl font-semibold mb-4">Iniciar sesión</h1>
        {err && <div className="mb-3 text-sm text-rose-600">{err}</div>}
        <label className="block text-sm mb-1">Correo</label>
        <input
          className="w-full border rounded-2xl px-3 h-11 mb-3"
          type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="usuario@ejemplo.com" required
        />
        <label className="block text-sm mb-1">Contraseña</label>
        <input
          className="w-full border rounded-2xl px-3 h-11 mb-4"
          type="password" value={pwd} onChange={e=>setPwd(e.target.value)} placeholder="••••••••" required
        />
        <button
          disabled={loading}
          className="w-full h-11 rounded-2xl text-white disabled:opacity-50"
          style={{background:'#F66161'}}
        >
          {loading ? 'Validando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
