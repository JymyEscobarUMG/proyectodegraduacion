import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';

type Kind = 'AR'|'AP';
type Status = 'OPEN'|'PARTIAL'|'CLOSED';

interface Invoice {
  id: string;
  kind: Kind;           // 'AR' clientes, 'AP' proveedores
  ref: string;
  date: string;
  partyId: string;      // id de customer o supplier
  currency: 'GTQ'|'USD';
  amount: number;
  applied: number;
  balance: number;
  status: Status;
  arAccount?: string;   // para AR
  apAccount?: string;   // para AP
  revAccount?: string;  // ingresos (AR)
  expAccount?: string;  // gasto/inventario (AP)
  memo?: string;
  createdAt: string;
  updatedAt?: string;
}

const FILE = 'invoices.json';

async function labelByParty(kind: Kind) {
  if (kind === 'AR') {
    const customers = await JsonDB.readJSON<any[]>('customers.json', []);
    const map = new Map(customers.map(c => [c.id, c]));
    return (id: string) => {
      const c = map.get(id);
      if (!c) return id;
      const full = [c.firstName, c.lastName].filter(Boolean).join(' ').trim();
      return full || c.legalName || id;
    };
  } else {
    const suppliers = await JsonDB.readJSON<any[]>('suppliers.json', []);
    const map = new Map(suppliers.map(s => [s.id, s]));
    return (id: string) => {
      const s = map.get(id);
      if (!s) return id;
      return s.tradeName || s.legalName || id;
    };
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const kind = ((searchParams.get('kind') || 'AR').toUpperCase() as Kind);
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '10');
  const q = (searchParams.get('q') || '').toLowerCase();
  const status = (searchParams.get('status') || '') as Status | '';

  const all = await JsonDB.readJSON<Invoice[]>(FILE, []);
  let data = all.filter(x => x.kind === kind);
  if (status) data = data.filter(x => x.status === status);
  if (q) data = data.filter(x => (x.ref + ' ' + (x.memo || '')).toLowerCase().includes(q));

  data.sort((a,b)=> b.date.localeCompare(a.date) || b.ref.localeCompare(a.ref));
  const start = (page-1)*pageSize;
  const pageItems = data.slice(start, start+pageSize);

  const partyNameOf = await labelByParty(kind);
  const items = pageItems.map(d => ({ ...d, partyName: partyNameOf(d.partyId) }));

  return NextResponse.json({ items, total: data.length, page, pageSize });
}

// Crear factura (sirve para AR y AP)
export async function POST(req: NextRequest) {
  const body = await req.json() as Partial<Invoice>;
  const errors: string[] = [];
  const kind = (body.kind || 'AR').toUpperCase() as Kind;
  if (!body.date) errors.push('date');
  if (!body.ref) errors.push('ref');
  if (!body.partyId) errors.push('partyId');
  if (!body.amount || Number(body.amount) <= 0) errors.push('amount>0');
  if (errors.length) return NextResponse.json({ error: 'Faltan: ' + errors.join(', ') }, { status: 400 });

  const now = new Date().toISOString();
  const all = await JsonDB.readJSON<Invoice[]>(FILE, []);

  const rec: Invoice = {
    id: JsonDB.uuid(),
    kind,
    ref: String(body.ref),
    date: String(body.date),
    partyId: String(body.partyId),
    currency: body.currency === 'USD' ? 'USD' : 'GTQ',
    amount: Number(body.amount),
    applied: 0,
    balance: Number(body.amount),
    status: 'OPEN',
    arAccount: body.arAccount,
    apAccount: body.apAccount,
    revAccount: body.revAccount,
    expAccount: body.expAccount,
    memo: body.memo,
    createdAt: now
  };

  await JsonDB.writeJSON(FILE, [...all, rec]);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: now, actor:'system', action:'CREATE', entity:'Invoice', after: rec });

  return NextResponse.json(rec, { status: 201 });
}
