'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { queueSave } from '@/lib/sync';
import { ITEMS, UNITS, MODES, itemInfo, billTotals, stockBalance } from '@/lib/sell';
import { money, nowIso, today, uuid } from '@/lib/util';

interface Line { key: string; item: string; label: string; unit: string; qty: number; rate: number; amount: number }
const DRAFT = 'wt_sell_draft';
const num = (s: string) => parseFloat(s) || 0;

export default function NewSell() {
  const { profile } = useAuth();
  const router = useRouter();
  const me = profile!;
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [buyer, setBuyer] = useState<{ id: string; name: string } | null>(null);
  const [linkMsg, setLinkMsg] = useState('');
  async function findFactory() {
    setLinkMsg('…'); setBuyer(null);
    const { data, error } = await supabase.rpc('find_factory', { p_phone: phone });
    if (error) return setLinkMsg(error.message);
    if (data?.length) { setBuyer({ id: data[0].id, name: data[0].factory_name }); setLinkMsg(''); } else setLinkMsg('No registered factory with this number');
  }
  const [date, setDate] = useState(today());
  const [vehicle, setVehicle] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [item, setItem] = useState('cleft_a');
  const [unit, setUnit] = useState('pcs');
  const [qty, setQty] = useState('');
  const [rate, setRate] = useState('');
  const [transport, setTransport] = useState('');
  const [paid, setPaid] = useState('');
  const [mode, setMode] = useState('cash');
  const [notes, setNotes] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const ctx = useLiveQuery(async () => {
    const bills = (await db.sell_bills.where('sawmill_id').equals(me.id).toArray()).sort((a, b) => a.created_at.localeCompare(b.created_at));
    const items = (await db.sell_bill_items.where('sawmill_id').equals(me.id).toArray()).sort((a, b) => a.created_at.localeCompare(b.created_at));
    const customers: Record<string, string> = {};
    bills.forEach((b) => { customers[b.customer_name] = b.customer_phone || ''; });
    const lastRate: Record<string, number> = {};
    items.forEach((i) => { lastRate[i.item] = i.rate; });
    return { customers, lastRate, stock: await stockBalance(me.id), count: bills.length };
  }, [me.id], { customers: {}, lastRate: {}, stock: {}, count: 0 } as any);

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      if (d) {
        setCustomer(d.customer || ''); setPhone(d.phone || ''); setDate(d.date || today()); setVehicle(d.vehicle || '');
        setLines(d.lines || []); setTransport(d.transport || '');
        setPaid(d.paid || ''); setMode(d.mode || 'cash'); setNotes(d.notes || '');
      }
    } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(DRAFT, JSON.stringify({ customer, phone, date, vehicle, lines, transport, paid, mode, notes }));
  }, [loaded, customer, phone, date, vehicle, lines, transport, paid, mode, notes]);

  function pick(code: string) {
    setItem(code);
    setUnit(itemInfo(code)?.unit || 'pcs');
    setRate(ctx.lastRate[code] != null ? String(ctx.lastRate[code]) : '');
  }
  useEffect(() => { pick('cleft_a'); /* eslint-disable-next-line */ }, [ctx.count]);

  function changeCustomer(v: string) {
    setCustomer(v);
    if (!phone && ctx.customers[v]) setPhone(ctx.customers[v]);
  }

  const info = itemInfo(item)!;
  const inDraft = lines.filter((l) => l.item === item).reduce((a, l) => a + l.qty, 0);
  const avail = ctx.stock[item]?.stock ?? 0;
  const short = info.tracked && inDraft + num(qty) > avail;

  function addLine(e: React.FormEvent) {
    e.preventDefault();
    const q = num(qty), r = num(rate);
    if (!(q > 0)) return;
    setLines((p) => [...p, { key: uuid(), item, label: info.label, unit, qty: q, rate: r, amount: Math.round(q * r * 100) / 100 }]);
    setQty('');
  }

  const { subtotal, total } = billTotals(lines, 0, num(transport));
  const paidNow = Math.min(num(paid), total);

  async function save() {
    setErr('');
    if (!customer.trim()) return setErr('Enter the customer name.');
    if (!lines.length) return setErr('Add at least one item.');
    const short2 = ITEMS.filter((i) => i.tracked).filter((i) => lines.filter((l) => l.item === i.code).reduce((a, l) => a + l.qty, 0) > (ctx.stock[i.code]?.stock ?? 0));
    if (short2.length && !confirm(`Stock is short for: ${short2.map((s) => s.label).join(', ')}. Save anyway?`)) return;
    setBusy(true);
    const id = uuid();
    const now = nowIso();
    await queueSave('sell_bills', {
      id, sawmill_id: me.id, buyer_id: buyer?.id ?? null, seller_name: me.business_name || me.name, bill_no: `B-${date.slice(0, 4)}-${String(ctx.count + 1).padStart(4, '0')}`,
      customer_name: customer.trim(), customer_phone: phone.trim() || null, bill_date: date, vehicle_no: vehicle.trim() || null,
      subtotal, discount: 0, transport: num(transport), total, notes: notes.trim() || null, created_at: now, updated_at: now,
    });
    let seq = 1;
    for (const l of lines) {
      await queueSave('sell_bill_items', {
        id: uuid(), bill_id: id, sawmill_id: me.id, seq: seq++, item: l.item, label: l.label, unit: l.unit,
        qty: l.qty, rate: l.rate, amount: l.amount, created_at: now, updated_at: now,
      });
    }
    if (paidNow > 0) {
      await queueSave('sell_payments', {
        id: uuid(), bill_id: id, sawmill_id: me.id, paid_on: date, amount: paidNow, mode, note: 'At sale',
        created_at: now, updated_at: now,
      });
    }
    localStorage.removeItem(DRAFT);
    router.push('/bill#' + id);
  }

  return (
    <div className="space-y-4">
      <h1 className="h1">🤝 Sell</h1>

      <div className="card space-y-3">
        <div>
          <label className="label">Customer</label>
          <input className="input" list="custs" value={customer} onChange={(e) => changeCustomer(e.target.value)} />
          <datalist id="custs">{Object.keys(ctx.customers).map((c) => <option key={c} value={c} />)}</datalist>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Phone</label><input className="input" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setBuyer(null); }} />
            <button type="button" className="mt-1 text-sm underline" onClick={findFactory}>🔗 Link registered bat factory</button>
            {buyer && <p className="text-sm font-semibold text-emerald-700">Linked: {buyer.name}. They will see this bill.</p>}{linkMsg && <p className="text-sm text-stone-500">{linkMsg}</p>}</div>
          <div><label className="label">Vehicle no.</label><input className="input" value={vehicle} onChange={(e) => setVehicle(e.target.value)} /></div>
        </div>
        <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <form onSubmit={addLine} className="card space-y-3 border-emerald-600">
        <select className="input" value={item} onChange={(e) => pick(e.target.value)}>
          {ITEMS.map((i) => <option key={i.code} value={i.code}>{i.label}</option>)}
        </select>
        {info.tracked && (
          <p className={`text-sm ${avail <= 0 ? 'font-semibold text-red-600' : 'text-stone-600'}`}>
            In stock: <b>{avail}</b> pcs {inDraft > 0 && `(${inDraft} already on this bill)`}
          </p>
        )}
        <div className="grid grid-cols-3 gap-3">
          <div><label className="label">Qty</label><input className="input" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} /></div>
          <div><label className="label">Unit</label>
            <select className="input" value={unit} onChange={(e) => setUnit(e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></div>
          <div><label className="label">Rate ₹</label><input className="input" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></div>
        </div>
        {short && <p className="rounded-lg bg-red-100 p-2 text-sm text-red-700">⚠ More than in stock</p>}
        <p className="text-lg">= <b>{money(num(qty) * num(rate))}</b></p>
        <button className="btn" disabled={!(num(qty) > 0)}>+ Add item</button>
      </form>

      <div className="card">
        {!lines.length && <p className="text-stone-500">No items yet.</p>}
        {lines.map((l) => (
          <div key={l.key} className="flex items-center justify-between border-b border-stone-100 py-2 text-sm">
            <span className="flex-1">{l.label}<br /><span className="text-stone-500">{l.qty} {l.unit} × {money(l.rate)}</span></span>
            <b>{money(l.amount)}</b>
            <button className="px-2" onClick={() => { setItem(l.item); setUnit(l.unit); setQty(String(l.qty)); setRate(String(l.rate)); setLines(lines.filter((x) => x.key !== l.key)); }}>✎</button>
            <button className="px-2 text-red-600" onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>✕</button>
          </div>
        ))}
      </div>

      <div className="card space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Transport ₹</label><input className="input" inputMode="decimal" value={transport} onChange={(e) => setTransport(e.target.value)} /></div>
        </div>
        <p>Subtotal: {money(subtotal)}</p>
        <p className="text-2xl font-extrabold text-emerald-800">Total: {money(total)}</p>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Paid now ₹</label><input className="input" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} /></div>
          <div><label className="label">Mode</label>
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
        </div>
        <p>Balance due: <b className="text-red-600">{money(total - paidNow)}</b></p>
        <input className="input" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      {err && <p className="rounded-xl bg-red-100 p-3 text-red-700">{err}</p>}
      <button className="btn" disabled={busy} onClick={save}>💾 Save bill</button>
      {lines.length > 0 && (
        <button className="btn-ghost" onClick={() => { if (confirm('Discard this draft?')) { localStorage.removeItem(DRAFT); setLines([]); } }}>Discard draft</button>
      )}
    </div>
  );
}