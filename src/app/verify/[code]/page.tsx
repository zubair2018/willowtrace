'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/i18n';

export default function Verify() {
  const { code } = useParams<{ code: string }>();
  const { t, lang, setLang } = useT();
  const [data, setData] = useState<any>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'none' | 'error'>('loading');
  const key = 'wt_verify_' + String(code).toUpperCase();

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await supabase.rpc('verify_bat', { p_code: String(code) });
        if (error) throw error;
        if (!data) { setState('none'); return; }
        window.localStorage.setItem(key, JSON.stringify(data));
        setData(data); setState('ok');
      } catch {
        const cached = window.localStorage.getItem(key);
        if (cached) { setData(JSON.parse(cached)); setState('ok'); } else setState('error');
      }
    })();
  }, [code, key]);

  if (state === 'loading') return <p className="mt-10 text-center text-stone-500">{t('loading')}</p>;
  if (state !== 'ok') {
    return (
      <div className="card mt-10 text-center">
        <p className="text-5xl">❌</p>
        <h1 className="h1">{t('notFound')}</h1>
        <p className="text-stone-500">{String(code)}</p>
      </div>
    );
  }
  const w = data.wood, s = data.seasoning;
  const Row = ({ k, v }: { k: string; v: any }) => (
    <div className="flex justify-between gap-3 border-b border-stone-100 py-2"><span className="text-stone-500">{k}</span><b className="text-right">{v ?? '—'}</b></div>
  );
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-emerald-700 p-5 text-center text-white">
        <p className="text-5xl">✅</p>
        <h1 className="text-2xl font-extrabold">{t('verified')}</h1>
        <p className="mt-1 font-mono text-lg">{data.bat_code}</p>
      </div>
      <div className="card">
        <Row k={t('model')} v={data.model} />
        <Row k={t('weight')} v={data.weight_g} />
        <Row k={t('madeOn')} v={data.made_on} />
        <Row k={t('maker')} v={[data.maker?.business, data.maker?.village].filter(Boolean).join(', ')} />
      </div>
      <div className="card">
        <h2 className="mb-1 text-lg font-bold">🌳 {t('origin')}</h2>
        <Row k={t('sawmillLbl')} v={[w.sawmill, w.sawmill_village].filter(Boolean).join(', ')} />
        <Row k={t('origin')} v={(w.origin_villages || []).join(', ')} />
        <Row k={t('batchCode')} v={w.batch_code} />
        <Row k={t('cutOn')} v={w.cut_on} />
      </div>
      <div className="card">
        <h2 className="mb-1 text-lg font-bold">💧 {t('seasoning')}</h2>
        <Row k={t('seasonedFrom')} v={s.first_reading ? `${s.first_reading} ${t('to')} ${s.last_reading}` : '—'} />
        <Row k={t('lastMoisture')} v={s.last_moisture != null ? s.last_moisture + '%' : '—'} />
        <Row k={t('readings')} v={s.readings} />
      </div>
      <p className="text-center text-sm text-stone-500">{t('chain')}: {w.sawmill} → {data.maker?.business}</p>
      <button className="mx-auto block text-sm underline" onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}>{lang === 'en' ? 'اردو' : 'English'}</button>
    </div>
  );
}
