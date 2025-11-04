import { NextRequest } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import { User } from '@/types/user';
import bcrypt from 'bcryptjs';

export async function POST(req: NextRequest) {
  const b = await req.json();
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  const firstName = String(b.firstName || '').trim();
  const lastName = String(b.lastName || '').trim();
  const phone = String(b.phone || '').replace(/\D/g,'');
  const dpi = String(b.dpi || '').replace(/\D/g,'');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: 'Email inválido' }, { status: 400 });
  }
  if (password.length < 6) return Response.json({ error: 'Contraseña muy corta' }, { status: 400 });
  if (phone && !/^\d{8}$/.test(phone)) return Response.json({ error: 'Teléfono 8 dígitos' }, { status: 400 });

  const users = await JsonDB.readJSON<User[]>('users.json', []);
  if (users.some(u => u.email === email)) {
    return Response.json({ error: 'Email ya existe' }, { status: 409 });
  }

  const now = new Date().toISOString();
  const user: User = {
    id: JsonDB.uuid(),
    email, firstName, lastName, phone, dpi,
    role: users.length === 0 ? 'ADMIN' : 'USER',
    active: true,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt: now, updatedAt: now
  };
  users.push(user);
  await JsonDB.writeJSON('users.json', users);
  await JsonDB.appendAudit({ at: now, kind: 'USER_CREATE', id: user.id, email });

  return Response.json({ ok: true });
}
