'use client';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { queueSave, queueUpdate } from '@/lib/sync';
import { TRACKED, itemInfo, stockBalance, type StockMap } from '@/lib/sell';
import { nowIso, today, uuid } from '@/lib/util';
import type { StockEntry } from '@/lib/sell-types';
import type { Lot } from '@/lib/lot-types';

const short = (label: string) => label.replace(/^(Willow|Poplar) cleft – /, '');
const WILLOW = TRACKED.filter((t) => t.code.startsWith('cleft_')), POPLAR = TRACKED.filter((t) => t.code.startsWith('poplar_'));

/** Cleft stock: willow A/B/C and poplar A/B/C. Only "cut / produced" entries; mistakes are fixed with Edit. */
export default function Stock() {
  const { profile } = useAuth();
  const me = profile!;
  const [item, setItem] = useState('cleft_a'), [qty, setQty] = useState(''), [lotId, setLotId] = useState(''), [date, setDate] = useState(today()), [note, setNote] = useState('');
  const [edit, setEdit] = useState<string | null>(null), [eQty, setEQty] = useState(''), [eDate, setEDate] = useState(''), [eNote, setENote] = useState('');

  const d = useLiveQuery(async () => ({
    stock: await stockBalance(me.id),
    entries: (await db.stock_entries.where('sawmill_id').equals(me.id).toArray())
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at.localeCompare(a.created_at)),
    lots: (await db.lots.where('sawmill_id').equals(me.id).toArray()).sort((a, b) => b.lot_date.localeCompare(a.lot_date)),
  }), [me.id], { stock: {} as StockMap, entries: [] as StockEntry[], lots: [] as Lot[] });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const q = Math.abs(Math.round(parseFloat(qty) || 0));
    if (!q) return;
    const now = nowIso();
    await queueSave('stock_entries', { id: uuid(), sawmill_id: me.id, entry_date: date, item, qty: q, kind: 'production', lot_id: lotId || null, note: note.trim() || null, created_at: now, updated_at: now });
    setQty(''); setNote('');
  }
  async function saveEdit(en: StockEntry) {
    const q = Math.round(parseFloat(eQty) || 0);
    if (!q) return;
    await queueUpdate('stock_entries', en.id, { qty: en.kind === 'production' ? Math.abs(q) : q, entry_date: eDate, note: eNote.trim() || null });
    setEdit(null);
  }
  const Row = ({ t }: { t: (typeof TRACKED)[number] }) => {
    const s = d.stock[t.code];
    return (
      <div className="card text-center">
        <p className="text-xs text-stone-500">Grade {short(t.label).replace('Grade ', '')}</p>
        <p className={`text-3xl font-extrabold ${(s?.stock ?? 0) < 0 ? 'text-red-600' : 'text-emerald-800'}`}>{s?.stock ?? 0}</p>
        <p className="text-xs text-stone-500">cut {s?.produced ?? 0} · sold {s?.sold ?? 0}</p>
      </div>);
  };

  return (
    <div className="space-y-4">
      <h1 className="h1">📦 Stock (clefts)</h1>
      <h2 className="font-bold">Willow clefts</h2>
      <div className="grid grid-cols-3 gap-2">{WILLOW.map((t) => <Row key={t.code} t={t} />)}</div>
      <h2 className="font-bold">Poplar clefts</h2>
      <div className="grid grid-cols-3 gap-2">{POPLAR.map((t) => <Row key={t.code} t={t} />)}</div>

      <form onSubmit={save} className="card space-y-3">
        <h2 className="font-bold">Cut / produced</h2>
        <select className="input" value={item} onChange={(e) => setItem(e.target.value)}>{TRACKED.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}</select>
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
        {d.entries.map((e) => edit === e.id ? (
          <div key={e.id} className="space-y-2 border-t py-2">
            <p className="text-sm font-semibold">{itemInfo(e.item)?.label}</p>
            <div className="grid grid-cols-2 gap-2">
              <input className="input" inputMode="numeric" value={eQty} onChange={(x) => setEQty(x.target.value)} />
              <input type="date" className="input" value={eDate} onChange={(x) => setEDate(x.target.value)} />
            </div>
            <input className="input" placeholder="Note" value={eNote} onChange={(x) => setENote(x.target.value)} />
            <div className="grid grid-cols-2 gap-2"><button className="btn-sm" onClick={() => saveEdit(e)}>Save</button><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button></div>
          </div>
        ) : (
          <div key={e.id} className="flex items-center justify-between gap-2 border-t py-1 text-sm">
            <span className="flex-1">{e.entry_date} · {itemInfo(e.item)?.label}{e.note ? ` · ${e.note}` : ''}</span>
            <b className={e.qty < 0 ? 'text-red-600' : ''}>{e.qty > 0 ? '+' : ''}{e.qty}</b>
            <button className="px-2" onClick={() => { setEdit(e.id); setEQty(String(e.qty)); setEDate(e.entry_date); setENote(e.note ?? ''); }}>✎ Edit</button>
          </div>))}
      </div>
    </div>);
}
