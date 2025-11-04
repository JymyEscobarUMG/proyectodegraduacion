'use client'
import React, { useEffect, useState } from 'react';

export default function Page() {
  const [q, setQ] = useState('');
  const [data, setData] = useState<any>({ items: [] });
  const [form, setForm] = useState<any>({ year: 2025, costCenter:'GENERAL', accountCode:'5.1.01', amount:0 });

  const load = async () => {
    const res = await fetch(`/api/budgets?q=${encodeURIComponent(q)}`);
    setData(await res.json());
  };
  useEffect(()=>{ load() },[]);

  const submit = async (e:any) => {
    e.preventDefault();
    const r = await fetch('/api/budgets', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ ...form, year: Number(form.year), amount: Number(form.amount) }) });
    if (r.ok) { setForm({ year: 2025, costCenter:'GENERAL', accountCode:'5.1.01', amount:0 }); load(); }
    else alert((await r.json()).error || 'Error');
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input className="border rounded-2xl px-3 py-2" placeholder="Buscar..." value={q} onChange={e=>setQ(e.target.value)} />
        <button onClick={load} className="rounded-2xl px-4 py-2 bg-primary text-white">Buscar</button>
      </div>

      <form onSubmit={submit} className="rounded-2xl border p-4 space-y-2">
        <div className="font-semibold">Nueva línea de presupuesto</div>
        <div className="grid grid-cols-4 gap-2">
          <input className="border rounded-2xl px-3 py-2" placeholder="Año" value={form.year} onChange={e=>setForm({...form, year:e.target.value})} />
          <input className="border rounded-2xl px-3 py-2" placeholder="Centro de costo" value={form.costCenter} onChange={e=>setForm({...form, costCenter:e.target.value})} />
          <input className="border rounded-2xl px-3 py-2" placeholder="Cuenta (code)" value={form.accountCode} onChange={e=>setForm({...form, accountCode:e.target.value})} />
          <input className="border rounded-2xl px-3 py-2" placeholder="Monto" value={form.amount} onChange={e=>setForm({...form, amount:e.target.value})} />
          <button className="rounded-2xl bg-primary text-white px-4">Crear</button>
        </div>
      </form>

      <table className="w-full text-sm">
        <thead><tr className="text-left border-b"><th>Año</th><th>CC</th><th>Cuenta</th><th>Monto</th></tr></thead>
        <tbody>
          {data.items.map((a:any)=>(
            <tr key={a.id} className="border-b">
              <td className="py-2">{a.year}</td>
              <td>{a.costCenter}</td>
              <td>{a.accountCode}</td>
              <td>Q {Number(a.amount).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
