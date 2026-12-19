'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { queueSave } from '@/lib/sync';
import { estimateClefts, loadYield, quarterGirthVolumeCm3, cm3ToCft } from '@/lib/calc';
import { nowIso, today, uuid } from '@/lib/util';

export default function NewLog() {
  const { profile } = useAuth();
  const { t } = useT();
  const router = useRouter();
  const [village, setVillage] = useState('');
  const [owner, setOwner] = useState('');
  const [girth, setGirth] = useState('');
  const [length, setLength] = useState('');
  const [date, setDate] = useState(today());
  const y = useMemo(() => loadYield(), []);
  const villages = useLiveQuery(async () => Array.from(new Set((await db.logs.toArray()).map((l) => l.source_village))), [], [] as string[]);

  const g = parseFloat(girth), l = parseFloat(length);
  const vol = g > 0 && l > 0 ? quarterGirthVolumeCm3(g, l) : 0;
  const est = estimateClefts(vol, y);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!(vol > 0) || !village.trim()) return;
    const now = nowIso();
    await queueSave('logs', {
      id: uuid(), sawmill_id: profile!.id, source_village: village.trim(), tree_owner: owner.trim() || null,
      girth_cm: g, length_cm: l, volume_cm3: Math.round(vol), est_clefts: est, logged_on: date,
      created_at: now, updated_at: now,
    });
    router.push('/logs');
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h1 className="h1">🪵 {t('newLog')}</h1>
      <div>
        <label className="label">{t('village')}</label>
        <input className="input" list="villages" required value={village} onChange={(e) => setVillage(e.target.value)} />
        <datalist id="villages">{villages.map((v) => <option key={v} value={v} />)}</datalist>
      </div>
      <div><label className="label">{t('treeOwner')}</label><input className="input" value={owner} onChange={(e) => setOwner(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">{t('girth')}</label><input className="input" inputMode="decimal" required value={girth} onChange={(e) => setGirth(e.target.value)} /></div>
        <div><label className="label">{t('length')}</label><input className="input" inputMode="decimal" required value={length} onChange={(e) => setLength(e.target.value)} /></div>
      </div>
      <div><label className="label">{t('date')}</label><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <div className="card bg-emerald-50">
        <p>{t('volume')}: <b>{Math.round(vol).toLocaleString()} cm³</b> ({cm3ToCft(vol).toFixed(2)} cft)</p>
        <p className="text-2xl font-bold text-emerald-800">{t('estClefts')}: {est}</p>
      </div>
      <button className="btn" disabled={!(vol > 0)}>{t('save')}</button>
    </form>
  );
}
