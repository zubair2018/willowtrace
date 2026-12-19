'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';

export default function Onboarding() {
  const { session, refreshProfile } = useAuth();
  const { t } = useT();
  const [role, setRole] = useState<'sawmill' | 'factory'>('sawmill');
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const [village, setVillage] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setBusy(true); setErr('');
    const { error } = await supabase.from('profiles').insert({
      id: session.user.id, role, name: name.trim(), business_name: business.trim() || null,
      village: village.trim() || null, phone: session.user.phone || null, approved: false,
    });
    setBusy(false);
    if (error) setErr(error.message); else await refreshProfile();
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <h1 className="h1">{t('app')}</h1>
      <div>
        <label className="label">{t('role')}</label>
        <div className="grid grid-cols-2 gap-2">
          {(['sawmill', 'factory'] as const).map((r) => (
            <button type="button" key={r} onClick={() => setRole(r)}
              className={role === r ? 'btn' : 'btn-ghost'}>{t(r)}</button>
          ))}
        </div>
      </div>
      <div><label className="label">{t('name')}</label><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div><label className="label">{t('business')}</label><input className="input" required value={business} onChange={(e) => setBusiness(e.target.value)} /></div>
      <div><label className="label">{t('village')}</label><input className="input" required value={village} onChange={(e) => setVillage(e.target.value)} /></div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button className="btn" disabled={busy}>{t('save')}</button>
    </form>
  );
}
