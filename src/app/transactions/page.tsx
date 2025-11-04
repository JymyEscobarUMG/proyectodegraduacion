'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { JournalEntry, JournalLine } from '@/types/transaction';
import type { Account } from '@/types/account';

type Option = { value: string; label: string };

const emptyLine = (): JournalLine => ({ accountCode: '', dc: 'D', amount: 0 });

export default function TransactionsPage() {
  // catálogo de cuentas para selects
  const [accounts, setAccounts] = useState<Account[]>([]);
  const accountOpts = useMemo<Option[]>(
    () => accounts
      .filter(a => a.allowPosting && a.status === 'ACTIVE')
      .sort((a,b)=> a.code.localeCompare(b.code, undefined, { numeric:true }))
      .map(a => ({ value: a.code, label: `${a.code} - ${a.name}` })),
    [accounts]
  );
  const nameByCode = useMemo(
  () => new Map(accounts.map(a => [a.code, a.name])),
  [accounts]
);
const DcBadge = ({ dc }: { dc: 'D'|'C' }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded-2xl text-xs font-medium
      ${dc === 'D' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
  >
    {dc === 'D' ? 'Débito' : 'Crédito'}
  </span>
);


  // listado
  const [items, setItems] = useState<JournalEntry[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // formulario
  const today = new Date().toISOString().slice(0,10);
  const [date, setDate] = useState(today);
  const [reference, setReference] = useState('');
  const [memo, setMemo] = useState('');
  const [currency, setCurrency] = useState<'GTQ'|'USD'>('GTQ');
  const [lines, setLines] = useState<JournalLine[]>([emptyLine(), { ...emptyLine(), dc:'C' }]);
  const [toast, setToast] = useState<string | null>(null);

  // totales y estado de “cuadra”
  const totalD = useMemo(() => lines.filter(l=>l.dc==='D').reduce((s,l)=>s + Number(l.amount||0), 0), [lines]);
  const totalC = useMemo(() => lines.filter(l=>l.dc==='C').reduce((s,l)=>s + Number(l.amount||0), 0), [lines]);
  const balanced = Number(totalD.toFixed(2)) === Number(totalC.toFixed(2)) && totalD > 0;

  // cargar cuentas y transacciones
  async function loadTx(reset=false) {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(reset?1:page), pageSize: String(pageSize) });
      const r = await fetch(`/api/transactions?${p.toString()}`);
      const j = await r.json();
      setItems(j.items || []); setTotal(j.total || 0);
      if (reset) setPage(1);
    } finally { setLoading(false); }
  }
  useEffect(()=>{ (async () => {
    const r = await fetch('/api/accounts?pageSize=9999');
    const j = await r.json();
    setAccounts(j.items || []);
  })(); loadTx(true); }, []);
  useEffect(()=>{ loadTx(); }, [page, pageSize]);

  function setLine(i: number, patch: Partial<JournalLine>) {
    setLines(prev => prev.map((l,idx) => idx===i ? { ...l, ...patch } : l));
  }
  function addLine() { setLines(prev => [...prev, emptyLine()]); }
  function removeLine(i: number) {
    setLines(prev => prev.length <= 2 ? prev : prev.filter((_,idx)=> idx!==i));
  }
  function resetForm() {
    setDate(today); setReference(''); setMemo(''); setCurrency('GTQ');
    setLines([emptyLine(), { ...emptyLine(), dc:'C' }]);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!balanced) return setToast('La transacción no cuadra (débitos ≠ créditos).');
    const payload = {
      date, reference, memo, currency,
      lines: lines
        .filter(l => l.accountCode && l.amount > 0)
        .map(l => ({ ...l, amount: Number(l.amount) }))
    };
    const res = await fetch('/api/transactions', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify(payload)
    });
    const j = await res.json();
    if (!res.ok) return setToast(j.error || 'No se pudo guardar');
    setToast('Transacción guardada'); resetForm(); loadTx(true);
  }

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8">
      {toast && (
        <div className="fixed bottom-6 right-6 rounded-2xl bg-black/80 text-white px-4 py-3 text-sm shadow-xl">
          {toast}
        </div>
      )}

      {/* Formulario */}
      <form onSubmit={save} className="rounded-2xl border p-6 bg-white space-y-4">
        <div className="text-lg font-semibold">Nueva Transacción (doble partida)</div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <input type="date" className="lg:col-span-2 border rounded-2xl px-3 h-11"
                 value={date} onChange={e=>setDate(e.target.value)} />
          <input className="lg:col-span-3 border rounded-2xl px-3 h-11"
                 placeholder="Referencia" value={reference} onChange={e=>setReference(e.target.value)} />
          <input className="lg:col-span-6 border rounded-2xl px-3 h-11"
                 placeholder="Glosa/Memo" value={memo} onChange={e=>setMemo(e.target.value)} />
          <select className="lg:col-span-1 border rounded-2xl px-3 h-11"
                  value={currency} onChange={e=>setCurrency(e.target.value as any)}>
            <option value="GTQ">GTQ</option>
            <option value="USD">USD</option>
          </select>
        </div>

        {/* líneas */}
        <div className="space-y-3">
          {lines.map((ln, i) => (
            <div key={i} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <select
                className="md:col-span-5 border rounded-2xl px-3 h-11"
                value={ln.accountCode}
                onChange={e=>setLine(i, { accountCode: e.target.value })}
              >
                <option value="">— Selecciona cuenta —</option>
                {accountOpts.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>

              <select
                className="md:col-span-2 border rounded-2xl px-3 h-11"
                value={ln.dc}
                onChange={e=>setLine(i, { dc: e.target.value as 'D'|'C' })}
              >
                <option value="D">Débito</option>
                <option value="C">Crédito</option>
              </select>

              <input
                type="number" step="0.01" min="0"
                className="md:col-span-3 border rounded-2xl px-3 h-11 text-right"
                value={ln.amount}
                onChange={e=>setLine(i, { amount: Number(e.target.value) })}
                placeholder="0.00"
              />

              <div className="md:col-span-2 flex items-center gap-2">
                <button type="button" className="rounded-2xl border px-3 h-11" onClick={()=>removeLine(i)} disabled={lines.length<=2}>
                  Quitar
                </button>
                {i === lines.length-1 && (
                  <button type="button" className="rounded-2xl px-3 h-11 text-white" style={{ backgroundColor:'#F66161' }} onClick={addLine}>
                    Agregar línea
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Totales y guardar */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 pt-2">
          <div className="text-sm">
            <span>Débitos: <b>Q {totalD.toFixed(2)}</b></span>
            <span className="mx-2">•</span>
            <span>Créditos: <b>Q {totalC.toFixed(2)}</b></span>
            {!balanced && <span className="ml-3 text-red-600">No cuadra</span>}
          </div>
          <div className="flex gap-3">
            <button type="button" className="rounded-2xl border px-5 h-11" onClick={resetForm}>Limpiar</button>
            <button className="rounded-2xl px-6 h-11 text-white disabled:opacity-50"
                    style={{ backgroundColor:'#F66161' }}
                    disabled={!balanced || !reference || !date}>
              Guardar
            </button>
          </div>
        </div>
      </form>

      {/* Listado */}
      <div className="rounded-2xl border bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b bg-gray-50">
              <th className="py-3 px-4">Fecha</th>
              <th className="px-4">Referencia</th>
              <th className="px-4">Glosa</th>
              <th className="px-4">Detalle</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={4} className="py-8 text-center text-gray-500">Cargando…</td></tr>}
            {!loading && items.length===0 && <tr><td colSpan={4} className="py-8 text-center text-gray-500">Sin transacciones</td></tr>}
            {!loading && items.map(t => (
              <tr key={t.id} className="border-b align-top">
                <td className="py-3 px-4">{t.date}</td>
                <td className="px-4">{t.reference}</td>
                <td className="px-4">{t.memo}</td>
                <td className="px-4">
                  <div className="space-y-1">
                    {t.lines.map((l, idx) => (
                      <div key={idx} className="text-gray-700">
                        <DcBadge dc={l.dc} /> • {nameByCode.get(l.accountCode) ?? l.accountCode} • Q {Number(l.amount).toFixed(2)}
                      </div>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* paginación */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">Página {page} de {Math.max(1, Math.ceil(total / pageSize))}</div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">Por página</span>
          <select value={pageSize} onChange={e=>{ setPageSize(Number(e.target.value)); setPage(1); loadTx(); }}
                  className="border rounded-2xl px-3 h-10">
            {[20,50,100].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <button className="rounded-2xl border px-4 h-10 disabled:opacity-50" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page<=1}>← Anterior</button>
          <button className="rounded-2xl border px-4 h-10 disabled:opacity-50" onClick={()=>setPage(p=>p+1)} disabled={page*pageSize>=total}>Siguiente →</button>
        </div>
      </div>
    </div>
  );
}
