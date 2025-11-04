import { JsonDB } from '@/lib/jsondb';
import { NextRequest } from 'next/server';

type SalePostBody = {
  nit: string;
  customerName?: string;
  currency?: 'GTQ';
  vatRate?: number; // default 0.12
  lines: Array<{ productId: string; qty: number }>;
};

type Product = {
  id: string;
  name: string;
  unit?: string;
  priceGTQ: number;
  vatRate?: number; // opcional por producto
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function POST(req: NextRequest) {
  const body = (await req.json()) as SalePostBody;
  // Validaciones mínimas
  const nit = String(body.nit || '').trim();
  console.log(nit)
  if (!/^\d{8}$/.test(nit)) {
    return Response.json({ error: 'NIT inválido (8 dígitos)' }, { status: 400 });
  }
  if (!Array.isArray(body.lines) || body.lines.length === 0) {
    return Response.json({ error: 'Debe haber al menos 1 línea' }, { status: 400 });
  }

  const products = await JsonDB.readJSON<Product[]>('products.json', []);
  const findProd = (id: string) => products.find(p => p.id === id);

  // Si quieres completar el nombre del cliente por NIT:
  const customers = await JsonDB.readJSON<any[]>('customers.json', []);
  const foundCustomer = customers.find(c => c.nit === nit && c.active !== false);
  const customerName = body.customerName || (foundCustomer ? `${foundCustomer.firstName} ${foundCustomer.lastName}`.trim() : 'Cliente');

  // Normaliza líneas con precio/total calculados del catálogo
  const normLines = body.lines.map(l => {
    const prod = findProd(l.productId);
    if (!prod) throw new Error(`Producto no encontrado: ${l.productId}`);
    const qty = Number(l.qty) || 0;
    const price = Number(prod.priceGTQ) || 0;
    const lineTotal = round2(qty * price);
    return {
      productId: prod.id,
      productName: prod.name,
      unit: prod.unit || 'unidad',
      qty,
      priceGTQ: price,
      lineTotalGTQ: lineTotal,
      vatRate: prod.vatRate ?? undefined,
    };
  });

  // Cálculos: usa 0.12 por defecto; si deseas prorratear por línea, ajusta aquí
  const subtotal = round2(normLines.reduce((acc, l) => acc + Number(l.lineTotalGTQ || 0), 0));
  const vatRate = typeof body.vatRate === 'number' ? body.vatRate : 0.12;
  const vat = round2(subtotal * vatRate);
  const total = round2(subtotal + vat);

  // Genera folio simple
  const date = new Date();
  const y = date.getFullYear();
  const number = `F-${y}-${Math.random().toString().slice(2, 8)}`;

  const sale = {
    id: JsonDB.uuid(),
    number,
    date: date.toISOString(),
    currency: 'GTQ' as const,
    customerNit: nit,
    customerName,
    vatRate,
    subtotalGTQ: subtotal,
    vatGTQ: vat,
    totalGTQ: total,
    lines: normLines,
    createdAt: date.toISOString(),
  };

  // Persiste
  const sales = await JsonDB.readJSON<any[]>('sales.json', []);
  sales.push(sale);
  await JsonDB.writeJSON('sales.json', sales);
  await JsonDB.appendAudit({ at: date.toISOString(), kind: 'SALE_CREATE', id: sale.id, total });

  return Response.json({ id: sale.id, number: sale.number }); // ← para redirigir al print
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams; // NextRequest expone nextUrl/searchParams
  const q = (sp.get('q') || '').trim().toLowerCase();
  const from = sp.get('from'); // 'YYYY-MM-DD'
  const to = sp.get('to');     // 'YYYY-MM-DD'
  const minTotal = Number.isFinite(Number(sp.get('minTotal'))) ? Number(sp.get('minTotal')) : 0;
  const maxTotal = Number.isFinite(Number(sp.get('maxTotal'))) ? Number(sp.get('maxTotal')) : Number.POSITIVE_INFINITY;
  const sort = (sp.get('sort') || '-date') as 'date' | '-date' | 'total' | '-total' | 'number' | '-number';
  const page = Math.max(1, Number(sp.get('page') || 1));
  const pageSize = Math.min(100, Math.max(5, Number(sp.get('pageSize') || 10)));

  type Sale = {
    id: string;
    number: string;
    date: string; // ISO
    customerNit: string;
    customerName: string;
    subtotalGTQ: number;
    vatGTQ: number;
    totalGTQ: number;
    // ...otros campos que ya guardas
  };

  const sales = await JsonDB.readJSON<Sale[]>('sales.json', []);

  const inRange = (iso: string) => {
    if (!from && !to) return true;
    const d = new Date(iso);
    if (from && d < new Date(from)) return false;
    if (to) {
      // Inclusivo hasta el final del día "to"
      const end = new Date(`${to}T23:59:59.999`);
      if (d > end) return false;
    }
    return true;
  };

  const matchesQ = (s: Sale) => {
    if (!q) return true;
    const hay = `${s.number} ${s.customerName} ${s.customerNit}`.toLowerCase();
    return hay.includes(q);
  };

  let filtered = sales.filter(
    (s) => matchesQ(s) && inRange(s.date) && s.totalGTQ >= minTotal && s.totalGTQ <= maxTotal
  );

  // Orden
  switch (sort) {
    case 'date':    filtered = filtered.sort((a, b) => +new Date(a.date) - +new Date(b.date)); break;
    case '-date':   filtered = filtered.sort((a, b) => +new Date(b.date) - +new Date(a.date)); break;
    case 'total':   filtered = filtered.sort((a, b) => a.totalGTQ - b.totalGTQ); break;
    case '-total':  filtered = filtered.sort((a, b) => b.totalGTQ - a.totalGTQ); break;
    case 'number':  filtered = filtered.sort((a, b) => a.number.localeCompare(b.number, 'es')); break;
    case '-number': filtered = filtered.sort((a, b) => b.number.localeCompare(a.number, 'es')); break;
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;
  const items = filtered.slice(start, start + pageSize);

  return Response.json({ items, total, page, pageSize, totalPages });
}
