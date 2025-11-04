// src/app/api/suppliers/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import { paginate, textMatches } from '@/lib/utils';

export type SupplierStatus = 'ACTIVE' | 'INACTIVE';
export type SupplierCategory = 'FERRETERIA' | 'MATERIALES' | 'LOGISTICA' | 'OTRO';

export interface Supplier {
  id: string;
  country: string;                 // ISO2
  nit?: string;                    // si GT
  taxIdForeign?: string;           // si != GT
  legalName: string;
  tradeName?: string;
  email: string;
  phone: string;
  address?: { line1?: string; line2?: string; city?: string; state?: string; postalCode?: string };
  category: SupplierCategory;
  status: SupplierStatus;
  kind: 'SUPPLIER';
  documents?: string[];
  createdAt: string;
  updatedAt?: string;
}

const FILE = 'suppliers.json';
const nitGT = (s:string) => /^[0-9]{8}$/.test(s);
const taxIdFx = (s:string) => /^[A-Za-z0-9]{4,20}$/.test(s);
const phoneGT = (s:string) => /^[0-9]{8}$/.test(s);
const phoneFX = (s:string) => /^[0-9]{8,15}$/.test(s);
const emailOk = (s:string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function norm(row:any): Supplier {
  return {
    id: String(row.id),
    country: String(row.country),
    nit: row.nit ? String(row.nit) : undefined,
    taxIdForeign: row.taxIdForeign ? String(row.taxIdForeign) : undefined,
    legalName: String(row.legalName),
    tradeName: row.tradeName ? String(row.tradeName) : undefined,
    email: String(row.email),
    phone: String(row.phone),
    address: row.address || undefined,
    category: (row.category ?? 'FERRETERIA'),
    status: (row.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'),
    kind: 'SUPPLIER',
    documents: Array.isArray(row.documents) ? row.documents.map(String) : undefined,
    createdAt: row.createdAt ?? new Date().toISOString().slice(0,10),
    updatedAt: row.updatedAt
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '10');

  const raw = await JsonDB.readJSON<any[]>(FILE, []);
  const data = raw.map(norm);

  const filtered = data.filter(s =>
    !q ||
    textMatches({ ...s, name: s.legalName, id: s.id }, q) ||
    s.email?.toLowerCase().includes(q.toLowerCase()) ||
    s.phone?.includes(q) ||
    s.nit?.includes(q) ||
    s.taxIdForeign?.toLowerCase().includes(q.toLowerCase())
  );

  const { items } = paginate(filtered, page, pageSize);
  return NextResponse.json({ items, total: filtered.length, page, pageSize });
}

export async function POST(req: NextRequest) {
  const body = await req.json() as Partial<Supplier>;
  // Requeridos mínimos
  if (!body.country)   return NextResponse.json({ error:'Falta country' }, { status:400 });
  if (!body.legalName) return NextResponse.json({ error:'Falta legalName' }, { status:400 });
  if (!body.email)     return NextResponse.json({ error:'Falta email' }, { status:400 });
  if (!body.phone)     return NextResponse.json({ error:'Falta phone' }, { status:400 });
  if (!body.category)  return NextResponse.json({ error:'Falta category' }, { status:400 });

  if (!emailOk(String(body.email))) return NextResponse.json({ error:'Email inválido' }, { status:400 });

  const country = String(body.country).toUpperCase();
  const phone = String(body.phone);

  if (country === 'GT') {
    if (!body.nit || !nitGT(String(body.nit))) return NextResponse.json({ error:'NIT inválido (8 dígitos)' }, { status:400 });
    if (!phoneGT(phone)) return NextResponse.json({ error:'Teléfono inválido en GT (8 dígitos)' }, { status:400 });
  } else {
    if (!body.taxIdForeign || !taxIdFx(String(body.taxIdForeign))) return NextResponse.json({ error:'taxIdForeign inválido (4–20 alfanum)' }, { status:400 });
    if (!phoneFX(phone)) return NextResponse.json({ error:'Teléfono inválido (8–15 dígitos)' }, { status:400 });
  }

  const data = (await JsonDB.readJSON<any[]>(FILE, [])).map(norm);

  // Unicidad
  if (country === 'GT' && data.some(s => s.country === 'GT' && s.nit === body.nit))
    return NextResponse.json({ error:'NIT ya existe (GT)' }, { status:409 });

  if (country !== 'GT' && data.some(s => s.country === country && s.taxIdForeign?.toLowerCase() === String(body.taxIdForeign).toLowerCase()))
    return NextResponse.json({ error:'taxIdForeign ya existe para ese país' }, { status:409 });

  const rec: Supplier = {
    id: JsonDB.uuid(),
    country,
    nit: country === 'GT' ? String(body.nit) : undefined,
    taxIdForeign: country !== 'GT' ? String(body.taxIdForeign) : undefined,
    legalName: String(body.legalName),
    tradeName: body.tradeName ? String(body.tradeName) : undefined,
    email: String(body.email),
    phone,
    address: body.address || undefined,
    category: body.category as Supplier['category'],
    status: 'ACTIVE',
    kind: 'SUPPLIER',
    documents: Array.isArray(body.documents) ? body.documents.map(String) : undefined,
    createdAt: new Date().toISOString().slice(0,10)
  };

  const out = [...data, rec];
  await JsonDB.writeJSON(FILE, out);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor:'system', action:'CREATE', entity:'Supplier', after: rec });

  return NextResponse.json(rec, { status: 201 });
}
