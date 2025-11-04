'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { Account, AccountClass, NormalBalance } from '@/types/account';

// === i18n simple (ES) ===
const CLASS_LABEL_ES: Record<AccountClass, string> = {
  ASSET: 'Activo',
  LIABILITY: 'Pasivo',
  EQUITY: 'Patrimonio',
  REVENUE: 'Ingreso',
  EXPENSE: 'Gasto',
};
const NB_LABEL_ES: Record<NormalBalance, string> = {
  DEBIT: 'Débito',
  CREDIT: 'Crédito',
};
const classLabelEs = (c: AccountClass) => CLASS_LABEL_ES[c] ?? String(c);
const nbLabelEs = (n: NormalBalance) => NB_LABEL_ES[n] ?? String(n);

// Lista de clases disponible en UI
const CLASSES: AccountClass[] = ['ASSET','LIABILITY','EQUITY','REVENUE','EXPENSE'];

export default function AccountsPage() {
  // Filtros/listado
  const [q, setQ] = useState('');
  const [klass, setKlass] = useState<AccountClass | ''>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [items, setItems] = useState<Account[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // Alta
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [cls, setCls] = useState<AccountClass>('ASSET');
  const [allowPosting, setAllowPosting] = useState(true);

  // Subcuenta (modal simple)
  const [showSub, setShowSub] = useState(false);
  const [parentForSub, setParentForSub] = useState<Account | null>(null);
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');

  // Edición inline
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<Account>>({});
  const [toast, setToast] = useState<string | null>(null);

  async function load(reset=false) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        page: String(reset ? 1 : page),
        pageSize: String(pageSize),
      });
      if (klass) params.set('class', klass);
      const r = await fetch(`/api/accounts?${params.toString()}`);
      const j = await r.json();
      setItems(j.items || []);
      setTotal(j.total || 0);
      if (reset) setPage(1);
    } catch (e: any) {
      setToast(e?.message ?? 'Error cargando cuentas');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(true); }, []);      // primera carga
  useEffect(() => { load(true); }, [klass]); // cambio de clase
  useEffect(() => { load(); }, [page, pageSize]); // paginado

  const hasNext = useMemo(() => page * pageSize < total, [page, pageSize, total]);

  // Crear cuenta
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      return setToast('Código y nombre son requeridos');
    }
    const res = await fetch('/api/accounts', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ code, name, class: cls, allowPosting })
    });
    const j = await res.json();
    if (!res.ok) return setToast(j.error || 'Error al crear cuenta');
    setCode(''); setName(''); setAllowPosting(true); setCls('ASSET');
    setToast('Cuenta creada');
    load(true);
  }

  // Subcuenta
  function startSub(parent: Account) {
    setParentForSub(parent);
    setSubCode(parent.code + '.');
    setSubName('');
    setShowSub(true);
  }
  async function createSub(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/accounts', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        code: subCode,
        name: subName,
        class: parentForSub!.class,
        parentCode: parentForSub!.code,
        allowPosting: true
      })
    });
    const j = await res.json();
    if (!res.ok) return setToast(j.error || 'Error al crear subcuenta');
    setShowSub(false);
    setToast('Subcuenta creada');
    load(true);
  }

  // Editar
  function beginEdit(row: Account) {
    setEditing(row.id);
    setDraft({ ...row });
  }
  async function saveEdit(id: string) {
    const res = await fetch(`/api/accounts/${id}`, {
      method:'PUT',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        name: draft.name,
        allowPosting: draft.allowPosting,
        status: draft.status
      })
    });
    const j = await res.json();
    if (!res.ok) return setToast(j.error || 'No se pudo actualizar');
    setEditing(null);
    setToast('Cuenta actualizada');
    load();
  }

  // Activar / Desactivar (soft delete)
  async function toggle(row: Account) {
    const res = await fetch(`/api/accounts/${row.id}`, { method:'DELETE' });
    const j = await res.json();
    if (!res.ok) return setToast(j.error || 'No se pudo cambiar estado');
    setToast(j.status === 'ACTIVE' ? 'Cuenta activada' : 'Cuenta desactivada');
    load();
  }

  return (
    <div className="space-y-8 p-4 md:p-6 lg:p-8">
      {/* Toast simple */}
      {toast && (
        <div
          className="rounded-2xl px-4 py-3 text-sm bg-black/80 text-white fixed bottom-6 right-6 shadow-xl"
          onAnimationEnd={() => setTimeout(() => setToast(null), 2500)}
        >
          {toast}
        </div>
      )}

      {/* Header / filtros */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="text-2xl font-semibold">Plan de Cuentas</div>
        <div className="flex flex-wrap gap-3">
          <input
            className="border rounded-2xl px-3 h-11 min-w-[240px]"
            placeholder="Buscar por código o nombre…"
            value={q}
            onChange={(e)=>setQ(e.target.value)}
          />
          <select
            value={klass}
            onChange={e=>setKlass(e.target.value as AccountClass | '')}
            className="border rounded-2xl px-3 h-11"
          >
            <option value="">Todas las clases</option>
            {CLASSES.map(c => <option key={c} value={c}>{classLabelEs(c)}</option>)}
          </select>
          <button
            onClick={()=>load(true)}
            className="rounded-2xl h-11 px-5 text-white"
            style={{ backgroundColor: '#F66161' }} // usa tu bg-primary si ya la tienes
          >
            Buscar
          </button>
        </div>
      </div>

      {/* Alta */}
      <form onSubmit={create} className="rounded-2xl border p-6 space-y-5 bg-white">
        <div className="font-semibold text-lg">Nueva Cuenta</div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6">
          <input
            className="md:col-span-3 border rounded-2xl px-3 h-11"
            placeholder="Código (1.1.01)"
            value={code}
            onChange={e=>setCode(e.target.value)}
          />
          <input
            className="md:col-span-5 border rounded-2xl px-3 h-11"
            placeholder="Nombre"
            value={name}
            onChange={e=>setName(e.target.value)}
          />
          <select
            className="md:col-span-2 border rounded-2xl px-3 h-11"
            value={cls}
            onChange={e=>setCls(e.target.value as AccountClass)}
          >
            {CLASSES.map(c => <option key={c} value={c}>{classLabelEs(c)}</option>)}
          </select>
          <label className="md:col-span-1 inline-flex items-center gap-2 text-sm px-1">
            <input
              type="checkbox"
              checked={allowPosting}
              onChange={e=>setAllowPosting(e.target.checked)}
            />
            Asentable
          </label>
          <button
            className="md:col-span-1 h-11 rounded-2xl text-white"
            style={{ backgroundColor: '#F66161' }}
          >
            Crear
          </button>
        </div>
        <div className="text-xs text-gray-500">
          Si el código es jerárquico (ej. 1.1.01), el padre debe existir y no permitir asientos.
        </div>
      </form>

      {/* Tabla */}
      <div className="rounded-2xl border overflow-x-auto bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b bg-gray-50">
              <th className="py-3 px-4">Código</th>
              <th className="px-4">Nombre</th>
              <th className="px-4">Clase</th>
              <th className="px-4">Asentable</th>
              <th className="px-4">Naturaleza</th>
              <th className="px-4">Estado</th>
              <th className="px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-gray-500">Cargando…</td>
              </tr>
            )}
            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-gray-500">Sin resultados</td>
              </tr>
            )}
            {!loading && items.map(row => {
              const isEdit = editing === row.id;
              const d = isEdit ? (draft as Account) : row;
              return (
                <tr key={row.id} className="border-b">
                  <td className="py-3 px-4">{row.code}</td>
                  <td className="px-4">
                    {isEdit ? (
                      <input
                        className="border rounded-2xl px-2 py-1 w-72"
                        value={String(d.name ?? '')}
                        onChange={e=>setDraft({ ...d, name: e.target.value })}
                      />
                    ) : row.name}
                  </td>
                  <td className="px-4">{classLabelEs(row.class)}</td>
                  <td className="px-4">
                    {isEdit ? (
                      <input
                        type="checkbox"
                        checked={Boolean(d.allowPosting)}
                        onChange={e=>setDraft({ ...d, allowPosting: e.target.checked })}
                      />
                    ) : (row.allowPosting ? 'Sí' : 'No')}
                  </td>
                  <td className="px-4">{nbLabelEs(row.normalBalance)}</td>
                  <td className="px-4">
                    <span
                      className={`px-2 py-1 rounded-2xl text-xs ${
                        row.status === 'ACTIVE'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {row.status === 'ACTIVE' ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex gap-3 justify-end">
                      <button
                        className="underline text-xs"
                        style={{ color: '#F66161' }}
                        onClick={()=>startSub(row)}
                      >
                        + Subcuenta
                      </button>
                      {!isEdit ? (
                        <button
                          className="underline text-xs"
                          style={{ color: '#F66161' }}
                          onClick={()=>beginEdit(row)}
                        >
                          Editar
                        </button>
                      ) : (
                        <>
                          <button
                            className="underline text-xs"
                            style={{ color: '#F66161' }}
                            onClick={()=>saveEdit(row.id)}
                          >
                            Guardar
                          </button>
                          <button
                            className="underline text-xs text-gray-600"
                            onClick={()=>setEditing(null)}
                          >
                            Cancelar
                          </button>
                        </>
                      )}
                      <button
                        className="underline text-xs text-red-600"
                        onClick={()=>toggle(row)}
                      >
                        {row.status === 'ACTIVE' ? 'Desactivar' : 'Activar'}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-sm text-gray-500">
          Página {page} de {Math.max(1, Math.ceil(total / pageSize))} • {total} cuentas
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Por página</span>
            <select
              value={pageSize}
              onChange={e => { setPageSize(Number(e.target.value)); setPage(1); load(); }}
              className="border rounded-2xl px-3 h-10"
            >
              {[20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              className="rounded-2xl border px-4 h-10 disabled:opacity-50"
              onClick={()=>setPage(p=>Math.max(1, p-1))}
              disabled={page <= 1}
            >
              ← Anterior
            </button>
            <button
              className="rounded-2xl border px-4 h-10 disabled:opacity-50"
              onClick={()=>setPage(p=>p+1)}
              disabled={!hasNext}
            >
              Siguiente →
            </button>
          </div>
        </div>
      </div>

      {/* Modal subcuenta */}
      {showSub && parentForSub && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center p-4 z-50">
          <form onSubmit={createSub} className="bg-white rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl">
            <div className="font-semibold">
              Nueva subcuenta de{' '}
              <span className="font-semibold" style={{ color: '#F66161' }}>
                {parentForSub.code} — {parentForSub.name}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3">
              <input
                className="border rounded-2xl px-3 h-11 w-full"
                value={subCode}
                onChange={e=>setSubCode(e.target.value)}
                placeholder={`${parentForSub.code}.xx`}
              />
              <input
                className="border rounded-2xl px-3 h-11 w-full"
                value={subName}
                onChange={e=>setSubName(e.target.value)}
                placeholder="Nombre de subcuenta"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" className="rounded-2xl border px-4 h-11" onClick={()=>setShowSub(false)}>
                Cancelar
              </button>
              <button className="rounded-2xl px-5 h-11 text-white" style={{ backgroundColor: '#F66161' }}>
                Crear
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
