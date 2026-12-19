'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { fmt } from '@/lib/lot';
import { downloadCsv } from '@/lib/csv';
import { money } from '@/lib/util';
import type { Lot } from '@/lib/lot-types';

export default function LotLedger() {
  const { profile } = useAuth();
  const me = profile!;
  const [month, setMonth] = useState('all');
  const [supplier, setSupplier] = useState('all');
  const lots = useLiveQuery(() => db.lots.where('sawmill_id').equals(me.id).toArray(), [me.id], [] as Lot[]);

  const months = useMemo(() => Array.from(new Set(lots.map((l) => l.lot_date.slice(0, 7)))).sort().reverse(), [lots]);
  const suppliers = useMemo(() => Array.from(new Set(lots.map((l) => l.supplier_name))).sort(), [lots]);
  const rows = lots
    .filter((l) => (month === 'all' || l.lot_date.startsWith(month)) && (supplier === 'all' || l.supplier_name === supplier))
    .sort((a, b) => b.lot_date.localeCompare(a.lot_date));

  const sum = (k: keyof Lot) => rows.reduce((a, l) => a + (Number(l[k]) || 0), 0);
  const amount = sum('total_amount'), paid = sum('paid_amount');

  const per: Record<string, { lots: number; cft: number; amount: number; paid: number }> = {};
  rows.forEach((l) => {
    const p = (per[l.supplier_name] ||= { lots: 0, cft: 0, amount: 0, paid: 0 });
    p.lots++; p.cft += l.total_cft; p.amount += l.total_amount; p.paid += l.paid_amount;
  });

  const card = (label: string, value: string, cls = '') => (
    <div className="card"><p className="text-xs text-stone-500">{label}</p><p className={`text-xl font-bold ${cls}`}>{value}</p></div>
  );

  return (
    <div className="space-y-4">
      <h1 className="h1">📒 Ledger</h1>
      <div className="grid grid-cols-2 gap-2">
        <select className="input" value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="all">All months</option>{months.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)}>
          <option value="all">All suppliers</option>{suppliers.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {card('Lots', String(rows.length))}
        {card('Logs', String(sum('willow_logs') + sum('poplar_logs')))}
        {card('Willow cft', fmt(sum('willow_cft'), 3))}
        {card('Poplar cft', fmt(sum('poplar_cft'), 3))}
        {card('Total amount', money(amount))}
        {card('Paid', money(paid), 'text-emerald-700')}
        {card('Balance due', money(amount - paid), 'text-red-600')}
        {card('Est. clefts', fmt(sum('est_clefts'), 0))}
      </div>

      <div className="card">
        <h2 className="mb-2 font-bold">By supplier</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-stone-500"><th>Supplier</th><th>Lots</th><th>cft</th><th>Amount</th><th>Balance</th></tr></thead>
          <tbody>
            {Object.entries(per).map(([k, v]) => (
              <tr key={k} className="border-t"><td className="py-1">{k}</td><td>{v.lots}</td><td>{fmt(v.cft, 2)}</td><td>{money(v.amount)}</td><td className="font-semibold">{money(v.amount - v.paid)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 className="mb-2 font-bold">All lots</h2>
        {rows.map((l) => (
          <Link key={l.id} href={'/lot#' + l.id} className="flex justify-between border-t py-2 text-sm">
            <span>{l.lot_date} · {l.lot_no}<br /><span className="text-stone-500">{l.supplier_name} · {l.truck_no || '—'}</span></span>
            <span className="text-right">{fmt(l.total_cft, 2)} cft<br /><b>{money(l.total_amount)}</b></span>
          </Link>
        ))}
        {!rows.length && <p className="text-stone-500">No lots yet.</p>}
      </div>

      <button className="btn-ghost" onClick={() => downloadCsv('lot-ledger', rows.map((l) => ({
        lot_no: l.lot_no, date: l.lot_date, supplier: l.supplier_name, truck: l.truck_no,
        willow_logs: l.willow_logs, poplar_logs: l.poplar_logs, willow_cft: l.willow_cft, poplar_cft: l.poplar_cft,
        total_cft: l.total_cft, rate_willow: l.rate_willow, rate_poplar: l.rate_poplar, total_amount: l.total_amount,
        paid: l.paid_amount, balance: l.total_amount - l.paid_amount, est_clefts: l.est_clefts, notes: l.notes })))}>
        ⬇ Export CSV
      </button>
    </div>
  );
}