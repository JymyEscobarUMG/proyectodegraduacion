import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import { Customer, Party } from '@/lib/models';

const FILE = 'customers.json';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const data = await JsonDB.readJSON<Party[]>(FILE, []);
  const found = data.find(a => a.id === params.id);
  if (!found) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(found);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const patch = await req.json() as Partial<Customer>;
  const data = await JsonDB.readJSON<Customer[]>('customers.json', []);
  const i = data.findIndex(c => c.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

  // Validar si vienen campos
  if (patch.nit && !/^[0-9]{8}$/.test(patch.nit)) return NextResponse.json({ error:'NIT inválido' }, { status:400 });
  if (patch.phone && !/^[0-9]{8}$/.test(patch.phone)) return NextResponse.json({ error:'Teléfono inválido' }, { status:400 });
  //if (patch.email && !/^[^@\\s]+@(?:gmail\\.com|outlook\\.com)$/.test(patch.email)) return NextResponse.json({ error:'Email inválido' }, { status:400 });

  // Evitar NIT duplicado
  if (patch.nit && data.some((c,idx)=> idx!==i && c.nit===patch.nit)) {
    return NextResponse.json({ error:'NIT ya existe' }, { status:409 });
  }

  // Actualización
  data[i] = { ...data[i], ...patch };

  await JsonDB.writeJSON('customers.json', data);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor:'system', action:'UPDATE', entity:'Customer', after:data[i] });

  return NextResponse.json(data[i]);
}


export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const data = await JsonDB.readJSON<Customer[]>('customers.json', []);
  const i = data.findIndex(c => c.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
  data[i].status = data[i].status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'; // toggle opcional
  await JsonDB.writeJSON('customers.json', data);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor: 'system', action: 'SOFT_DELETE', entity: 'Customer', after: { id: data[i].id, status: data[i].status } });
  return NextResponse.json({ ok: true, status: data[i].status });
}
