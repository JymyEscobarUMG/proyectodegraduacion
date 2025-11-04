import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import type { DocBase, Application } from '@/types/arap';
import type { JournalEntry } from '@/types/transaction';

const AR_FILE = 'receivables.json';
const APP_FILE = 'receivable_apps.json';
const TX_FILE = 'transactions.json';
const PREFS = 'prefs.json'; // { cashAccountDefault }

export async function POST(req: NextRequest) {
  const body = await req.json() as Partial<Application & { docId: string; cashAccount?: string; date: string; ref: string; amount: number }>;
  if (!body.docId || !body.date || !body.ref || !body.amount) {
    return NextResponse.json({ error: 'docId, date, ref, amount requeridos' }, { status: 400 });
  }
  const docs = await JsonDB.readJSON<DocBase[]>(AR_FILE, []);
  const i = docs.findIndex(d => d.id === body.docId && d.kind === 'AR');
  if (i === -1) return NextResponse.json({ error: 'documento no encontrado' }, { status: 404 });

  const doc = docs[i];
  if (doc.status === 'CLOSED') return NextResponse.json({ error: 'documento cerrado' }, { status: 400 });
  const amount = Number(body.amount);
  if (amount <= 0 || amount > doc.balance) return NextResponse.json({ error: 'monto inválido' }, { status: 400 });

  const prefs = await JsonDB.readJSON<any>(PREFS, { cashAccountDefault: '1.1.01' });
  const cashAcc = body.cashAccount || prefs.cashAccountDefault;
  const arAcc = doc.arAccount!;

  // registrar aplicación
  const apps = await JsonDB.readJSON<Application[]>(APP_FILE, []);
  const app: Application = {
    id: JsonDB.uuid(),
    docId: doc.id,
    date: String(body.date),
    ref: String(body.ref),
    amount,
    cashAccount: cashAcc,
    createdAt: new Date().toISOString()
  };
  await JsonDB.writeJSON(APP_FILE, [...apps, app]);

  // actualizar doc
  doc.applied = Number((doc.applied + amount).toFixed(2));
  doc.balance = Number((doc.amount - doc.applied).toFixed(2));
  doc.status = doc.balance <= 0 ? 'CLOSED' : 'PARTIAL';
  doc.updatedAt = new Date().toISOString();
  docs[i] = doc;
  await JsonDB.writeJSON(AR_FILE, docs);

  // asiento: Débito Caja/Banco, Crédito AR
  const txs = await JsonDB.readJSON<JournalEntry[]>(TX_FILE, []);
  const je: JournalEntry = {
    id: JsonDB.uuid(),
    date: app.date,
    reference: app.ref,
    memo: `Cobro ${doc.ref}`,
    currency: 'GTQ',
    lines: [
      { accountCode: cashAcc, dc: 'D', amount },
      { accountCode: arAcc,   dc: 'C', amount },
    ],
    createdAt: new Date().toISOString()
  };
  await JsonDB.writeJSON(TX_FILE, [...txs, je]);

  return NextResponse.json({ ok: true, balance: doc.balance, status: doc.status });
}
