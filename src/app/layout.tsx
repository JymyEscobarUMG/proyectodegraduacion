import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';

export const metadata: Metadata = {
  title: 'cefeco-json-finapp',
  description: 'MVP contable con JSON DB',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-gray-50">
        {/* GRID: [sidebar | contenido] */}
        <div className="grid min-h-screen grid-cols-[260px_1fr]">
          <Sidebar />
          {/* Columna derecha: Topbar + contenido */}
          <div className="flex min-h-screen flex-col">
            <Topbar />
            <main className="flex-1 p-4 md:p-6 lg:p-8">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
