'use client';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useHash } from '@/lib/hooks';
import { queueSave } from '@/lib/sync';
import { MODES } from '@/lib/sell';
import { downloadCsv } from '@/lib/csv';
import { money, nowIso, today, uuid } from '@/lib/util';

export default function BillDetail() {
  const id = useHash();
  const { profile } = useAuth();
  const me = profile!;
  const [amt, setAmt] = useState('');
  const [mode, setMode] = useState('cash');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');

  const d = useLiveQuery(async () => {
    if (!id) return null;
    const bill = await db.sell_bills.get(id);
    if (!bill) return null;
    return {
      bill,
      items: (await db.sell_bill_items.where('bill_id').equals(id).toArray()).sort((a, b) => a.seq - b.seq),
      pays: (await db.sell_payments.where('bill_id').equals(id).toArray()).sort((a, b) => a.paid_on.localeCompare(b.paid_on) || a.created_at.localeCompare(b.created_at)),
    };
  }, [id]);

  if (!id) return <p>No bill selected.</p>;
  if (!d) return <p className="text-stone-500">Loading…</p>;
  const { bill, items, pays } = d;
  const paid = pays.reduce((a, p) => a + p.amount, 0);
  const due = Math.max(0, bill.total - paid);

  async function addPayment(e: React.FormEvent) {
    e.preventDefault();
    const a = Math.min(parseFloat(amt) || 0, due);
    if (!(a > 0)) return;
    const now = nowIso();
    await queueSave('sell_payments', {
      id: uuid(), bill_id: bill.id, sawmill_id: me.id, paid_on: date, amount: a, mode, note: note.trim() || null,
      created_at: now, updated_at: now,
    });
    setAmt(''); setNote('');
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <p className="text-center text-lg font-bold">{me.business_name || me.name}</p>
        <p className="text-center text-sm text-stone-500">{me.village}</p>
        <div className="mt-2 flex justify-between"><b>{bill.bill_no}</b><span>{bill.bill_date}</span></div>
        <p>{bill.customer_name} {bill.customer_phone && `· ${bill.customer_phone}`}</p>
        {bill.vehicle_no && <p className="text-sm text-stone-600">Vehicle: {bill.vehicle_no}</p>}
        <table className="mt-3 w-full text-sm">
          <thead><tr className="text-left text-stone-500"><th>Item</th><th>Qty</th><th>Rate</th><th className="text-right">Amount</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-t"><td className="py-1">{i.label}</td><td>{i.qty} {i.unit}</td><td>{money(i.rate)}</td><td className="text-right">{money(i.amount)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="mt-2 space-y-1 text-right text-sm">
          <p>Subtotal {money(bill.subtotal)}</p>
          {bill.discount > 0 && <p>Discount − {money(bill.discount)}</p>}
          {bill.transport > 0 && <p>Transport + {money(bill.transport)}</p>}
          <p className="text-xl font-extrabold text-emerald-800">Total {money(bill.total)}</p>
          <p>Paid {money(paid)}</p>
          <p className="font-bold text-red-600">Balance {money(due)}</p>
        </div>
        {bill.notes && <p className="mt-2 text-sm text-stone-600">{bill.notes}</p>}
      </div>

      <div className="card">
        <h2 className="mb-2 font-bold">Payments</h2>
        {!pays.length && <p className="text-stone-500">No payments yet.</p>}
        {pays.map((p) => (
          <div key={p.id} className="flex justify-between border-t py-1 text-sm">
            <span>{p.paid_on} · {p.mode}{p.note ? ` · ${p.note}` : ''}</span><b>{money(p.amount)}</b>
          </div>
        ))}
      </div>

      {due > 0 && (
        <form onSubmit={addPayment} className="card no-print space-y-3">
          <h2 className="font-bold">Add payment (balance {money(due)})</h2>
          <div className="grid grid-cols-2 gap-3">
            <input className="input" inputMode="decimal" placeholder="Amount ₹" value={amt} onChange={(e) => setAmt(e.target.value)} />
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            <input className="input" placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button className="btn">Save payment</button>
        </form>
      )}

      <div className="no-print grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={() => window.print()}>🖨️ Print</button>
        <button className="btn-ghost" onClick={() => downloadCsv(bill.bill_no, items.map((i) => ({
          bill: bill.bill_no, date: bill.bill_date, customer: bill.customer_name, item: i.label, qty: i.qty, unit: i.unit, rate: i.rate, amount: i.amount })))}>⬇ CSV</button>
      </div>
    </div>
  );
}