import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { Category } from '@/types/category';

const FILE = 'categories.json';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '10');
  const q = (searchParams.get('q') || '').toLowerCase();
  const status = searchParams.get('status') || ''; // ACTIVE/INACTIVE

  const all = await JsonDB.readJSON<Category[]>(FILE, []);
  let data = all;
  if (status) data = data.filter(x => x.status === status);
  if (q) data = data.filter(x => (x.code + ' ' + x.name).toLowerCase().includes(q));
  data.sort((a,b)=> a.name.localeCompare(b.name));

  const start = (page - 1) * pageSize;
  return NextResponse.json({ items: data.slice(start, start+pageSize), total: data.length, page, pageSize });
}

export async function POST(req: NextRequest) {
  const body = await req.json() as Partial<Category>;
  const errors:string[] = [];
  if (!body.code) errors.push('code');
  if (!body.name) errors.push('name');
  if (errors.length) return NextResponse.json({ error: 'Faltan: '+errors.join(', ') }, { status:400 });

  const all = await JsonDB.readJSON<Category[]>(FILE, []);
  if (all.some(c => c.code.toLowerCase() === String(body.code).toLowerCase())) {
    return NextResponse.json({ error: 'Código duplicado' }, { status:409 });
  }
  const now = new Date().toISOString();
  const rec: Category = {
    id: JsonDB.uuid(),
    code: String(body.code).trim(),
    name: String(body.name).trim(),
    status: 'ACTIVE',
    createdAt: now
  };
  await JsonDB.writeJSON(FILE, [...all, rec]);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: now, actor:'system', action:'CREATE', entity:'Category', after: rec });
  return NextResponse.json(rec, { status:201 });
}
