import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import { Account, JournalEntry } from '@/lib/models';

function computeBalances(accounts: Account[], entries: JournalEntry[], date: string) {
  const upTo = new Date(date);
  const map: Record<string, number> = {};
  for (const acc of accounts) map[acc.code] = 0;

  for (const je of entries) {
    if (new Date(je.date) > upTo) continue;
    for (const l of je.lines) {
      const sign = l.dc === 'D' ? 1 : -1;
      map[l.accountCode] = (map[l.accountCode] || 0) + sign * Number(l.amount);
    }
  }
  const byType: Record<string, number> = { ASSET: 0, LIABILITY: 0, EQUITY: 0 };
  for (const acc of accounts) {
    if (acc.type === 'REVENUE' || acc.type === 'EXPENSE') continue;
    const bal = map[acc.code] || 0;
    if (acc.type in byType) byType[acc.type] += bal;
  }
  return { byAccount: map, byType };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const date = searchParams.get('date') || new Date().toISOString().slice(0,10);
  const accounts = await JsonDB.readJSON<Account[]>('accounts.json', []);
  const entries = await JsonDB.readJSON<JournalEntry[]>('transactions.json', []);
  const result = computeBalances(accounts, entries, date);
  return NextResponse.json(result);
}
