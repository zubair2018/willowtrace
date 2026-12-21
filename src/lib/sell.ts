import { db } from './db';

export const ITEMS = [
  { code: 'cleft_a', label: 'Willow cleft – Grade A', unit: 'pcs', tracked: true },
  { code: 'cleft_b', label: 'Willow cleft – Grade B', unit: 'pcs', tracked: true },
  { code: 'cleft_c', label: 'Willow cleft – Grade C / reject', unit: 'pcs', tracked: true },
    { code: 'poplar_a', label: 'Poplar cleft – Grade A', unit: 'pcs', tracked: true },
  { code: 'poplar_b', label: 'Poplar cleft – Grade B', unit: 'pcs', tracked: true },
  { code: 'poplar_c', label: 'Poplar cleft – Grade C / reject', unit: 'pcs', tracked: true },
  { code: 'poplar', label: 'Poplar timber (cft)', unit: 'cft', tracked: false },
  { code: 'willow_log', label: 'Willow logs (unsawn)', unit: 'cft', tracked: false },
  { code: 'offcut', label: 'Offcuts / firewood', unit: 'kg', tracked: false },
  { code: 'sawdust', label: 'Sawdust / bark', unit: 'bag', tracked: false },
  { code: 'other', label: 'Other', unit: 'pcs', tracked: false },
];
export const TRACKED = ITEMS.filter((i) => i.tracked);
export const UNITS = ['pcs', 'cft', 'kg', 'bag', 'quintal'];
export const MODES = ['cash', 'upi', 'bank', 'cheque', 'other'];
export const itemInfo = (code: string) => ITEMS.find((i) => i.code === code);

const r2 = (n: number) => Math.round(n * 100) / 100;
export function billTotals(lines: { amount: number }[], discount: number, transport: number) {
  const subtotal = r2(lines.reduce((a, l) => a + l.amount, 0));
  return { subtotal, total: Math.max(0, r2(subtotal - (discount || 0) + (transport || 0))) };
}

export type StockMap = Record<string, { produced: number; adjusted: number; sold: number; stock: number }>;
export async function stockBalance(sawmillId: string): Promise<StockMap> {
  const entries = await db.stock_entries.where('sawmill_id').equals(sawmillId).toArray();
  const items = await db.sell_bill_items.where('sawmill_id').equals(sawmillId).toArray();
  const out: StockMap = {};
  for (const t of TRACKED) {
    const produced = entries.filter((e) => e.item === t.code && e.kind === 'production').reduce((a, e) => a + e.qty, 0);
    const adjusted = entries.filter((e) => e.item === t.code && e.kind === 'adjustment').reduce((a, e) => a + e.qty, 0);
    const sold = items.filter((i) => i.item === t.code).reduce((a, i) => a + i.qty, 0);
    out[t.code] = { produced, adjusted, sold, stock: produced + adjusted - sold };
  }
  return out;
}