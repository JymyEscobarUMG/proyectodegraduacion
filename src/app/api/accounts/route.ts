import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import {
  Account, AccountClass, NormalBalance,
  isAccountClass, isNormalBalance, defaultNormalBalance
} from '@/types/account';

const FILE = 'accounts.json';
const levelOf = (code: string) => code.split('.').length;

function normalize(r: any): Account {
  const klass: AccountClass = isAccountClass(r.class) ? r.class : 'ASSET';
  const nb: NormalBalance = isNormalBalance(r.normalBalance) ? r.normalBalance : defaultNormalBalance(klass);

  return {
    id: String(r.id),
    code: String(r.code),
    name: String(r.name),
    class: klass,
    parentCode: r.parentCode || undefined,
    level: Number(r.level ?? levelOf(String(r.code))),
    allowPosting: Boolean(r.allowPosting),
    normalBalance: nb,
    currency: r.currency || undefined,
    isBank: Boolean(r.isBank),
    isCash: Boolean(r.isCash),
    isReconcilable: Boolean(r.isReconcilable),
    requiresThird: Boolean(r.requiresThird),
    requiresCostCenter: Boolean(r.requiresCostCenter),
    taxTag: r.taxTag ?? null,
    cashflowTag: r.cashflowTag ?? null,
    status: r.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    order: r.order ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: r.createdAt ?? new Date().toISOString().slice(0,10),
    updatedAt: r.updatedAt ?? undefined,
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').toLowerCase();
  const klassParam = (searchParams.get('class') || '').toUpperCase();
  const klass: AccountClass | '' = isAccountClass(klassParam) ? (klassParam as AccountClass) : '';
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '20');

  const data = (await JsonDB.readJSON<any[]>(FILE, [])).map(normalize);

  let filtered = data;
  if (q) filtered = filtered.filter(a => (a.code + ' ' + a.name).toLowerCase().includes(q));
  if (klass) filtered = filtered.filter(a => a.class === klass);

  filtered.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);
  return NextResponse.json({ items, total: filtered.length, page, pageSize });
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (!body?.code || !body?.name || !isAccountClass(body?.class)) {
    return NextResponse.json({ error: 'code, name y class válidos requeridos' }, { status: 400 });
  }
  const klass: AccountClass = body.class;

  const all = (await JsonDB.readJSON<any[]>(FILE, [])).map(normalize);
  if (all.some(a => a.code === body.code)) {
    return NextResponse.json({ error: 'El código ya existe' }, { status: 409 });
  }

  // Validar padre implícito por prefijo
  let parentCode: string | undefined;
  const segments = String(body.code).split('.');
  if (segments.length > 1) {
    parentCode = segments.slice(0, -1).join('.');
    const parent = all.find(a => a.code === parentCode);
    if (!parent) return NextResponse.json({ error: `Debe existir la cuenta padre ${parentCode}` }, { status: 400 });
    if (parent.allowPosting) return NextResponse.json({ error: 'El padre permite asientos; no puede tener hijos' }, { status: 400 });
  }

  const rec: Account = {
    id: JsonDB.uuid(),
    code: String(body.code),
    name: String(body.name),
    class: klass,
    parentCode,
    level: levelOf(String(body.code)),
    allowPosting: Boolean(body.allowPosting ?? (parentCode ? true : false)),
    normalBalance: isNormalBalance(body.normalBalance) ? body.normalBalance : defaultNormalBalance(klass),
    currency: body.currency,
    isBank: Boolean(body.isBank),
    isCash: Boolean(body.isCash),
    isReconcilable: Boolean(body.isReconcilable),
    requiresThird: Boolean(body.requiresThird),
    requiresCostCenter: Boolean(body.requiresCostCenter),
    taxTag: body.taxTag ?? null,
    cashflowTag: body.cashflowTag ?? null,
    status: 'ACTIVE',
    order: body.order,
    notes: body.notes,
    createdAt: new Date().toISOString().slice(0, 10),
  };

  await JsonDB.writeJSON(FILE, [...all, rec]);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor: 'system', action: 'CREATE', entity: 'Account', after: rec });
  return NextResponse.json(rec, { status: 201 });
}
