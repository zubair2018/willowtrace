'use client';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n';

type Tile = { href: string; label: string; icon: string };

export default function Home() {
  const { profile } = useAuth();
  const { t } = useT();
  const me = profile!;
  const toConfirm = useLiveQuery(
    () => db.sales.where('buyer_id').equals(me.id).filter((s) => s.status === 'pending').count(), [me.id], 0);

  const tiles: Tile[] =
    me.role === 'sawmill' ? [
      { href: '/lots/new', label: 'New lot', icon: '🚚' },
      { href: '/sell/new', label: 'Sell', icon: '🤝' },
      { href: '/stock', label: 'Stock', icon: '📦' },
      { href: '/sell', label: 'Bills', icon: '🧾' },
      { href: '/lots', label: 'Lots', icon: '📋' },
      { href: '/lots/ledger', label: 'Purchase ledger', icon: '📒' },
    ] : me.role === 'factory' ? [
      { href: '/sales', label: t('incoming'), icon: '📥' },
      { href: '/seasoning', label: t('seasoning'), icon: '💧' },
      { href: '/bats/new', label: t('makeBats'), icon: '🏏' },
      { href: '/scan', label: t('scan'), icon: '📷' },
    ] : [
      { href: '/admin', label: t('admin'), icon: '🛠️' },
      { href: '/scan', label: t('scan'), icon: '📷' },
    ];

  const more: Tile[] = me.role === 'sawmill' ? [
    { href: '/sell/ledger', label: 'Sales ledger', icon: '' },
    { href: '/settings', label: t('settings'), icon: '' },
  ] : me.role === 'factory' ? [
    { href: '/batches', label: t('batches'), icon: '' },
    { href: '/bats', label: t('bats'), icon: '' },
    { href: '/ledger', label: t('ledger'), icon: '' },
  ] : [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="h1">{me.business_name || me.name}</h1>
        <p className="text-stone-500">{me.role} · {me.village}</p>
      </div>
      {toConfirm > 0 && (
        <Link href="/sales" className="block rounded-xl bg-amber-100 p-3 font-semibold text-amber-900">
          📥 {toConfirm} {t('pending')} →
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3">
        {tiles.map((x) => (
          <Link key={x.href + x.label} href={x.href} className="card flex min-h-[120px] flex-col items-center justify-center gap-2 text-center active:bg-emerald-50">
            <span className="text-4xl">{x.icon}</span>
            <span className="text-lg font-bold">{x.label}</span>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {more.map((x) => (
          <Link key={x.href} href={x.href} className="rounded-full border border-stone-300 bg-white px-3 py-1 text-sm">{x.label}</Link>
        ))}
      </div>
    </div>
  );
}