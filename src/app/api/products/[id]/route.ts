import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { Product } from '@/types/product';
import type { Category } from '@/types/category';

const FILE = 'products.json';
const CATEGORIES = 'categories.json';

export async function GET(_: NextRequest, { params }: { params: { id: string }}) {
  const all = await JsonDB.readJSON<Product[]>(FILE, []);
  const it = all.find(x => x.id === params.id);
  if (!it) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
  return NextResponse.json(it);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string }}) {
  const body = await req.json() as Partial<Product>;
  const all = await JsonDB.readJSON<Product[]>(FILE, []);
  const i = all.findIndex(x => x.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

  // validar categoryId si cambia
  if (body.categoryId) {
    const cats = await JsonDB.readJSON<Category[]>(CATEGORIES, []);
    if (!cats.some(c => c.id === body.categoryId && c.status === 'ACTIVE')) {
      return NextResponse.json({ error: 'categoryId inválida o inactiva' }, { status: 400 });
    }
  }

  const prev = all[i];
  const now = new Date().toISOString();
  const next: Product = { ...prev, ...body, id: prev.id, updatedAt: now };
  all[i] = next;
  await JsonDB.writeJSON(FILE, all);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: now, actor:'system', action:'UPDATE', entity:'Product', before: prev, after: next });
  return NextResponse.json(next);
}

// Toggle de estado vía PATCH: { status: 'ACTIVE' | 'INACTIVE' }
export async function PATCH(req: NextRequest, { params }: { params: { id: string }}) {
  const body = await req.json() as Partial<Product>;
  if (!body.status) return NextResponse.json({ error: 'status requerido' }, { status: 400 });

  const all = await JsonDB.readJSON<Product[]>(FILE, []);
  const i = all.findIndex(x => x.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

  const now = new Date().toISOString();
  const prev = all[i];
  all[i] = { ...prev, status: body.status, updatedAt: now };
  await JsonDB.writeJSON(FILE, all);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: now, actor:'system', action:'STATUS', entity:'Product', before: prev, after: all[i] });
  return NextResponse.json(all[i]);
}

// Baja lógica legacy (si la usabas): marca INACTIVE
export async function DELETE(_: NextRequest, { params }: { params: { id: string }}) {
  const all = await JsonDB.readJSON<Product[]>(FILE, []);
  const i = all.findIndex(x => x.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
  const now = new Date().toISOString();
  const prev = all[i];
  all[i] = { ...prev, status: 'INACTIVE', updatedAt: now };
  await JsonDB.writeJSON(FILE, all);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: now, actor:'system', action:'DELETE_SOFT', entity:'Product', before: prev, after: all[i] });
  return NextResponse.json({ ok: true });
}
