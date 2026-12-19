'use client';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { queueSave } from '@/lib/sync';
import { TRACKED, itemInfo, stockBalance, type StockMap } from '@/lib/sell';
import { nowIso, today, uuid } from '@/lib/util';
import type { StockEntry } from '@/lib/sell-types';
import type { Lot } from '@/lib/lot-types';

export default function Stock() {
  const { profile } = useAuth();
  const me = profile!;
  const [kind, setKind] = useState<'production' | 'adjustment'>('production');
  const [item, setItem] = useState('cleft_a');
  const [qty, setQty] = useState('');
  const [lotId, setLotId] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');

  const d = useLiveQuery(async () => ({
    stock: await stockBalance(me.id),
    entries: (await db.stock_entries.where('sawmill_id').equals(me.id).toArray())
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at)),
    lots: (await db.lots.where('sawmill_id').equals(me.id).toArray()).sort((a, b) => b.lot_date.localeCompare(a.lot_date)),
  }), [me.id], { stock: {} as StockMap, entries: [] as StockEntry[], lots: [] as Lot[] });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    let q = Math.round(parseFloat(qty) || 0);
    if (!q) return;
    if (kind === 'production') q = Math.abs(q);
    const now = nowIso();
    await queueSave('stock_entries', {
      id: uuid(), sawmill_id: me.id, entry_date: date, item, qty: q, kind, lot_id: lotId || null,
      note: note.trim() || null, created_at: now, updated_at: now,
    });
    setQty(''); setNote('');
  }

  return (
    <div className="space-y-4">
      <h1 className="h1">📦 Stock (clefts)</h1>
      <div className="grid grid-cols-3 gap-2">
        {TRACKED.map((t) => {
          const s = d.stock[t.code];
          return (
            <div key={t.code} className="card text-center">
              <p className="text-xs text-stone-500">{t.label.replace('Willow cleft – ', '')}</p>
              <p className={`text-3xl font-extrabold ${(s?.stock ?? 0) < 0 ? 'text-red-600' : 'text-emerald-800'}`}>{s?.stock ?? 0}</p>
              <p className="text-xs text-stone-500">cut {s?.produced ?? 0} · sold {s?.sold ?? 0}</p>
            </div>
          );
        })}
      </div>

      <form onSubmit={save} className="card space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={kind === 'production' ? 'btn' : 'btn-ghost'} onClick={() => setKind('production')}>Cut / produced</button>
          <button type="button" className={kind === 'adjustment' ? 'btn' : 'btn-ghost'} onClick={() => setKind('adjustment')}>Correction</button>
        </div>
        {kind === 'adjustment' && <p className="text-sm text-stone-600">Use a minus number for damage or loss (e.g. -20), plus to add.</p>}
        <select className="input" value={item} onChange={(e) => setItem(e.target.value)}>
          {TRACKED.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-3">
          <input className="input" inputMode="numeric" placeholder="Pieces" value={qty} onChange={(e) => setQty(e.target.value)} />
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <select className="input" value={lotId} onChange={(e) => setLotId(e.target.value)}>
          <option value="">From which lot? (optional)</option>
          {d.lots.map((l) => <option key={l.id} value={l.id}>{l.lot_no} · {l.supplier_name}</option>)}
        </select>
        <input className="input" placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn">Save</button>
      </form>

      <div className="card">
        <h2 className="mb-2 font-bold">History</h2>
        {!d.entries.length && <p className="text-stone-500">Nothing recorded yet.</p>}
        {d.entries.map((e) => (
          <div key={e.id} className="flex justify-between border-t py-1 text-sm">
            <span>{e.entry_date} · {itemInfo(e.item)?.label.replace('Willow cleft – ', '')} · {e.kind}{e.note ? ` · ${e.note}` : ''}</span>
            <b className={e.qty < 0 ? 'text-red-600' : ''}>{e.qty > 0 ? '+' : ''}{e.qty}</b>
          </div>
        ))}
      </div>
    </div>
  );
}