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

  const cashAccounts = accounts.filter(a => a.name.toLowerCase().includes('caja') || a.name.toLowerCase().includes('banco'));
  const cashSet = new Set([...cashAccounts.map(a => a.code), ...accounts.filter(a => a.code.startsWith('1.1')).map(a => a.code)]);

  let net = 0;
  for (const je of entries) {
    if (je.date < start || je.date > end) continue;
    for (const l of je.lines) {
      if (cashSet.has(l.accountCode)) {
        net += l.dc === 'D' ? Number(l.amount) : -Number(l.amount);
      }
    }
  }
  return NextResponse.json({ net });
}
