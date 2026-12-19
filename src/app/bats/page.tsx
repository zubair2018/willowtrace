'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useHash } from '@/lib/hooks';
import { batQrText } from '@/lib/util';
import { downloadLabelSheet } from '@/lib/pdf';
import QR from '@/components/QR';

export default function Bats() {
  const { profile } = useAuth();
  const { t } = useT();
  const me = profile!;
  const hash = useHash();
  const [filter, setFilter] = useState('all');
  useEffect(() => { if (hash) setFilter(hash); }, [hash]);

  const d = useLiveQuery(async () => ({
    bats: (await db.bats.toArray()).filter((b) => b.maker_id === me.id || me.role === 'admin').sort((a, b) => b.created_at.localeCompare(a.created_at)),
    batches: Object.fromEntries((await db.batches.toArray()).map((b) => [b.id, b])),
  }), [me.id], { bats: [], batches: {} } as any);

  const list = d.bats.filter((b: any) => filter === 'all' || b.batch_id === filter);
  const batchIds = Array.from(new Set(d.bats.map((b: any) => b.batch_id))) as string[];

  return (
    <div className="space-y-3">
      <h1 className="h1">🏏 {t('bats')}</h1>
      <Link href="/bats/new" className="btn">+ {t('makeBats')}</Link>
      <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="all">{t('all')}</option>
        {batchIds.map((id) => <option key={id} value={id}>{d.batches[id]?.code ?? id.slice(0, 8)}</option>)}
      </select>
      {list.length > 0 && (
        <button className="btn-ghost" onClick={() => downloadLabelSheet(list.map((b: any) => ({
          code: b.code, qrText: batQrText(b.code), line1: b.model || 'Kashmir Willow Bat', line2: d.batches[b.batch_id]?.code,
        })), 'bat-labels.pdf')}>📄 {t('labelSheet')} ({list.length})</button>
      )}
      {!list.length && <p className="text-stone-500">{t('noData')}</p>}
      <div className="grid grid-cols-2 gap-3">
        {list.map((b: any) => (
          <Link key={b.id} href={'/verify/' + b.code} className="card text-center">
            <QR text={batQrText(b.code)} size={110} />
            <p className="mt-1 text-sm font-bold">{b.code}</p>
            <p className="text-xs text-stone-500">{b.model || ''} {b.weight_g ? `· ${b.weight_g}g` : ''}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
