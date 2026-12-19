export type Wood = 'willow' | 'poplar';

export interface Lot {
  id: string; sawmill_id: string; lot_no: string; supplier_name: string; truck_no: string | null;
  lot_date: string; rate_willow: number; rate_poplar: number; clefts_per_cft: number | null;
  clefts_a_per_cft: number; clefts_b_per_cft: number; est_clefts_a: number; est_clefts_b: number;
  willow_logs: number; poplar_logs: number; willow_cft: number; poplar_cft: number;
  total_cft: number; total_amount: number; est_clefts: number; paid_amount: number;
  notes: string | null; created_at: string; updated_at: string;
}
export interface LotLog {
  id: string; lot_id: string; sawmill_id: string; seq: number; wood_type: Wood;
  girth_in: number; length_in: number; cft: number; created_at: string; updated_at: string;
}