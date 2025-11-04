import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { Account } from '@/types/account';

const FILE = 'accounts.json';
const levelOf = (code: string) => code.split('.').length;
const isChildOf = (code: string, parent: string) => code !== parent && code.startsWith(parent + '.');

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const patch = await req.json() as Partial<Account>;
  const data = await JsonDB.readJSON<Account[]>(FILE, []);

  const i = data.findIndex(a => a.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

  const before = data[i];

  // Cambio de código (restringido si tiene hijos)
  if (patch.code && patch.code !== before.code) {
    if (data.some(a => a.code === patch.code))
      return NextResponse.json({ error: 'El código ya existe' }, { status: 409 });

    const hasChildren = data.some(a => isChildOf(a.code, before.code));
    if (hasChildren)
      return NextResponse.json({ error: 'No puede cambiar code: tiene subcuentas' }, { status: 400 });

    // Validar nuevo padre por prefijo
    const seg = patch.code.split('.');
    let parentCode: string | undefined = undefined;
    if (seg.length > 1) {
      parentCode = seg.slice(0, -1).join('.');
      const parent = data.find(a => a.code === parentCode);
      if (!parent) return NextResponse.json({ error: `Debe existir la cuenta padre ${parentCode}` }, { status: 400 });
      if (parent.allowPosting) return NextResponse.json({ error: 'El padre permite asientos; no puede tener hijos' }, { status: 400 });
    }
    patch.parentCode = parentCode;
    patch.level = levelOf(patch.code);
  }

  // Cambio explícito de parentCode exige coherencia del prefijo
  if (patch.parentCode && patch.parentCode !== before.parentCode) {
    const parent = data.find(a => a.code === patch.parentCode);
    if (!parent) return NextResponse.json({ error: 'parentCode no existe' }, { status: 400 });
    if (parent.allowPosting) return NextResponse.json({ error: 'El padre permite asientos; no puede tener hijos' }, { status: 400 });
    const code = String(patch.code ?? before.code);
    if (!code.startsWith(parent.code + '.'))
      return NextResponse.json({ error: 'code debe iniciar con parentCode + "."' }, { status: 400 });
  }

  const after: Account = {
    ...before,
    ...patch,
    level: patch.level ?? before.level ?? levelOf(before.code),
    updatedAt: new Date().toISOString(),
  };

  data[i] = after;
  await JsonDB.writeJSON(FILE, data);
  await JsonDB.appendAudit({
    id: JsonDB.uuid(),
    ts: new Date().toISOString(),
    actor: 'system',
    action: 'UPDATE',
    entity: 'Account',
    before: { id: before.id, code: before.code },
    after: { id: after.id, code: after.code }
  });

  return NextResponse.json(after);
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const data = await JsonDB.readJSON<Account[]>(FILE, []);
  const i = data.findIndex(a => a.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

  const acc = data[i];
  const hasChildren = data.some(a => a.parentCode === acc.code || a.code.startsWith(acc.code + '.'));
  if (hasChildren)
    return NextResponse.json({ error: 'No se puede desactivar/eliminar: tiene subcuentas' }, { status: 400 });

  acc.status = acc.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
  acc.updatedAt = new Date().toISOString();

  await JsonDB.writeJSON(FILE, data);
  await JsonDB.appendAudit({
    id: JsonDB.uuid(),
    ts: new Date().toISOString(),
    actor: 'system',
    action: 'SOFT_DELETE',
    entity: 'Account',
    after: { id: acc.id, status: acc.status }
  });

  return NextResponse.json({ ok: true, status: acc.status });
}
