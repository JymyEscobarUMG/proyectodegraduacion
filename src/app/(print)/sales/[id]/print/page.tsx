// src/app/sales/[id]/print/page.tsx
import { JsonDB } from '@/lib/jsondb';
import PrintActions from '@/components/PrintActions';

type Line = { productName?: string; qty?: number | string; unit?: string; priceGTQ?: number | string; lineTotalGTQ?: number | string; };
type Sale = { id: string; number?: string; date?: string; customerName?: string; customerNit?: string; subtotalGTQ?: number | string; vatGTQ?: number | string; totalGTQ?: number | string; vatRate?: number | string; lines?: Line[]; };

export default async function PrintPage({ params }: { params: { id: string } }) {
  const sales = await JsonDB.readJSON<Sale[]>('sales.json', []);
  const raw = sales.find(s => s.id === params.id);
  if (!raw) return <div className="p-8">Venta no encontrada.</div>;

  const n = (v: unknown, fb = 0) => {
    const x = Number(v); return Number.isFinite(x) ? x : fb;
  };
  const lines = (raw.lines ?? []).map(l => {
    const qty = n(l.qty, 0);
    const price = n(l.priceGTQ, 0);
    const total = n(l.lineTotalGTQ, qty * price);
    return { productName: l.productName ?? '—', unit: l.unit ?? 'unidad', qty, priceGTQ: price, lineTotalGTQ: total };
  });
  const subtotal = lines.reduce((acc, l) => acc + n(l.lineTotalGTQ), 0);
  const vatRate = n(raw.vatRate, 0.12);
  const vat = n(raw.vatGTQ, subtotal * vatRate);
  const total = n(raw.totalGTQ, subtotal + vat);
  const money = (x: unknown) => `Q ${n(x).toFixed(2)}`;

  return (
    <div className="p-8 print:p-0">
      <PrintActions auto />

      <div className="text-center mb-6">
        <div className="text-xl font-semibold">CEFECO Guatemala</div>
        <div className="text-sm text-gray-600">Factura / Comprobante de Venta</div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
        <div>
          <div><span className="text-gray-500">Cliente:</span> {raw.customerName ?? '—'}</div>
          <div><span className="text-gray-500">NIT:</span> {raw.customerNit ?? '—'}</div>
        </div>
        <div className="text-right">
          <div><span className="text-gray-500">No.:</span> {raw.number ?? '—'}</div>
          <div><span className="text-gray-500">Fecha:</span> {raw.date ? new Date(raw.date).toLocaleString('es-GT') : '—'}</div>
        </div>
      </div>

      <table className="w-full text-sm border-t border-b">
        <thead className="bg-gray-50">
          <tr>
            <th className="text-left py-2 px-2">Producto</th>
            <th className="text-right px-2">Cant.</th>
            <th className="text-left px-2">Unidad</th>
            <th className="text-right px-2">Precio</th>
            <th className="text-right px-2">Total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((ln, i) => (
            <tr key={i} className="border-t">
              <td className="py-1 px-2">{ln.productName}</td>
              <td className="text-right px-2">{ln.qty}</td>
              <td className="px-2">{ln.unit}</td>
              <td className="text-right px-2">{money(ln.priceGTQ)}</td>
              <td className="text-right px-2">{money(ln.lineTotalGTQ)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end mt-4 text-sm">
        <div className="w-64 space-y-1">
          <div className="flex justify-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
          <div className="flex justify-between"><span>IVA (12%)</span><span>{money(vat)}</span></div>
          <div className="flex justify-between font-semibold"><span>Total</span><span>{money(total)}</span></div>
        </div>
      </div>
    </div>
  );
}
