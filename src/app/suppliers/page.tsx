'use client'
import React, { useEffect, useMemo, useState } from 'react';

type SupplierStatus = 'ACTIVE' | 'INACTIVE';
type SupplierCategory = 'FERRETERIA' | 'MATERIALES' | 'LOGISTICA' | 'OTRO';

type Address = { line1?:string; line2?:string; city?:string; state?:string; postalCode?:string };

type Supplier = {
  id: string;
  country: string;
  nit?: string;
  taxIdForeign?: string;
  legalName: string;
  tradeName?: string;
  email: string;
  phone: string;
  address?: Address;
  category: SupplierCategory;
  status: SupplierStatus;
  kind: 'SUPPLIER';
  documents?: string[];
  createdAt: string;
  updatedAt?: string;
};

const emailOk = (s:string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const nitGT = (s:string) => /^[0-9]{8}$/.test(s);
const taxIdFx = (s:string) => /^[A-Za-z0-9]{4,20}$/.test(s);
const phoneGT = (s:string) => /^[0-9]{8}$/.test(s);
const phoneFX = (s:string) => /^[0-9]{8,15}$/.test(s);

export default function SuppliersPage() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [items, setItems] = useState<Supplier[]>([]);
  const [total, setTotal] = useState<number|null>(null);
  const [loading, setLoading] = useState(false);

  // Alta
  const [country, setCountry] = useState('GT');
  const [nit, setNit] = useState('');
  const [taxIdForeign, setTaxIdForeign] = useState('');
  const [legalName, setLegalName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<SupplierCategory>('FERRETERIA');

  // Edición inline
  const [editingId, setEditingId] = useState<string|null>(null);
  const [draft, setDraft] = useState<Partial<Supplier>>({});

  const hasNext = useMemo(() => total != null ? page * pageSize < total : items.length === pageSize, [total, page, pageSize, items]);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch(`/api/suppliers?q=${encodeURIComponent(q)}&page=${page}&pageSize=${pageSize}`);
      const j = await r.json();
      setItems(j.items || []);
      setTotal(typeof j.total === 'number' ? j.total : null);
    } catch (e) {
      console.error(e); alert('No se pudo cargar proveedores');
    } finally {
      setLoading(false);
    }
  }
  useEffect(()=>{ load() }, [page, pageSize]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    // Validaciones mínimas de front
    if (!legalName.trim()) return alert('Razón social requerida');
    if (!emailOk(email)) return alert('Email inválido');
    if (country === 'GT') {
      if (!nitGT(nit)) return alert('NIT inválido (8 dígitos)');
      if (!phoneGT(phone)) return alert('Teléfono inválido en GT (8 dígitos)');
    } else {
      if (!taxIdFx(taxIdForeign)) return alert('ID fiscal inválido (4–20 alfanum)');
      if (!phoneFX(phone)) return alert('Teléfono inválido (8–15 dígitos)');
    }
    const payload:any = {
      country, legalName, tradeName, email, phone, category, kind:'SUPPLIER'
    };
    if (country === 'GT') payload.nit = nit; else payload.taxIdForeign = taxIdForeign;

    const r = await fetch('/api/suppliers', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    if (!r.ok) {
      const j = await r.json().catch(()=>({})); alert(j.error || 'Error al crear'); return;
    }
    // limpiar
    setNit(''); setTaxIdForeign(''); setLegalName(''); setTradeName(''); setEmail(''); setPhone('');
    setCountry('GT'); setCategory('FERRETERIA');
    setPage(1); load();
  }

  function beginEdit(row: Supplier) {
    setEditingId(row.id);
    setDraft({ ...row });
  }

  async function saveEdit(id: string) {
    const p = { ...draft };
    // validations
    if (p.email && !emailOk(String(p.email))) return alert('Email inválido');
    const c = String(p.country ?? items.find(x=>x.id===id)?.country ?? 'GT').toUpperCase();
    if (c === 'GT') {
      if (p.nit && !nitGT(String(p.nit))) return alert('NIT inválido (8 dígitos)');
      if (p.phone && !phoneGT(String(p.phone))) return alert('Teléfono inválido en GT');
    } else {
      if (p.taxIdForeign && !taxIdFx(String(p.taxIdForeign))) return alert('ID fiscal inválido');
      if (p.phone && !phoneFX(String(p.phone))) return alert('Teléfono inválido (8–15)');
    }

    const r = await fetch(`/api/suppliers/${id}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(p) });
    if (!r.ok) {
      const j = await r.json().catch(()=>({})); alert(j.error || 'No se pudo actualizar'); return;
    }
    setEditingId(null);
    load();
  }

  async function toggle(row: Supplier) {
    const r = await fetch(`/api/suppliers/${row.id}`, { method:'DELETE' }); // soft toggle
    if (!r.ok) { alert('No se pudo cambiar estado'); return; }
    load();
  }

  return (
    <div className="space-y-6">
      {/* Buscar y paginar */}
      <div className="flex flex-wrap gap-3 items-center">
        <input className="border rounded-2xl px-3 py-2 min-w-[240px]" placeholder="Buscar…"
               value={q} onChange={e=>setQ(e.target.value)} />
        <button onClick={()=>{ setPage(1); load(); }} className="rounded-2xl px-4 py-2 bg-primary text-white">Buscar</button>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-gray-500">Por página</span>
          <select value={pageSize} onChange={e=>{ setPageSize(Number(e.target.value)); setPage(1); }}
                  className="border rounded-2xl px-3 py-2">
            {[10,20,50].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </div>

      {/* Alta */}
      <form onSubmit={create} className="rounded-2xl border p-6 space-y-4">
        <div className="font-semibold text-lg">Nuevo Proveedor</div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6">
          {/* Country */}
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">País</label>
            <select className="w-full h-11 border rounded-2xl px-3"
              value={country} onChange={e=>setCountry(e.target.value)}>
              {['GT','MX','US','CN','ES','SV','HN','CR','PA','CO'].map(c=><option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* NIT o Tax ID */}
          {country === 'GT' ? (
            <div className="md:col-span-2">
              <label className="text-xs text-gray-600">NIT (8 dígitos)</label>
              <input className="w-full h-11 border rounded-2xl px-3" value={nit}
                onChange={e=>setNit(e.target.value.replace(/[^0-9]/g,'').slice(0,8))} placeholder="12345678" required />
            </div>
          ) : (
            <div className="md:col-span-3">
              <label className="text-xs text-gray-600">ID Fiscal extranjero</label>
              <input className="w-full h-11 border rounded-2xl px-3" value={taxIdForeign}
                onChange={e=>setTaxIdForeign(e.target.value.replace(/[^A-Za-z0-9]/g,'').slice(0,20))}
                placeholder="ABC12345" required />
            </div>
          )}

          {/* Legal/Trade */}
          <div className="md:col-span-3">
            <label className="text-xs text-gray-600">Razón social</label>
            <input className="w-full h-11 border rounded-2xl px-3" value={legalName} onChange={e=>setLegalName(e.target.value)} required />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">Nombre comercial</label>
            <input className="w-full h-11 border rounded-2xl px-3" value={tradeName} onChange={e=>setTradeName(e.target.value)} />
          </div>

          {/* Email / Phone */}
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">Email</label>
            <input className="w-full h-11 border rounded-2xl px-3" value={email} onChange={e=>setEmail(e.target.value)} placeholder="contacto@empresa.com" required />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">Teléfono</label>
            <input className="w-full h-11 border rounded-2xl px-3" value={phone}
              onChange={e=>setPhone(e.target.value.replace(/[^0-9]/g,'').slice(0, country==='GT'?8:15))}
              placeholder={country==='GT' ? '8 dígitos' : '8–15 dígitos'}
              required />
          </div>

          {/* Category */}
          <div className="md:col-span-2">
            <label className="text-xs text-gray-600">Categoría</label>
            <select className="w-full h-11 border rounded-2xl px-3" value={category} onChange={e=>setCategory(e.target.value as SupplierCategory)}>
              {['FERRETERIA','MATERIALES','LOGISTICA','OTRO'].map(c=> <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Botón */}
          <div className="md:col-span-1 flex md:justify-end items-end">
            <button className="w-full md:w-auto h-11 rounded-2xl bg-primary text-white px-6">Crear</button>
          </div>
        </div>

        <div className="text-xs text-gray-500">
          Reglas: GT requiere NIT (8 dígitos) y teléfono de 8 dígitos; para extranjeros, ID fiscal 4–20 alfanum y teléfono 8–15 dígitos.
        </div>
      </form>

      {/* Tabla */}
      <div className="rounded-2xl border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b">
              <th className="py-2 px-3">País</th>
              <th className="px-3">NIT / ID Fiscal</th>
              <th className="px-3">Razón Social</th>
              <th className="px-3">Comercial</th>
              <th className="px-3">Email</th>
              <th className="px-3">Teléfono</th>
              <th className="px-3">Categoría</th>
              <th className="px-3">Estado</th>
              <th className="px-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={9} className="py-6 text-center text-gray-500">Cargando…</td></tr>}
            {!loading && items.length === 0 && <tr><td colSpan={9} className="py-6 text-center text-gray-500">Sin resultados</td></tr>}
            {!loading && items.map(row => {
              const isEdit = editingId === row.id;
              const d = isEdit ? draft : row;
              return (
                <tr key={row.id} className="border-b">
                  <td className="py-2 px-3">{row.country}</td>
                  <td className="px-3">
                    {row.country === 'GT'
                      ? (isEdit
                          ? <input className="border rounded-2xl px-2 py-1 w-28" value={String(d.nit??'')}
                                   onChange={e=>setDraft({ ...d, nit: e.target.value.replace(/[^0-9]/g,'').slice(0,8) })} />
                          : row.nit)
                      : (isEdit
                          ? <input className="border rounded-2xl px-2 py-1 w-40" value={String(d.taxIdForeign??'')}
                                   onChange={e=>setDraft({ ...d, taxIdForeign: e.target.value.replace(/[^A-Za-z0-9]/g,'').slice(0,20) })} />
                          : row.taxIdForeign)}
                  </td>
                  <td className="px-3">
                    {isEdit
                      ? <input className="border rounded-2xl px-2 py-1 w-56" value={String(d.legalName??'')}
                               onChange={e=>setDraft({ ...d, legalName: e.target.value })} />
                      : row.legalName}
                  </td>
                  <td className="px-3">
                    {isEdit
                      ? <input className="border rounded-2xl px-2 py-1 w-40" value={String(d.tradeName??'')}
                               onChange={e=>setDraft({ ...d, tradeName: e.target.value })} />
                      : (row.tradeName || '—')}
                  </td>
                  <td className="px-3">
                    {isEdit
                      ? <input className="border rounded-2xl px-2 py-1 w-52" value={String(d.email??'')}
                               onChange={e=>setDraft({ ...d, email: e.target.value })} />
                      : row.email}
                  </td>
                  <td className="px-3">
                    {isEdit
                      ? <input className="border rounded-2xl px-2 py-1 w-32" value={String(d.phone??'')}
                               onChange={e=>setDraft({ ...d, phone: e.target.value.replace(/[^0-9]/g,'').slice(0, row.country==='GT'?8:15) })} />
                      : row.phone}
                  </td>
                  <td className="px-3">{row.category}</td>
                  <td className="px-3">
                    <span className={`px-2 py-1 rounded-2xl text-xs ${row.status==='ACTIVE'?'bg-green-100 text-green-700':'bg-gray-100 text-gray-700'}`}>
                      {row.status==='ACTIVE'?'Activo':'Inactivo'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {!isEdit ? (
                      <div className="flex gap-3 justify-end">
                        <button className="text-primary underline text-xs" onClick={()=>{ setEditingId(row.id); setDraft({ ...row }); }}>Editar</button>
                        <button className="text-red-600 underline text-xs" onClick={()=>toggle(row)}>
                          {row.status==='ACTIVE' ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-3 justify-end">
                        <button className="text-primary underline text-xs" onClick={()=>saveEdit(row.id)}>Guardar</button>
                        <button className="text-gray-600 underline text-xs" onClick={()=>setEditingId(null)}>Cancelar</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">
          Página {page}{total!=null ? ` de ${Math.max(1, Math.ceil(total/pageSize))}` : ''}
        </div>
        <div className="flex gap-2">
          <button className="rounded-2xl border px-3 py-1 disabled:opacity-50"
                  onClick={()=>setPage(p=>Math.max(1, p-1))} disabled={page<=1}>← Anterior</button>
          <button className="rounded-2xl border px-3 py-1 disabled:opacity-50"
                  onClick={()=>setPage(p=>p+1)} disabled={!hasNext}>Siguiente →</button>
        </div>
      </div>
    </div>
  );
}
