'use client';

import React, { useEffect, useMemo, useState } from 'react';

/** ===== Tipos locales mínimos ===== */
type Kind = 'AR' | 'AP';
type Currency = 'GTQ' | 'USD';
type DocStatus = 'OPEN' | 'PARTIAL' | 'CLOSED';

type Account = {
  id: string;
  code: string;
  name: string;
  allowPosting: boolean;
  status: 'ACTIVE'|'INACTIVE';
};

type Invoice = {
  id: string;
  kind: Kind;
  ref: string;
  date: string;
  partyId: string;
  partyName?: string;
  currency: Currency;
  amount: number;
  applied: number;
  balance: number;
  status: DocStatus;
  arAccount?: string;
  apAccount?: string;
  revAccount?: string;
  expAccount?: string;
  memo?: string;
  createdAt: string;
};

type Prefs = {
  arAccount: string;
  apAccount: string;
  revAccountDefault: string;
  expAccountDefault: string;
  cashAccountDefault: string;
};

const defaultPrefs: Prefs = {
  arAccount: '1.2.01',
  apAccount: '2.1.01',
  revAccountDefault: '4.1.01',
  expAccountDefault: '5.2.04',
  cashAccountDefault: '1.1.01',
};

export default function InvoicesPage() {
  /** ===== Estado base ===== */
  const [kind, setKind] = useState<Kind>('AR');
  const [prefs, setPrefs] = useState<Prefs>(defaultPrefs);

  // Catálogos
  const [accounts, setAccounts] = useState<Account[]>([]);
  const postable = useMemo(
    () => accounts.filter(a => a.allowPosting && a.status === 'ACTIVE')
                  .sort((a,b)=> a.code.localeCompare(b.code, undefined, { numeric:true })),
    [accounts]
  );
  const accountOptions = useMemo(
    () => postable.map(a => ({ value: a.code, label: `${a.code} - ${a.name}` })),
    [postable]
  );
  const nameByCode = useMemo(() => new Map(accounts.map(a => [a.code, a.name])), [accounts]);

  // Parties: clientes o proveedores según tipo
  const [parties, setParties] = useState<{value:string; label:string}[]>([]);

  // Listado paginado
  const [rows, setRows] = useState<Invoice[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<DocStatus | ''>('');
  const [loading, setLoading] = useState(false);

  // Crear factura
  const [partyId, setPartyId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));
  const [currency, setCurrency] = useState<Currency>('GTQ');
  const [ref, setRef] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [bridgeAcc, setBridgeAcc] = useState<string>('1.2.01'); // AR/AP
  const [contraAcc, setContraAcc] = useState<string>('4.1.01'); // Rev/Exp
  const [memo, setMemo] = useState('');

  // Aplicar cobro/pago
  const [targetId, setTargetId] = useState('');
  const [applyDate, setApplyDate] = useState(new Date().toISOString().slice(0,10));
  const [applyRef, setApplyRef] = useState('');
  const [applyAmount, setApplyAmount] = useState<number>(0);
  const [cashAcc, setCashAcc] = useState<string>('1.1.01');

  // UI
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (t:string) => { setToast(t); setTimeout(()=>setToast(null), 2400); };

  /** ===== Cargas iniciales ===== */
  useEffect(() => {
    (async () => {
      try {
        const acc = await fetch('/api/accounts?pageSize=9999').then(r=>r.json());
        setAccounts(acc.items || []);

        // prefs opcionales (si no tienes /api/prefs, ignora error)
        try {
          const pr = await fetch('/api/prefs').then(r=>r.json());
          setPrefs({ ...defaultPrefs, ...(pr || {}) });
        } catch {}
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  // Ajusta cuentas por defecto al cambiar tipo
  useEffect(() => {
    if (kind === 'AR') {
      setBridgeAcc(prefs.arAccount);
      setContraAcc(prefs.revAccountDefault);
    } else {
      setBridgeAcc(prefs.apAccount);
      setContraAcc(prefs.expAccountDefault);
    }
    setTargetId('');
  }, [kind, prefs]);

  // Carga de parties según tipo
  async function loadParties(k: Kind) {
    const url = k === 'AR'
      ? '/api/customers?pageSize=9999&status=ACTIVE'
      : '/api/suppliers?pageSize=9999&status=ACTIVE';
    const j = await fetch(url).then(r=>r.json());
    const items = (j.items || j) as any[];
    const opts = items.map(p => ({
      value: p.id,
      label: k==='AR'
        ? ([p.firstName, p.lastName].filter(Boolean).join(' ') || p.legalName || p.id)
        : (p.tradeName || p.legalName || p.id)
    }));
    setParties(opts);
  }

  // Cargar facturas
  async function loadInvoices(k: Kind, pg = page, qs = q, st = status) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        kind: k,
        page: String(pg),
        pageSize: String(pageSize),
      });
      if (qs) params.set('q', qs);
      if (st) params.set('status', st);
      const j = await fetch(`/api/invoices?${params}`).then(r=>r.json());
      setRows(j.items || []); setTotal(j.total || 0);
    } finally { setLoading(false); }
  }

  useEffect(()=>{ loadParties(kind); loadInvoices(kind, 1); setPage(1); }, [kind]);
  useEffect(()=>{ loadInvoices(kind, page); }, [page, pageSize]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  /** ===== Crear factura ===== */
  async function createInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!partyId || !ref || amount <= 0) return showToast('Completa Parte, Referencia y Monto > 0');
    const payload: any = { kind, date, ref, partyId, currency, amount, memo };
    if (kind === 'AR') { payload.arAccount = bridgeAcc; payload.revAccount = contraAcc; }
    else { payload.apAccount = bridgeAcc; payload.expAccount = contraAcc; }
    const res = await fetch('/api/invoices', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify(payload)
    });
    const j = await res.json();
    if (!res.ok) return showToast(j.error || 'No se pudo crear');
    showToast('Factura creada');
    setRef(''); setAmount(0); setMemo('');
    loadInvoices(kind, 1); setPage(1);
  }

  /** ===== Aplicar cobro/pago ===== */
  async function applyPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!targetId || applyAmount <= 0) return showToast('Selecciona documento y monto > 0');
    const payload = {
      docId: targetId,
      date: applyDate,
      ref: applyRef || `APP-${Date.now()}`,
      amount: applyAmount,
      cashAccount: cashAcc
    };
    const url = kind === 'AR' ? '/api/receivables/apply' : '/api/payables/apply';
    const res = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    const j = await res.json();
    if (!res.ok) return showToast(j.error || 'No se pudo aplicar');
    showToast(kind === 'AR' ? 'Cobro aplicado' : 'Pago aplicado');
    setApplyRef(''); setApplyAmount(0);
    loadInvoices(kind, page);
  }

  /** ===== UI helpers ===== */
  const money = (n:number) => `Q ${Number(n||0).toFixed(2)}`;
  const statusBadge = (s: DocStatus) =>
    <span className={`px-2 py-1 rounded-2xl text-xs ${s==='OPEN'?'bg-amber-50 text-amber-700': s==='PARTIAL'?'bg-blue-50 text-blue-700':'bg-emerald-50 text-emerald-700'}`}>{s}</span>;

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8">
      {toast && (
        <div className="fixed bottom-6 right-6 rounded-2xl bg-black/80 text-white px-4 py-3 text-sm shadow-xl">{toast}</div>
      )}

      {/* Header filtros */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">Tipo:</span>
          <select value={kind} onChange={e=>setKind(e.target.value as Kind)} className="border rounded-2xl px-3 h-11">
            <option value="AR">CxC (Clientes)</option>
            <option value="AP">CxP (Proveedores)</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-3">
          <input className="border rounded-2xl px-3 h-11 min-w-[220px]" placeholder="Buscar por referencia o memo…" value={q} onChange={e=>setQ(e.target.value)} />
          <select className="border rounded-2xl px-3 h-11" value={status} onChange={e=>setStatus(e.target.value as DocStatus | '')}>
            <option value="">Todos</option>
            <option value="OPEN">Abiertos</option>
            <option value="PARTIAL">Parciales</option>
            <option value="CLOSED">Cerrados</option>
          </select>
          <button className="rounded-2xl h-11 px-5 text-white" style={{ backgroundColor:'#F66161' }}
                  onClick={()=>{ setPage(1); loadInvoices(kind, 1, q, status); }}>
            Buscar
          </button>
        </div>
      </div>

      {/* Crear factura */}
      <form onSubmit={createInvoice} className="rounded-2xl border p-6 bg-white space-y-4">
        <div className="font-semibold">Nueva factura ({kind === 'AR' ? 'Cliente' : 'Proveedor'})</div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Parte */}
          <select className="lg:col-span-3 border rounded-2xl px-3 h-11"
                  value={partyId} onChange={e=>setPartyId(e.target.value)}>
            <option value="">{kind==='AR' ? 'Cliente' : 'Proveedor'}</option>
            {parties.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>

          <input type="date" className="lg:col-span-2 border rounded-2xl px-3 h-11" value={date} onChange={e=>setDate(e.target.value)} />

          <select className="lg:col-span-1 border rounded-2xl px-3 h-11" value={currency} onChange={e=>setCurrency(e.target.value as Currency)}>
            <option value="GTQ">GTQ</option><option value="USD">USD</option>
          </select>

          <input className="lg:col-span-2 border rounded-2xl px-3 h-11" placeholder="Referencia" value={ref} onChange={e=>setRef(e.target.value)} />
          <input type="number" min="0" step="0.01" className="lg:col-span-1 border rounded-2xl px-3 h-11 text-right"
                 value={amount} onChange={e=>setAmount(Number(e.target.value))} placeholder="0.00" />
          <input className="lg:col-span-3 border rounded-2xl px-3 h-11" placeholder="Glosa/Memo (opcional)" value={memo} onChange={e=>setMemo(e.target.value)} />

          {/* Cuenta puente (AR/AP) */}
          <select className="lg:col-span-3 border rounded-2xl px-3 h-11" value={bridgeAcc} onChange={e=>setBridgeAcc(e.target.value)}>
            <option value="">{kind==='AR' ? 'Cuenta por Cobrar (AR)' : 'Cuenta por Pagar (AP)'}</option>
            {accountOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>

          {/* Contra (Ingresos o Gasto/Inventario) */}
          <select className="lg:col-span-3 border rounded-2xl px-3 h-11" value={contraAcc} onChange={e=>setContraAcc(e.target.value)}>
            <option value="">{kind==='AR' ? 'Cuenta de Ingresos' : 'Cuenta de Gastos/Inventario'}</option>
            {accountOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>

          <div className="lg:col-span-12">
            <button className="w-full sm:w-auto rounded-2xl px-6 h-11 text-white" style={{ backgroundColor:'#F66161' }}>Crear</button>
          </div>
        </div>
        <div className="text-xs text-gray-500">
          {kind === 'AR'
            ? <>Se registrará <b>Débito</b> a {nameByCode.get(bridgeAcc) ?? bridgeAcc} y <b>Crédito</b> a {nameByCode.get(contraAcc) ?? contraAcc}.</>
            : <>Se registrará <b>Débito</b> a {nameByCode.get(contraAcc) ?? contraAcc} y <b>Crédito</b> a {nameByCode.get(bridgeAcc) ?? bridgeAcc}.</>}
        </div>
      </form>

      {/* Tabla */}
      <div className="rounded-2xl border bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b bg-gray-50">
              <th className="py-3 px-4">Ref</th>
              <th className="px-4">Fecha</th>
              <th className="px-4">{kind==='AR'?'Cliente':'Proveedor'}</th>
              <th className="px-4">Monto</th>
              <th className="px-4">Aplicado</th>
              <th className="px-4">Saldo</th>
              <th className="px-4">Estado</th>
              <th className="px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={8} className="py-8 text-center text-gray-500">Cargando…</td></tr>}
            {!loading && rows.length===0 && <tr><td colSpan={8} className="py-8 text-center text-gray-500">Sin documentos</td></tr>}
            {!loading && rows.map(d => (
              <tr key={d.id} className="border-b">
                <td className="py-3 px-4">{d.ref}</td>
                <td className="px-4">{d.date}</td>
                <td className="px-4">{d.partyName ?? d.partyId}</td>
                <td className="px-4">{money(d.amount)}</td>
                <td className="px-4">{money(d.applied)}</td>
                <td className="px-4">{money(d.balance)}</td>
                <td className="px-4">{statusBadge(d.status)}</td>
                <td className="px-4 text-right">
                  <button className="underline" style={{ color:'#F66161' }} onClick={()=>setTargetId(d.id)}>Aplicar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-sm text-gray-500">Página {page} de {totalPages} • {total} documentos</div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">Por página</span>
          <select className="border rounded-2xl px-3 h-10" value={pageSize} onChange={e=>{ setPageSize(Number(e.target.value)); setPage(1); loadInvoices(kind, 1); }}>
            {[10,20,50].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <button className="rounded-2xl border px-4 h-10 disabled:opacity-50" disabled={page<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}>← Anterior</button>
          <button className="rounded-2xl border px-4 h-10 disabled:opacity-50" disabled={page>=totalPages} onClick={()=>setPage(p=>p+1)}>Siguiente →</button>
        </div>
      </div>

      {/* Aplicar cobro/pago */}
      <form onSubmit={applyPayment} className="rounded-2xl border p-6 bg-white space-y-4">
        <div className="font-semibold">Aplicar {kind==='AR' ? 'cobro' : 'pago'}</div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <input className="lg:col-span-4 border rounded-2xl px-3 h-11" placeholder="Documento (selecciona 'Aplicar' en la tabla)" value={targetId} onChange={e=>setTargetId(e.target.value)} />
          <input type="date" className="lg:col-span-2 border rounded-2xl px-3 h-11" value={applyDate} onChange={e=>setApplyDate(e.target.value)} />
          <input className="lg:col-span-3 border rounded-2xl px-3 h-11" placeholder="Referencia" value={applyRef} onChange={e=>setApplyRef(e.target.value)} />
          <input type="number" min="0" step="0.01" className="lg:col-span-2 border rounded-2xl px-3 h-11 text-right" value={applyAmount} onChange={e=>setApplyAmount(Number(e.target.value))} placeholder="0.00" />
          <select className="lg:col-span-3 border rounded-2xl px-3 h-11" value={cashAcc} onChange={e=>setCashAcc(e.target.value)}>
            <option value="">{kind==='AR' ? 'Cuenta de Caja/Banco (Débito)' : 'Cuenta de Caja/Banco (Crédito)'}</option>
            {accountOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <button className="rounded-2xl px-6 h-11 text-white" style={{ backgroundColor:'#F66161' }}>
          Aplicar
        </button>
      </form>
    </div>
  );
}
