'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useHash, useNames, nm } from '@/lib/hooks';
import { queueSave } from '@/lib/sync';
import { soldQty } from '@/lib/calc';
import { batchQrText, money, nowIso, today, uuid } from '@/lib/util';
import QR from '@/components/QR';
import MoistureChart from '@/components/MoistureChart';

export default function BatchDetail() {
  const id = useHash();
  const { profile } = useAuth();
  const { t } = useT();
  const me = profile!;
  const names = useNames();
  const [moist, setMoist] = useState('');
  const [target, setTarget] = useState('14');
  const [date, setDate] = useState(today());

  const d = useLiveQuery(async () => {
    if (!id) return null;
    const batch = await db.batches.get(id);
    if (!batch) return null;
    const sales = await db.sales.where('batch_id').equals(id).toArray();
    const readings = (await db.seasoning_readings.where('batch_id').equals(id).toArray())
      .filter((r) => r.factory_id === me.id).sort((a, b) => a.read_on.localeCompare(b.read_on));
    const bats = (await db.bats.where('batch_id').equals(id).toArray()).filter((b) => b.maker_id === me.id);
    return { batch, sales, readings, bats };
  }, [id, me.id]);

  if (!id) return <p>{t('noData')}</p>;
  if (!d) return <p className="text-stone-500">{t('loading')}</p>;
  const { batch, sales, readings, bats } = d;
  const isOwner = batch.sawmill_id === me.id;
  const myPurchase = sales.filter((s) => s.buyer_id === me.id && s.status === 'confirmed').reduce((a, s) => a + s.quantity, 0);
  const sold = soldQty(sales, id);
  const last = readings[readings.length - 1];
  const tgt = last?.target_pct ?? parseFloat(target) ?? 14;
  const isReady = !!last && last.moisture_pct <= last.target_pct;

  async function addReading(e: React.FormEvent) {
    e.preventDefault();
    const v = parseFloat(moist);
    if (!(v >= 0)) return;
    const now = nowIso();
    await queueSave('seasoning_readings', {
      id: uuid(), batch_id: id, factory_id: me.id, moisture_pct: v, target_pct: parseFloat(target) || 14,
      read_on: date, created_at: now, updated_at: now,
    });
    setMoist('');
  }

  return (
    <div className="space-y-4">
      <div className="card text-center">
        <QR text={batchQrText(batch.code)} />
        <p className="mt-2 text-2xl font-extrabold tracking-wide">{batch.code}</p>
        <p className="text-stone-600">{nm(names, batch.sawmill_id)} · {batch.created_on}</p>
        <p className="mt-1">{t('cleftCount')}: <b>{batch.cleft_count}</b></p>
        <p className="text-sm text-stone-600">{t('gradeA')} {batch.grade_a} · {t('gradeB')} {batch.grade_b} · {t('gradeC')} {batch.grade_c}</p>
        <button className="btn-ghost no-print mt-3" onClick={() => window.print()}>🖨️ {t('printTag')}</button>
      </div>

      {isOwner && (
        <div className="no-print space-y-3">
          <p>{t('sold')}: <b>{sold}</b> · {t('remaining')}: <b>{batch.cleft_count - sold}</b>
            {sold > batch.cleft_count && <span className="badge ml-2 bg-red-100 text-red-700">⚠ {t('flagged')}</span>}</p>
          <Link className="btn" href={'/sales/new#' + id}>🤝 {t('sell')}</Link>
          {sales.map((s) => (
            <div key={s.id} className="card text-sm">
              <b>{nm(names, s.buyer_id)}</b> · {s.quantity} × {money(s.price_per_cleft)} = {money(s.total)}
              <br />{t(s.status)} {s.flagged && '⚠'}
            </div>
          ))}
        </div>
      )}

      {myPurchase > 0 && (
        <div className="no-print space-y-3">
          <h2 className="text-xl font-bold">💧 {t('seasoning')}</h2>
          <p>{t('bought')}: <b>{myPurchase}</b></p>
          {isReady && <p className="rounded-xl bg-emerald-100 p-3 text-lg font-bold text-emerald-800">✅ {t('ready')}</p>}
          <div className="card"><MoistureChart points={readings.map((r) => ({ date: r.read_on, v: r.moisture_pct }))} target={tgt} /></div>
          <form onSubmit={addReading} className="card space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">{t('moisture')}</label><input className="input" inputMode="decimal" required value={moist} onChange={(e) => setMoist(e.target.value)} /></div>
              <div><label className="label">{t('target')}</label><input className="input" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></div>
            </div>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            <button className="btn">{t('addReading')}</button>
          </form>
          <Link className="btn" href={'/bats/new#' + id}>🏏 {t('makeBats')}</Link>
          {bats.length > 0 && <p className="text-sm text-stone-600">{t('bats')}: {bats.length}{bats.length > myPurchase && ' ⚠'}</p>}
        </div>
      )}
    </div>
  );
}
