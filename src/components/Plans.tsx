'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { PRICES, PLAN_LABEL, type Plan } from '@/lib/access';
import { money } from '@/lib/util';

const CHOICES: Exclude<Plan, 'none'>[] = ['sawmill', 'factory', 'both'];
const ADMIN_PHONE = process.env.NEXT_PUBLIC_ADMIN_PHONE || '';

/** Step 2 of the flow: choose a plan. Saves the choice on the profile (created on first login). */
export function PlanPick({ existing }: { existing?: boolean }) {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function choose(plan: string) {
    if (!session) return; setBusy(true); setErr('');
    const r = existing && profile
      ? await supabase.from('profiles').update({ requested_plan: plan }).eq('id', profile.id)
      : await supabase.from('profiles').insert({ id: session.user.id, role: 'sawmill', name: session.user.phone || 'User', phone: session.user.phone || null, requested_plan: plan, approved: false });
    setBusy(false); r.error ? setErr(r.error.message) : await refreshProfile();
  }
  return (
    <div className="space-y-3">
      <h1 className="h1">Choose your plan</h1>
      <p className="text-stone-600">Per year. Pay the admin, then your access opens.</p>
      {CHOICES.map((c) => (
        <button key={c} disabled={busy} onClick={() => choose(c)} className="card flex w-full items-center justify-between text-left active:bg-emerald-50">
          <span className="text-lg font-bold">{PLAN_LABEL[c]}</span><span className="text-2xl font-extrabold text-emerald-800">{money(PRICES[c])}</span>
        </button>))}
      {err && <p className="text-sm text-red-600">{err}</p>}
      {!existing && <button className="btn-ghost" onClick={signOut}>Logout</button>}
    </div>);
}

/** Step 3: waiting for the admin to confirm the payment. */
export function AwaitPayment() {
  const { profile, refreshProfile, signOut } = useAuth();
  const [change, setChange] = useState(false);
  const plan = (profile?.requested_plan as Plan) || 'none';
  if (!profile?.requested_plan || change) return <PlanPick existing />;
  return (
    <div className="card space-y-3 text-center">
      <p className="text-4xl">💳</p>
      <h1 className="h1">{PLAN_LABEL[plan]} · {money(PRICES[plan as Exclude<Plan, 'none'>])}</h1>
      <p className="text-stone-700">Pay the admin{ADMIN_PHONE ? ` (${ADMIN_PHONE})` : ''}. When the admin confirms your payment, tap “Check again”.</p>
      {profile.plan_until && profile.plan !== 'none' && <p className="text-sm text-red-600">Your last plan ended on {profile.plan_until}.</p>}
      <button className="btn" onClick={refreshProfile}>Check again</button>
      <button className="btn-ghost" onClick={() => setChange(true)}>Change plan</button>
      <button className="btn-ghost" onClick={signOut}>Logout</button>
    </div>);
}

/** Step 4: after payment, write the name of the mill / factory. */
export function NameStep() {
  const { profile, refreshProfile } = useAuth();
  const p = profile!, needSaw = p.plan === 'sawmill' || p.plan === 'both', needFac = p.plan === 'factory' || p.plan === 'both';
  const [mill, setMill] = useState(p.business_name || ''), [fac, setFac] = useState(p.factory_name || ''), [name, setName] = useState(p.name === p.phone ? '' : p.name);
  const [village, setVillage] = useState(p.village || ''), [err, setErr] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('profiles').update({ name: name.trim() || p.name, village: village.trim() || null,
      business_name: needSaw ? mill.trim() : (fac.trim() || null), factory_name: needFac ? fac.trim() : null }).eq('id', p.id);
    error ? setErr(error.message) : await refreshProfile();
  }
  return (
    <form onSubmit={save} className="card space-y-3">
      <h1 className="h1">✅ Payment received</h1>
      <div><label className="label">Your name</label><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>
      {needSaw && <div><label className="label">Name of your saw-mill</label><input className="input" required value={mill} onChange={(e) => setMill(e.target.value)} /></div>}
      {needFac && <div><label className="label">Name of your bat factory</label><input className="input" required value={fac} onChange={(e) => setFac(e.target.value)} /></div>}
      <div><label className="label">Village</label><input className="input" required value={village} onChange={(e) => setVillage(e.target.value)} /></div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button className="btn">Open my app</button>
    </form>);
}
