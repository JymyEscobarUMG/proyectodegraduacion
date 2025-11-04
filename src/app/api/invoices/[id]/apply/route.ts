import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import { Invoice, JournalEntry } from '@/lib/models';

const INV_FILE = 'invoices.json';
const TX_FILE = 'transactions.json';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json() as { date: string, amount: number, reference?: string, cashAccountCode?: string };
  if (!body?.date || !body?.amount) {
    return NextResponse.json({ error: 'date y amount son requeridos' }, { status: 400 });
  }
  const invoices = await JsonDB.readJSON<Invoice[]>(INV_FILE, []);
  const idx = invoices.findIndex(i => i.id === params.id);
  if (idx === -1) return NextResponse.json({ error: 'Factura no encontrada' }, { status: 404 });

  const inv = invoices[idx];
  const appliedTotal = (inv.applications || []).reduce((a,b)=> a + Number(b.amount), 0);
  const remaining = Number(inv.amount) - appliedTotal;
  if (body.amount > remaining + 1e-6) {
    return NextResponse.json({ error: 'Monto excede el saldo pendiente' }, { status: 400 });
  }

  // Registrar aplicación
  const app = { date: body.date, amount: Number(body.amount), reference: body.reference || '' };
  inv.applications = [...(inv.applications || []), app];
  if (Math.abs(Number(inv.amount) - (appliedTotal + app.amount)) < 1e-6) {
    inv.status = 'PAID';
  }
  invoices[idx] = inv;
  await JsonDB.writeJSON(INV_FILE, invoices);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor: 'system', action: 'APPLY', entity: 'Invoice', after: { id: inv.id, app } });

  // Asiento contable simple: AR/AP vs Caja/Bancos
  const cashCode = body.cashAccountCode || '1.1.02'; // Bancos por defecto
  const tx: JournalEntry = {
    id: JsonDB.uuid(),
    date: body.date,
    reference: `APP-${inv.reference}`,
    currency: inv.currency || 'GTQ',
    memo: `Aplicación a ${inv.kind==='AR'?'CxC':'CxP'} ${inv.reference}`,
    lines: inv.kind === 'AR'
      ? [{ accountCode: cashCode, dc: 'D', amount: app.amount }, { accountCode: inv.accountCode, dc: 'C', amount: app.amount }]
      : [{ accountCode: inv.accountCode, dc: 'D', amount: app.amount }, { accountCode: cashCode, dc: 'C', amount: app.amount }]
  };
  const txs = await JsonDB.readJSON<JournalEntry[]>(TX_FILE, []);
  txs.push(tx);
  await JsonDB.writeJSON(TX_FILE, txs);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor: 'system', action: 'CREATE', entity: 'Transaction', after: tx });

  return NextResponse.json({ ok: true, remaining: Number(inv.amount) - (appliedTotal + app.amount) });
}
