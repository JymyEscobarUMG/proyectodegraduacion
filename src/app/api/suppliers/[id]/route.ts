// src/app/api/suppliers/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { Supplier } from '../route';

const FILE = 'suppliers.json';
const nitGT = (s:string) => /^[0-9]{8}$/.test(s);
const taxIdFx = (s:string) => /^[A-Za-z0-9]{4,20}$/.test(s);
const phoneGT = (s:string) => /^[0-9]{8}$/.test(s);
const phoneFX = (s:string) => /^[0-9]{8,15}$/.test(s);
const emailOk = (s:string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const patch = await req.json() as Partial<Supplier>;
  const data = await JsonDB.readJSON<Supplier[]>(FILE, []);
  const i = data.findIndex(s => s.id === params.id);
  if (i === -1) return NextResponse.json({ error:'No encontrado' }, { status:404 });

  const before = data[i];
  const country = (patch.country ?? before.country).toUpperCase();

  // Validaciones según país (solo si vienen campos)
  if (patch.email && !emailOk(String(patch.email))) return NextResponse.json({ error:'Email inválido' }, { status:400 });

  if (country === 'GT') {
    if (patch.nit && !nitGT(String(patch.nit))) return NextResponse.json({ error:'NIT inválido (8 dígitos)' }, { status:400 });
    if (patch.phone && !phoneGT(String(patch.phone))) return NextResponse.json({ error:'Teléfono inválido en GT (8 dígitos)' }, { status:400 });
    // unicidad NIT GT
    if (patch.nit && data.some((s,idx)=> idx!==i && s.country==='GT' && s.nit===patch.nit))
      return NextResponse.json({ error:'NIT ya existe (GT)' }, { status:409 });
  } else {
    if (patch.taxIdForeign && !taxIdFx(String(patch.taxIdForeign))) return NextResponse.json({ error:'taxIdForeign inválido (4–20 alfanum)' }, { status:400 });
    if (patch.phone && !phoneFX(String(patch.phone))) return NextResponse.json({ error:'Teléfono inválido (8–15 dígitos)' }, { status:400 });
    // unicidad taxIdForeign por país
    if (patch.taxIdForeign && data.some((s,idx)=> idx!==i && s.country===country && (s.taxIdForeign||'').toLowerCase()===String(patch.taxIdForeign).toLowerCase()))
      return NextResponse.json({ error:'taxIdForeign ya existe para ese país' }, { status:409 });
  }

  const after: Supplier = {
    ...before,
    ...patch,
    country,
    updatedAt: new Date().toISOString()
  };

  // coherencia: si país cambia a GT, limpiar taxIdForeign; si es no-GT, limpiar nit
  if (country === 'GT') after.taxIdForeign = undefined;
  else after.nit = undefined;

  data[i] = after;
  await JsonDB.writeJSON(FILE, data);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor:'system', action:'UPDATE', entity:'Supplier', before:{ id: before.id }, after:{ id: after.id } });

  return NextResponse.json(after);
}

/** Soft delete: alterna ACTIVE/INACTIVE */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const data = await JsonDB.readJSON<Supplier[]>(FILE, []);
  const i = data.findIndex(s => s.id === params.id);
  if (i === -1) return NextResponse.json({ error:'No encontrado' }, { status:404 });

  data[i].status = data[i].status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
  data[i].updatedAt = new Date().toISOString();

  await JsonDB.writeJSON(FILE, data);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor:'system', action:'SOFT_DELETE', entity:'Supplier', after:{ id: data[i].id, status: data[i].status } });

  return NextResponse.json({ ok:true, status: data[i].status });
}
