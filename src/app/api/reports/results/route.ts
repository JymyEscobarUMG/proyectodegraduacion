import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import { Account, JournalEntry } from '@/lib/models';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const start = searchParams.get('start');
  const end = searchParams.get('end');
  if (!start || !end) return NextResponse.json({ error: 'start y end requeridos' }, { status: 400 });

  const accounts = await JsonDB.readJSON<Account[]>('accounts.json', []);
  const entries = await JsonDB.readJSON<JournalEntry[]>('transactions.json', []);

  const revCodes = accounts.filter(a => a.type === 'REVENUE').map(a => a.code);
  const expCodes = accounts.filter(a => a.type === 'EXPENSE').map(a => a.code);

  let revenues = 0, expenses = 0;
  for (const je of entries) {
    if (je.date < start || je.date > end) continue;
    for (const l of je.lines) {
      if (revCodes.includes(l.accountCode)) {
        revenues += l.dc === 'C' ? Number(l.amount) : -Number(l.amount);
      }
      if (expCodes.includes(l.accountCode)) {
        expenses += l.dc === 'D' ? Number(l.amount) : -Number(l.amount);
      }
    }
  }
  const profit = revenues - expenses;
  return NextResponse.json({ revenues, expenses, profit });
}
