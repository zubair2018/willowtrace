'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useNames, nm } from '@/lib/hooks';
import { queueUpdate } from '@/lib/sync';
import { money } from '@/lib/util';

const COLORS: Record<string, string> = { pending: 'bg-amber-100 text-amber-800', confirmed: 'bg-emerald-100 text-emerald-800', rejected: 'bg-red-100 text-red-700' };

export default function Sales() {
  const { profile } = useAuth();
  const { t } = useT();
  const me = profile!;
  const names = useNames();
  const [paidEdit, setPaidEdit] = useState<Record<string, string>>({});
  const data = useLiveQuery(async () => {
    const sales = (await db.sales.toArray()).filter((s) => s.seller_id === me.id || s.buyer_id === me.id || me.role === 'admin')
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const batches = Object.fromEntries((await db.batches.toArray()).map((b) => [b.id, b]));
    return { sales, batches };
  }, [me.id], { sales: [], batches: {} } as any);

  return (
    <div className="space-y-3">
      <h1 className="h1">{me.role !== 'sawmill' ? t('incoming') : t('sales')}</h1>
      {me.role === 'sawmill' && <Link href="/sales/new" className="btn">+ {t('sell')}</Link>}
      {!data.sales.length && <p className="text-stone-500">{t('noData')}</p>}
      {data.sales.map((s: any) => {
        const iAmBuyer = s.buyer_id === me.id, iAmSeller = s.seller_id === me.id;
        return (
          <div key={s.id} className="card space-y-2">
            <div className="flex items-center justify-between">
              <b>{data.batches[s.batch_id]?.code ?? '…'}</b>
              <span className={`badge ${COLORS[s.status]}`}>{t(s.status)}</span>
            </div>
            <p className="text-sm text-stone-600">{iAmBuyer ? nm(names, s.seller_id) : nm(names, s.buyer_id)} · {s.sold_on}</p>
            <p>{s.quantity} × {money(s.price_per_cleft)} = <b>{money(s.total)}</b></p>
            <p className="text-sm">{t('paid')}: {money(s.paid_amount)} · {t('balance')}: <b>{money(s.total - s.paid_amount)}</b></p>
            {s.flagged && <p className="text-sm font-semibold text-red-700">⚠ {t('flagged')}</p>}
            {iAmBuyer && s.status === 'pending' && (
              <div className="grid grid-cols-2 gap-2">
                <button className="btn-sm" onClick={() => queueUpdate('sales', s.id, { status: 'confirmed', confirmed_at: new Date().toISOString() })}>✓ {t('confirm')}</button>
                <button className="btn-danger" onClick={() => queueUpdate('sales', s.id, { status: 'rejected' })}>✕ {t('reject')}</button>
              </div>
            )}
            {iAmSeller && s.status !== 'rejected' && (
              <div className="flex gap-2">
                <input className="input !py-2 !text-base" inputMode="decimal" placeholder={t('addPayment')}
                  value={paidEdit[s.id] ?? ''} onChange={(e) => setPaidEdit({ ...paidEdit, [s.id]: e.target.value })} />
                <button className="btn-sm" onClick={async () => {
                  const v = parseFloat(paidEdit[s.id]);
                  if (v >= 0) { await queueUpdate('sales', s.id, { paid_amount: Math.min(v, s.total) }); setPaidEdit({ ...paidEdit, [s.id]: '' }); }
                }}>{t('save')}</button>
              </div>
            )}
            <Link href={'/receipt#' + s.id} className="inline-block text-sm font-semibold text-emerald-800 underline">🧾 {t('receipt')}</Link>
          </div>
        );
      })}
    </div>
  );
}
