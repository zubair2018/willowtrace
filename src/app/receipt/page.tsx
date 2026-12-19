'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { dict } from '@/lib/i18n';
import { useHash, useNames, nm } from '@/lib/hooks';
import { money } from '@/lib/util';

const rows = ['seller', 'buyer', 'batchCode', 'quantity', 'pricePerCleft', 'total', 'paid', 'balance', 'status'] as const;

export default function Receipt() {
  const id = useHash();
  const names = useNames();
  const d = useLiveQuery(async () => {
    if (!id) return null;
    const sale = await db.sales.get(id);
    if (!sale) return null;
    return { sale, batch: await db.batches.get(sale.batch_id) };
  }, [id]);
  if (!d) return <p className="text-stone-500">…</p>;
  const { sale, batch } = d;
  const val: Record<string, string> = {
    seller: nm(names, sale.seller_id), buyer: nm(names, sale.buyer_id), batchCode: batch?.code ?? '—',
    quantity: String(sale.quantity), pricePerCleft: money(sale.price_per_cleft), total: money(sale.total),
    paid: money(sale.paid_amount), balance: money(sale.total - sale.paid_amount),
    status: `${dict.en[sale.status]} / ${dict.ur[sale.status]}`,
  };
  return (
    <div className="card space-y-3">
      <div className="text-center">
        <h1 className="text-2xl font-extrabold">🪵 WillowTrace — {dict.en.receipt} / {dict.ur.receipt}</h1>
        <p className="text-stone-500">{sale.sold_on} · {sale.id.slice(0, 8).toUpperCase()}</p>
      </div>
      <table className="w-full text-lg">
        <tbody>
          {rows.map((r) => (
            <tr key={r} className="border-b border-stone-200">
              <td className="py-2 text-stone-600">{(dict.en as any)[r]}</td>
              <td className="py-2 text-center font-bold">{val[r]}</td>
              <td className="py-2 text-right text-stone-600" dir="rtl">{(dict.ur as any)[r]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sale.notes && <p className="text-sm">{sale.notes}</p>}
      <p className="text-center text-stone-500">{dict.en.thanks} / {dict.ur.thanks}</p>
      <button className="btn no-print" onClick={() => window.print()}>🖨️ {dict.en.print} / {dict.ur.print}</button>
    </div>
  );
}
