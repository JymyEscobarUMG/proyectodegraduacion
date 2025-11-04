import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { DocBase } from '@/types/arap';

const FILE = 'receivables.json';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '20');
  const q = (searchParams.get('q') || '').toLowerCase();
  const status = searchParams.get('status') || '';

  const all = await JsonDB.readJSON<DocBase[]>(FILE, []);
  let data = all.filter(d => d.kind === 'AR');
  if (q) data = data.filter(d => (d.ref + ' ' + (d.memo || '')).toLowerCase().includes(q));
  if (status) data = data.filter(d => d.status === status);

  data.sort((a,b)=> b.date.localeCompare(a.date) || b.ref.localeCompare(a.ref));
  const start = (page - 1) * pageSize;
  return NextResponse.json({ items: data.slice(start, start + pageSize), total: data.length, page, pageSize });
}
