'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { downloadCsv } from '@/lib/csv';
import { PRICES, PLAN_LABEL, daysLeft, type Plan } from '@/lib/access';
import { money } from '@/lib/util';
import type { Profile } from '@/lib/types';

const COUNT_TABLES = ['f_bills', 'f_production', 'lots', 'sell_bills', 'stock_entries', 'batches', 'bats', 'seasoning_readings', 'sales', 'audit_events'];
const EXPORT_TABLES = ['profiles', 'subscriptions', 'lots', 'lot_logs', 'stock_entries', 'sell_bills', 'sell_bill_items', 'sell_payments', 'f_bills', 'f_bill_items', 'f_payments', 'f_production', 'grants', 'batches', 'batch_logs', 'sales', 'seasoning_readings', 'bats', 'audit_events'];
const METHODS = ['cash', 'upi', 'bank', 'other'];

/** Manual activation form: record the money received and open the plan for 1 year (renewals extend from the end date). */
function Activate({ p, onDone }: { p: Profile; onDone: () => void }) {
  const [plan, setPlan] = useState<Exclude<Plan, 'none'>>((p.requested_plan as any) || (p.plan !== 'none' ? p.plan : 'sawmill'));
  const [amount, setAmount] = useState(String(PRICES[plan])), [method, setMethod] = useState('cash'), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [keep, setKeep] = useState(false);
  const live = p.plan !== 'none' && !!p.plan_until && p.plan_until >= new Date().toLocaleDateString('en-CA');
  async function go() {
    setBusy(true); setErr('');
    const { error } = await supabase.rpc('admin_activate', { p_profile: p.id, p_plan: plan, p_amount: parseFloat(amount) || 0, p_method: method, p_note: note || null, p_years: keep ? 0 : 1 });
    setBusy(false); error ? setErr(error.message) : onDone();
  }
  return (
    <div className="mt-2 space-y-2">
      <div className="grid grid-cols-3 gap-2">{(['sawmill', 'factory', 'both'] as const).map((x) => (
        <button key={x} className={plan === x ? 'btn-sm' : 'btn-ghost'} onClick={() => { setPlan(x); setAmount(String(PRICES[x])); }}>{PLAN_LABEL[x]}</button>))}</div>
      <div className="grid grid-cols-2 gap-2">
        <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ₹" />
        <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select>
      </div>
      <input className="input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      {live && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Upgrade only: keep the current end date ({p.plan_until})</label>}
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button className="btn" disabled={busy} onClick={go}>Received ₹{amount || 0} → {keep ? 'upgrade now' : 'activate 1 year'}</button>
    </div>);
}

/** Add ANY mobile number: activates now if registered, otherwise the moment that number registers. */
function AddUser({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState(''), [plan, setPlan] = useState<Exclude<Plan, 'none'>>('sawmill'), [amount, setAmount] = useState(String(PRICES.sawmill)), [method, setMethod] = useState('cash'), [note, setNote] = useState(''), [msg, setMsg] = useState('');
  async function go() {
    setMsg('…'); const { data, error } = await supabase.rpc('admin_add_user', { p_phone: phone, p_plan: plan, p_amount: parseFloat(amount) || 0, p_method: method, p_note: note || null });
    if (error) return setMsg(error.message); setMsg(data === 'activated' ? '✓ Activated now (already registered)' : '✓ Saved. Access opens when this number registers'); setPhone(''); onDone();
  }
  return (
    <div className="card space-y-2"><h2 className="font-bold">➕ Add a user by mobile number</h2>
      <input className="input" inputMode="tel" placeholder="10-digit mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <div className="grid grid-cols-3 gap-2">{(['sawmill', 'factory', 'both'] as const).map((x) => <button key={x} className={plan === x ? 'btn-sm' : 'btn-ghost'} onClick={() => { setPlan(x); setAmount(String(PRICES[x])); }}>{PLAN_LABEL[x]}</button>)}</div>
      <div className="grid grid-cols-2 gap-2"><input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
      <input className="input" placeholder="Note (e.g. cash received / phone call)" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn" onClick={go}>Give 1-year access</button>{msg && <p className="text-sm font-semibold">{msg}</p>}</div>);
}

export default function Admin() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]), [subs, setSubs] = useState<any[]>([]), [counts, setCounts] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(null), [q, setQ] = useState(''), [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setUsers(((await supabase.from('profiles').select('*').neq('role', 'admin').order('created_at', { ascending: false })).data ?? []) as Profile[]);
    setSubs((await supabase.from('subscriptions').select('*').order('created_at', { ascending: false }).limit(500)).data ?? []);
    const c: Record<string, number> = {};
    for (const tb of COUNT_TABLES) c[tb] = (await supabase.from(tb).select('*', { count: 'exact', head: true })).count ?? 0;
    setCounts(c);
  }, []);
  useEffect(() => { if (profile?.role === 'admin') void load(); }, [profile, load]);

  const now = new Date().toLocaleDateString('en-CA');
  const st = useMemo(() => {
    const active = users.filter((u) => u.plan !== 'none' && u.plan_until && u.plan_until >= now);
    return {
      waiting: users.filter((u) => !active.includes(u) && u.requested_plan),
      active, expiring: active.filter((u) => daysLeft(u, now) <= 30), expired: users.filter((u) => u.plan !== 'none' && u.plan_until && u.plan_until < now),
      revenue: subs.reduce((a, s) => a + Number(s.amount || 0), 0),
      month: subs.filter((s) => String(s.created_at).slice(0, 7) === now.slice(0, 7)).reduce((a, s) => a + Number(s.amount || 0), 0),
    };
  }, [users, subs, now]);
  const name = (id: string) => { const u = users.find((x) => x.id === id); return u ? (u.business_name || u.name) : '—'; };

  if (profile?.role !== 'admin') return <p className="card text-center">No access.</p>;

  async function revoke(u: Profile) {
    if (!confirm(`Remove access for ${u.business_name || u.name}?`)) return;
    await supabase.from('profiles').update({ plan: 'none', plan_until: null, approved: false }).eq('id', u.id); await load();
  }
  async function exportAll() {
    setBusy('…');
    for (const tb of EXPORT_TABLES) { const { data } = await supabase.from(tb).select('*').limit(50000); if (data?.length) downloadCsv(tb, data); }
    setBusy('');
  }
  const Row = ({ u }: { u: Profile }) => (
    <div className="card">
      <div className="flex items-center justify-between gap-2">
        <div><b>{u.business_name || u.name}</b><br /><span className="text-sm text-stone-500">{u.phone || ''} · {u.village || ''}<br />
          {PLAN_LABEL[u.plan]}{u.plan_until ? ` until ${u.plan_until}` : ''}{u.requested_plan ? ` · wants ${PLAN_LABEL[u.requested_plan as Plan]}` : ''}</span></div>
        <div className="flex flex-col gap-1"><button className="btn-sm" onClick={() => setOpen(open === u.id ? null : u.id)}>{u.plan === 'none' ? 'Activate' : 'Renew / change'}</button>
          {u.plan !== 'none' && <button className="btn-ghost text-xs" onClick={() => revoke(u)}>Remove</button>}</div>
      </div>
      {open === u.id && <Activate p={u} onDone={() => { setOpen(null); void load(); }} />}
    </div>);
  const list = users.filter((u) => `${u.name} ${u.business_name} ${u.phone}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4">
      <h1 className="h1">🛠️ Admin dashboard</h1>
      <div className="grid grid-cols-2 gap-2">
        <div className="card"><p className="text-xs text-stone-500">Total revenue</p><p className="text-2xl font-bold">{money(st.revenue)}</p></div>
        <div className="card"><p className="text-xs text-stone-500">This month</p><p className="text-2xl font-bold">{money(st.month)}</p></div>
        <div className="card"><p className="text-xs text-stone-500">Active subscribers</p><p className="text-2xl font-bold">{st.active.length}</p></div>
        <div className="card"><p className="text-xs text-stone-500">Ending in 30 days</p><p className="text-2xl font-bold text-amber-700">{st.expiring.length}</p></div>
        <div className="card"><p className="text-xs text-stone-500">Expired</p><p className="text-2xl font-bold text-red-600">{st.expired.length}</p></div>
        <div className="card"><p className="text-xs text-stone-500">Registered</p><p className="text-2xl font-bold">{users.length}</p></div>
      </div>

      <AddUser onDone={load} />

      <h2 className="text-lg font-bold">Waiting for payment ({st.waiting.length})</h2>
      {!st.waiting.length && <p className="text-stone-500">Nobody is waiting.</p>}
      {st.waiting.map((u) => <Row key={u.id} u={u} />)}

      <h2 className="text-lg font-bold">All users</h2>
      <input className="input" placeholder="Search name or mobile" value={q} onChange={(e) => setQ(e.target.value)} />
      {list.map((u) => <Row key={u.id} u={u} />)}

      <h2 className="text-lg font-bold">Payments received</h2>
      <div className="card">
        {!subs.length && <p className="text-stone-500">None yet.</p>}
        {subs.slice(0, 30).map((s) => (
          <div key={s.id} className="flex justify-between border-t py-1 text-sm"><span>{String(s.created_at).slice(0, 10)} · {name(s.profile_id)} · {PLAN_LABEL[s.plan as Plan]} · {s.method}</span><b>{money(s.amount)}</b></div>))}
      </div>

      <h2 className="text-lg font-bold">App activity</h2>
      <div className="grid grid-cols-2 gap-2">{COUNT_TABLES.map((tb) => <div key={tb} className="card"><p className="text-xs text-stone-500">{tb}</p><p className="text-2xl font-bold">{counts[tb] ?? '…'}</p></div>)}</div>
      <button className="btn" onClick={exportAll} disabled={!!busy}>⬇ Export all data (CSV) {busy}</button>
    </div>);
}
