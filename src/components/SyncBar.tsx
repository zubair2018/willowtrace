'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { getSyncState, subscribeSync, syncNow } from '@/lib/sync';
import { useT } from '@/lib/i18n';

export default function SyncBar() {
  const { t } = useT();
  const s = useSyncExternalStore(subscribeSync, getSyncState, getSyncState);
  const [online, setOnline] = useState(true);
  const pending = useLiveQuery(() => db.outbox.filter((o) => !o.failed).count(), [], 0);
  const failed = useLiveQuery(() => db.outbox.filter((o) => !!o.failed).count(), [], 0);

  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);

  return (
    <div className={`flex items-center justify-between px-4 py-1 text-xs ${online ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
      <span>
        {online ? '● ' + t('online') : '○ ' + t('offline')}
        {pending > 0 && ` · ${pending} ${t('unsynced')}`}
        {failed > 0 && <b className="text-red-700"> · {failed} ✕</b>}
      </span>
      <button className="font-semibold underline disabled:opacity-50" disabled={s.syncing || !online} onClick={() => syncNow()}>
        {s.syncing ? t('syncing') : t('syncNow')}
      </button>
    </div>
  );
}
