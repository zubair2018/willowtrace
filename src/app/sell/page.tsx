'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/util';

export default function Bills() {
  const { profile } = useAuth();
  const me = profile!;
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [dueOnly, setDueOnly] = useState(false);

  const d = useLiveQuery(async () => ({
    bills: await db.sell_bills.where('sawmill_id').equals(me.id).toArray(),
    pays: await db.sell_payments.where('sawmill_id').equals(me.id).toArray(),
  }), [me.id], { bills: [], pays: [] } as any);

  const paidOf = (id: string) => d.pays.filter((p: any) => p.bill_id === id).reduce((a: number, p: any) => a + p.amount, 0);
  const s = q.trim().toLowerCase();
  const list = d.bills
    .filter((b: any) => (!s || `${b.customer_name} ${b.bill_no} ${b.vehicle_no ?? ''}`.toLowerCase().includes(s))
      && (!from || b.bill_date >= from) && (!to || b.bill_date <= to)
      && (!dueOnly || b.total - paidOf(b.id) > 0))
    .sort((a: any, b: any) => b.bill_date.localeCompare(a.bill_date) || b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-3">
      <h1 className="h1">🧾 Bills</h1>
      <Link href="/sell/new" className="btn">+ New sale</Link>
      <input className="input" placeholder="Search customer, bill no. or vehicle" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} /> Only bills with balance due</label>
      {!list.length && <p className="text-stone-500">No bills found.</p>}
      {list.map((b: any) => {
        const due = b.total - paidOf(b.id);
        return (
          <Link key={b.id} href={'/bill#' + b.id} className="card block">
            <div className="flex justify-between"><b>{b.bill_no} · {b.customer_name}</b><span className="text-sm text-stone-500">{b.bill_date}</span></div>
            <p>{money(b.total)} · <span className={due > 0 ? 'font-semibold text-red-600' : 'text-emerald-700'}>{due > 0 ? `due ${money(due)}` : 'paid'}</span></p>
          </Link>
        );
      })}
    </div>
  );
}