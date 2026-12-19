'use client';
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useNames, nm } from '@/lib/hooks';
import { downloadCsv } from '@/lib/csv';
import { money } from '@/lib/util';

export default function Ledger() {
  const { profile } = useAuth();
  const { t } = useT();
  const me = profile!;
  const names = useNames();
  const [month, setMonth] = useState('all');
  const data = useLiveQuery(async () => ({
    sales: (await db.sales.toArray()).filter((s) => (s.seller_id === me.id || s.buyer_id === me.id) && s.status !== 'rejected'),
    batches: (await db.batches.where('sawmill_id').equals(me.id).toArray()),
  }), [me.id], { sales: [], batches: [] } as any);

  const months = useMemo(() => Array.from(new Set(data.sales.map((s: any) => s.sold_on.slice(0, 7)))).sort().reverse() as string[], [data.sales]);
  const isSeller = me.role === 'sawmill';
  const rows = data.sales.filter((s: any) => (isSeller ? s.seller_id === me.id : s.buyer_id === me.id) && (month === 'all' || s.sold_on.startsWith(month)));
  const confirmed = rows.filter((s: any) => s.status === 'confirmed');
  const sum = (a: any[], k: string) => a.reduce((x, s) => x + (s[k] || 0), 0);
  const totalMoney = sum(rows, 'total'), paid = sum(rows, 'paid_amount');
  const produced = data.batches.reduce((a: number, b: any) => a + b.cleft_count, 0);

  const per: Record<string, { qty: number; total: number; paid: number }> = {};
  rows.forEach((s: any) => {
    const k = isSeller ? s.buyer_id : s.seller_id;
    per[k] = per[k] || { qty: 0, total: 0, paid: 0 };
    per[k].qty += s.quantity; per[k].total += s.total; per[k].paid += s.paid_amount;
  });

  return (
    <div className="space-y-4">
      <h1 className="h1">📒 {t('ledger')}</h1>
      <select className="input" value={month} onChange={(e) => setMonth(e.target.value)}>
        <option value="all">{t('allMonths')}</option>
        {months.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-3">
        {isSeller && <div className="card"><p className="text-sm text-stone-500">{t('stockIn')}</p><p className="text-2xl font-bold">{produced}</p></div>}
        <div className="card"><p className="text-sm text-stone-500">{isSeller ? t('sold') : t('bought')}</p><p className="text-2xl font-bold">{sum(confirmed, 'quantity')}</p></div>
        <div className="card"><p className="text-sm text-stone-500">{t('moneyReceived')}</p><p className="text-2xl font-bold text-emerald-700">{money(paid)}</p></div>
        <div className="card"><p className="text-sm text-stone-500">{t('moneyPending')}</p><p className="text-2xl font-bold text-red-600">{money(totalMoney - paid)}</p></div>
      </div>
      <div className="card">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-stone-500"><th>{isSeller ? t('buyer') : t('seller')}</th><th>{t('quantity')}</th><th>{t('total')}</th><th>{t('balance')}</th></tr></thead>
          <tbody>
            {Object.entries(per).map(([k, v]) => (
              <tr key={k} className="border-t"><td className="py-2">{nm(names, k)}</td><td>{v.qty}</td><td>{money(v.total)}</td><td className="font-semibold">{money(v.total - v.paid)}</td></tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="text-stone-500">{t('noData')}</p>}
      </div>
      <button className="btn-ghost" onClick={() => downloadCsv('ledger-' + month, rows.map((s: any) => ({
        date: s.sold_on, counterparty: nm(names, isSeller ? s.buyer_id : s.seller_id), quantity: s.quantity,
        price_per_cleft: s.price_per_cleft, total: s.total, paid: s.paid_amount, balance: s.total - s.paid_amount, status: s.status,
      })))}>⬇ {t('exportCsv')}</button>
    </div>
  );
}
