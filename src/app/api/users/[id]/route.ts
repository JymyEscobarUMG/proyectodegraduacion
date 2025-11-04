import { JsonDB } from '@/lib/jsondb';
import { User } from '@/types/user';
import { NextRequest } from 'next/server';
import { readSessionCookie, verifySession } from '@/lib/auth';

async function requireAdmin() {
  const tok = readSessionCookie();
  if (!tok) throw new Error('NOAUTH');
  const p = await verifySession(tok);
  if (p.role !== 'ADMIN') throw new Error('FORBIDDEN');
  return p;
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  await requireAdmin();
  const b = await req.json();
  const users = await JsonDB.readJSON<User[]>('users.json', []);
  const i = users.findIndex(u=>u.id===params.id);
  if (i<0) return Response.json({error:'No existe'}, {status:404});

  const u = users[i];
  u.firstName = String(b.firstName ?? u.firstName);
  u.lastName  = String(b.lastName ?? u.lastName);
  if (b.phone !== undefined) u.phone = String(b.phone).replace(/\D/g,'');
  if (b.dpi   !== undefined) u.dpi   = String(b.dpi).replace(/\D/g,'');
  if (b.role  && (b.role==='ADMIN'||b.role==='USER')) u.role=b.role;
  if (b.active !== undefined) u.active = !!b.active;
  u.updatedAt = new Date().toISOString();

  users[i]=u;
  await JsonDB.writeJSON('users.json', users);
  return Response.json({ ok:true });
}
