import { NextRequest, NextResponse } from 'next/server'
import { JsonDB } from '@/lib/jsondb'
import { paginate, textMatches } from '@/lib/utils'

type CustomerProfile = 'NORMAL' | 'MOROSO' | 'PROBLEMATICO' | 'IMPORTANTE'
type Status = 'ACTIVE' | 'INACTIVE'
export interface Customer {
  id: string
  nit: string              // 8 dígitos
  firstName: string
  lastName: string
  name?: string            // derivado: firstName + lastName
  email: string            // gmail.com | outlook.com
  phone: string            // 8 dígitos
  status: Status
  profile: CustomerProfile
  creditBalance: number
  kind: 'CUSTOMER'
  createdAt: string
}

const FILE = 'customers.json'
const nitOk = (s:string) => /^[0-9]{8}$/.test(s)
const phoneOk = (s:string) => /^[0-9]{8}$/.test(s)
const emailOk = (s:string) => /^[^@\s]+@(?:gmail\.com|outlook\.com)$/.test(s)

function normalize(row:any): Customer {
  // soporte a registros viejos que solo tienen "name"
  let first = row.firstName, last = row.lastName
  if ((!first || !last) && row.name) {
    const parts = String(row.name).trim().split(/\s+/)
    first = first ?? (parts.slice(0, -1).join(' ') || parts[0] || '')
    last  = last  ?? (parts.slice(-1).join(' ') || '')
  }
  return {
    id: row.id,
    nit: String(row.nit ?? ''),
    firstName: String(first ?? ''),
    lastName: String(last ?? ''),
    name: `${first ?? ''} ${last ?? ''}`.trim(),
    email: String(row.email ?? ''),
    phone: String(row.phone ?? ''),
    status: (row.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'),
    profile: (row.profile ?? 'NORMAL') as CustomerProfile,
    creditBalance: Number(row.creditBalance ?? 0),
    kind: 'CUSTOMER',
    createdAt: row.createdAt ?? new Date().toISOString().slice(0,10)
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const page = Number(searchParams.get('page') || '1')
  const pageSize = Number(searchParams.get('pageSize') || '10')

  const raw = await JsonDB.readJSON<any[]>(FILE, [])
  const data = raw.map(normalize)

  const filtered = data.filter(c =>
    !q ||
    textMatches({ ...c, name: `${c.firstName} ${c.lastName}` }, q)
    || c.email?.toLowerCase().includes(q.toLowerCase())
    || c.phone?.includes(q)
    || c.nit?.includes(q)
  )

  const { items } = paginate(filtered, page, pageSize)
  return NextResponse.json({
    items,
    total: filtered.length,
    page,
    pageSize
  })
}

export async function POST(req: NextRequest) {
  const body = await req.json() as Partial<Customer>
  const required = ['nit','firstName','lastName'] as const
  for (const k of required) {
    if (!body[k] || String(body[k]).trim() === '')
      return NextResponse.json({ error: `Falta ${k}` }, { status: 400 })
  }
  if (!nitOk(String(body.nit)))   return NextResponse.json({ error:'NIT inválido (8 dígitos)' }, { status:400 })
  if (body.phone && !phoneOk(String(body.phone))) return NextResponse.json({ error:'Teléfono inválido (8 dígitos)' }, { status:400 })
  if (body.email && !emailOk(String(body.email))) return NextResponse.json({ error:'Email inválido (gmail/outlook)' }, { status:400 })

  const data = await JsonDB.readJSON<Customer[]>(FILE, []).then(arr => arr.map(normalize))

  if (data.some(c => c.nit === body.nit))
    return NextResponse.json({ error:'NIT ya existe' }, { status:409 })

  const now = new Date().toISOString().slice(0,10)
  const rec: Customer = {
    id: JsonDB.uuid(),
    nit: String(body.nit),
    firstName: String(body.firstName),
    lastName: String(body.lastName),
    name: `${body.firstName} ${body.lastName}`.trim(),
    email: String(body.email || ''),
    phone: String(body.phone || ''),
    status: 'ACTIVE',
    profile: (body.profile as CustomerProfile) || 'NORMAL',
    creditBalance: Number(body.creditBalance ?? 0),
    kind: 'CUSTOMER',
    createdAt: now
  }

  const out = [...data, rec]
  await JsonDB.writeJSON(FILE, out)
  await JsonDB.appendAudit({ id: JsonDB.uuid(), ts: new Date().toISOString(), actor:'system', action:'CREATE', entity:'Customer', after: rec })
  return NextResponse.json(rec, { status: 201 })
}
