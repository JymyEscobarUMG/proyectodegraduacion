'use client'
import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from 'recharts';

export default function Dashboard() {
  const [kpis, setKpis] = useState({ revenues: 0, expenses: 0, profit: 0 });
  const [series, setSeries] = useState<any[]>([]);

  useEffect(() => {
    const start = new Date(); start.setDate(1);
    const end = new Date(); end.setMonth(end.getMonth()+1); end.setDate(0);
    const s = start.toISOString().slice(0,10);
    const e = end.toISOString().slice(0,10);
    fetch(`/api/reports/results?start=${s}&end=${e}`).then(r=>r.json()).then(setKpis);
    fetch(`/api/transactions?page=1&pageSize=1000`).then(r=>r.json()).then(d=>{
      const byMonth: Record<string, number> = {};
      for (const it of d.items || []) {
        const m = it.date.slice(0,7);
        byMonth[m]=(byMonth[m]||0)+1;
      }
      setSeries(Object.entries(byMonth).map(([m,c])=>({ name:m, value:c as number })));
    })
  },[]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-2xl border p-4">
          <div className="text-sm text-gray-500">Ingresos (mes)</div>
          <div className="text-2xl font-bold">Q {kpis.revenues.toFixed(2)}</div>
        </div>
        <div className="rounded-2xl border p-4">
          <div className="text-sm text-gray-500">Gastos (mes)</div>
          <div className="text-2xl font-bold">Q {kpis.expenses.toFixed(2)}</div>
        </div>
        <div className="rounded-2xl border p-4">
          <div className="text-sm text-gray-500">Utilidad (mes)</div>
          <div className="text-2xl font-bold">Q {kpis.profit.toFixed(2)}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border p-4">
          <div className="font-semibold mb-2">Transacciones por Mes</div>
          <LineChart width={500} height={260} data={series}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="value" />
          </LineChart>
        </div>
        <div className="rounded-2xl border p-4">
          <div className="font-semibold mb-2">Ingresos vs Gastos (mes)</div>
          <BarChart width={500} height={260} data={[{name:'Mes', ingresos:kpis.revenues, gastos:kpis.expenses}]}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="ingresos" />
            <Bar dataKey="gastos" />
          </BarChart>
        </div>
      </div>
    </div>
  )
}
