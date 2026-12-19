import Dexie, { Table } from 'dexie';
import type { Profile, Log, Batch, BatchLog, Sale, Reading, Bat, OutboxItem } from './types';
import type { Lot, LotLog } from './lot-types';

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
  }
}

export const db = new AppDB();

export async function clearLocalData() {
  await Promise.all(db.tables.map((t) => t.clear()));
}