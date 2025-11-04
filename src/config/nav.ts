import type { Route } from 'next';
export type NavItem = { href: Route; label: string };
export type NavSection = { section: string; items: NavItem[] };

export const NAV: NavSection[] = [
  {
    section: 'Principal',
    items: [{ href: '/', label: 'Dashboard' }],
  },
  {
    section: 'Ventas',
    items: [
      { href: '/sales', label: 'Ventas' },           // ⬅️ NUEVO
      { href: '/invoices', label: 'CxC / CxP' }
    ],
  },
  { section: 'Inventario', items: [
    { href: '/products', label: 'Productos' },
    { href: '/categories', label: 'Categorías' } // ⬅️ nuevo
  ]},
  {
    section: 'Contabilidad',
    items: [
      { href: '/accounts', label: 'Plan de Cuentas' },
      { href: '/transactions', label: 'Transacciones' },
      { href: '/reports', label: 'Reportes' },
    ],
  },
  {
    section: 'Catálogos',
    items: [
      { href: '/customers', label: 'Clientes' },
      { href: '/suppliers', label: 'Proveedores' },
      { href: '/budgets', label: 'Presupuesto' },
    ],
  },
  {
    section: 'Administración',
    items: [{ href: '/admin', label: 'Administración' },{ href: '/users', label: 'Usuarios' },],
    
  },
];
