'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { db } from '@/lib/db';
import { useT } from '@/lib/i18n';
import { CODE_RE } from '@/lib/util';
import Scanner from '@/components/Scanner';

function ScanInner() {
  const { t } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [msg, setMsg] = useState('');
  const [manual, setManual] = useState('');

  const resolve = useCallback(async (text: string) => {
    const m = text.match(CODE_RE);
    if (!m) { setMsg(t('notFound')); return; }
    const code = m[1].toUpperCase();
    if (code.startsWith('WB-')) { router.push('/verify/' + code); return; }
    const batch = await db.batches.where('code').equals(code).first();
    if (batch) router.push('/batch#' + batch.id); else setMsg(`${t('notFound')}: ${code}`);
  }, [router, t]);

  useEffect(() => { const c = params.get('code'); if (c) void resolve(c); }, [params, resolve]);

  return (
    <div className="space-y-4">
      <h1 className="h1">📷 {t('scan')}</h1>
      <Scanner onScan={resolve} />
      {msg && <p className="rounded-xl bg-amber-100 p-3 text-amber-900">{msg}</p>}
      <form className="card space-y-2" onSubmit={(e) => { e.preventDefault(); void resolve(manual); }}>
        <label className="label">{t('manualCode')}</label>
        <input className="input" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="WT-2026-XXXXXX / WB-XXXXXXXX" />
        <button className="btn">{t('open')}</button>
      </form>
    </div>
  );
}
export default function Scan() { return <Suspense fallback={null}><ScanInner /></Suspense>; }
