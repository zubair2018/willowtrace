export interface StockEntry {
  id: string; sawmill_id: string; entry_date: string; item: string; qty: number;
  kind: 'production' | 'adjustment'; lot_id: string | null; note: string | null;
  created_at: string; updated_at: string;
}
export interface SellBill {
  buyer_id?: string | null; seller_name?: string | null;
  id: string; sawmill_id: string; bill_no: string; customer_name: string; customer_phone: string | null;
  bill_date: string; vehicle_no: string | null; subtotal: number; discount: number; transport: number;
  total: number; notes: string | null; created_at: string; updated_at: string;
}
export interface SellItem {
  id: string; bill_id: string; sawmill_id: string; seq: number; item: string; label: string; unit: string;
  qty: number; rate: number; amount: number; created_at: string; updated_at: string;
}
export interface SellPayment {
  id: string; bill_id: string; sawmill_id: string; paid_on: string; amount: number; mode: string;
  note: string | null; created_at: string; updated_at: string;
}