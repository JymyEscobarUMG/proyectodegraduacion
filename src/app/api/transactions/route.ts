import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { JournalEntry, JournalLine } from '@/types/transaction';
import type { Account } from '@/types/account';

const FILE = 'transactions.json';
const ACC_FILE = 'accounts.json';

function sumD(lines: JournalLine[]) { return lines.filter(l=>l.dc==='D').reduce((s,l)=>s + Number(l.amount||0), 0); }
function sumC(lines: JournalLine[]) { return lines.filter(l=>l.dc==='C').reduce((s,l)=>s + Number(l.amount||0), 0); }

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '20');
  const q = (searchParams.get('q') || '').toLowerCase();

  const all = await JsonDB.readJSON<JournalEntry[]>(FILE, []);
  let data = all;
  if (q) {
    data = data.filter(t =>
      (t.reference + ' ' + (t.memo||'') + ' ' + t.lines.map(l=>l.accountCode).join(' '))
        .toLowerCase().includes(q)
    );
  }
  data.sort((a,b)=> a.date.localeCompare(b.date) || a.reference.localeCompare(b.reference));

  const start = (page-1)*pageSize;
  return NextResponse.json({ items: data.slice(start, start+pageSize), total: data.length, page, pageSize });
}

export async function POST(req: NextRequest) {
  const body = await req.json() as Partial<JournalEntry>;
  const errors: string[] = [];

  if (!body.date) errors.push('date requerido');
  if (!body.reference) errors.push('reference requerido');
  if (!Array.isArray(body.lines) || body.lines.length < 2) errors.push('mínimo 2 líneas');
  if (errors.length) return NextResponse.json({ error: errors.join(', ') }, { status: 400 });

  // Validaciones de líneas
  const lines: JournalLine[] = body.lines!.map(l => ({
    accountCode: String(l.accountCode || ''),
    dc: l.dc === 'C' ? 'C' : 'D',
    amount: Number(l.amount || 0)
  }));

  if (lines.some(l => !l.accountCode)) return NextResponse.json({ error: 'todas las líneas requieren accountCode' }, { status: 400 });
  if (lines.some(l => l.amount <= 0)) return NextResponse.json({ error: 'montos deben ser > 0' }, { status: 400 });

  // Validar cuentas existentes y que permitan asientos
  const accounts = await JsonDB.readJSON<Account[]>(ACC_FILE, []);
  const byCode = new Map(accounts.map(a => [a.code, a]));
  for (const l of lines) {
    const acc = byCode.get(l.accountCode);
    if (!acc) return NextResponse.json({ error: `cuenta ${l.accountCode} no existe` }, { status: 400 });
    if (!acc.allowPosting) return NextResponse.json({ error: `cuenta ${l.accountCode} no permite asientos` }, { status: 400 });
    if (acc.status === 'INACTIVE') return NextResponse.json({ error: `cuenta ${l.accountCode} está inactiva` }, { status: 400 });
  }

  // Doble partida
  const totalD = Number(sumD(lines).toFixed(2));
  const totalC = Number(sumC(lines).toFixed(2));
  if (totalD !== totalC) return NextResponse.json({ error: `no cuadra: Débitos Q ${totalD.toFixed(2)} ≠ Créditos Q ${totalC.toFixed(2)}` }, { status: 400 });

  const all = await JsonDB.readJSON<JournalEntry[]>(FILE, []);
  const rec: JournalEntry = {
    id: JsonDB.uuid(),
    date: String(body.date),
    reference: String(body.reference),
    memo: body.memo ? String(body.memo) : undefined,
    currency: (body.currency === 'USD' ? 'USD' : 'GTQ'),
    lines,
    createdAt: new Date().toISOString(),
  };

  await JsonDB.writeJSON(FILE, [...all, rec]);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor:'system', action:'CREATE', entity:'JournalEntry', after: rec });

  return NextResponse.json(rec, { status: 201 });
}
