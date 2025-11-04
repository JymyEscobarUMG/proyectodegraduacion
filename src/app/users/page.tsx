'use client';

import { useEffect, useState } from 'react';

// tipos
type Role = 'ADMIN' | 'USER';

type UserRow = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  dpi?: string;
  role: Role;
  active: boolean;
};

type UserForm = {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  dpi: string;
  role: Role;
  password: string;
};

const EMPTY_FORM: UserForm = {
  email: '',
  firstName: '',
  lastName: '',
  phone: '',
  dpi: '',
  role: 'USER',
  password: '',
};

export default function UsersPage() {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [form, setForm] = useState<UserForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // cargar usuarios
  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    const res = await fetch('/api/users');
    const data = await res.json();
    setRows(data.items || []);
  }

  // validaciones del front
  function validate(): string | null {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRe.test(form.email.trim())) return 'Correo inválido';
    if (!form.firstName.trim()) return 'El nombre es obligatorio';
    if (!form.lastName.trim()) return 'El apellido es obligatorio';
    if (form.phone && !/^\d{8}$/.test(form.phone)) return 'El teléfono debe tener 8 dígitos';
    if (form.dpi && !/^\d+$/.test(form.dpi)) return 'El DPI solo debe contener números';
    if (form.dpi && !/^\d{13}$/.test(form.dpi)) return 'El DPI debe tener exactamente 13 dígitos';
    if (form.password.length < 6) return 'La contraseña debe tener al menos 6 caracteres';
    return null;
  }

  // crear usuario
  async function createUser() {
    setFormError(null);
    setApiError(null);

    const err = validate();
    if (err) {
      setFormError(err);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!res.ok) {
        setApiError(data.error || 'Error al crear usuario');
        return;
      }

      setForm(EMPTY_FORM);
      await loadUsers();
    } catch (e: any) {
      setApiError('Error de red o servidor: ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  // activar / inactivar
  async function toggleActive(id: string, active: boolean) {
    const res = await fetch(`/api/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active }),
    });
    if (res.ok) {
      loadUsers();
    } else {
      alert('No se pudo cambiar el estado');
    }
  }

  return (
    <div className="space-y-6">
      <div className="text-xl font-semibold">Usuarios</div>

      {/* formulario */}
      <div className="rounded-2xl border p-4 grid md:grid-cols-6 gap-3 bg-white">
        {(formError || apiError) && (
          <div className="md:col-span-6 rounded-xl bg-rose-50 text-rose-700 text-sm px-3 py-2">
            {formError || apiError}
          </div>
        )}

        <div>
          <label className="block text-xs mb-1">Correo</label>
          <input
            className="w-full border rounded-2xl px-3 h-10"
            placeholder="usuario@cefeco.com"
            value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
          />
        </div>

        <div>
          <label className="block text-xs mb-1">Nombre</label>
          <input
            className="w-full border rounded-2xl px-3 h-10"
            value={form.firstName}
            onChange={e => setForm({ ...form, firstName: e.target.value })}
          />
        </div>

        <div>
          <label className="block text-xs mb-1">Apellido</label>
          <input
            className="w-full border rounded-2xl px-3 h-10"
            value={form.lastName}
            onChange={e => setForm({ ...form, lastName: e.target.value })}
          />
        </div>

        <div>
          <label className="block text-xs mb-1">Teléfono (8 dígitos)</label>
          <input
            className="w-full border rounded-2xl px-3 h-10"
            value={form.phone}
            onChange={e =>
              setForm({
                ...form,
                phone: e.target.value.replace(/\D/g, '').slice(0, 8),
              })
            }
            
          />
        </div>

        <div>
          <label className="block text-xs mb-1">DPI</label>
          <input
            className="w-full border rounded-2xl px-3 h-10"
            value={form.dpi}
            onChange={e =>
              setForm({
                ...form,
                dpi: e.target.value.replace(/\D/g, ''),
              })
            }
            maxLength={13}
          />
        </div>

        <div>
          <label className="block text-xs mb-1">Rol</label>
          <select
            className="w-full border rounded-2xl px-3 h-10"
            value={form.role}
            onChange={e => setForm({ ...form, role: e.target.value as Role })}
          >
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs mb-1">Contraseña</label>
          <input
            type="password"
            className="w-full border rounded-2xl px-3 h-10"
            placeholder="mínimo 6 caracteres"
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
          />
        </div>

        <div className="flex items-end md:col-span-1">
          <button
            onClick={createUser}
            disabled={loading}
            className="w-full h-10 rounded-2xl text-white disabled:opacity-50"
            style={{ background: '#F66161' }}
          >
            {loading ? 'Guardando…' : 'Crear'}
          </button>
        </div>
      </div>

      {/* tabla */}
      <div className="rounded-2xl border bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left">
              <th className="p-3">Email</th>
              <th>Nombre</th>
              <th>Tel</th>
              <th>DPI</th>
              <th>Rol</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(user => (
              <tr key={user.id} className="border-t">
                <td className="p-3">{user.email}</td>
                <td>
                  {user.firstName} {user.lastName}
                </td>
                <td>{user.phone || ''}</td>
                <td>{user.dpi || ''}</td>
                <td>{user.role}</td>
                <td>
                  <span
                    className={`px-2 py-0.5 rounded-2xl text-xs ${
                      user.active
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {user.active ? 'ACTIVO' : 'INACTIVO'}
                  </span>
                </td>
                <td className="text-right pr-3">
                  <button
                    className="underline"
                    onClick={() => toggleActive(user.id, !user.active)}
                  >
                    {user.active ? 'Inactivar' : 'Activar'}
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td className="p-4 text-gray-500" colSpan={7}>
                  Sin usuarios
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
