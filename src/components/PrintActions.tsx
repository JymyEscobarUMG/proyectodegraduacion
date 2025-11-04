// src/components/PrintActions.tsx
'use client';
import { useEffect } from 'react';

export default function PrintActions({ auto = false }: { auto?: boolean }) {
  useEffect(() => { if (auto) window.print(); }, [auto]);
  return (
    <div className="print:hidden flex items-center gap-3 my-4">
      <button type="button" onClick={() => window.print()} className="rounded-2xl px-5 h-11 text-white" style={{ backgroundColor: '#F66161' }}>
        Imprimir
      </button>
      <a href="http://localhost:3000/sales/" className="rounded-2xl h-11 px-4 flex items-center border">
        Cerrar
      </a>       
    </div>
  );
}
