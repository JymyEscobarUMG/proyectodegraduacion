// src/components/Sidebar.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV } from '@/config/nav';

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="h-screen sticky top-0 w-[260px] border-r bg-white p-4">
      <div className="mb-6">
        <div className="text-xl font-bold tracking-tight">CEFECO</div>
        <div className="text-xs text-gray-500">Gestión Financiera</div>
      </div>

      <nav className="space-y-6">
        {NAV.map((group) => (
          <div key={group.section}>
            <div className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              {group.section}
            </div>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== '/' && pathname.startsWith(item.href));

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={[
                        'flex items-center gap-2 rounded-2xl px-3 py-2 text-sm',
                        active
                          ? 'bg-[#F66161]/10 text-[#F66161] font-semibold'
                          : 'text-gray-700 hover:bg-gray-100'
                      ].join(' ')}
                      aria-current={active ? 'page' : undefined}
                    >
                      {/* Si luego quieres íconos, aquí los agregas */}
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
