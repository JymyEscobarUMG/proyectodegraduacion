import { JsonDB } from '@/lib/jsondb';

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const sales = await JsonDB.readJSON<any[]>('sales.json', []);
  const s = sales.find(x => x.id === params.id);
  if (!s) return Response.json({ error: 'No encontrada' }, { status: 404 });
  return Response.json(s, { status: 200 });
}
