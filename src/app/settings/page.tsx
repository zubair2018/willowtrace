'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, clearLocalData } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PLAN_LABEL, hasFactory, hasSawmill } from '@/lib/access';
import { retryFailed } from '@/lib/sync';

export default function Settings() {
  const { profile, signOut, refreshProfile } = useAuth();
  const { t, lang, setLang } = useT();
  const router = useRouter();
  const [g, setG] = useState({ name: profile?.name ?? '', mill: profile?.business_name ?? '', fac: profile?.factory_name ?? '', village: profile?.village ?? '', address: profile?.address ?? '', gstin: profile?.gstin ?? '' });
  const [saved, setSaved] = useState(false);
  const failed = useLiveQuery(() => db.outbox.filter((o) => !!o.failed).toArray(), [], []);

  return (
    <div className="space-y-4">
      <h1 className="h1">⚙️ {t('settings')}</h1>
      <div className="card"><b>{profile?.business_name || profile?.name}</b><br /><span className="text-stone-500">{PLAN_LABEL[profile?.plan ?? 'none']} · {profile?.village}</span></div>

      <div className="card space-y-3">
        <h2 className="font-bold">{t('language')}</h2>
        <div className="grid grid-cols-2 gap-2">
          <button className={lang === 'en' ? 'btn' : 'btn-ghost'} onClick={() => setLang('en')}>English</button>
          <button className={lang === 'ur' ? 'btn' : 'btn-ghost'} onClick={() => setLang('ur')}>اردو</button>
        </div>
      </div>

      <div className="card space-y-3">
        <h2 className="font-bold">General</h2>
        <div><label className="label">Your name</label><input className="input" value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} /></div>
        {hasSawmill(profile) && <div><label className="label">Saw-mill name</label><input className="input" value={g.mill} onChange={(e) => setG({ ...g, mill: e.target.value })} /></div>}
        {hasFactory(profile) && <div><label className="label">Bat factory name</label><input className="input" value={g.fac} onChange={(e) => setG({ ...g, fac: e.target.value })} /></div>}
        <div><label className="label">Village</label><input className="input" value={g.village} onChange={(e) => setG({ ...g, village: e.target.value })} /></div>
        <div><label className="label">Address (printed on bills)</label><input className="input" value={g.address} onChange={(e) => setG({ ...g, address: e.target.value })} /></div>
        <div><label className="label">GSTIN (optional)</label><input className="input" value={g.gstin} onChange={(e) => setG({ ...g, gstin: e.target.value })} /></div>
        <p className="text-sm text-stone-600">Mobile: {profile?.phone || '—'}</p>
        <button className="btn" onClick={async () => {
          const { error } = await supabase.from('profiles').update({ name: g.name.trim() || profile!.name, business_name: g.mill.trim() || profile!.business_name, factory_name: g.fac.trim() || profile!.factory_name || null, village: g.village.trim() || null, address: g.address.trim() || null, gstin: g.gstin.trim() || null }).eq('id', profile!.id);
          if (!error) { await refreshProfile(); setSaved(true); } else alert(error.message);
        }}>{saved ? '✓ ' : ''}{t('save')}</button>
      </div>

      <div className="card space-y-1">
        <h2 className="font-bold">Subscription</h2>
        <p>{PLAN_LABEL[profile?.plan ?? 'none']}{profile?.plan_until ? ` · until ${profile.plan_until}` : ''}</p>
        <Link href="/subscribe" className="text-sm underline">Renew or change plan</Link>
      </div>

      {failed.length > 0 && (
        <div className="card space-y-2">
          <h2 className="font-bold text-red-700">{t('failedItems')} ({failed.length})</h2>
          {failed.map((f) => <p key={f.seq} className="text-xs text-stone-600">{f.table}: {f.error}</p>)}
          <button className="btn-sm" onClick={() => retryFailed()}>{t('retry')}</button>
        </div>
      )}

      <button className="btn-ghost" onClick={async () => {
        const unsent = await db.outbox.count();
        if (unsent > 0 && !window.confirm(`${unsent} unsynced change(s) will be LOST. Sign out anyway?`)) return;
        await signOut(); await clearLocalData(); router.replace('/login');
      }}>{t('signOut')}</button>
    </div>
  );
}