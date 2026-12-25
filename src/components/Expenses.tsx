'use client';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { queueSave, queueUpdate } from '@/lib/sync';
import { downloadCsv } from '@/lib/csv';
import { money, nowIso, today, uuid } from '@/lib/util';

type Side = 'sawmill' | 'factory';
const LABOUR = 'Labour wages';
const CATS: Record<Side, string[]> = {
  sawmill: [LABOUR, 'Oil / diesel', 'Cutter / blades', 'Electricity', 'Repair & maintenance', 'Transport', 'Other'],
  factory: [LABOUR, 'Grip', 'Polish', 'Handles', 'Fiber tape', 'Handle thread', 'Fevicol / glue', 'Sticker / label', 'Packing', 'Electricity', 'Other'],
};
const num = (v: string) => parseFloat(v) || 0;

/** Other expenses + labour (workers and their wages) for one side of the business. Everything is editable. */
export function Expenses({ side }: { side: Side }) {
  const { profile } = useAuth(); const me = profile!;
  const d = useLiveQuery(async () => ({
    workers: (await db.workers.where('owner_id').equals(me.id).toArray()).filter((w: any) => w.side === side),
    exp: (await db.expenses.where('owner_id').equals(me.id).toArray()).filter((e: any) => e.side === side).sort((a: any, b: any) => b.exp_date.localeCompare(a.exp_date) || b.created_at.localeCompare(a.created_at)),
  }), [me.id, side], { workers: [] as any[], exp: [] as any[] });
  const [month, setMonth] = useState('all'), [cat, setCat] = useState(CATS[side][0]), [date, setDate] = useState(today()), [desc, setDesc] = useState(''), [amount, setAmount] = useState(''), [qty, setQty] = useState('');
  const [wid, setWid] = useState(''), [days, setDays] = useState(''), [err, setErr] = useState('');
  const [nw, setNw] = useState({ name: '', phone: '', role: '', wage: '' }), [edit, setEdit] = useState<string | null>(null), [e, setE] = useState<any>({}), [ew, setEw] = useState<string | null>(null), [w, setW] = useState<any>({});

  const months = Array.from(new Set(d.exp.map((x: any) => x.exp_date.slice(0, 7)))).sort().reverse() as string[];
  const list = d.exp.filter((x: any) => month === 'all' || x.exp_date.startsWith(month));
  const total = list.reduce((a: number, x: any) => a + x.amount, 0);
  const byCat: Record<string, number> = {}; list.forEach((x: any) => { byCat[x.category] = (byCat[x.category] || 0) + x.amount; });
  const worker = d.workers.find((x: any) => x.id === wid), labour = cat === LABOUR;
  const auto = labour && worker && num(days) ? String(num(days) * worker.daily_wage) : '';

  async function add(ev: React.FormEvent) {
    ev.preventDefault(); const amt = num(amount || auto);
    if (!(amt > 0)) return setErr('Enter amount'); if (labour && !wid) return setErr('Choose a worker');
    const now = nowIso();
    await queueSave('expenses', { id: uuid(), owner_id: me.id, side, exp_date: date, category: cat, description: desc.trim() || null, worker_id: labour ? wid : null, days: labour ? num(days) || null : null, qty: num(qty) || null, amount: amt, note: null, created_at: now, updated_at: now });
    setAmount(''); setDesc(''); setQty(''); setDays(''); setErr('');
  }
  async function addWorker() {
    if (!nw.name.trim()) return; const now = nowIso();
    await queueSave('workers', { id: uuid(), owner_id: me.id, side, name: nw.name.trim(), phone: nw.phone.trim() || null, role: nw.role.trim() || null, daily_wage: num(nw.wage), active: true, created_at: now, updated_at: now });
    setNw({ name: '', phone: '', role: '', wage: '' });
  }
  const paidTo = (id: string) => list.filter((x: any) => x.worker_id === id).reduce((a: number, x: any) => a + x.amount, 0);
  const daysOf = (id: string) => list.filter((x: any) => x.worker_id === id).reduce((a: number, x: any) => a + (x.days || 0), 0);

  return (
    <div className="space-y-4">
      <h1 className="h1">💸 Other expenses</h1>
      <select className="input" value={month} onChange={(x) => setMonth(x.target.value)}><option value="all">All months</option>{months.map((m) => <option key={m}>{m}</option>)}</select>
      <div className="card"><p className="text-xs text-stone-500">Total expenses</p><p className="text-3xl font-extrabold text-red-600">{money(total)}</p>
        {Object.entries(byCat).map(([k, v]) => <div key={k} className="flex justify-between border-t py-1 text-sm"><span>{k}</span><b>{money(v)}</b></div>)}</div>

      <form onSubmit={add} className="card space-y-2"><h2 className="font-bold">Add expense</h2>
        <select className="input" value={cat} onChange={(x) => setCat(x.target.value)}>{CATS[side].map((c) => <option key={c}>{c}</option>)}</select>
        {labour ? (<>
          <select className="input" value={wid} onChange={(x) => setWid(x.target.value)}><option value="">Choose worker</option>{d.workers.filter((x: any) => x.active).map((x: any) => <option key={x.id} value={x.id}>{x.name} · ₹{x.daily_wage}/day</option>)}</select>
          <input className="input" inputMode="decimal" placeholder="Days worked" value={days} onChange={(x) => setDays(x.target.value)} />
        </>) : (<div className="grid grid-cols-2 gap-2"><input className="input" placeholder="Details (e.g. 20L diesel)" value={desc} onChange={(x) => setDesc(x.target.value)} /><input className="input" inputMode="decimal" placeholder="Qty (optional)" value={qty} onChange={(x) => setQty(x.target.value)} /></div>)}
        <div className="grid grid-cols-2 gap-2"><input className="input" inputMode="decimal" placeholder={auto ? `Amount ₹ (auto ${auto})` : 'Amount ₹'} value={amount} onChange={(x) => setAmount(x.target.value)} /><input type="date" className="input" value={date} onChange={(x) => setDate(x.target.value)} /></div>
        {err && <p className="text-sm text-red-600">{err}</p>}<button className="btn">Save expense</button></form>

      <div className="card space-y-2"><h2 className="font-bold">👷 Labour (workers & wages)</h2>
        {d.workers.map((x: any) => ew === x.id ? (
          <div key={x.id} className="space-y-2 border-t pt-2"><input className="input" value={w.name} onChange={(y) => setW({ ...w, name: y.target.value })} />
            <div className="grid grid-cols-3 gap-2"><input className="input" placeholder="Phone" value={w.phone} onChange={(y) => setW({ ...w, phone: y.target.value })} /><input className="input" placeholder="Work" value={w.role} onChange={(y) => setW({ ...w, role: y.target.value })} /><input className="input" inputMode="decimal" placeholder="₹/day" value={w.wage} onChange={(y) => setW({ ...w, wage: y.target.value })} /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={w.active} onChange={(y) => setW({ ...w, active: y.target.checked })} /> Working now</label>
            <div className="grid grid-cols-2 gap-2"><button type="button" className="btn-sm" onClick={async () => { await queueUpdate('workers', x.id, { name: w.name.trim() || x.name, phone: w.phone.trim() || null, role: w.role.trim() || null, daily_wage: num(w.wage), active: w.active }); setEw(null); }}>Save</button><button type="button" className="btn-ghost" onClick={() => setEw(null)}>Cancel</button></div></div>
        ) : (
          <div key={x.id} className="flex items-center justify-between gap-2 border-t pt-2 text-sm"><span className="flex-1"><b>{x.name}</b>{x.active ? '' : ' (stopped)'}<br />{x.role || ''} {x.phone || ''} · ₹{x.daily_wage}/day<br />Paid {money(paidTo(x.id))} · {daysOf(x.id)} days</span>
            <button className="px-2" onClick={() => { setEw(x.id); setW({ name: x.name, phone: x.phone ?? '', role: x.role ?? '', wage: String(x.daily_wage), active: x.active }); }}>✎ Edit</button></div>))}
        <div className="grid grid-cols-2 gap-2 border-t pt-2"><input className="input" placeholder="New worker name" value={nw.name} onChange={(x) => setNw({ ...nw, name: x.target.value })} /><input className="input" inputMode="decimal" placeholder="Wage ₹/day" value={nw.wage} onChange={(x) => setNw({ ...nw, wage: x.target.value })} />
          <input className="input" placeholder="Phone" value={nw.phone} onChange={(x) => setNw({ ...nw, phone: x.target.value })} /><input className="input" placeholder="Work (cutter, helper…)" value={nw.role} onChange={(x) => setNw({ ...nw, role: x.target.value })} /></div>
        <button className="btn-sm" onClick={addWorker}>+ Add worker</button></div>

      <div className="card"><h2 className="mb-2 font-bold">History</h2>{!list.length && <p className="text-stone-500">Nothing yet.</p>}
        {list.map((x: any) => edit === x.id ? (
          <div key={x.id} className="space-y-2 border-t py-2"><div className="grid grid-cols-2 gap-2"><input className="input" inputMode="decimal" value={e.amount} onChange={(y) => setE({ ...e, amount: y.target.value })} /><input type="date" className="input" value={e.date} onChange={(y) => setE({ ...e, date: y.target.value })} /></div>
            <input className="input" placeholder="Details" value={e.desc} onChange={(y) => setE({ ...e, desc: y.target.value })} />
            <div className="grid grid-cols-2 gap-2"><button className="btn-sm" onClick={async () => { await queueUpdate('expenses', x.id, { amount: num(e.amount), exp_date: e.date, description: e.desc.trim() || null }); setEdit(null); }}>Save</button><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button></div></div>
        ) : (
          <div key={x.id} className="flex items-center justify-between gap-2 border-t py-1 text-sm"><span className="flex-1">{x.exp_date} · {x.category}{x.worker_id ? ` · ${d.workers.find((q: any) => q.id === x.worker_id)?.name ?? ''}${x.days ? ` (${x.days} d)` : ''}` : ''}{x.description ? ` · ${x.description}` : ''}</span><b>{money(x.amount)}</b>
            <button className="px-2" onClick={() => { setEdit(x.id); setE({ amount: String(x.amount), date: x.exp_date, desc: x.description ?? '' }); }}>✎</button></div>))}
      </div>
      <button className="btn-ghost" onClick={() => downloadCsv(`${side}-expenses`, list.map((x: any) => ({ date: x.exp_date, category: x.category, details: x.description ?? '', worker: d.workers.find((q: any) => q.id === x.worker_id)?.name ?? '', days: x.days ?? '', amount: x.amount })))}>⬇ Export CSV</button>
    </div>);
}