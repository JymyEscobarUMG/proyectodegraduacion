'use client'
import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

export default function ReportsPage() {
  const today = new Date().toISOString().slice(0,10);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0,10);
  const [date, setDate] = useState(today);
  const [start, setStart] = useState(monthStart);
  const [end, setEnd] = useState(today);
  const [balance, setBalance] = useState<any>(null);
  const [results, setResults] = useState<any>(null);
  const [cash, setCash] = useState<any>(null);

  const load = async () => {
    setBalance(await fetch(`/api/reports/balance?date=${date}`).then(r=>r.json()));
    setResults(await fetch(`/api/reports/results?start=${start}&end=${end}`).then(r=>r.json()));
    setCash(await fetch(`/api/reports/cashflow?start=${start}&end=${end}`).then(r=>r.json()));
  };

  useEffect(()=>{ load() },[]);

  const card = (title:string, value:string) => (
    <div className="rounded-2xl border p-4">
      <div className="text-sm text-gray-500">{title}</div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );

  const revExpData = [{ name:'Período', ingresos: Number(results?.revenues||0), gastos: Number(results?.expenses||0) }];
  const balTable = [
    { tipo:'Activo', valor: Number(balance?.byType?.ASSET||0) },
    { tipo:'Pasivo', valor: Number(balance?.byType?.LIABILITY||0) },
    { tipo:'Patrimonio', valor: Number(balance?.byType?.EQUITY||0) },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border p-4 space-y-3">
        <div className="font-semibold">Parámetros</div>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-sm">Balance a fecha: <input className="border rounded-2xl px-3 py-2" type="date" value={date} onChange={e=>setDate(e.target.value)} /></label>
          <label className="text-sm">Desde: <input className="border rounded-2xl px-3 py-2" type="date" value={start} onChange={e=>setStart(e.target.value)} /></label>
          <label className="text-sm">Hasta: <input className="border rounded-2xl px-3 py-2" type="date" value={end} onChange={e=>setEnd(e.target.value)} /></label>
        </div>
        <button className="rounded-2xl bg-primary text-white px-4 py-2" onClick={load}>Generar</button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {card('Ingresos', `Q ${Number(results?.revenues||0).toFixed(2)}`)}
        {card('Gastos', `Q ${Number(results?.expenses||0).toFixed(2)}`)}
        {card('Utilidad', `Q ${Number(results?.profit||0).toFixed(2)}`)}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border p-4">
          <div className="font-semibold mb-2">Ingresos vs Gastos</div>
          <BarChart width={520} height={260} data={revExpData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="ingresos" />
            <Bar dataKey="gastos" />
          </BarChart>
        </div>

        <div className="rounded-2xl border p-4">
          <div className="font-semibold mb-2">Flujo de Efectivo (neto)</div>
          <div className="text-4xl font-bold">Q {Number(cash?.net||0).toFixed(2)}</div>
          <div className="text-sm text-gray-500 mt-1">{start} → {end}</div>
        </div>
      </div>

      <div className="rounded-2xl border p-4">
        <div className="font-semibold mb-2">Balance por Tipo</div>
        <table className="w-full text-sm">
          <thead><tr className="text-left border-b"><th className="py-2">Tipo</th><th>Saldo</th></tr></thead>
          <tbody>
            {balTable.map((row,i)=>(
              <tr key={i} className="border-b">
                <td className="py-2">{row.tipo}</td>
                <td>Q {row.valor.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
