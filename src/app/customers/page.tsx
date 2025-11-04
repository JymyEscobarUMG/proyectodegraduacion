'use client'
import React, { useEffect, useMemo, useState } from 'react'

type CustomerProfile = 'NORMAL' | 'MOROSO' | 'PROBLEMATICO' | 'IMPORTANTE'
type Status = 'ACTIVE' | 'INACTIVE'

type Customer = {
  id: string
  nit: string
  firstName: string
  lastName: string
  name?: string
  email: string
  phone: string
  status: Status
  profile: CustomerProfile
  creditBalance: number
  kind: 'CUSTOMER'
  createdAt?: string
}

const nitOk = (s: string) => /^[0-9]{8}$/.test(s)
const phoneOk = (s: string) => /^[0-9]{8}$/.test(s)
const emailOk = (s: string) => /^[^@\s]+@(?:gmail\.com|outlook\.com)$/.test(s)

const slug = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ñ/gi, 'n')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase()

const suggestEmail = (firstName: string, lastName: string, domain: 'gmail.com' | 'outlook.com') =>
  `${slug(firstName)}.${slug(lastName)}@${domain}`

export default function CustomersPage() {
  const [q, setQ] = useState('')
  const [items, setItems] = useState<Customer[]>([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  // alta
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [nit, setNit] = useState('')
  const [phone, setPhone] = useState('')
  const [domain, setDomain] = useState<'gmail.com' | 'outlook.com'>('gmail.com')
  const emailSuggested = useMemo(() => suggestEmail(firstName, lastName, domain), [firstName, lastName, domain])
  const [email, setEmail] = useState('')

  // edición
  const [editingId, setEditingId] = useState<string | null>(null)
  const [rowDraft, setRowDraft] = useState<Partial<Customer>>({})
  const [creditInput, setCreditInput] = useState<Record<string, string>>({}) // por id

  const hasNext = useMemo(() => {
    if (total != null) return page * pageSize < total
    return items.length === pageSize // fallback si la API no manda total
  }, [total, page, pageSize, items])

  async function load() {
    setLoading(true)
    try {
      const res = await fetch(`/api/customers?q=${encodeURIComponent(q)}&page=${page}&pageSize=${pageSize}`)
      const j = await res.json()
      // Estructura esperada: { items, total, page, pageSize } (si no viene total, funciona igual)
      setItems(j.items || [])
      setTotal(typeof j.total === 'number' ? j.total : null)
    } catch (e) {
      console.error(e)
      alert('No se pudo cargar clientes')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [page, pageSize]) // carga inicial y cambios de página/tamaño

  // --------- acciones -----------
  async function create(e: React.FormEvent) {
    e.preventDefault()
    const payload: Partial<Customer> = {
      nit, firstName, lastName,
      name: `${firstName} ${lastName}`.trim(),
      email: email || emailSuggested,
      phone,
      status: 'ACTIVE',
      profile: 'NORMAL',
      creditBalance: 0,
      kind: 'CUSTOMER'
    }

    // validaciones cliente
    if (!nitOk(payload.nit!)) return alert('NIT inválido: 8 dígitos sin guion')
    if (!phoneOk(payload.phone!)) return alert('Teléfono inválido: 8 dígitos sin símbolos')
    if (!emailOk(payload.email!)) return alert('Email inválido. Solo gmail.com u outlook.com')
    if (!payload.firstName || !payload.lastName) return alert('Nombre y Apellidos son requeridos')

    try {
      const r = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (!r.ok) {
        const j = await r.json().catch(() => ({}))
        throw new Error(j.error || 'Error al crear')
      }
      // limpiar form
      setFirstName(''); setLastName(''); setNit(''); setPhone(''); setEmail('')
      // recargar
      setPage(1); await load()
    } catch (e: any) {
      alert(e.message || 'Error')
    }
  }

  function beginEdit(row: Customer) {
    setEditingId(row.id)
    setRowDraft({
      ...row,
      // seguridad: deja editable solo lo que necesitas
      nit: row.nit,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone,
      profile: row.profile
    })
  }

  async function saveEdit(id: string) {
    const patch: Partial<Customer> = { ...rowDraft }
    if (patch.nit && !nitOk(patch.nit)) return alert('NIT inválido: 8 dígitos')
    if (patch.phone && !phoneOk(patch.phone)) return alert('Teléfono inválido: 8 dígitos')
    if (patch.email && !emailOk(patch.email)) return alert('Email inválido (gmail/outlook)')
    if ((patch.firstName && !patch.firstName.trim()) || (patch.lastName && !patch.lastName.trim()))
      return alert('Nombre y Apellidos no pueden ir vacíos')
    // si cambia nombres, refrescamos name
    if ((patch.firstName || patch.lastName) && items.length) {
      const original = items.find(x => x.id === id)
      const first = patch.firstName ?? original?.firstName ?? ''
      const last = patch.lastName ?? original?.lastName ?? ''
      patch.name = `${first} ${last}`.trim()
    }
    try {
      const r = await fetch(`/api/customers/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      })
      if (!r.ok) {
        const j = await r.json().catch(() => ({}))
        throw new Error(j.error || 'No se pudo actualizar')
      }
      setEditingId(null)
      await load()
    } catch (e: any) {
      alert(e.message || 'Error')
    }
  }

  async function toggleActive(row: Customer) {
    // preferimos PUT con nuevo status; si tu backend no lo tiene, puedes hacer DELETE (soft-delete) como fallback.
    const next: Status = row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    try {
      let r = await fetch(`/api/customers/${row.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next })
      })
      if (!r.ok) {
        // fallback si tu API solo soporta DELETE: úsalo para alternar en el servidor
        r = await fetch(`/api/customers/${row.id}`, { method: 'DELETE' })
        if (!r.ok) throw new Error('No se pudo cambiar estado')
      }
      await load()
    } catch (e: any) {
      alert(e.message || 'Error')
    }
  }

  async function changeProfile(row: Customer, profile: CustomerProfile) {
    try {
      const r = await fetch(`/api/customers/${row.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile })
      })
      if (!r.ok) throw new Error('No se pudo cambiar el perfil')
      await load()
    } catch (e: any) {
      alert(e.message || 'Error')
    }
  }

  async function applyCredit(row: Customer) {
    const raw = creditInput[row.id]
    const amount = Number(raw)
    if (!raw || isNaN(amount) || amount <= 0) return alert('Monto inválido')
    try {
      const r = await fetch(`/api/customers/${row.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creditBalance: Number((row.creditBalance + amount).toFixed(2)) })
      })
      if (!r.ok) throw new Error('No se pudo abonar crédito')
      setCreditInput(s => ({ ...s, [row.id]: '' }))
      await load()
    } catch (e: any) {
      alert(e.message || 'Error')
    }
  }

  const profiles: CustomerProfile[] = ['NORMAL', 'MOROSO', 'PROBLEMATICO', 'IMPORTANTE']

  return (
    <div className="space-y-6">
      {/* Buscador y tamaño página */}
      <div className="flex flex-wrap gap-3 items-center">
        <input
          className="border rounded-2xl px-3 py-2 min-w-[240px]"
          placeholder="Buscar por texto…"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
        <button onClick={() => { setPage(1); load() }} className="rounded-2xl px-4 py-2 bg-primary text-white">Buscar</button>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-gray-500">Por página</span>
          <select
            value={pageSize}
            onChange={e => { setPageSize(Number(e.target.value)); setPage(1) }}
            className="border rounded-2xl px-3 py-2"
          >
            {[10, 20, 50].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      </div>

      {/* Alta */}
      <form onSubmit={create} className="rounded-2xl border p-6 space-y-4">
        <div className="font-semibold text-lg">Nuevo Cliente</div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6">
          {/* Nombres */}
          <input
            className="md:col-span-3 w-full h-11 border rounded-2xl px-3
                 focus:outline-none focus:ring-2 focus:ring-primary/40 bg-white"
            placeholder="Nombres"
            value={firstName}
            onChange={e => setFirstName(e.target.value)}
            required
          />

          {/* Apellidos */}
          <input
            className="md:col-span-3 w-full h-11 border rounded-2xl px-3
                 focus:outline-none focus:ring-2 focus:ring-primary/40 bg-white"
            placeholder="Apellidos"
            value={lastName}
            onChange={e => setLastName(e.target.value)}
            required
          />

          {/* NIT */}
          <input
            className="md:col-span-2 w-full h-11 border rounded-2xl px-3
                 focus:outline-none focus:ring-2 focus:ring-primary/40 bg-white"
            placeholder="NIT (8 dígitos)"
            value={nit}
            onChange={e => setNit(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
            required
          />

          {/* Email + dominio */}
          <div className="md:col-span-3 flex gap-3">
            <input
              className="w-full h-11 border rounded-2xl px-3
                   focus:outline-none focus:ring-2 focus:ring-primary/40 bg-white"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </div>

          {/* Teléfono */}
          <input
            className="md:col-span-2 w-full h-11 border rounded-2xl px-3
                 focus:outline-none focus:ring-2 focus:ring-primary/40 bg-white"
            placeholder="Teléfono (8 dígitos)"
            value={phone}
            onChange={e => setPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
            required
          />

          {/* Botón */}
          <div className="md:col-span-1 flex md:justify-end">
            <button
              className="w-full md:w-auto h-11 rounded-2xl bg-primary text-white px-6 shadow-sm"
            >
              Crear
            </button>
          </div>
        </div>

        <div className="text-xs text-gray-500">
          Reglas: NIT y teléfono exactamente 8 dígitos; email solo @gmail.com o @outlook.com
        </div>
      </form>

      {/* Tabla */}
      <div className="rounded-2xl border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b">
              <th className="py-2 px-3">NIT</th>
              <th className="px-3">Nombres</th>
              <th className="px-3">Apellidos</th>
              <th className="px-3">Email</th>
              <th className="px-3">Teléfono</th>
              <th className="px-3">Perfil</th>
              <th className="px-3">Estado</th>
              <th className="px-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={9} className="py-6 text-center text-gray-500">Cargando…</td></tr>
            )}
            {!loading && items.map(row => {
              const isEdit = editingId === row.id
              const draft = isEdit ? rowDraft : row
              return (
                <tr key={row.id} className="border-b">
                  <td className="py-2 px-3">
                    {isEdit ? (
                      <input className="border rounded-2xl px-2 py-1 w-28"
                        value={draft.nit ?? ''} onChange={e => setRowDraft({ ...draft, nit: e.target.value.replace(/[^0-9]/g, '').slice(0, 8) })} />
                    ) : row.nit}
                  </td>
                  <td className="px-3">
                    {isEdit ? (
                      <input className="border rounded-2xl px-2 py-1"
                        value={draft.firstName ?? ''} onChange={e => setRowDraft({ ...draft, firstName: e.target.value })} />
                    ) : row.firstName}
                  </td>
                  <td className="px-3">
                    {isEdit ? (
                      <input className="border rounded-2xl px-2 py-1"
                        value={draft.lastName ?? ''} onChange={e => setRowDraft({ ...draft, lastName: e.target.value })} />
                    ) : row.lastName}
                  </td>
                  <td className="px-3">
                    {isEdit ? (
                      <input className="border rounded-2xl px-2 py-1 w-56"
                        value={draft.email ?? ''} onChange={e => setRowDraft({ ...draft, email: e.target.value })} />
                    ) : row.email}
                  </td>
                  <td className="px-3">
                    {isEdit ? (
                      <input className="border rounded-2xl px-2 py-1 w-28"
                        value={draft.phone ?? ''} onChange={e => setRowDraft({ ...draft, phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 8) })} />
                    ) : row.phone}
                  </td>
                  <td className="px-3">
                    {isEdit ? (
                      <select className="border rounded-2xl px-2 py-1"
                        value={(draft.profile as CustomerProfile) ?? 'NORMAL'}
                        onChange={e => setRowDraft({ ...draft, profile: e.target.value as CustomerProfile })}
                      >
                        {profiles.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    ) : (
                      <select
                        className="border rounded-2xl px-2 py-1 bg-white"
                        value={row.profile}
                        onChange={e => changeProfile(row, e.target.value as CustomerProfile)}
                      >
                        {profiles.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    )}
                  </td>
                  <td className="px-3">
                    <span className={`px-2 py-1 rounded-2xl text-xs ${row.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                      {row.status === 'ACTIVE' ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {!isEdit ? (
                      <div className="flex gap-3 justify-end">
                        <button className="text-primary underline text-xs" onClick={() => beginEdit(row)}>Editar</button>
                        <button className="text-red-600 underline text-xs" onClick={() => toggleActive(row)}>
                          {row.status === 'ACTIVE' ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-3 justify-end">
                        <button className="text-primary underline text-xs" onClick={() => saveEdit(row.id)}>Guardar</button>
                        <button className="text-gray-600 underline text-xs" onClick={() => setEditingId(null)}>Cancelar</button>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
            {!loading && items.length === 0 && (
              <tr><td colSpan={9} className="py-6 text-center text-gray-500">Sin resultados</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* paginación */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-500">
          Página {page}{total != null ? ` de ${Math.max(1, Math.ceil(total / pageSize))}` : ''}
        </div>
        <div className="flex gap-2">
          <button
            className="rounded-2xl border px-3 py-1 disabled:opacity-50"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            ← Anterior
          </button>
          <button
            className="rounded-2xl border px-3 py-1 disabled:opacity-50"
            onClick={() => setPage(p => p + 1)}
            disabled={!hasNext}
          >
            Siguiente →
          </button>
        </div>
      </div>
    </div>
  )
}
