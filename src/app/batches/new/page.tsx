'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { queueSave } from '@/lib/sync';
import { loadYield, splitGrades } from '@/lib/calc';
import { genBatchCode, nowIso, today, uuid } from '@/lib/util';

export default function NewBatch() {
  const { profile } = useAuth();
  const { t } = useT();
  const router = useRouter();
  const me = profile!;
  const y = useMemo(() => loadYield(), []);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [count, setCount] = useState<string>('');

  const free = useLiveQuery(async () => {
    const used = new Set((await db.batch_logs.toArray()).map((b) => b.log_id));
    return (await db.logs.where('sawmill_id').equals(me.id).toArray())
      .filter((l) => !used.has(l.id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [me.id], []);

  const est = free.filter((l) => sel.has(l.id)).reduce((a, l) => a + l.est_clefts, 0);
  const total = count === '' ? est : parseInt(count) || 0;
  const g = splitGrades(total, y);

  function toggle(id: string) {
    const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); setCount('');
  }

  async function save() {
    if (!sel.size || total <= 0) return;
    const now = nowIso();
    const id = uuid();
    await queueSave('batches', {
      id, code: genBatchCode(), sawmill_id: me.id, cleft_count: total,
      grade_a: g.a, grade_b: g.b, grade_c: g.c, created_on: today(), created_at: now, updated_at: now,
    });
    for (const logId of sel) {
      await queueSave('batch_logs', { id: uuid(), batch_id: id, log_id: logId, sawmill_id: me.id, created_at: now, updated_at: now });
    }
    router.push('/batch#' + id);
  }

  return (
    <div className="space-y-4">
      <h1 className="h1">📦 {t('newBatch')}</h1>
      <p className="text-stone-600">{t('selectLogs')}</p>
      {!free.length && <p className="text-stone-500">{t('noData')}</p>}
      {free.map((l) => (
        <label key={l.id} className={`card flex items-center gap-3 ${sel.has(l.id) ? 'border-emerald-600 bg-emerald-50' : ''}`}>
          <input type="checkbox" className="h-6 w-6" checked={sel.has(l.id)} onChange={() => toggle(l.id)} />
          <span className="flex-1"><b>{l.source_village}</b><br /><span className="text-sm text-stone-500">{l.logged_on} · {l.girth_cm}×{l.length_cm}</span></span>
          <b>{l.est_clefts}</b>
        </label>
      ))}
      {sel.size > 0 && (
        <div className="card space-y-3">
          <div>
            <label className="label">{t('cleftCount')} (≈ {est})</label>
            <input className="input" inputMode="numeric" placeholder={String(est)} value={count} onChange={(e) => setCount(e.target.value)} />
          </div>
          <p>{t('gradeA')}: <b>{g.a}</b> · {t('gradeB')}: <b>{g.b}</b> · {t('gradeC')}: <b>{g.c}</b></p>
          <button className="btn" onClick={save}>{t('save')}</button>
        </div>
      )}
    </div>
  );
}
