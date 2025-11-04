import { JsonDB } from '@/lib/jsondb';
import { User } from '@/types/user';
import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { readSessionCookie, verifySession } from '@/lib/auth';

function requireAdmin() {
  const tok = readSessionCookie();
  if (!tok) throw new Error('NOAUTH');
  return verifySession(tok).then(p => {
    if (p.role !== 'ADMIN') throw new Error('FORBIDDEN');
    return p;
  });
}

export async function GET() {
  await requireAdmin();
  const users = await JsonDB.readJSON<User[]>('users.json', []);
  return Response.json({ items: users });
}

export async function POST(req: NextRequest) {
  await requireAdmin();
  const b = await req.json();
  const email = String(b.email||'').toLowerCase().trim();
  const firstName = String(b.firstName||'').trim();
  const lastName  = String(b.lastName||'').trim();
  const phone = String(b.phone||'').replace(/\D/g,'');
  const dpi = String(b.dpi||'').replace(/\D/g,'');
  const role = (b.role === 'ADMIN' ? 'ADMIN' : 'USER') as User['role'];
  const password = String(b.password||'');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({error:'Email inválido'},{status:400});
  if (phone && !/^\d{8}$/.test(phone)) return Response.json({error:'Teléfono 8 dígitos'},{status:400});
  if (password.length < 6) return Response.json({error:'Contraseña muy corta'},{status:400});

  const users = await JsonDB.readJSON<User[]>('users.json', []);
  if (users.some(u=>u.email===email)) return Response.json({error:'Email ya existe'},{status:409});

  const now = new Date().toISOString();
  const user: User = {
    id: JsonDB.uuid(), email, firstName, lastName, phone, dpi,
    role, active: true, passwordHash: await bcrypt.hash(password,12),
    createdAt: now, updatedAt: now
  };
  users.push(user);
  await JsonDB.writeJSON('users.json', users);
  await JsonDB.appendAudit({ at: now, kind: 'USER_CREATE', id: user.id, email });

  return Response.json({ ok:true, id: user.id });
}
