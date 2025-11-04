// src/app/sales/page.tsx
import { promises as fs } from 'fs';
import path from 'path';
import Link from 'next/link';

type SaleLine = {
  productId: string;
  productName: string;
  unit?: string;
  qty: number;
  priceGTQ: number;
  lineTotalGTQ: number;
  vatRate?: number;
};

type Sale = {
  id: string;
  number: string;
  date: string; // ISO
  currency: 'GTQ';
  customerNit: string;
  customerName: string;
  vatRate: number;
  subtotalGTQ: number;
  vatGTQ: number;
  totalGTQ: number;
  lines: SaleLine[];
  createdAt?: string;
};

function money(n: number) {
  return `Q ${Number(n || 0).toFixed(2)}`;
}

function fDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('es-GT', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

async function readSales(): Promise<Sale[]> {
  const file = path.join(process.cwd(), 'data', 'sales.json');
  try {
    const raw = await fs.readFile(file, 'utf-8');
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) return arr as Sale[];
    return [];
  } catch {
    return [];
  }
}

export default async function SalesListPage() {
  const items = await readSales(); // Server Component puede usar fs directamente. 

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Ventas</h1>

        {/* Opción 1 (interna): */}
        <Link
          href="/sales/new"
          className="rounded-2xl h-10 px-4 flex items-center bg-[#F66161] text-white"
        >
          Nueva venta
        </Link>

        {/* Opción 2 (absoluta, hace full reload, justo como pediste): 
            <a href="http://localhost:3000/sales/new" className="rounded-2xl h-10 px-4 flex items-center bg-[#F66161] text-white">
              Nueva venta
            </a>
        */}
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left px-3 py-2">No.</th>
              <th className="text-left px-3">Fecha</th>
              <th className="text-left px-3">Cliente</th>
              <th className="text-left px-3">NIT</th>
              <th className="text-right px-3">Subtotal</th>
              <th className="text-right px-3">IVA</th>
              <th className="text-right px-3">Total</th>
              <th className="px-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id} className="border-t">
                <td className="px-3 py-2 font-medium">{s.number}</td>
                <td className="px-3">{fDate(s.date)}</td>
                <td className="px-3">{s.customerName}</td>
                <td className="px-3">{s.customerNit}</td>
                <td className="px-3 text-right">{money(s.subtotalGTQ)}</td>
                <td className="px-3 text-right">{money(s.vatGTQ)}</td>
                <td className="px-3 text-right">{money(s.totalGTQ)}</td>
                <td className="px-3 text-right">
                  <Link
                    href={{ pathname: `/sales/${s.id}/print` }}
                    className="text-blue-600 hover:underline"
                  >
                    Imprimir
                  </Link>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-gray-500">
                  No hay ventas registradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Nota: si luego quieres filtros o paginación, podemos agregarlos con query params o client filters. */}
    </div>
  );
}
