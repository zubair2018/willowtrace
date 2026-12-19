'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { I18nProvider, useT } from '@/lib/i18n';
import { AuthProvider, useAuth } from '@/lib/auth';
import { startAutoSync } from '@/lib/sync';
import SyncBar from './SyncBar';
import Onboarding from './Onboarding';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <AuthProvider>
        <Shell>{children}</Shell>
      </AuthProvider>
    </I18nProvider>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublic = pathname === '/login' || pathname.startsWith('/verify');

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  if (isPublic) return <main className="mx-auto max-w-xl p-4">{children}</main>;
  return <Gate>{children}</Gate>;
}

function Gate({ children }: { children: React.ReactNode }) {
  const { session, profile, loading, signOut } = useAuth();
  const { t, lang, setLang } = useT();
  const router = useRouter();

  useEffect(() => { if (!loading && !session) router.replace('/login'); }, [loading, session, router]);
  useEffect(() => {
    if (session && profile?.approved) return startAutoSync();
  }, [session, profile?.approved]);

  if (loading) return <p className="p-6 text-center text-stone-500">{t('loading')}</p>;
  if (!session) return null;
  if (!profile) return <main className="mx-auto max-w-xl p-4"><Onboarding /></main>;
  if (!profile.approved) {
    return (
      <main className="mx-auto max-w-xl p-4">
        <div className="card text-center">
          <p className="text-4xl">⏳</p>
          <h1 className="h1">{t('waiting')}</h1>
          <p className="mb-4 text-stone-600">{profile.business_name || profile.name}</p>
          <button className="btn-ghost" onClick={signOut}>{t('signOut')}</button>
        </div>
      </main>
    );
  }
  return (
    <>
      <header className="no-print sticky top-0 z-10 border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-2">
          <Link href="/" className="text-lg font-extrabold text-emerald-800">🪵 {t('app')}</Link>
          <div className="flex items-center gap-2">
            <button className="rounded-lg border px-2 py-1 text-sm" onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}>
              {lang === 'en' ? 'اردو' : 'EN'}
            </button>
            <Link href="/settings" className="rounded-lg border px-2 py-1 text-sm">⚙️</Link>
          </div>
        </div>
        <SyncBar />
      </header>
      <main className="mx-auto max-w-xl p-4 pb-24">{children}</main>
    </>
  );
}
