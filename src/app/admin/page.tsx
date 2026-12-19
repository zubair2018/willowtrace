'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { downloadCsv } from '@/lib/csv';

const TABLES = ['profiles', 'logs', 'batches', 'batch_logs', 'sales', 'seasoning_readings', 'bats', 'audit_events'];

export default function Admin() {
  const { profile } = useAuth();
  const { t } = useT();
  const [pending, setPending] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const p = await supabase.from('profiles').select('*').eq('approved', false).order('created_at');
    setPending(p.data ?? []);
    const c: Record<string, number> = {};
    for (const tb of TABLES) {
      const r = await supabase.from(tb).select('*', { count: 'exact', head: true });
      c[tb] = r.count ?? 0;
    }
    setCounts(c);
  }, []);

  useEffect(() => { if (profile?.role === 'admin') void load(); }, [profile, load]);

  if (profile?.role !== 'admin') return <p className="card text-center">{t('noAccess')}</p>;

  async function approve(id: string) {
    await supabase.from('profiles').update({ approved: true }).eq('id', id);
    await load();
  }
  async function exportAll() {
    setBusy('…');
    for (const tb of TABLES) {
      const { data } = await supabase.from(tb).select('*').limit(50000);
      if (data?.length) downloadCsv(tb, data);
    }
    setBusy('');
  }

  return (
    <div className="space-y-4">
      <h1 className="h1">🛠️ {t('admin')}</h1>
      <h2 className="text-lg font-bold">{t('pendingApproval')} ({pending.length})</h2>
      {pending.map((p) => (
        <div key={p.id} className="card flex items-center justify-between gap-2">
          <div><b>{p.business_name || p.name}</b><br /><span className="text-sm text-stone-500">{p.role} · {p.village} · {p.phone || ''}</span></div>
          <button className="btn-sm" onClick={() => approve(p.id)}>{t('approve')}</button>
        </div>
      ))}
      <h2 className="text-lg font-bold">{t('counts')}</h2>
      <div className="grid grid-cols-2 gap-2">
        {TABLES.map((tb) => <div key={tb} className="card"><p className="text-xs text-stone-500">{tb}</p><p className="text-2xl font-bold">{counts[tb] ?? '…'}</p></div>)}
      </div>
      <button className="btn" onClick={exportAll} disabled={!!busy}>⬇ {t('exportCsv')} {busy}</button>
    </div>
  );
}
