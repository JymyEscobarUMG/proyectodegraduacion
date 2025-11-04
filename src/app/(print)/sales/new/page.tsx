'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Product } from '@/types/product';
import type { SaleLine } from '@/types/sale';
import { useRouter } from 'next/navigation'; // ✅ App Router

type Customer = { id: string; nit: string; firstName?: string; lastName?: string; legalName?: string; status: 'ACTIVE'|'INACTIVE' };

export default function SalesPage() {
  const router = useRouter();
  const [nit, setNit] = useState('');
  const [customer, setCustomer] = useState<Customer|null>(null);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [query, setQuery] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));
  const [lines, setLines] = useState<SaleLine[]>([]);
  const [vatRate] = useState(0.12); // IVA GT 12% :contentReference[oaicite:4]{index=4}
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string|null>(null);
  const showToast = (t:string)=>{ setToast(t); setTimeout(()=>setToast(null),2000); };


  useEffect(()=>{
    (async()=>{
      const acc = await fetch('/api/products?pageSize=9999&status=ACTIVE').then(r=>r.json());
      setCatalog(acc.items||[]);
    })();
  },[]);

  async function findCustomerByNit(n: string) {
    if (!/^[0-9]{8}$/.test(n)) { setCustomer(null); return; }
    const r = await fetch(`/api/customers?q=${n}&pageSize=9999`);
    const j = await r.json();
    const list: Customer[] = j.items || j || [];
    const found = list.find(c => c.nit === n);
    setCustomer(found || null);
  }

  function addProduct(p: Product) {
    const unitPrice = p.priceGTQ;
    const ex = lines.find(l => l.productId === p.id);
    if (ex) {
      setLines(ls => ls.map(l => l.productId===p.id ? { ...l, qty: l.qty+1, lineTotal: Number(((l.qty+1)*l.unitPrice).toFixed(2)) } : l));
    } else {
      setLines(ls => [...ls, { productId: p.id, sku: p.sku, name: p.name, qty: 1, unitPrice, lineTotal: unitPrice }]);
    }
  }
  function updateQty(id: string, qty: number) {
    if (qty <= 0) return setLines(ls => ls.filter(l => l.productId !== id));
    setLines(ls => ls.map(l => l.productId===id ? { ...l, qty, lineTotal: Number((qty*l.unitPrice).toFixed(2)) } : l));
  }
  const subTotal = useMemo(()=> Number(lines.reduce((s,l)=> s + l.lineTotal, 0).toFixed(2)), [lines]);
  const vat = useMemo(()=> Number((subTotal * vatRate).toFixed(2)), [subTotal, vatRate]);
  const total = useMemo(()=> Number((subTotal + vat).toFixed(2)), [subTotal, vat]);

  async function saveSale() {
    if (!customer) return showToast('NIT inválido o cliente no encontrado');
    if (lines.length===0) return showToast('Agrega productos');
    setSaving(true);
    const payload = {
      date,
      nit,
      customerId: customer.id,
      customerName: [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.legalName || customer.id,
      lines: lines.map(l => ({ productId: l.productId, qty: l.qty, unitPrice: l.unitPrice })),
      vatRate
    };
    const res = await fetch('/api/sales', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    const j = await res.json();
    setSaving(false);
    if (!res.ok) return showToast(j.error || 'No se pudo guardar');
    router.push(`/sales/${encodeURIComponent(j.id)}/print`);
  }

  const filtered = useMemo(()=> {
    const t = query.toLowerCase();
    return catalog.filter(p => (p.sku + ' ' + p.name).toLowerCase().includes(t));
  }, [catalog, query]);

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8">
      {toast && <div className="fixed bottom-6 right-6 rounded-2xl bg-black/80 text-white px-4 py-3 text-sm shadow-xl">{toast}</div>}

      <div className="text-xl font-semibold">Nueva Venta</div>

      {/* Encabezado */}
      <div className="rounded-2xl border p-6 bg-white space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <input className="lg:col-span-2 border rounded-2xl px-3 h-11" type="date" value={date} onChange={e=>setDate(e.target.value)} />
          <div className="lg:col-span-3 flex gap-2">
            <input className="flex-1 border rounded-2xl px-3 h-11" placeholder="NIT (8 dígitos)" value={nit}
                   onChange={e=>{ const v=e.target.value.replace(/[^0-9]/g,'').slice(0,8); setNit(v); findCustomerByNit(v); }} />
            <div className={`inline-flex items-center px-3 rounded-2xl text-xs ${customer ? 'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700'}`}>
              {customer ? 'Cliente encontrado' : 'Ingrese NIT válido'}
            </div>
          </div>
          <input className="lg:col-span-7 border rounded-2xl px-3 h-11" placeholder="Cliente"
                 value={customer ? ([customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.legalName || customer.id) : ''} readOnly />
        </div>
      </div>

      {/* Buscador de productos */}
      <div className="rounded-2xl border p-6 bg-white space-y-4">
        <div className="flex items-center gap-3">
          <input className="border rounded-2xl px-3 h-11 min-w-[260px]" placeholder="Buscar SKU o nombre…" value={query} onChange={e=>setQuery(e.target.value)} />
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.slice(0,9).map(p=>(
            <button key={p.id} onClick={()=>addProduct(p)}
              className="rounded-2xl border p-3 text-left hover:shadow">
              <div className="font-medium">{p.name}</div>
              <div className="text-xs text-gray-500">{p.sku} • Q {p.priceGTQ.toFixed(2)}</div>
              <div className={`text-xs mt-1 ${p.stockQty>0?'text-emerald-600':'text-rose-600'}`}>Stock: {p.stockQty}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Detalle */}
      <div className="rounded-2xl border p-6 bg-white space-y-4">
        <div className="font-semibold">Detalle</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b bg-gray-50">
                <th className="py-3 px-4">Producto</th>
                <th className="px-4">SKU</th>
                <th className="px-4 text-right">Precio</th>
                <th className="px-4 text-right">Cant.</th>
                <th className="px-4 text-right">Importe</th>
                <th className="px-4 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {lines.length===0 && <tr><td colSpan={6} className="py-6 text-center text-gray-500">Agrega productos</td></tr>}
              {lines.map(l=>(
                <tr key={l.productId} className="border-b">
                  <td className="py-3 px-4">{l.name}</td>
                  <td className="px-4">{l.sku}</td>
                  <td className="px-4 text-right">Q {l.unitPrice.toFixed(2)}</td>
                  <td className="px-4 text-right">
                    <input type="number" min={1} step={1} value={l.qty}
                      className="border rounded-2xl px-3 h-9 text-right w-24"
                      onChange={e=>updateQty(l.productId, Number(e.target.value))} />
                  </td>
                  <td className="px-4 text-right">Q {l.lineTotal.toFixed(2)}</td>
                  <td className="px-4 text-right">
                    <button className="underline text-rose-600" onClick={()=>updateQty(l.productId, 0)}>Quitar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totales */}
        <div className="flex flex-col items-end gap-2">
          <div className="text-sm text-gray-600">Subtotal: <b>Q {subTotal.toFixed(2)}</b></div>
          <div className="text-sm text-gray-600">IVA (12%): <b>Q {vat.toFixed(2)}</b></div>
          <div className="text-lg">Total: <b>Q {total.toFixed(2)}</b></div>
        </div>

        <div className="flex justify-end">
          <button disabled={saving} onClick={saveSale}
            className="rounded-2xl px-6 h-11 text-white disabled:opacity-50"
            style={{backgroundColor:'#F66161'}}>
            {saving ? 'Guardando…' : 'Guardar e imprimir'}
          </button>
        </div>
      </div>
    </div>
  );
}
