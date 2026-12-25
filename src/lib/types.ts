export type Role = 'sawmill' | 'factory' | 'admin';

export interface Profile {
  id: string; role: Role; name: string; phone: string | null;
  business_name: string | null; village: string | null; approved: boolean;
  factory_name?: string | null; address?: string | null; gstin?: string | null; plan: 'none' | 'sawmill' | 'factory' | 'both'; plan_until: string | null; requested_plan?: string | null;
  created_at?: string; updated_at?: string;
}
export interface Log {
  id: string; sawmill_id: string; source_village: string; tree_owner: string | null;
  girth_cm: number; length_cm: number; volume_cm3: number; est_clefts: number;
  logged_on: string; created_at: string; updated_at: string;
}
export interface Batch {
  id: string; code: string; sawmill_id: string; cleft_count: number;
  grade_a: number; grade_b: number; grade_c: number; created_on: string;
  created_at: string; updated_at: string;
}
export interface BatchLog {
  id: string; batch_id: string; log_id: string; sawmill_id: string;
  created_at: string; updated_at: string;
}
export interface Sale {
  id: string; batch_id: string; seller_id: string; buyer_id: string;
  quantity: number; price_per_cleft: number; total: number; paid_amount: number;
  status: 'pending' | 'confirmed' | 'rejected'; flagged: boolean; notes: string | null;
  sold_on: string; confirmed_at: string | null; created_at: string; updated_at: string;
}
export interface Reading {
  id: string; batch_id: string; factory_id: string; moisture_pct: number;
  target_pct: number; read_on: string; created_at: string; updated_at: string;
}
export interface Bat {
  id: string; code: string; batch_id: string; maker_id: string; model: string | null;
  weight_g: number | null; made_on: string; created_at: string; updated_at: string;
}
export type SyncTable = 'logs' | 'batches' | 'batch_logs' | 'sales' | 'seasoning_readings' | 'bats' | 'lots' | 'lot_logs' | 'stock_entries' | 'sell_bills' | 'sell_bill_items' | 'sell_payments' | 'f_bills' | 'f_bill_items' | 'f_payments' | 'f_production' | 'workers' | 'expenses';
export interface OutboxItem {
  seq?: number; table: SyncTable; rec_id: string; op: 'upsert' | 'update';
  record: Record<string, any>; ts: number; failed?: number; error?: string;
}