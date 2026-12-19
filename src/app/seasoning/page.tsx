'use client';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';

export default function Seasoning() {
  const { profile } = useAuth();
  const { t } = useT();
  const me = profile!;
  const rows = useLiveQuery(async () => {
    const bought = (await db.sales.where('buyer_id').equals(me.id).toArray()).filter((s) => s.status === 'confirmed');
    const ids = Array.from(new Set(bought.map((s) => s.batch_id)));
    const out: any[] = [];
    for (const id of ids) {
      const batch = await db.batches.get(id);
      if (!batch) continue;
      const rs = (await db.seasoning_readings.where('batch_id').equals(id).toArray())
        .filter((r) => r.factory_id === me.id).sort((a, b) => a.read_on.localeCompare(b.read_on));
      out.push({ batch, last: rs[rs.length - 1], n: rs.length });
    }
    return out;
  }, [me.id], [] as any[]);

  return (
    <div className="space-y-3">
      <h1 className="h1">💧 {t('seasoning')}</h1>
      {!rows.length && <p className="text-stone-500">{t('noData')}</p>}
      {rows.map(({ batch, last, n }) => {
        const ready = last && last.moisture_pct <= last.target_pct;
        return (
          <Link key={batch.id} href={'/batch#' + batch.id} className={`card block ${ready ? 'border-emerald-600 bg-emerald-50' : ''}`}>
            <div className="flex justify-between"><b>{batch.code}</b>{ready && <span className="badge bg-emerald-600 text-white">✅ {t('ready')}</span>}</div>
            <p className="text-sm text-stone-600">{last ? `${t('lastMoisture')}: ${last.moisture_pct}% → ${last.target_pct}% (${n} ${t('readings')})` : t('noData')}</p>
          </Link>
        );
      })}
    </div>
  );
}
