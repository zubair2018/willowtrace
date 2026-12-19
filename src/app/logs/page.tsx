'use client';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';

export default function Logs() {
  const { profile } = useAuth();
  const { t } = useT();
  const logs = useLiveQuery(
    async () => (await db.logs.where('sawmill_id').equals(profile!.id).toArray()).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [profile!.id], []);
  const used = useLiveQuery(async () => new Set((await db.batch_logs.toArray()).map((b) => b.log_id)), [], new Set<string>());

  return (
    <div className="space-y-3">
      <h1 className="h1">{t('logs')}</h1>
      <Link href="/logs/new" className="btn">+ {t('newLog')}</Link>
      {!logs.length && <p className="text-stone-500">{t('noData')}</p>}
      {logs.map((l) => (
        <div key={l.id} className="card">
          <div className="flex justify-between">
            <b>{l.source_village}</b><span className="text-sm text-stone-500">{l.logged_on}</span>
          </div>
          <p className="text-sm text-stone-600">{l.tree_owner || '—'} · {l.girth_cm}×{l.length_cm} cm</p>
          <p>{t('estClefts')}: <b>{l.est_clefts}</b> {used.has(l.id) && <span className="badge bg-emerald-100 text-emerald-800">📦</span>}</p>
        </div>
      ))}
    </div>
  );
}
