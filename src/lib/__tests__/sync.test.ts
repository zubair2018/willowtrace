import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db';
import { queueSave, queueUpdate, pushOutbox, pullAll } from '../sync';

type Call = { op: string; table: string; rec: any };

function mockClient(opts: { fail?: (c: Call) => any; pulled?: Record<string, any[]> } = {}) {
  const calls: Call[] = [];
  const client: any = {
    from: (table: string) => ({
      upsert: async (rec: any) => { const c = { op: 'upsert', table, rec }; calls.push(c); return { error: opts.fail?.(c) ?? null }; },
      update: (fields: any) => ({ eq: async (_col: string, id: string) => { const c = { op: 'update', table, rec: { ...fields, id } }; calls.push(c); return { error: opts.fail?.(c) ?? null }; } }),
      select: () => ({ gte: () => ({ order: () => ({ limit: async () => ({ data: opts.pulled?.[table] ?? [], error: null }) }) }) }),
    }),
  };
  return { client, calls };
}

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); });

describe('offline sync queue', () => {
  it('saves locally and queues for upload', async () => {
    await queueSave('logs', { id: 'l1', source_village: 'Dooru' });
    expect((await db.logs.get('l1'))?.source_village).toBe('Dooru');
    expect(await db.outbox.count()).toBe(1);
  });

  it('pushes in order and clears the outbox', async () => {
    await queueSave('batches', { id: 'b1', code: 'WT-1' });
    await queueUpdate('batches', 'b1', { cleft_count: 5 });
    const { client, calls } = mockClient();
    const r = await pushOutbox(client);
    expect(r.pushed).toBe(2);
    expect(calls.map((c) => c.op)).toEqual(['upsert', 'update']);
    expect(await db.outbox.count()).toBe(0);
  });

  it('stops and keeps items when offline', async () => {
    await queueSave('logs', { id: 'l1' });
    await queueSave('logs', { id: 'l2' });
    const { client } = mockClient({ fail: () => ({ message: 'TypeError: Failed to fetch' }) });
    const r = await pushOutbox(client);
    expect(r.offline).toBe(true);
    expect(await db.outbox.count()).toBe(2);
  });

  it('marks rejected rows as failed and continues', async () => {
    await queueSave('logs', { id: 'bad' });
    await queueSave('logs', { id: 'good' });
    const { client } = mockClient({ fail: (c) => (c.rec.id === 'bad' ? { message: 'row-level security violation' } : null) });
    const r = await pushOutbox(client);
    expect(r.failed).toBe(1);
    expect(r.pushed).toBe(1);
    const left = await db.outbox.toArray();
    expect(left).toHaveLength(1);
    expect(left[0].failed).toBe(1);
  });

  it('pull never overwrites rows with unsent local edits', async () => {
    await queueSave('logs', { id: 'l1', source_village: 'LOCAL' });
    const pulled = { logs: [
      { id: 'l1', source_village: 'SERVER', updated_at: '2030-01-01T00:00:00Z' },
      { id: 'l2', source_village: 'NEW', updated_at: '2030-01-02T00:00:00Z' },
    ] };
    const { client } = mockClient({ pulled });
    await pullAll(client);
    expect((await db.logs.get('l1'))?.source_village).toBe('LOCAL');
    expect((await db.logs.get('l2'))?.source_village).toBe('NEW');
  });
});
