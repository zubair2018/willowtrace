'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useHash } from '@/lib/hooks';
import { queueSave, queueUpdate } from '@/lib/sync';
import { ITEMS, MODES, itemInfo } from '@/lib/sell';
import { useFactory, paidOf, type FBill, type FItem } from '@/lib/factory';
import { downloadCsv } from '@/lib/csv';
import Invoice from './Invoice';
import { money, nowIso, today, uuid } from '@/lib/util';

type Kind = 'purchase' | 'sale';
const T = { purchase: { party: 'Supplier (saw-mill)', icon: '📥', no: 'P', list: 'Purchase bills', led: 'Purchase ledger', pay: 'Paid' }, sale: { party: 'Customer', icon: '🏏', no: 'S', list: 'Bat bills', led: 'Bat sales ledger', pay: 'Received' } };
const num = (v: string) => parseFloat(v) || 0;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** New purchase bill (clefts bought) or new bat sale bill. Works offline. */
export function FBillForm({ kind }: { kind: Kind }) {
  const { profile } = useAuth(); const me = profile!; const r = useRouter(); const d = useFactory(me.id);
  const [party, setParty] = useState(''), [phone, setPhone] = useState(''), [date, setDate] = useState(today()), [transport, setTransport] = useState('');
  const [lines, setLines] = useState<any[]>([]), [item, setItem] = useState('cleft_a'), [model, setModel] = useState(''), [qty, setQty] = useState(''), [rate, setRate] = useState('');
  const [paid, setPaid] = useState(''), [mode, setMode] = useState('cash'), [notes, setNotes] = useState(''), [err, setErr] = useState('');
  const parties = useMemo(() => Array.from(new Set(d.bills.filter((b: FBill) => b.kind === kind).map((b: FBill) => b.party_name))) as string[], [d.bills, kind]);
  const models = useMemo(() => Array.from(new Set([...d.prod.map((p: any) => p.model), ...d.items.filter((i: FItem) => i.item === 'bat').map((i: FItem) => i.label)])) as string[], [d]);
  const subtotal = r2(lines.reduce((a, l) => a + l.amount, 0)), total = r2(subtotal + num(transport));

  function add() {
    const q = num(qty), rt = num(rate); if (!q) return setErr('Enter quantity');
    const info = kind === 'purchase' ? itemInfo(item) : null, label = kind === 'purchase' ? info!.label : model.trim();
    if (!label) return setErr('Enter bat model');
    setLines([...lines, { key: uuid(), item: kind === 'purchase' ? item : 'bat', label, unit: info?.unit ?? 'pcs', qty: q, rate: rt, amount: r2(q * rt) }]);
    setQty(''); setRate(''); setErr('');
  }
  async function save() {
    if (!party.trim()) return setErr('Enter name'); if (!lines.length) return setErr('Add at least one item');
    const id = uuid(), now = nowIso(), n = d.bills.filter((b: FBill) => b.kind === kind).length + 1;
    await queueSave('f_bills', { id, factory_id: me.id, kind, bill_no: `${T[kind].no}-${date.slice(0, 4)}-${String(n).padStart(4, '0')}`, party_name: party.trim(), party_phone: phone.trim() || null,
      bill_date: date, subtotal, transport: num(transport), total, notes: notes.trim() || null, source_bill_id: null, created_at: now, updated_at: now });
    for (let i = 0; i < lines.length; i++) { const { key, ...l } = lines[i]; await queueSave('f_bill_items', { id: uuid(), bill_id: id, factory_id: me.id, seq: i + 1, ...l, created_at: now, updated_at: now }); }
    if (num(paid) > 0) await queueSave('f_payments', { id: uuid(), bill_id: id, factory_id: me.id, paid_on: date, amount: num(paid), mode, note: null, created_at: now, updated_at: now });
    r.push('/factory/bill#' + id);
  }
  return (
    <div className="space-y-3">
      <div><label className="label">{T[kind].party}</label><input className="input" list="parties" value={party} onChange={(e) => setParty(e.target.value)} /><datalist id="parties">{parties.map((p) => <option key={p} value={p} />)}</datalist></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Phone</label><input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        <div><label className="label">Date</label><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      <div className="card space-y-2">
        {kind === 'purchase'
          ? <select className="input" value={item} onChange={(e) => setItem(e.target.value)}>{ITEMS.map((i) => <option key={i.code} value={i.code}>{i.label} ({i.unit})</option>)}</select>
          : <><input className="input" list="models" placeholder="Bat model (e.g. Kashmir Willow Grade A)" value={model} onChange={(e) => setModel(e.target.value)} /><datalist id="models">{models.map((m) => <option key={m} value={m} />)}</datalist></>}
        <div className="grid grid-cols-2 gap-2"><input className="input" inputMode="decimal" placeholder="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} /><input className="input" inputMode="decimal" placeholder="Rate ₹" value={rate} onChange={(e) => setRate(e.target.value)} /></div>
        <button type="button" className="btn-sm" onClick={add}>+ Add item</button>
        {lines.map((l) => (
          <div key={l.key} className="flex items-center justify-between border-t pt-1 text-sm"><span className="flex-1">{l.label} · {l.qty} × {l.rate}</span><b>{money(l.amount)}</b>
            <button className="px-2" onClick={() => { setQty(String(l.qty)); setRate(String(l.rate)); kind === 'purchase' ? setItem(l.item) : setModel(l.label); setLines(lines.filter((x) => x.key !== l.key)); }}>✎</button>
            <button className="px-2 text-red-600" onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>✕</button></div>))}
      </div>
      <div className="card space-y-2">
        <input className="input" inputMode="decimal" placeholder="Transport ₹" value={transport} onChange={(e) => setTransport(e.target.value)} />
        <p className="text-2xl font-extrabold text-emerald-800">Total: {money(total)}</p>
        <div className="grid grid-cols-2 gap-2"><input className="input" inputMode="decimal" placeholder={`${T[kind].pay} now ₹`} value={paid} onChange={(e) => setPaid(e.target.value)} />
          <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
        <input className="input" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button className="btn" onClick={save}>Save bill</button>
    </div>);
}

/** List of bills with search + "only due". */
export function FBillList({ kind }: { kind: Kind }) {
  const { profile } = useAuth(); const d = useFactory(profile!.id);
  const [q, setQ] = useState(''), [due, setDue] = useState(false);
  const list = d.bills.filter((b: FBill) => b.kind === kind && (!q || `${b.party_name} ${b.bill_no}`.toLowerCase().includes(q.toLowerCase())) && (!due || b.total - paidOf(d, b) > 0))
    .sort((a: FBill, b: FBill) => b.bill_date.localeCompare(a.bill_date) || b.created_at.localeCompare(a.created_at));
  return (
    <div className="space-y-3">
      <h1 className="h1">{T[kind].icon} {T[kind].list}</h1>
      <Link href={kind === 'purchase' ? '/factory/receive' : '/factory/sell'} className="btn">+ New</Link>
      <input className="input" placeholder="Search name or bill no." value={q} onChange={(e) => setQ(e.target.value)} />
      <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={due} onChange={(e) => setDue(e.target.checked)} /> Only with balance due</label>
      {!list.length && <p className="text-stone-500">No bills yet.</p>}
      {list.map((b: FBill) => { const dd = b.total - paidOf(d, b); return (
        <Link key={b.id} href={'/factory/bill#' + b.id} className="card block"><div className="flex justify-between"><b>{b.bill_no} · {b.party_name}</b><span className="text-sm text-stone-500">{b.bill_date}</span></div>
          <p>{money(b.total)} · <span className={dd > 0 ? 'font-semibold text-red-600' : 'text-emerald-700'}>{dd > 0 ? `due ${money(dd)}` : 'paid'}</span>{b.source_bill_id ? ' · 🔗 from saw-mill' : ''}</p></Link>); })}
    </div>);
}

/** One bill: view, add payment, edit everything. */
export function FBillDetail() {
  const id = useHash(); const { profile } = useAuth(); const me = profile!; const d = useFactory(profile!.id);
  const [amt, setAmt] = useState(''), [mode, setMode] = useState('cash'), [ed, setEd] = useState(false);
  const [f, setF] = useState<any>({}), [rows, setRows] = useState<Record<string, any>>({}), [pa, setPa] = useState<Record<string, string>>({});
  const bill: FBill | undefined = d.bills.find((b: FBill) => b.id === id);
  if (!id) return <p>No bill selected.</p>; if (!bill) return <p className="text-stone-500">Loading…</p>;
  const items: FItem[] = d.items.filter((i: FItem) => i.bill_id === id).sort((a: FItem, b: FItem) => a.seq - b.seq), pays = d.pays.filter((p: any) => p.bill_id === id);
  const paid = paidOf(d, bill), due = Math.max(0, bill.total - paid), sawPaid = bill.source_bill_id ? paid - pays.reduce((a: number, p: any) => a + p.amount, 0) : 0;
  async function pay() { const a = num(amt); if (!a) return; const now = nowIso(); await queueSave('f_payments', { id: uuid(), bill_id: id, factory_id: profile!.id, paid_on: today(), amount: a, mode, note: null, created_at: now, updated_at: now }); setAmt(''); }
  function openEdit() { setF({ party: bill!.party_name, phone: bill!.party_phone ?? '', date: bill!.bill_date, transport: String(bill!.transport || ''), notes: bill!.notes ?? '' });
    setRows(Object.fromEntries(items.map((i) => [i.id, { qty: String(i.qty), rate: String(i.rate) }]))); setPa(Object.fromEntries(pays.map((p: any) => [p.id, String(p.amount)]))); setEd(true); }
  async function saveEdit() {
    let sub = 0;
    for (const i of items) { const q = num(rows[i.id].qty), rt = num(rows[i.id].rate), a = r2(q * rt); sub += a; if (q !== i.qty || rt !== i.rate) await queueUpdate('f_bill_items', i.id, { qty: q, rate: rt, amount: a }); }
    for (const p of pays) { const a = num(pa[p.id]); if (a !== p.amount) await queueUpdate('f_payments', p.id, { amount: a }); }
    await queueUpdate('f_bills', id, { party_name: f.party.trim() || bill!.party_name, party_phone: f.phone.trim() || null, bill_date: f.date, transport: num(f.transport), subtotal: r2(sub), total: r2(sub + num(f.transport)), notes: f.notes.trim() || null });
    setEd(false);
  }
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto"><Invoice title={bill.kind === 'sale' ? 'BILL / INVOICE' : 'PURCHASE BILL'}
        from={bill.kind === 'sale' ? { name: me.factory_name || me.business_name || me.name, address: me.address, village: me.village, phone: me.phone, gstin: me.gstin } : { name: bill.party_name, phone: bill.party_phone }}
        toLabel={bill.kind === 'sale' ? 'Bill to' : 'Received by'} to={bill.kind === 'sale' ? { name: bill.party_name, phone: bill.party_phone } : { name: me.factory_name || me.business_name || me.name, address: me.address, village: me.village, phone: me.phone, gstin: me.gstin }}
        no={bill.bill_no} date={bill.bill_date} items={items} subtotal={bill.subtotal} transport={bill.transport} total={bill.total} paid={paid} notes={bill.notes}
        payments={pays.map((x: any) => ({ date: x.paid_on, amount: x.amount, mode: x.mode }))} /></div>
      <div className="card hidden"><div className="flex justify-between"><b>{bill.bill_no}</b><span>{bill.bill_date}</span></div><p className="text-lg font-bold">{bill.party_name}</p>{bill.party_phone && <p className="text-sm">{bill.party_phone}</p>}
        {items.map((i) => <div key={i.id} className="flex justify-between border-t py-1 text-sm"><span>{i.label} · {i.qty} {i.unit} × {i.rate}</span><b>{money(i.amount)}</b></div>)}
        {bill.transport > 0 && <p>Transport {money(bill.transport)}</p>}
        <p className="mt-2 text-2xl font-extrabold text-emerald-800">Total {money(bill.total)}</p>
        <p>{T[bill.kind].pay} {money(paid)}{sawPaid > 0 ? ` (saw-mill recorded ${money(sawPaid)})` : ''} · <span className={due > 0 ? 'font-bold text-red-600' : 'text-emerald-700'}>{due > 0 ? `Due ${money(due)}` : 'Fully paid'}</span></p>{bill.notes && <p className="text-sm text-stone-500">{bill.notes}</p>}</div>
      {due > 0 && <div className="card space-y-2"><h2 className="font-bold">Add payment</h2><div className="grid grid-cols-2 gap-2"><input className="input" inputMode="decimal" placeholder="₹" value={amt} onChange={(e) => setAmt(e.target.value)} />
        <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></div><button className="btn" onClick={pay}>Save payment</button></div>}
      {ed ? (
        <div className="card space-y-2"><h2 className="font-bold">Edit bill</h2>
          <input className="input" value={f.party} onChange={(e) => setF({ ...f, party: e.target.value })} />
          <div className="grid grid-cols-3 gap-2"><input className="input" placeholder="Phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /><input className="input" placeholder="Transport" inputMode="decimal" value={f.transport} onChange={(e) => setF({ ...f, transport: e.target.value })} /></div>
          {items.map((i) => <div key={i.id} className="grid grid-cols-3 items-center gap-2 text-sm"><span>{i.label}</span><input className="input" inputMode="decimal" value={rows[i.id]?.qty} onChange={(e) => setRows({ ...rows, [i.id]: { ...rows[i.id], qty: e.target.value } })} /><input className="input" inputMode="decimal" value={rows[i.id]?.rate} onChange={(e) => setRows({ ...rows, [i.id]: { ...rows[i.id], rate: e.target.value } })} /></div>)}
          {pays.map((p: any) => <div key={p.id} className="grid grid-cols-2 items-center gap-2 text-sm"><span>Payment {p.paid_on}</span><input className="input" inputMode="decimal" value={pa[p.id]} onChange={(e) => setPa({ ...pa, [p.id]: e.target.value })} /></div>)}
          <input className="input" placeholder="Notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          <div className="grid grid-cols-2 gap-2"><button className="btn" onClick={saveEdit}>Save changes</button><button className="btn-ghost" onClick={() => setEd(false)}>Cancel</button></div></div>
      ) : <div className="grid grid-cols-2 gap-2"><button className="btn-ghost" onClick={openEdit}>✎ Edit bill</button><button className="btn-ghost" onClick={() => window.print()}>🖨 Print</button></div>}
    </div>);
}

/** Ledger per party with month filter and CSV. */
export function FLedger({ kind }: { kind: Kind }) {
  const { profile } = useAuth(); const d = useFactory(profile!.id); const [month, setMonth] = useState('all');
  const all: FBill[] = d.bills.filter((b: FBill) => b.kind === kind), months = Array.from(new Set(all.map((b) => b.bill_date.slice(0, 7)))).sort().reverse();
  const bills = all.filter((b) => month === 'all' || b.bill_date.startsWith(month));
  const per: Record<string, { n: number; total: number; paid: number }> = {};
  bills.forEach((b) => { const c = (per[b.party_name] ||= { n: 0, total: 0, paid: 0 }); c.n++; c.total += b.total; c.paid += paidOf(d, b); });
  const total = bills.reduce((a, b) => a + b.total, 0), paid = bills.reduce((a, b) => a + paidOf(d, b), 0);
  const card = (l: string, v: string, c = '') => <div className="card"><p className="text-xs text-stone-500">{l}</p><p className={`text-xl font-bold ${c}`}>{v}</p></div>;
  return (
    <div className="space-y-4">
      <h1 className="h1">{kind === 'purchase' ? '📒' : '📊'} {T[kind].led}</h1>
      <select className="input" value={month} onChange={(e) => setMonth(e.target.value)}><option value="all">All months</option>{months.map((m) => <option key={m}>{m}</option>)}</select>
      <div className="grid grid-cols-2 gap-3">{card('Bills', String(bills.length))}{card('Total', money(total))}{card(T[kind].pay, money(paid), 'text-emerald-700')}{card(kind === 'purchase' ? 'You owe' : 'Outstanding', money(total - paid), 'text-red-600')}</div>
      <div className="card"><table className="w-full text-sm"><thead><tr className="text-left text-stone-500"><th>{kind === 'purchase' ? 'Supplier' : 'Customer'}</th><th>Bills</th><th>Total</th><th>Due</th></tr></thead><tbody>
        {Object.entries(per).sort((a, b) => (b[1].total - b[1].paid) - (a[1].total - a[1].paid)).map(([k, v]) => <tr key={k} className="border-t"><td className="py-1">{k}</td><td>{v.n}</td><td>{money(v.total)}</td><td className={v.total - v.paid > 0 ? 'font-semibold text-red-600' : ''}>{money(v.total - v.paid)}</td></tr>)}</tbody></table></div>
      <button className="btn-ghost" onClick={() => downloadCsv(`${kind}-ledger`, bills.map((b) => ({ bill_no: b.bill_no, date: b.bill_date, party: b.party_name, total: b.total, paid: paidOf(d, b), due: b.total - paidOf(d, b) })))}>⬇ Export CSV</button>
    </div>);
}