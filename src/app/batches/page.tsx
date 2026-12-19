'use client';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { soldQty } from '@/lib/calc';
import { useNames, nm } from '@/lib/hooks';

export default function Batches() {
  const { profile } = useAuth();
  const { t } = useT();
  const me = profile!;
  const names = useNames();
  const data = useLiveQuery(async () => {
    const sales = await db.sales.toArray();
    const bought = new Set(sales.filter((s) => s.buyer_id === me.id && s.status === 'confirmed').map((s) => s.batch_id));
    const all = await db.batches.toArray();
    const batches = all.filter((b) => b.sawmill_id === me.id || bought.has(b.id) || me.role === 'admin')
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { batches, sales };
  }, [me.id], { batches: [], sales: [] } as any);

  return (
    <div className="space-y-3">
      <h1 className="h1">{t('batches')}</h1>
      {me.role === 'sawmill' && <Link href="/batches/new" className="btn">+ {t('newBatch')}</Link>}
      {!data.batches.length && <p className="text-stone-500">{t('noData')}</p>}
      {data.batches.map((b: any) => {
        const sold = soldQty(data.sales, b.id);
        return (
          <Link key={b.id} href={'/batch#' + b.id} className="card block">
            <div className="flex justify-between"><b>{b.code}</b><span className="text-sm text-stone-500">{b.created_on}</span></div>
            <p className="text-sm text-stone-600">{nm(names, b.sawmill_id)}</p>
            <p>{b.cleft_count} · {t('sold')}: {sold} · {t('remaining')}: {b.cleft_count - sold}</p>
            {sold > b.cleft_count && <span className="badge bg-red-100 text-red-700">⚠ {t('flagged')}</span>}
          </Link>
        );
      })}
    </div>
  );
}
