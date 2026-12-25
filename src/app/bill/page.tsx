'use client';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useHash } from '@/lib/hooks';
import { queueSave, queueUpdate } from '@/lib/sync';
import { MODES } from '@/lib/sell';
import { downloadCsv } from '@/lib/csv';
import Invoice from '@/components/Invoice';
import { money, nowIso, today, uuid } from '@/lib/util';

export default function BillDetail() {
  const id = useHash();
  const { profile } = useAuth();
  const me = profile!;
  const [amt, setAmt] = useState('');
  const [mode, setMode] = useState('cash');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [ed, setEd] = useState(false);
  const [f, setF] = useState({ customer: '', phone: '', date: '', vehicle: '', transport: '', notes: '' });
  const [rows, setRows] = useState<Record<string, { qty: string; rate: string }>>({});
  const [pa, setPa] = useState<Record<string, string>>({});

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

  function openEdit() {
    setF({ customer: bill.customer_name, phone: bill.customer_phone ?? '', date: bill.bill_date, vehicle: bill.vehicle_no ?? '', transport: String(bill.transport || ''), notes: bill.notes ?? '' });
    setRows(Object.fromEntries(items.map((i) => [i.id, { qty: String(i.qty), rate: String(i.rate) }])));
    setPa(Object.fromEntries(pays.map((p) => [p.id, String(p.amount)])));
    setEd(true);
  }
  async function saveEdit() {
    let sub = 0;
    for (const i of items) {
      const q = parseFloat(rows[i.id]?.qty) || 0, r = parseFloat(rows[i.id]?.rate) || 0, amt = Math.round(q * r * 100) / 100; sub += amt;
      if (q !== i.qty || r !== i.rate) await queueUpdate('sell_bill_items', i.id, { qty: q, rate: r, amount: amt });
    }
    for (const p of pays) { const a = parseFloat(pa[p.id]) || 0; if (a !== p.amount) await queueUpdate('sell_payments', p.id, { amount: a }); }
    const tr = parseFloat(f.transport) || 0;
    await queueUpdate('sell_bills', bill.id, { customer_name: f.customer.trim() || bill.customer_name, customer_phone: f.phone.trim() || null, bill_date: f.date, vehicle_no: f.vehicle.trim() || null,
      transport: tr, subtotal: Math.round(sub * 100) / 100, total: Math.round((sub + tr) * 100) / 100, notes: f.notes.trim() || null });
    setEd(false);
  }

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
      <div className="overflow-x-auto"><Invoice title="BILL / INVOICE" from={{ name: me.business_name || me.name, address: me.address, village: me.village, phone: me.phone, gstin: me.gstin }}
        toLabel="Bill to" to={{ name: bill.customer_name, phone: bill.customer_phone }} no={bill.bill_no} date={bill.bill_date} vehicle={bill.vehicle_no}
        items={items} subtotal={bill.subtotal} transport={bill.transport} total={bill.total} paid={paid} notes={bill.notes}
        payments={pays.map((x) => ({ date: x.paid_on, amount: x.amount, mode: x.mode }))} /></div>
      <div className="card hidden">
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

      {ed ? (
        <div className="card no-print space-y-3">
          <h2 className="font-bold">Edit bill</h2>
          <input className="input" placeholder="Customer" value={f.customer} onChange={(e) => setF({ ...f, customer: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input className="input" placeholder="Phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            <input className="input" placeholder="Vehicle no." value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })} />
            <input className="input" inputMode="decimal" placeholder="Transport ₹" value={f.transport} onChange={(e) => setF({ ...f, transport: e.target.value })} />
          </div>
          {items.map((i) => (
            <div key={i.id} className="grid grid-cols-3 items-center gap-2 text-sm"><span>{i.label}</span>
              <input className="input" inputMode="decimal" value={rows[i.id]?.qty ?? ''} onChange={(e) => setRows({ ...rows, [i.id]: { ...rows[i.id], qty: e.target.value } })} />
              <input className="input" inputMode="decimal" value={rows[i.id]?.rate ?? ''} onChange={(e) => setRows({ ...rows, [i.id]: { ...rows[i.id], rate: e.target.value } })} /></div>))}
          {pays.map((p) => (
            <div key={p.id} className="grid grid-cols-2 items-center gap-2 text-sm"><span>Payment {p.paid_on}</span>
              <input className="input" inputMode="decimal" value={pa[p.id] ?? ''} onChange={(e) => setPa({ ...pa, [p.id]: e.target.value })} /></div>))}
          <input className="input" placeholder="Notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          <div className="grid grid-cols-2 gap-2"><button className="btn" onClick={saveEdit}>Save changes</button><button className="btn-ghost" onClick={() => setEd(false)}>Cancel</button></div>
        </div>
      ) : <button className="btn-ghost no-print" onClick={openEdit}>✎ Edit bill</button>}

      <div className="no-print grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={() => window.print()}>🖨️ Print</button>
        <button className="btn-ghost" onClick={() => downloadCsv(bill.bill_no, items.map((i) => ({
          bill: bill.bill_no, date: bill.bill_date, customer: bill.customer_name, item: i.label, qty: i.qty, unit: i.unit, rate: i.rate, amount: i.amount })))}>⬇ CSV</button>
      </div>
    </div>
  );
}