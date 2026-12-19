'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { fmt } from '@/lib/lot';
import { downloadCsv } from '@/lib/csv';
import { money } from '@/lib/util';

export default function SalesLedger() {
  const { profile } = useAuth();
  const me = profile!;
  const [month, setMonth] = useState('all');
  const [customer, setCustomer] = useState('all');

  const d = useLiveQuery(async () => ({
    bills: await db.sell_bills.where('sawmill_id').equals(me.id).toArray(),
    items: await db.sell_bill_items.where('sawmill_id').equals(me.id).toArray(),
    pays: await db.sell_payments.where('sawmill_id').equals(me.id).toArray(),
  }), [me.id], { bills: [], items: [], pays: [] } as any);

  const months = useMemo(() => Array.from(new Set(d.bills.map((b: any) => b.bill_date.slice(0, 7)))).sort().reverse() as string[], [d.bills]);
  const customers = useMemo(() => Array.from(new Set(d.bills.map((b: any) => b.customer_name))).sort() as string[], [d.bills]);
  const bills = d.bills
    .filter((b: any) => (month === 'all' || b.bill_date.startsWith(month)) && (customer === 'all' || b.customer_name === customer))
    .sort((a: any, b: any) => b.bill_date.localeCompare(a.bill_date));
  const ids = new Set(bills.map((b: any) => b.id));
  const paidOf = (id: string) => d.pays.filter((p: any) => p.bill_id === id).reduce((a: number, p: any) => a + p.amount, 0);

  const total = bills.reduce((a: number, b: any) => a + b.total, 0);
  const received = bills.reduce((a: number, b: any) => a + paidOf(b.id), 0);

  const perCust: Record<string, { bills: number; total: number; paid: number }> = {};
  bills.forEach((b: any) => {
    const c = (perCust[b.customer_name] ||= { bills: 0, total: 0, paid: 0 });
    c.bills++; c.total += b.total; c.paid += paidOf(b.id);
  });
  const perItem: Record<string, { qty: number; unit: string; amount: number }> = {};
  d.items.filter((i: any) => ids.has(i.bill_id)).forEach((i: any) => {
    const k = `${i.label} (${i.unit})`;
    const x = (perItem[k] ||= { qty: 0, unit: i.unit, amount: 0 });
    x.qty += i.qty; x.amount += i.amount;
  });

  const card = (label: string, value: string, cls = '') => (
    <div className="card"><p className="text-xs text-stone-500">{label}</p><p className={`text-xl font-bold ${cls}`}>{value}</p></div>
  );

  return (
    <div className="space-y-4">
      <h1 className="h1">📒 Sales ledger</h1>
      <div className="grid grid-cols-2 gap-2">
        <select className="input" value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="all">All months</option>{months.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select className="input" value={customer} onChange={(e) => setCustomer(e.target.value)}>
          <option value="all">All customers</option>{customers.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {card('Bills', String(bills.length))}
        {card('Sales total', money(total))}
        {card('Received', money(received), 'text-emerald-700')}
        {card('Outstanding', money(total - received), 'text-red-600')}
      </div>

      <div className="card">
        <h2 className="mb-2 font-bold">Who owes you</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-stone-500"><th>Customer</th><th>Bills</th><th>Total</th><th>Due</th></tr></thead>
          <tbody>
            {Object.entries(perCust).sort((a, b) => (b[1].total - b[1].paid) - (a[1].total - a[1].paid)).map(([k, v]) => (
              <tr key={k} className="border-t"><td className="py-1">{k}</td><td>{v.bills}</td><td>{money(v.total)}</td>
                <td className={`font-semibold ${v.total - v.paid > 0 ? 'text-red-600' : ''}`}>{money(v.total - v.paid)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 className="mb-2 font-bold">Sales by item</h2>
        {Object.entries(perItem).map(([k, v]) => (
          <div key={k} className="flex justify-between border-t py-1 text-sm"><span>{k}</span><span>{fmt(v.qty, 2)} · <b>{money(v.amount)}</b></span></div>
        ))}
      </div>

      <div className="card">
        <h2 className="mb-2 font-bold">All bills</h2>
        {bills.map((b: any) => (
          <Link key={b.id} href={'/bill#' + b.id} className="flex justify-between border-t py-2 text-sm">
            <span>{b.bill_date} · {b.bill_no}<br /><span className="text-stone-500">{b.customer_name}</span></span>
            <span className="text-right"><b>{money(b.total)}</b><br />due {money(b.total - paidOf(b.id))}</span>
          </Link>
        ))}
      </div>

      <button className="btn-ghost" onClick={() => downloadCsv('sales-ledger', bills.map((b: any) => ({
        bill_no: b.bill_no, date: b.bill_date, customer: b.customer_name, phone: b.customer_phone, vehicle: b.vehicle_no,
        subtotal: b.subtotal, discount: b.discount, transport: b.transport, total: b.total, paid: paidOf(b.id), due: b.total - paidOf(b.id) })))}>
        ⬇ Export CSV
      </button>
    </div>
  );
}