'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { queueSave } from '@/lib/sync';
import { logCft, lotTotals, fmt, WILLOW_LEN_IN, type Wood } from '@/lib/lot';
import { money, nowIso, today, uuid } from '@/lib/util';

interface Entry { key: string; wood: Wood; girth: number; length: number; cft: number }
const DRAFT = 'wt_lot_draft';
const num = (s: string) => parseFloat(s) || 0;

export default function NewLot() {
  const { profile } = useAuth();
  const router = useRouter();
  const me = profile!;
  const [supplier, setSupplier] = useState('');
  const [truck, setTruck] = useState('');
  const [date, setDate] = useState(today());
  const [rateW, setRateW] = useState('');
  const [rateP, setRateP] = useState('');
  const [cpc, setCpc] = useState('');
  const [paid, setPaid] = useState('');
  const [notes, setNotes] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [wood, setWood] = useState<Wood>('willow');
  const [girth, setGirth] = useState('');
  const [plen, setPlen] = useState('30');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const girthRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      if (d) {
        setSupplier(d.supplier || ''); setTruck(d.truck || ''); setDate(d.date || today());
        setRateW(d.rateW || ''); setRateP(d.rateP || ''); setCpc(d.cpc || ''); setPaid(d.paid || '');
        setNotes(d.notes || ''); setEntries(d.entries || []); setPlen(d.plen || '30');
      }
    } catch { /* ignore bad draft */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(DRAFT, JSON.stringify({ supplier, truck, date, rateW, rateP, cpc, paid, notes, entries, plen }));
  }, [loaded, supplier, truck, date, rateW, rateP, cpc, paid, notes, entries, plen]);

  const len = wood === 'willow' ? WILLOW_LEN_IN : num(plen);
  const liveCft = logCft(num(girth), len);
  const tot = lotTotals(entries.map((e) => ({ wood_type: e.wood, cft: e.cft })), num(rateW), num(rateP), cpc ? num(cpc) : null);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const g = num(girth);
    const c = logCft(g, len);
    if (!(c > 0)) return;
    setEntries((p) => [...p, { key: uuid(), wood, girth: g, length: len, cft: c }]);
    setGirth('');
    girthRef.current?.focus();
  }

  async function save() {
    setErr('');
    if (!supplier.trim()) return setErr('Enter the supplier name.');
    if (!entries.length) return setErr('Add at least one log.');
    if (tot.willowLogs && !(num(rateW) > 0)) return setErr('Enter the willow rate.');
    if (tot.poplarLogs && !(num(rateP) > 0)) return setErr('Enter the poplar rate.');
    setBusy(true);
    const n = await db.lots.where('sawmill_id').equals(me.id).count();
    const id = uuid();
    const now = nowIso();
    await queueSave('lots', {
      id, sawmill_id: me.id, lot_no: `L-${date.slice(0, 4)}-${String(n + 1).padStart(4, '0')}`,
      supplier_name: supplier.trim(), truck_no: truck.trim() || null, lot_date: date,
      rate_willow: num(rateW), rate_poplar: num(rateP), clefts_per_cft: cpc ? num(cpc) : null,
      willow_logs: tot.willowLogs, poplar_logs: tot.poplarLogs, willow_cft: tot.willowCft, poplar_cft: tot.poplarCft,
      total_cft: tot.totalCft, total_amount: tot.total, est_clefts: tot.estClefts,
      paid_amount: Math.min(num(paid), tot.total), notes: notes.trim() || null, created_at: now, updated_at: now,
    });
    let seq = 1;
    for (const e of entries) {
      await queueSave('lot_logs', {
        id: uuid(), lot_id: id, sawmill_id: me.id, seq: seq++, wood_type: e.wood,
        girth_in: e.girth, length_in: e.length, cft: e.cft, created_at: now, updated_at: now,
      });
    }
    localStorage.removeItem(DRAFT);
    router.push('/lot#' + id);
  }

  return (
    <div className="space-y-4">
      <h1 className="h1">🚚 New lot</h1>

      <div className="card space-y-3">
        <div><label className="label">Supplier / party name</label><input className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Truck no.</label><input className="input" value={truck} onChange={(e) => setTruck(e.target.value)} /></div>
          <div><label className="label">Date</label><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div><label className="label">Willow ₹/cft</label><input className="input" inputMode="decimal" value={rateW} onChange={(e) => setRateW(e.target.value)} /></div>
          <div><label className="label">Poplar ₹/cft</label><input className="input" inputMode="decimal" value={rateP} onChange={(e) => setRateP(e.target.value)} /></div>
          <div><label className="label">Clefts / cft</label><input className="input" inputMode="decimal" placeholder="?" value={cpc} onChange={(e) => setCpc(e.target.value)} /></div>
        </div>
      </div>

      <form onSubmit={add} className="card space-y-3 border-emerald-600">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={wood === 'willow' ? 'btn' : 'btn-ghost'} onClick={() => setWood('willow')}>Willow</button>
          <button type="button" className={wood === 'poplar' ? 'btn' : 'btn-ghost'} onClick={() => setWood('poplar')}>Poplar</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Girth (inches)</label>
            <input ref={girthRef} autoFocus className="input !text-2xl" inputMode="decimal" value={girth} onChange={(e) => setGirth(e.target.value)} />
          </div>
          <div>
            <label className="label">Length (inches)</label>
            {wood === 'willow'
              ? <div className="input bg-stone-100 text-stone-600">{WILLOW_LEN_IN} (fixed)</div>
              : <input className="input" inputMode="decimal" value={plen} onChange={(e) => setPlen(e.target.value)} />}
          </div>
        </div>
        <p className="text-xl">= <b className="text-emerald-800">{liveCft.toFixed(3)} cft</b></p>
        <button className="btn" disabled={!(liveCft > 0)}>+ Add log</button>
      </form>

      <div className="card">
        <p className="mb-2 text-lg font-bold">Logs added: {entries.length}</p>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {[...entries].reverse().map((e, i) => (
            <div key={e.key} className="flex items-center justify-between border-b border-stone-100 py-1 text-sm">
              <span className="w-8 text-stone-400">#{entries.length - i}</span>
              <span className={`badge ${e.wood === 'willow' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{e.wood}</span>
              <span>{e.girth}″ × {e.length}″</span>
              <b>{e.cft.toFixed(3)}</b>
              <button className="px-2 text-red-600" onClick={() => setEntries(entries.filter((x) => x.key !== e.key))}>✕</button>
            </div>
          ))}
        </div>
      </div>

      <div className="card space-y-1 bg-emerald-50">
        <p>Willow: {tot.willowLogs} logs · <b>{fmt(tot.willowCft, 3)} cft</b> · {money(tot.willowAmt)}</p>
        <p>Poplar: {tot.poplarLogs} logs · <b>{fmt(tot.poplarCft, 3)} cft</b> · {money(tot.poplarAmt)}</p>
        <p className="text-lg">Total: <b>{fmt(tot.totalCft, 3)} cft</b></p>
        <p className="text-2xl font-extrabold text-emerald-800">{money(tot.total)}</p>
        <p>Estimated clefts: <b>{cpc ? tot.estClefts : '— (set clefts/cft)'}</b></p>
      </div>

      <div className="card space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Paid now (₹)</label><input className="input" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} /></div>
          <div><label className="label">Balance</label><div className="input bg-stone-100">{money(Math.max(0, tot.total - num(paid)))}</div></div>
        </div>
        <div><label className="label">Notes</label><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      </div>

      {err && <p className="rounded-xl bg-red-100 p-3 text-red-700">{err}</p>}
      <button className="btn" disabled={busy} onClick={save}>💾 Save lot</button>
      {entries.length > 0 && (
        <button className="btn-ghost" onClick={() => { if (confirm('Discard this draft?')) { localStorage.removeItem(DRAFT); setEntries([]); } }}>Discard draft</button>
      )}
    </div>
  );
}