import { db } from './db';
import { supabase } from './supabase';
import type { SyncTable } from './types';

/**
 * Offline-first sync.
 * - Every write goes to IndexedDB immediately and into an `outbox` queue.
 * - pushOutbox() replays the queue in order against Supabase.
 * - pullAll() fetches rows changed since the last cursor. The server stamps updated_at
 *   (trigger), so the server clock decides conflicts (last write wins). Rows that still
 *   have unsent local changes are never overwritten by a pull.
 */
export const PULL_TABLES = ['profiles', 'logs', 'batches', 'batch_logs', 'sales', 'seasoning_readings', 'bats', 'lots', 'lot_logs', 'stock_entries', 'sell_bills', 'sell_bill_items', 'sell_payments', 'f_bills', 'f_bill_items', 'f_payments', 'f_production', 'workers', 'expenses'] as const;
export interface SyncState { syncing: boolean; lastSync: string | null; error: string | null; }
let state: SyncState = { syncing: false, lastSync: null, error: null };
const listeners = new Set<() => void>();
export const getSyncState = () => state;
export const subscribeSync = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
function setState(p: Partial<SyncState>) { state = { ...state, ...p }; listeners.forEach((l) => l()); }

export const isNetworkError = (e: any) =>
  /fetch|network|offline|timeout|failed to|load failed/i.test(String(e?.message ?? e ?? ''));

export async function queueSave(table: SyncTable, record: Record<string, any>) {
  const rec: Record<string, any> = { ...record, updated_at: new Date().toISOString() };
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await db.table(table).put(rec);
    await db.outbox.add({ table, rec_id: rec.id, op: 'upsert', record: rec, ts: Date.now() });
  });
  scheduleSync();
  return rec;
}

export async function queueUpdate(table: SyncTable, id: string, fields: Record<string, any>) {
  const patch = { ...fields, updated_at: new Date().toISOString() };
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await db.table(table).update(id, patch);
    await db.outbox.add({ table, rec_id: id, op: 'update', record: { id, ...patch }, ts: Date.now() });
  });
  scheduleSync();
}

export function scheduleSync() {
  if (typeof window === 'undefined') return;
  setTimeout(() => { void syncNow(); }, 50);
}

export async function pushOutbox(client: any = supabase) {
  let pushed = 0, failed = 0, offline = false;
  const items = await db.outbox.orderBy('seq').toArray();
  for (const it of items) {
    if (it.failed) continue;
    let error: any = null;
    try {
      if (it.op === 'upsert') {
        ({ error } = await client.from(it.table).upsert(it.record, { onConflict: 'id' }));
      } else {
        const { id, ...fields } = it.record;
        ({ error } = await client.from(it.table).update(fields).eq('id', id));
      }
    } catch (e) { error = e; }
    if (!error) { await db.outbox.delete(it.seq!); pushed++; continue; }
    if (isNetworkError(error)) { offline = true; break; }
    await db.outbox.update(it.seq!, { failed: 1, error: String(error.message ?? error) });
    failed++;
  }
  return { pushed, failed, offline };
}

export async function pullAll(client: any = supabase) {
  for (const t of PULL_TABLES) {
    for (let page = 0; page < 20; page++) {
      const key = 'pull:' + t;
      const last = (await db.meta.get(key))?.value ?? '1970-01-01T00:00:00Z';
      const { data, error } = await client.from(t).select('*').gte('updated_at', last)
        .order('updated_at', { ascending: true }).limit(1000);
      if (error) { if (isNetworkError(error)) return false; break; }
      if (!data || !data.length) break;
      const pending = new Set((await db.outbox.where('table').equals(t).toArray()).map((o) => o.rec_id));
      const rows = data.filter((r: any) => !pending.has(r.id));
      if (rows.length) await db.table(t).bulkPut(rows);
      const cursor = data[data.length - 1].updated_at;
      await db.meta.put({ key, value: cursor });
      if (data.length < 1000 || cursor === last) break;
    }
  }
  return true;
}

let running: Promise<void> | null = null;
export function syncNow(client: any = supabase): Promise<void> {
  if (running) return running;
  running = (async () => {
    setState({ syncing: true, error: null });
    try {
      const { data } = await client.auth.getSession();
      if (!data?.session) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const r = await pushOutbox(client);
      if (!r.offline) await pullAll(client);
      setState({ lastSync: new Date().toISOString() });
    } catch (e: any) {
      setState({ error: String(e?.message ?? e) });
    } finally {
      setState({ syncing: false });
      running = null;
    }
  })();
  return running;
}

export function startAutoSync() {
  if (typeof window === 'undefined') return () => {};
  const go = () => { void syncNow(); };
  window.addEventListener('online', go);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); });
  const timer = window.setInterval(go, 30000);
  go();
  return () => { window.removeEventListener('online', go); window.clearInterval(timer); };
}

export async function retryFailed() {
  await db.outbox.toCollection().modify((o) => { delete o.failed; delete o.error; });
  await syncNow();
}