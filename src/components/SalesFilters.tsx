'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

export default function SalesFilters({ initial }:{
  initial: { q?: string; from?: string; to?: string; pageSize?: number; sort?: string }
}) {
  const router = useRouter();
  const sp = useSearchParams();

  const [q, setQ] = useState(initial.q ?? '');
  const [from, setFrom] = useState(initial.from ?? '');
  const [to, setTo] = useState(initial.to ?? '');
  const [pageSize, setPageSize] = useState(initial.pageSize ?? 10);
  const [sort, setSort] = useState(initial.sort ?? '-date');

  // Debounce del buscador
  useEffect(() => {
    const t = setTimeout(() => apply({ q }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const apply = useCallback((patch: Partial<{ q: string; from: string; to: string; pageSize: number; sort: string }>) => {
    const params = new URLSearchParams(sp.toString());
    const merged = {
      q: patch.q ?? q,
      from: patch.from ?? from,
      to: patch.to ?? to,
      pageSize: String(patch.pageSize ?? pageSize),
      sort: patch.sort ?? sort,
      page: '1', // al cambiar filtros, resetea a 1
    };
    Object.entries(merged).forEach(([k, v]) => {
      if (v && String(v).length) params.set(k, String(v));
      else params.delete(k);
    });
    router.push(`/sales?${params.toString()}`, { scroll: false });
  }, [router, sp, q, from, to, pageSize, sort]);

  return (
    <div className="grid md:grid-cols-5 gap-3">
      <div className="md:col-span-2">
        <label className="text-xs text-gray-500">Buscar (No., Cliente, NIT)</label>
        <input className="w-full rounded-2xl border px-3 py-2"
               placeholder="Ej: F-2025 o Hernández o 10234567"
               value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div>
        <label className="text-xs text-gray-500">Desde</label>
        <input type="date" className="w-full rounded-2xl border px-3 py-2"
               value={from} onChange={e => { setFrom(e.target.value); apply({ from: e.target.value }); }} />
      </div>
      <div>
        <label className="text-xs text-gray-500">Hasta</label>
        <input type="date" className="w-full rounded-2xl border px-3 py-2"
               value={to} onChange={e => { setTo(e.target.value); apply({ to: e.target.value }); }} />
      </div>
      <div className="flex items-end gap-2">
        <select className="rounded-2xl border px-3 py-2"
                value={sort} onChange={e => { setSort(e.target.value); apply({ sort: e.target.value }); }}>
          <option value="-date">Más recientes</option>
          <option value="date">Más antiguas</option>
          <option value="-total">Total ↓</option>
          <option value="total">Total ↑</option>
          <option value="number">No. ↑</option>
          <option value="-number">No. ↓</option>
        </select>
        <select className="rounded-2xl border px-2 py-2"
                value={pageSize} onChange={e => { const v = Number(e.target.value); setPageSize(v); apply({ pageSize: v }); }}>
          {[10, 25, 50].map(n => <option key={n} value={n}>{n}/página</option>)}
        </select>
      </div>
    </div>
  );
}
