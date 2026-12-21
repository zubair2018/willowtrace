'use client';
import { useAuth } from '@/lib/auth';
import { FBillForm } from '@/components/FBill';
import { useFactory, type FBill } from '@/lib/factory';
import { queueSave } from '@/lib/sync';
import { money, nowIso, uuid } from '@/lib/util';

/** Clefts coming in: bills a registered saw-mill sent to me (accept into stock), or a manual purchase. */
export default function Receive() {
  const { profile } = useAuth(); const me = profile!; const d = useFactory(me.id);
  const accepted = new Set(d.bills.map((b: FBill) => b.source_bill_id).filter(Boolean));
  const incoming = d.sellBills.filter((b: any) => !accepted.has(b.id)).sort((a: any, b: any) => b.bill_date.localeCompare(a.bill_date));
  async function accept(b: any) {
    const id = uuid(), now = nowIso(), n = d.bills.filter((x: FBill) => x.kind === 'purchase').length + 1;
    await queueSave('f_bills', { id, factory_id: me.id, kind: 'purchase', bill_no: `P-${b.bill_date.slice(0, 4)}-${String(n).padStart(4, '0')}`, party_name: b.seller_name || b.customer_name, party_phone: null, bill_date: b.bill_date,
      subtotal: b.subtotal, transport: b.transport, total: b.total, notes: `Saw-mill bill ${b.bill_no}`, source_bill_id: b.id, created_at: now, updated_at: now });
    for (const i of d.sellItems.filter((x: any) => x.bill_id === b.id)) await queueSave('f_bill_items', { id: uuid(), bill_id: id, factory_id: me.id, seq: i.seq, item: i.item, label: i.label, unit: i.unit, qty: i.qty, rate: i.rate, amount: i.amount, created_at: now, updated_at: now });
  }
  return (
    <div className="space-y-4">
      <h1 className="h1">📥 Receive clefts</h1>
      {incoming.length > 0 && <div className="space-y-2"><h2 className="font-bold">Sent to you by saw-mills</h2>
        {incoming.map((b: any) => <div key={b.id} className="card space-y-1"><div className="flex justify-between"><b>{b.seller_name || 'Saw-mill'} · {b.bill_no}</b><span className="text-sm">{b.bill_date}</span></div>
          {d.sellItems.filter((i: any) => i.bill_id === b.id).map((i: any) => <p key={i.id} className="text-sm">{i.label}: {i.qty} × {i.rate}</p>)}
          <p className="font-bold">{money(b.total)}</p><button className="btn" onClick={() => accept(b)}>✓ Accept into my stock</button></div>)}</div>}
      <h2 className="font-bold">Add a purchase yourself</h2>
      <FBillForm kind="purchase" />
    </div>);
}
