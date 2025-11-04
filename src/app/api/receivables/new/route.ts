import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { DocBase } from '@/types/arap';
import type { JournalEntry } from '@/types/transaction';

const AR_FILE = 'receivables.json';
const TX_FILE = 'transactions.json';
const PREFS = 'prefs.json'; // { arAccount, revAccountDefault }

export async function POST(req: NextRequest) {
  const body = await req.json() as Partial<DocBase>;
  if (!body.date || !body.ref || !body.partyId || !body.amount) {
    return NextResponse.json({ error: 'date, ref, partyId, amount requeridos' }, { status: 400 });
  }
  const prefs = await JsonDB.readJSON<any>(PREFS, { arAccount: '1.2.01', revAccountDefault: '4.1.01' });
  const arAcc = body.arAccount || prefs.arAccount;
  const revAcc = body.revAccount || prefs.revAccountDefault;

  // Documento AR
  const all = await JsonDB.readJSON<DocBase[]>(AR_FILE, []);
  const doc: DocBase = {
    id: JsonDB.uuid(),
    kind: 'AR',
    ref: String(body.ref),
    date: String(body.date),
    partyId: String(body.partyId),
    currency: (body.currency === 'USD') ? 'USD' : 'GTQ',
    amount: Number(body.amount),
    applied: 0,
    balance: Number(body.amount),
    status: 'OPEN',
    arAccount: arAcc,
    revAccount: revAcc,
    memo: body.memo,
    createdAt: new Date().toISOString(),
  };
  await JsonDB.writeJSON(AR_FILE, [...all, doc]);

  // Asiento contable: Débito AR / Crédito Ingresos
  const txAll = await JsonDB.readJSON<JournalEntry[]>(TX_FILE, []);
  const je: JournalEntry = {
    id: JsonDB.uuid(),
    date: doc.date,
    reference: doc.ref,
    memo: `Factura AR ${doc.ref}`,
    currency: doc.currency,
    lines: [
      { accountCode: arAcc, dc: 'D', amount: doc.amount },
      { accountCode: revAcc, dc: 'C', amount: doc.amount },
    ],
    createdAt: new Date().toISOString(),
  };
  await JsonDB.writeJSON(TX_FILE, [...txAll, je]);

  return NextResponse.json(doc, { status: 201 });
}
