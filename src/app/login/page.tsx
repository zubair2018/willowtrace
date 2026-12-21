'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';

type Mode = 'password' | 'email' | 'phone'; // 'password' is the admin login

export default function Login() {
  const { t, lang, setLang } = useT();
  const { session } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('phone');
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { if (session) router.replace('/'); }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    let error: any = null;
    if (mode === 'password') {
      ({ error } = await supabase.auth.signInWithPassword({ email: id.trim(), password: pw }));
    } else if (!sent) {
      ({ error } = await supabase.auth.signInWithOtp(mode === 'phone' ? { phone: id.trim() } : { email: id.trim() }));
      if (!error) setSent(true);
    } else {
      ({ error } = await supabase.auth.verifyOtp(
        mode === 'phone' ? { phone: id.trim(), token: code.trim(), type: 'sms' } : { email: id.trim(), token: code.trim(), type: 'email' }));
    }
    setBusy(false);
    if (error) setErr(error.message); else if (mode === 'password' || sent) router.replace('/');
  }

  const tab = (m: Mode, label: string) => (
    <button type="button" className={mode === m ? 'btn' : 'btn-ghost'} onClick={() => { setMode(m); setSent(false); setErr(''); }}>{label}</button>
  );

  return (
    <div className="mt-8 space-y-4">
      <div className="text-center">
        <p className="text-5xl">🪵</p>
        <h1 className="text-3xl font-extrabold text-emerald-800">{t('app')}</h1>
      </div>
      {!supabaseConfigured && (
        <p className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900">Supabase is not configured. Check .env.local and restart.</p>
      )}
      <form onSubmit={submit} className="card space-y-4">
        <div className="grid grid-cols-2 gap-2">{tab('phone', 'Mobile number')}{tab('password', 'Admin')}</div>
        <div>
          <label className="label">{mode === 'phone' ? t('phone') : t('email')}</label>
          <input className="input" required disabled={sent} value={id} onChange={(e) => setId(e.target.value)}
            placeholder={mode === 'phone' ? '+91XXXXXXXXXX' : 'admin email'} />
        </div>
        {mode === 'password' && (
          <div><label className="label">Password</label>
            <input type="password" className="input" required value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        )}
        {sent && (
          <div><label className="label">{t('enterOtp')}</label>
            <input className="input" required inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} /></div>
        )}
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className="btn" disabled={busy}>{mode === 'password' ? t('login') : sent ? t('verify') : t('sendOtp')}</button>
      </form>
      <button className="mx-auto block text-sm underline" onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}>{lang === 'en' ? 'اردو' : 'English'}</button>
    </div>
  );
}