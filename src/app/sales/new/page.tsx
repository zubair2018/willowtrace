'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useHash } from '@/lib/hooks';
import { queueSave } from '@/lib/sync';
import { soldQty } from '@/lib/calc';
import { money, nowIso, today, uuid } from '@/lib/util';

export default function NewSale() {
  const { profile } = useAuth();
  const { t } = useT();
  const router = useRouter();
  const me = profile!;
  const hash = useHash();
  const [batchId, setBatchId] = useState('');
  const [buyerId, setBuyerId] = useState('');
  const [qty, setQty] = useState('');
  const [price, setPrice] = useState('');
  const [paid, setPaid] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(today());

  useEffect(() => { if (hash) setBatchId(hash); }, [hash]);

  const data = useLiveQuery(async () => ({
    batches: (await db.batches.where('sawmill_id').equals(me.id).toArray()).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    sales: await db.sales.toArray(),
    buyers: (await db.profiles.where('role').equals('factory').toArray()).filter((p) => p.approved),
  }), [me.id], { batches: [], sales: [], buyers: [] } as any);

  const batch = data.batches.find((b: any) => b.id === batchId);
  const remaining = batch ? batch.cleft_count - soldQty(data.sales, batch.id) : 0;
  const q = parseInt(qty) || 0, p = parseFloat(price) || 0;
  const total = q * p;
  const over = batch && q > remaining;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!batch || !buyerId || q <= 0) return;
    const now = nowIso();
    await queueSave('sales', {
      id: uuid(), batch_id: batch.id, seller_id: me.id, buyer_id: buyerId, quantity: q, price_per_cleft: p,
      total, paid_amount: Math.min(parseFloat(paid) || 0, total), status: 'pending', flagged: !!over,
      notes: notes.trim() || null, sold_on: date, confirmed_at: null, created_at: now, updated_at: now,
    });
    router.push('/sales');
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h1 className="h1">🤝 {t('sell')}</h1>
      <div>
        <label className="label">{t('pickBatch')}</label>
        <select className="input" required value={batchId} onChange={(e) => setBatchId(e.target.value)}>
          <option value="">—</option>
          {data.batches.map((b: any) => <option key={b.id} value={b.id}>{b.code} ({b.cleft_count})</option>)}
        </select>
        {batch && <p className="mt-1 text-sm text-stone-600">{t('remaining')}: <b>{remaining}</b></p>}
      </div>
      <div>
        <label className="label">{t('pickBuyer')}</label>
        <select className="input" required value={buyerId} onChange={(e) => setBuyerId(e.target.value)}>
          <option value="">—</option>
          {data.buyers.map((b: any) => <option key={b.id} value={b.id}>{b.business_name || b.name} · {b.village}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">{t('quantity')}</label><input className="input" inputMode="numeric" required value={qty} onChange={(e) => setQty(e.target.value)} /></div>
        <div><label className="label">{t('pricePerCleft')}</label><input className="input" inputMode="decimal" required value={price} onChange={(e) => setPrice(e.target.value)} /></div>
      </div>
      {over && <p className="rounded-xl bg-red-100 p-3 text-red-700">⚠ {t('flagged')}</p>}
      <div className="card bg-emerald-50 text-xl font-bold">{t('total')}: {money(total)}</div>
      <div><label className="label">{t('paid')}</label><input className="input" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} /></div>
      <div><label className="label">{t('notes')}</label><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
      <button className="btn">{t('save')}</button>
    </form>
  );
}
