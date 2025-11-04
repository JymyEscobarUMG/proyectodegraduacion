'use client';
import { useRouter } from 'next/navigation';
import type { Route } from 'next';
const toRoute = <T extends string>(p: T) => p as Route<T>;

export default function LogoutButton() {
  const router = useRouter();
  async function out() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace(toRoute('/login'));
  }
  return (
    <button onClick={out} className="rounded-2xl px-4 h-10 text-white"
            style={{backgroundColor:'#F66161'}}>
      Cerrar sesión
    </button>
  );
}
