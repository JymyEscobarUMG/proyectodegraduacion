import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { Product } from '@/types/product';
import type { Category } from '@/types/category';

const FILE = 'products.json';
const CATEGORIES = 'categories.json';

function joinCategoryName(items: Product[], cats: Category[]) {
  const byId = new Map(cats.map(c => [c.id, c.name]));
  return items.map(p => ({ ...p, categoryName: p.categoryId ? (byId.get(p.categoryId) || '—') : '—' }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '10');
  const q = (searchParams.get('q') || '').toLowerCase();
  const status = searchParams.get('status') || ''; // ACTIVE/INACTIVE

  const all = await JsonDB.readJSON<Product[]>(FILE, []);
  const cats = await JsonDB.readJSON<Category[]>(CATEGORIES, []);
  let data = all;
  if (status) data = data.filter(x => x.status === status);
  if (q) data = data.filter(x =>
    (x.sku + ' ' + x.name).toLowerCase().includes(q) || (x.categoryName || '').toLowerCase().includes(q)
  );
  data = joinCategoryName(data, cats);
  data.sort((a,b) => a.name.localeCompare(b.name));

  const start = (page - 1) * pageSize;
  return NextResponse.json({ items: data.slice(start, start+pageSize), total: data.length, page, pageSize });
}

export async function POST(req: NextRequest) {
  const body = await req.json() as Partial<Product>;
  const errors: string[] = [];
  if (!body.sku) errors.push('sku');
  if (!body.name) errors.push('name');
  if (body.priceGTQ == null) errors.push('priceGTQ');
  if (body.costGTQ == null) errors.push('costGTQ');
  if (body.stockQty == null) errors.push('stockQty');
  if (errors.length) return NextResponse.json({ error: 'Faltan: ' + errors.join(', ') }, { status: 400 });

  const all = await JsonDB.readJSON<Product[]>(FILE, []);
  if (all.some(p => p.sku === body.sku)) return NextResponse.json({ error: 'SKU duplicado' }, { status: 409 });

  // validar categoryId si viene
  if (body.categoryId) {
    const cats = await JsonDB.readJSON<Category[]>(CATEGORIES, []);
    if (!cats.some(c => c.id === body.categoryId && c.status === 'ACTIVE')) {
      return NextResponse.json({ error: 'categoryId inválida o inactiva' }, { status: 400 });
    }
  }

  const now = new Date().toISOString();
  const rec: Product = {
    id: JsonDB.uuid(),
    sku: String(body.sku),
    name: String(body.name),
    categoryId: body.categoryId || undefined,
    unit: body.unit || 'unidad',
    priceGTQ: Number(body.priceGTQ),
    costGTQ: Number(body.costGTQ),
    stockQty: Number(body.stockQty),
    minStock: Number(body.minStock || 0),
    vatRate: body.vatRate == null ? 0.12 : Number(body.vatRate),
    barCode: body.barCode,
    status: 'ACTIVE',
    createdAt: now
  };
  await JsonDB.writeJSON(FILE, [...all, rec]);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: now, actor:'system', action:'CREATE', entity:'Product', after: rec });
  return NextResponse.json(rec, { status: 201 });
}
