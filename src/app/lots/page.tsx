'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { fmt } from '@/lib/lot';
import { money } from '@/lib/util';
import type { Lot } from '@/lib/lot-types';

export default function Lots() {
  const { profile } = useAuth();
  const me = profile!;
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const lots = useLiveQuery(() => db.lots.where('sawmill_id').equals(me.id).toArray(), [me.id], [] as Lot[]);

  const s = q.trim().toLowerCase();
  const list = lots
    .filter((l) => (!s || `${l.supplier_name} ${l.truck_no ?? ''} ${l.lot_no}`.toLowerCase().includes(s))
      && (!from || l.lot_date >= from) && (!to || l.lot_date <= to))
    .sort((a, b) => b.lot_date.localeCompare(a.lot_date) || b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-3">
      <h1 className="h1">📋 Lots</h1>
      <Link href="/lots/new" className="btn">+ New lot</Link>
      <input className="input" placeholder="Search supplier, truck or lot no." value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {!list.length && <p className="text-stone-500">No lots found.</p>}
      {list.map((l) => (
        <Link key={l.id} href={'/lot#' + l.id} className="card block">
          <div className="flex justify-between"><b>{l.lot_no} · {l.supplier_name}</b><span className="text-sm text-stone-500">{l.lot_date}</span></div>
          <p className="text-sm text-stone-600">{l.truck_no || '—'} · {l.willow_logs + l.poplar_logs} logs · {fmt(l.total_cft, 3)} cft</p>
          <p>{money(l.total_amount)} · <span className={l.total_amount - l.paid_amount > 0 ? 'font-semibold text-red-600' : 'text-emerald-700'}>
            balance {money(l.total_amount - l.paid_amount)}</span></p>
        </Link>
      ))}
    </div>
  );
}