'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, clearLocalData } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { loadYield, saveYield } from '@/lib/calc';
import { retryFailed } from '@/lib/sync';

export default function Settings() {
  const { profile, signOut } = useAuth();
  const { t, lang, setLang } = useT();
  const router = useRouter();
  const [y, setY] = useState(() => loadYield());
  const [saved, setSaved] = useState(false);
  const failed = useLiveQuery(() => db.outbox.filter((o) => !!o.failed).toArray(), [], []);
  const num = (k: keyof typeof y) => (e: React.ChangeEvent<HTMLInputElement>) => setY({ ...y, [k]: parseFloat(e.target.value) || 0 });

  return (
    <div className="space-y-4">
      <h1 className="h1">⚙️ {t('settings')}</h1>
      <div className="card"><b>{profile?.business_name || profile?.name}</b><br /><span className="text-stone-500">{profile?.role} · {profile?.village}</span></div>

      <div className="card space-y-3">
        <h2 className="font-bold">{t('language')}</h2>
        <div className="grid grid-cols-2 gap-2">
          <button className={lang === 'en' ? 'btn' : 'btn-ghost'} onClick={() => setLang('en')}>English</button>
          <button className={lang === 'ur' ? 'btn' : 'btn-ghost'} onClick={() => setLang('ur')}>اردو</button>
        </div>
      </div>

      {profile?.role === 'sawmill' && (
        <div className="card space-y-3">
          <h2 className="font-bold">{t('yieldSettings')}</h2>
          <div><label className="label">{t('yieldFactor')}</label><input className="input" inputMode="decimal" value={y.yieldFactor} onChange={num('yieldFactor')} /></div>
          <label className="label">{t('cleftSize')}</label>
          <div className="grid grid-cols-3 gap-2">
            <input className="input" inputMode="decimal" value={y.cleftL} onChange={num('cleftL')} />
            <input className="input" inputMode="decimal" value={y.cleftW} onChange={num('cleftW')} />
            <input className="input" inputMode="decimal" value={y.cleftT} onChange={num('cleftT')} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">{t('gradeA')} %</label><input className="input" inputMode="decimal" value={y.gradeA} onChange={num('gradeA')} /></div>
            <div><label className="label">{t('gradeB')} %</label><input className="input" inputMode="decimal" value={y.gradeB} onChange={num('gradeB')} /></div>
          </div>
          <button className="btn" onClick={() => { saveYield(y); setSaved(true); }}>{saved ? '✓ ' : ''}{t('save')}</button>
        </div>
      )}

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
