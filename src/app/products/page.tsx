'use client';
import React, { useEffect, useMemo, useState } from 'react';
import type { Product } from '@/types/product';
import type { Category } from '@/types/category';

export default function ProductsPage() {
  const [rows, setRows] = useState<(Product & { categoryName?: string })[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);

  // form
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [priceGTQ, setPrice] = useState<number>(0);
  const [costGTQ, setCost] = useState<number>(0);
  const [stockQty, setStock] = useState<number>(0);
  const [unit, setUnit] = useState('unidad');
  const [categoryId, setCategoryId] = useState<string>('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [toast, setToast] = useState<string|null>(null);

  const money = (n:number)=> `Q ${Number(n||0).toFixed(2)}`;
  const statusBadge = (s: Product['status']) =>
    <span className={`px-2 py-1 rounded-2xl text-xs ${s==='ACTIVE'?'bg-emerald-50 text-emerald-700':'bg-gray-100 text-gray-600'}`}>{s}</span>;
  const showToast = (t:string)=>{ setToast(t); setTimeout(()=>setToast(null), 1800); };

  async function load(reset=false) {
    setLoading(true);
    const params = new URLSearchParams({ page: String(reset?1:page), pageSize: String(pageSize) });
    if (q) params.set('q', q);
    const r = await fetch(`/api/products?${params}`);
    const j = await r.json();
    setRows(j.items||[]); setTotal(j.total||0);
    if (reset) setPage(1);
    setLoading(false);
  }
  async function loadCategories() {
    const j = await fetch('/api/categories?pageSize=9999&status=ACTIVE').then(r=>r.json());
    setCategories(j.items || j || []);
  }

  useEffect(()=>{ load(true); loadCategories(); }, []);
  useEffect(()=>{ load(); }, [page, pageSize]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/products', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sku, name, priceGTQ, costGTQ, stockQty, unit, categoryId: categoryId || undefined })
    });
    const j = await res.json();
    if (!res.ok) return showToast(j.error || 'No se pudo crear');
    showToast('Producto creado');
    setSku(''); setName(''); setPrice(0); setCost(0); setStock(0); setUnit('unidad'); setCategoryId('');
    load(true);
  }

  async function toggleStatus(id: string, status: 'ACTIVE'|'INACTIVE') {
    const res = await fetch(`/api/products/${id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ status }) });
    if (res.ok) { showToast(status==='ACTIVE'?'Activado':'Desactivado'); load(); }
    else { const j = await res.json(); showToast(j.error || 'No se pudo actualizar estado'); }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8">
      {toast && <div className="fixed bottom-6 right-6 rounded-2xl bg-black/80 text-white px-4 py-3 text-sm shadow-xl">{toast}</div>}

      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="text-xl font-semibold">Productos</div>
        <div className="flex gap-3">
          <input className="border rounded-2xl px-3 h-11" placeholder="Buscar…" value={q} onChange={e=>setQ(e.target.value)} />
          <button className="rounded-2xl h-11 px-5 text-white" style={{backgroundColor:'#F66161'}} onClick={()=>load(true)}>Buscar</button>
        </div>
      </div>

      {/* Form con labels */}
      <form onSubmit={create} className="rounded-2xl border p-6 bg-white space-y-4">
        <div className="font-semibold">Nuevo producto</div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <label className="lg:col-span-2 text-sm">
            <span className="block text-gray-600 mb-1">SKU</span>
            <input className="w-full border rounded-2xl px-3 h-11" placeholder="SKU" value={sku} onChange={e=>setSku(e.target.value)} required/>
          </label>
          <label className="lg:col-span-4 text-sm">
            <span className="block text-gray-600 mb-1">Nombre</span>
            <input className="w-full border rounded-2xl px-3 h-11" placeholder="Nombre" value={name} onChange={e=>setName(e.target.value)} required/>
          </label>
          <label className="lg:col-span-3 text-sm">
            <span className="block text-gray-600 mb-1">Categoría</span>
            <select className="w-full border rounded-2xl px-3 h-11" value={categoryId} onChange={e=>setCategoryId(e.target.value)}>
              <option value="">— Selecciona —</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="lg:col-span-3 text-sm">
            <span className="block text-gray-600 mb-1">Unidad</span>
            <input className="w-full border rounded-2xl px-3 h-11" placeholder="unidad/paquete" value={unit} onChange={e=>setUnit(e.target.value)} />
          </label>

          <label className="lg:col-span-2 text-sm">
            <span className="block text-gray-600 mb-1">Precio (GTQ)</span>
            <input type="number" min="0" step="0.01" className="w-full border rounded-2xl px-3 h-11 text-right" placeholder="0.00" value={priceGTQ} onChange={e=>setPrice(Number(e.target.value))} required/>
          </label>
          <label className="lg:col-span-2 text-sm">
            <span className="block text-gray-600 mb-1">Costo (GTQ)</span>
            <input type="number" min="0" step="0.01" className="w-full border rounded-2xl px-3 h-11 text-right" placeholder="0.00" value={costGTQ} onChange={e=>setCost(Number(e.target.value))} required/>
          </label>
          <label className="lg:col-span-2 text-sm">
            <span className="block text-gray-600 mb-1">Stock</span>
            <input type="number" min="0" step="1" className="w-full border rounded-2xl px-3 h-11 text-right" placeholder="0" value={stockQty} onChange={e=>setStock(Number(e.target.value))} required/>
          </label>
        </div>
        <button className="rounded-2xl px-6 h-11 text-white" style={{backgroundColor:'#F66161'}}>Crear</button>
      </form>

      {/* Tabla con Estado y Categoría */}
      <div className="rounded-2xl border bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b bg-gray-50">
              <th className="py-3 px-4">SKU</th>
              <th className="px-4">Nombre</th>
              <th className="px-4">Categoría</th>
              <th className="px-4">Precio</th>
              <th className="px-4">Costo</th>
              <th className="px-4">Stock</th>
              <th className="px-4">Estado</th>
              <th className="px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={8} className="py-8 text-center text-gray-500">Cargando…</td></tr>}
            {!loading && rows.length===0 && <tr><td colSpan={8} className="py-8 text-center text-gray-500">Sin productos</td></tr>}
            {!loading && rows.map(p=>(
              <tr key={p.id} className="border-b">
                <td className="py-3 px-4">{p.sku}</td>
                <td className="px-4">{p.name}</td>
                <td className="px-4">{p.categoryName || '—'}</td>
                <td className="px-4">{money(p.priceGTQ)}</td>
                <td className="px-4">{money(p.costGTQ)}</td>
                <td className="px-4">{p.stockQty}</td>
                <td className="px-4">{statusBadge(p.status)}</td>
                <td className="px-4 text-right">
                  {p.status === 'ACTIVE' ? (
                    <button className="underline text-rose-600" onClick={()=>toggleStatus(p.id, 'INACTIVE')}>Desactivar</button>
                  ) : (
                    <button className="underline text-emerald-600" onClick={()=>toggleStatus(p.id, 'ACTIVE')}>Activar</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-gray-500">Página {page} de {totalPages} • {total} productos</div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">Por página</span>
          <select className="border rounded-2xl px-3 h-10" value={pageSize} onChange={e=>{setPageSize(Number(e.target.value)); setPage(1); load(true);}}>
            {[10,20,50].map(n=> <option key={n} value={n}>{n}</option>)}
          </select>
          <button className="rounded-2xl border px-4 h-10 disabled:opacity-50" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>←</button>
          <button className="rounded-2xl border px-4 h-10 disabled:opacity-50" disabled={page>=totalPages} onClick={()=>setPage(p=>p+1)}>→</button>
        </div>
      </div>
    </div>
  );
}
