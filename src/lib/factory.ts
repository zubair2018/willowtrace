import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { TRACKED } from './sell';

export interface FBill { id: string; factory_id: string; kind: 'purchase' | 'sale'; bill_no: string; party_name: string; party_phone: string | null; bill_date: string;
  subtotal: number; transport: number; total: number; notes: string | null; source_bill_id: string | null; created_at: string; updated_at: string }
export interface FItem { id: string; bill_id: string; factory_id: string; seq: number; item: string; label: string; unit: string; qty: number; rate: number; amount: number; created_at: string; updated_at: string }
export interface FPay { id: string; bill_id: string; factory_id: string; paid_on: string; amount: number; mode: string; note: string | null; created_at: string; updated_at: string }
export interface FProd { id: string; factory_id: string; prod_date: string; model: string; item: string; source?: 'own' | 'bought'; clefts_used: number; bats_made: number; notes: string | null; created_at: string; updated_at: string }

/** All factory data for one user, live from the local (offline) database. */
export function useFactory(me: string) {
  return useLiveQuery(async () => ({
    bills: await db.f_bills.where('factory_id').equals(me).toArray(),
    items: await db.f_bill_items.where('factory_id').equals(me).toArray(),
    pays: await db.f_payments.where('factory_id').equals(me).toArray(),
    prod: await db.f_production.where('factory_id').equals(me).toArray(),
    sellBills: await db.sell_bills.where('buyer_id').equals(me).toArray(), // bills sent to me by a saw-mill
    sellItems: await db.sell_bill_items.toArray(),
    sellPays: await db.sell_payments.toArray(),
  }), [me], { bills: [], items: [], pays: [], prod: [], sellBills: [], sellItems: [], sellPays: [] } as any);
}
export type FData = ReturnType<typeof useFactory>;

/** Paid so far. A purchase linked to a saw-mill bill also counts the payments that saw-mill recorded. */
export const paidOf = (d: any, b: FBill) =>
  d.pays.filter((p: FPay) => p.bill_id === b.id).reduce((a: number, p: FPay) => a + p.amount, 0) +
  (b.source_bill_id ? d.sellPays.filter((p: any) => p.bill_id === b.source_bill_id).reduce((a: number, p: any) => a + p.amount, 0) : 0);

/** Cleft stock = received (purchase bills) − used in production. Bats = made − sold. */
export function stocks(d: any) {
  const purchase = new Set(d.bills.filter((b: FBill) => b.kind === 'purchase').map((b: FBill) => b.id));
  const sale = new Set(d.bills.filter((b: FBill) => b.kind === 'sale').map((b: FBill) => b.id));
  const clefts = TRACKED.map((t) => {
    const received = d.items.filter((i: FItem) => purchase.has(i.bill_id) && i.item === t.code).reduce((a: number, i: FItem) => a + i.qty, 0);
    const sum = (own: boolean) => d.prod.filter((p: FProd) => p.item === t.code && (p.source === 'own') === own).reduce((a: number, p: FProd) => a + p.clefts_used, 0);
    const usedOwn = sum(true), usedBought = sum(false);
    // stock = BOUGHT clefts only. Own saw-mill production is kept separate (see Stock page).
    return { code: t.code, label: t.label, received, used: usedOwn + usedBought, usedOwn, usedBought, stock: received - usedBought };
  });
  const models: Record<string, { made: number; sold: number }> = {};
  d.prod.forEach((p: FProd) => { (models[p.model] ||= { made: 0, sold: 0 }).made += p.bats_made; });
  d.items.filter((i: FItem) => sale.has(i.bill_id)).forEach((i: FItem) => { (models[i.label] ||= { made: 0, sold: 0 }).sold += i.qty; });
  return { clefts, models };
}