import { NextRequest, NextResponse } from 'next/server';
import { JsonDB } from '@/lib/jsondb';
import { paginate, textMatches } from '@/lib/utils';
import { BudgetLine } from '@/lib/models';

const FILE = 'budgets.json';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const page = Number(searchParams.get('page') || '1');
  const pageSize = Number(searchParams.get('pageSize') || '10');
  const data = await JsonDB.readJSON<BudgetLine[]>(FILE, []);
  const filtered = data.filter(a => textMatches(a, q));
  return NextResponse.json(paginate(filtered, page, pageSize));
}

export async function POST(req: NextRequest) {
  const payload = await req.json() as Partial<BudgetLine>;
  if (!payload.year || !payload.accountCode || payload.amount === undefined) {
    return NextResponse.json({ error: 'year, accountCode, amount son requeridos' }, { status: 400 });
  }
  const data = await JsonDB.readJSON<BudgetLine[]>(FILE, []);
  const created: BudgetLine = {
    id: JsonDB.uuid(),
    year: payload.year!,
    costCenter: payload.costCenter || 'GENERAL',
    accountCode: payload.accountCode!,
    amount: Number(payload.amount)
  };
  data.push(created);
  await JsonDB.writeJSON(FILE, data);
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor: 'system', action: 'CREATE', entity: 'Budget', after: created });
  return NextResponse.json(created, { status: 201 });
}
