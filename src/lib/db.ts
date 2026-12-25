import Dexie, { Table } from 'dexie';
import type { Profile, Log, Batch, BatchLog, Sale, Reading, Bat, OutboxItem } from './types';
import type { Lot, LotLog } from './lot-types';
import type { FBill, FItem, FPay, FProd } from './factory';
import type { StockEntry, SellBill, SellItem, SellPayment } from './sell-types';

export class AppDB extends Dexie {
  profiles!: Table<Profile, string>;
  logs!: Table<Log, string>;
  batches!: Table<Batch, string>;
  batch_logs!: Table<BatchLog, string>;
  sales!: Table<Sale, string>;
  seasoning_readings!: Table<Reading, string>;
  bats!: Table<Bat, string>;
  lots!: Table<Lot, string>;
  lot_logs!: Table<LotLog, string>;
  stock_entries!: Table<StockEntry, string>;
  sell_bills!: Table<SellBill, string>;
  sell_bill_items!: Table<SellItem, string>;
  sell_payments!: Table<SellPayment, string>;
  f_bills!: Table<FBill, string>;
  f_bill_items!: Table<FItem, string>;
  f_payments!: Table<FPay, string>;
  f_production!: Table<FProd, string>;
  workers!: Table<any, string>;
  expenses!: Table<any, string>;
  outbox!: Table<OutboxItem, number>;
  meta!: Table<{ key: string; value: string }, string>;

  constructor() {
    super('willowtrace');
    this.version(1).stores({
      profiles: 'id, role',
      logs: 'id, sawmill_id, logged_on',
      batches: 'id, code, sawmill_id',
      batch_logs: 'id, batch_id, log_id',
      sales: 'id, batch_id, seller_id, buyer_id',
      seasoning_readings: 'id, batch_id, factory_id',
      bats: 'id, code, batch_id, maker_id',
      outbox: '++seq, table, rec_id',
      meta: 'key',
    });
    this.version(2).stores({
      lots: 'id, sawmill_id, lot_date, supplier_name',
      lot_logs: 'id, lot_id, sawmill_id',
    });
    this.version(3).stores({
      stock_entries: 'id, sawmill_id, item, entry_date',
      sell_bills: 'id, sawmill_id, bill_date, customer_name',
      sell_bill_items: 'id, bill_id, sawmill_id, item',
      sell_payments: 'id, bill_id, sawmill_id',
    });
    this.version(4).stores({
      sell_bills: 'id, sawmill_id, bill_date, customer_name, buyer_id',
      f_bills: 'id, factory_id, kind, bill_date, source_bill_id',
      f_bill_items: 'id, bill_id, factory_id',
      f_payments: 'id, bill_id, factory_id',
      f_production: 'id, factory_id, prod_date',
    });
    this.version(5).stores({ workers: 'id, owner_id, side', expenses: 'id, owner_id, side, exp_date' });
  }
}

export const db = new AppDB();

export async function clearLocalData() {
  await Promise.all(db.tables.map((t) => t.clear()));
}