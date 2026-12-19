'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useHash } from '@/lib/hooks';
import { queueSave } from '@/lib/sync';
import { genBatCode, nowIso, today, uuid } from '@/lib/util';

export default function NewBats() {
  const { profile } = useAuth();
  const { t } = useT();
  const router = useRouter();
  const me = profile!;
  const hash = useHash();
  const [batchId, setBatchId] = useState('');
  const [model, setModel] = useState('');
  const [weight, setWeight] = useState('');
  const [count, setCount] = useState('1');
  const [date, setDate] = useState(today());

  useEffect(() => { if (hash) setBatchId(hash); }, [hash]);

  const options = useLiveQuery(async () => {
    const ids = Array.from(new Set((await db.sales.where('buyer_id').equals(me.id).toArray())
      .filter((s) => s.status === 'confirmed').map((s) => s.batch_id)));
    return (await db.batches.bulkGet(ids)).filter(Boolean) as any[];
  }, [me.id], [] as any[]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const n = Math.min(Math.max(parseInt(count) || 1, 1), 200);
    if (!batchId) return;
    for (let i = 0; i < n; i++) {
      const now = nowIso();
      await queueSave('bats', {
        id: uuid(), code: genBatCode(), batch_id: batchId, maker_id: me.id, model: model.trim() || null,
        weight_g: parseFloat(weight) || null, made_on: date, created_at: now, updated_at: now,
      });
    }
    router.push('/bats#' + batchId);
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h1 className="h1">🏏 {t('makeBats')}</h1>
      <div>
        <label className="label">{t('pickBatch')}</label>
        <select className="input" required value={batchId} onChange={(e) => setBatchId(e.target.value)}>
          <option value="">—</option>
          {options.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
        </select>
        {!options.length && <p className="mt-1 text-sm text-stone-500">{t('noData')}</p>}
      </div>
      <div><label className="label">{t('model')}</label><input className="input" value={model} onChange={(e) => setModel(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">{t('weight')}</label><input className="input" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} /></div>
        <div><label className="label">{t('howMany')}</label><input className="input" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} /></div>
      </div>
      <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
      <button className="btn">{t('save')}</button>
    </form>
  );
}
