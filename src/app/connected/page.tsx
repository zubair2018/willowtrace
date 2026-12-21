'use client';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useFactory, stocks, type FBill } from '@/lib/factory';
import { stockBalance } from '@/lib/sell';
import { money } from '@/lib/util';

/** For owners of both plans: saw-mill and bat-factory records side by side, matched bill by bill. */
export default function Connected() {
  const { profile } = useAuth(); const me = profile!; const d = useFactory(me.id);
  const saw = useLiveQuery(async () => ({ stock: await stockBalance(me.id), bills: await db.sell_bills.where('sawmill_id').equals(me.id).toArray() }), [me.id], { stock: {}, bills: [] } as any);
  const fs = stocks(d);
  const own = d.sellBills.filter((b: any) => b.sawmill_id === me.id), other = d.sellBills.filter((b: any) => b.sawmill_id !== me.id);
  const qtyOf = (rows: any[], id: string) => rows.filter((i) => i.bill_id === id && i.unit === 'pcs').reduce((a, i) => a + i.qty, 0);
  const row = (b: any) => {
    const cp: FBill | undefined = d.bills.find((x: FBill) => x.source_bill_id === b.id);
    const sq = qtyOf(d.sellItems, b.id), fq = cp ? qtyOf(d.items, cp.id) : 0, ok = !!cp && sq === fq && Math.round(b.total) === Math.round(cp.total);
    return (<div key={b.id} className="card text-sm"><div className="flex justify-between"><b>{b.bill_no} · {b.seller_name || 'Saw-mill'}</b><span>{b.bill_date}</span></div>
      <p>Sold: {sq} pcs · {money(b.total)}</p><p>Received: {cp ? `${fq} pcs · ${money(cp.total)}` : '—'}</p>
      <p className={ok ? 'font-bold text-emerald-700' : 'font-bold text-amber-700'}>{!cp ? '⏳ Not accepted by factory yet' : ok ? '✓ Matches' : '⚠ Quantity or amount differs: check both bills'}</p></div>);
  };
  const sum = (o: any, k: string) => Object.values(o).reduce((a: number, v: any) => a + (v[k] ?? 0), 0) as number;
  const made = Object.values(fs.models).reduce((a, v) => a + v.made, 0), batsSold = Object.values(fs.models).reduce((a, v) => a + v.sold, 0);
  const flow: [string, number][] = [['Clefts cut (saw-mill)', sum(saw.stock, 'produced')], ['Clefts sold by saw-mill', sum(saw.stock, 'sold')], ['Clefts received (factory)', fs.clefts.reduce((a, c) => a + c.received, 0)], ['Clefts used in bats', fs.clefts.reduce((a, c) => a + c.used, 0)], ['Bats made', made], ['Bats sold', batsSold]];
  return (
    <div className="space-y-4">
      <h1 className="h1">🔗 Connected records</h1>
      <div className="grid grid-cols-2 gap-2">{flow.map(([l, v]) => <div key={l} className="card"><p className="text-xs text-stone-500">{l}</p><p className="text-2xl font-bold">{v}</p></div>)}</div>
      <h2 className="font-bold">Saw-mill → my factory (own bills)</h2>{!own.length && <p className="text-stone-500">When you sell in the saw-mill, tap “Link registered bat factory” with your own number. Those bills appear here.</p>}{own.map(row)}
      {other.length > 0 && <><h2 className="font-bold">From other saw-mills</h2>{other.map(row)}</>}
    </div>);
}
