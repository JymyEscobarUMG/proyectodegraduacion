import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { Category } from '@/types/category';
import type { Product } from '@/types/product';

const FILE = 'categories.json';
const PRODUCTS = 'products.json';

export async function GET(_: NextRequest, { params }: { params: { id: string }}) {
  const all = await JsonDB.readJSON<Category[]>(FILE, []);
  const it = all.find(x => x.id === params.id);
  if (!it) return NextResponse.json({ error: 'No encontrado' }, { status:404 });
  return NextResponse.json(it);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string }}) {
  const body = await req.json() as Partial<Category>;
  const all = await JsonDB.readJSON<Category[]>(FILE, []);
  const i = all.findIndex(x => x.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status:404 });

  const prev = all[i];
  const now = new Date().toISOString();
  const next: Category = {
    ...prev,
    code: body.code ?? prev.code,
    name: body.name ?? prev.name,
    status: body.status ?? prev.status,
    updatedAt: now
  };
  all[i] = next;
  await JsonDB.writeJSON(FILE, all);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: now, actor:'system', action:'UPDATE', entity:'Category', before: prev, after: next });
  return NextResponse.json(next);
}

// Baja lógica: INACTIVE, pero con verificación ligera de uso (opcional)
export async function DELETE(_: NextRequest, { params }: { params: { id: string }}) {
  const categories = await JsonDB.readJSON<Category[]>(FILE, []);
  const i = categories.findIndex(x => x.id === params.id);
  if (i === -1) return NextResponse.json({ error: 'No encontrado' }, { status:404 });

  const products = await JsonDB.readJSON<Product[]>(PRODUCTS, []);
  const inUse = products.some(p => p.categoryId === params.id);
  // Permitimos desactivar aunque esté en uso; solo marcamos INACTIVE
  const now = new Date().toISOString();
  const prev = categories[i];
  categories[i] = { ...prev, status: 'INACTIVE', updatedAt: now };
  await JsonDB.writeJSON(FILE, categories);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: now, actor:'system', action:'DELETE_SOFT', entity:'Category', note: inUse?'inUse':undefined, before: prev, after: categories[i] });
  return NextResponse.json({ ok:true });
}
