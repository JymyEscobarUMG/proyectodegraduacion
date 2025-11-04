import { NextRequest } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { User } from '@/types/user';
import bcrypt from 'bcryptjs';
import { signSession, setSessionCookie } from '@/lib/auth';

const BCRYPT_ROUNDS = 11; // 10–12 es un rango recomendado (ajústalo según tu hardware)

/** Detecta hashes bcrypt válidos ($2a$, $2b$, $2y$) */
function looksLikeBcrypt(hash?: string): boolean {
  return typeof hash === 'string' && /^\$2[aby]\$/.test(hash);
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const email = String(b.email || '').toLowerCase().trim();
    const password = String(b.password || '');

    if (!email || !password) {
      return Response.json({ error: 'Correo y contraseña requeridos' }, { status: 400 });
    }

    const users = await JsonDB.readJSON<User[]>('users.json', []);
    const u = users.find(x => x.email?.toLowerCase() === email);
    if (!u) return Response.json({ error: 'Credenciales inválidas' }, { status: 401 });
    if (u.active === false) return Response.json({ error: 'Usuario inactivo' }, { status: 403 });

    let valid = false;

    if (looksLikeBcrypt(u.passwordHash)) {
      // Caso normal: la base ya tiene bcrypt
      valid = await bcrypt.compare(password, u.passwordHash!);
    } else {
      // Migración: contraseña legacy (texto plano u otro formato no bcrypt)
      // 1) Compara en claro solamente si el campo existe
      if (u.passwordHash && u.passwordHash === password) {
        valid = true;
        // 2) Si coincide, migra a bcrypt y persiste
        const newHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        u.passwordHash = newHash;
        await JsonDB.writeJSON('users.json', users);
        await JsonDB.appendAudit({
          at: new Date().toISOString(),
          kind: 'USER_PASSWORD_MIGRATED',
          id: u.id,
          email: u.email,
        });
      } else {
        valid = false;
      }
    }

    if (!valid) return Response.json({ error: 'Credenciales inválidas' }, { status: 401 });

    // Firma la sesión y setea cookie httpOnly
    const token = await signSession({
      sub: u.id,
      email: u.email,
      role: u.role,
      name: `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim(),
    });
    setSessionCookie(token);

    // (Opcional) marca último acceso
    try {
      (u as any).lastLoginAt = new Date().toISOString();
      await JsonDB.writeJSON('users.json', users);
    } catch { /* no rompe el login si falla el write opcional */ }

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: 'Error de servidor' }, { status: 500 });
  }
}
