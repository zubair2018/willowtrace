'use client';
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useHash } from '@/lib/hooks';
import { queueUpdate } from '@/lib/sync';
import { fmt, lotTotals } from '@/lib/lot';
import { downloadCsv } from '@/lib/csv';
import { money } from '@/lib/util';
import { useAuth } from '@/lib/auth';
import Invoice from '@/components/Invoice';

const num = (s: string) => parseFloat(s) || 0;

export default function LotDetail() {
  const id = useHash();
  const { profile } = useAuth();
  const d = useLiveQuery(async () => {
    if (!id) return null;
    const lot = await db.lots.get(id);
    if (!lot) return null;
    const logs = (await db.lot_logs.where('lot_id').equals(id).toArray()).sort((a, b) => a.seq - b.seq);
    return { lot, logs };
  }, [id]);

  const [f, setF] = useState({ supplier: '', truck: '', rateW: '', rateP: '', paid: '', notes: '' });
  const [saved, setSaved] = useState(false);
  const lotId = d?.lot.id;
  useEffect(() => {
    if (!d) return;
    const l = d.lot;
    setF({ supplier: l.supplier_name, truck: l.truck_no ?? '', rateW: String(l.rate_willow), rateP: String(l.rate_poplar),
      paid: String(l.paid_amount), notes: l.notes ?? '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lotId]);

  if (!id) return <p>No lot selected.</p>;
  if (!d) return <p className="text-stone-500">Loading…</p>;
  const { lot, logs } = d;
  const tot = lotTotals(logs, num(f.rateW), num(f.rateP), null);
  const paid = Math.min(num(f.paid), tot.total);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setSaved(false); setF({ ...f, [k]: e.target.value }); };

  async function save() {
    await queueUpdate('lots', lot.id, {
      supplier_name: f.supplier.trim() || lot.supplier_name, truck_no: f.truck.trim() || null,
      rate_willow: num(f.rateW), rate_poplar: num(f.rateP), total_amount: tot.total, paid_amount: paid,
      notes: f.notes.trim() || null,
    });
    setSaved(true);
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <h1 className="text-2xl font-extrabold">{lot.lot_no}</h1>
        <p className="text-stone-600">{lot.supplier_name} · {lot.truck_no || 'no truck no.'} · {lot.lot_date}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <p>Willow: {tot.willowLogs} logs<br /><b>{fmt(tot.willowCft, 3)} cft</b> · {money(tot.willowAmt)}</p>
          <p>Poplar: {tot.poplarLogs} logs<br /><b>{fmt(tot.poplarCft, 3)} cft</b> · {money(tot.poplarAmt)}</p>
        </div>
        <p className="mt-2 text-3xl font-extrabold text-emerald-800">{money(tot.total)}</p>
        <p>{fmt(tot.totalCft, 3)} cft</p>
        <p>Paid {money(paid)} · Balance <b className="text-red-600">{money(tot.total - paid)}</b></p>
      </div>

      <div className="card no-print space-y-3">
        <h2 className="font-bold">Edit lot</h2>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Supplier</label><input className="input" value={f.supplier} onChange={set('supplier')} /></div>
          <div><label className="label">Truck no.</label><input className="input" value={f.truck} onChange={set('truck')} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Willow ₹/cft</label><input className="input" inputMode="decimal" value={f.rateW} onChange={set('rateW')} /></div>
          <div><label className="label">Poplar ₹/cft</label><input className="input" inputMode="decimal" value={f.rateP} onChange={set('rateP')} /></div>
        </div>
        <div><label className="label">Total paid so far (₹)</label><input className="input" inputMode="decimal" value={f.paid} onChange={set('paid')} /></div>
        <div><label className="label">Notes</label><input className="input" value={f.notes} onChange={set('notes')} /></div>
        <button className="btn" onClick={save}>{saved ? '✓ Saved' : 'Save changes'}</button>
      </div>

      <div className="card">
        <h2 className="mb-2 font-bold">All logs ({logs.length})</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-stone-500"><th>#</th><th>Type</th><th>Girth″</th><th>Len″</th><th className="text-right">cft</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t"><td className="py-1">{l.seq}</td><td>{l.wood_type}</td><td>{l.girth_in}</td><td>{l.length_in}</td><td className="text-right">{l.cft.toFixed(3)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="no-print grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={() => window.print()}>🖨️ Print</button>
        <button className="btn-ghost" onClick={() => downloadCsv(lot.lot_no, logs.map((l) => ({
          lot: lot.lot_no, date: lot.lot_date, supplier: lot.supplier_name, truck: lot.truck_no, seq: l.seq,
          wood: l.wood_type, girth_in: l.girth_in, length_in: l.length_in, cft: l.cft })))}>⬇ CSV</button>
      </div>
      <button className="btn-ghost no-print" onClick={() => window.print()}>🖨 Print lot bill</button>
      <div className="overflow-x-auto"><Invoice title="LOT PURCHASE BILL" from={{ name: lot.supplier_name }} toLabel="Received by"
        to={{ name: profile?.business_name || profile?.name || '', address: profile?.address, village: profile?.village, phone: profile?.phone, gstin: profile?.gstin }}
        no={lot.lot_no} date={lot.lot_date} vehicle={lot.truck_no}
        items={[...(tot.willowCft > 0 ? [{ label: `Willow logs (${tot.willowLogs} logs)`, unit: 'cft', qty: tot.willowCft, rate: num(f.rateW), amount: tot.willowAmt }] : []), ...(tot.poplarCft > 0 ? [{ label: `Poplar logs (${tot.poplarLogs} logs)`, unit: 'cft', qty: tot.poplarCft, rate: num(f.rateP), amount: tot.poplarAmt }] : [])]}
        subtotal={tot.total} total={tot.total} paid={paid} notes={lot.notes} /></div>
    </div>
  );
}