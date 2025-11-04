'use client';
import React, { useEffect, useState } from 'react';
import type { Category } from '@/types/category';

export default function CategoriesPage() {
  const [rows, setRows] = useState<Category[]>([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [toast, setToast] = useState<string|null>(null);
  const showToast = (t:string)=>{ setToast(t); setTimeout(()=>setToast(null), 1600); };

  async function load(reset=false) {
    const params = new URLSearchParams({ page: String(reset?1:page), pageSize: String(pageSize) });
    if (q) params.set('q', q);
    const j = await fetch(`/api/categories?${params}`).then(r=>r.json());
    setRows(j.items||[]); setTotal(j.total||0);
    if (reset) setPage(1);
  }
  useEffect(()=>{ load(true); }, []);
  useEffect(()=>{ load(); }, [page, pageSize]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/categories', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ code, name }) });
    const j = await res.json();
    if (!res.ok) return showToast(j.error || 'No se pudo crear');
    setCode(''); setName(''); showToast('Categoría creada'); load(true);
  }

  async function toggle(id: string, to: 'ACTIVE'|'INACTIVE') {
    const res = await fetch(`/api/categories/${id}`, { method: 'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ status: to }) });
    if (res.ok) { showToast(to==='ACTIVE'?'Activada':'Desactivada'); load(); }
    else { const j = await res.json(); showToast(j.error || 'Error al actualizar'); }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8">
      {toast && <div className="fixed bottom-6 right-6 rounded-2xl bg-black/80 text-white px-4 py-3 text-sm shadow-xl">{toast}</div>}

      <div className="flex items-center justify-between gap-3">
        <div className="text-xl font-semibold">Categorías</div>
        <div className="flex gap-3">
          <input className="border rounded-2xl px-3 h-11" placeholder="Buscar…" value={q} onChange={e=>setQ(e.target.value)} />
          <button className="rounded-2xl h-11 px-5 text-white" style={{backgroundColor:'#F66161'}} onClick={()=>load(true)}>Buscar</button>
        </div>
      </div>

      <form onSubmit={create} className="rounded-2xl border p-6 bg-white space-y-4">
        <div className="font-semibold">Nueva categoría</div>
        <div className="grid grid-cols-1 lg:grid-cols-6 gap-4">
          <label className="lg:col-span-2 text-sm">
            <span className="block text-gray-600 mb-1">Código</span>
            <input className="w-full border rounded-2xl px-3 h-11" placeholder="LLA/POM/..." value={code} onChange={e=>setCode(e.target.value)} required />
          </label>
          <label className="lg:col-span-3 text-sm">
            <span className="block text-gray-600 mb-1">Nombre</span>
            <input className="w-full border rounded-2xl px-3 h-11" placeholder="Llaves, Pomos…" value={name} onChange={e=>setName(e.target.value)} required />
          </label>
        </div>
        <button className="rounded-2xl px-6 h-11 text-white" style={{backgroundColor:'#F66161'}}>Crear</button>
      </form>

      <div className="rounded-2xl border bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b bg-gray-50">
              <th className="py-3 px-4">Código</th>
              <th className="px-4">Nombre</th>
              <th className="px-4">Estado</th>
              <th className="px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.length===0 && <tr><td colSpan={4} className="py-8 text-center text-gray-500">Sin categorías</td></tr>}
            {rows.map(c=>(
              <tr key={c.id} className="border-b">
                <td className="py-3 px-4">{c.code}</td>
                <td className="px-4">{c.name}</td>
                <td className="px-4">
                  <span className={`px-2 py-1 rounded-2xl text-xs ${c.status==='ACTIVE'?'bg-emerald-50 text-emerald-700':'bg-gray-100 text-gray-600'}`}>{c.status}</span>
                </td>
                <td className="px-4 text-right">
                  {c.status==='ACTIVE' ? (
                    <button className="underline text-rose-600" onClick={()=>toggle(c.id, 'INACTIVE')}>Desactivar</button>
                  ) : (
                    <button className="underline text-emerald-600" onClick={()=>toggle(c.id, 'ACTIVE')}>Activar</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-gray-500">Página {page} de {totalPages} • {total} categorías</div>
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
