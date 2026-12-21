'use client';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { hasFactory, hasSawmill, daysLeft } from '@/lib/access';

type Tile = { href: string; label: string; icon: string };
// Saw-mill: exactly these 8 options, all top-level.
const SAWMILL: Tile[] = [
  { href: '/lots/new', label: 'New lot', icon: '🚚' }, { href: '/lots', label: 'Lots', icon: '📋' },
  { href: '/sell/new', label: 'Sell', icon: '🤝' }, { href: '/stock', label: 'Stock', icon: '📦' },
  { href: '/sell', label: 'Bills', icon: '🧾' }, { href: '/lots/ledger', label: 'Purchase ledger', icon: '📒' },
  { href: '/sell/ledger', label: 'Sales ledger', icon: '📊' }, { href: '/settings', label: 'Settings', icon: '⚙️' },
];
// Bat factory: mirrors the saw-mill menu (8 options).
const FACTORY: Tile[] = [
  { href: '/factory/receive', label: 'Receive clefts', icon: '📥' }, { href: '/factory/purchases', label: 'Purchase bills', icon: '🧾' },
  { href: '/factory/stock', label: 'Stock & bats', icon: '📦' }, { href: '/factory/sell', label: 'Sell bats', icon: '🏏' },
  { href: '/factory/bills', label: 'Bat bills', icon: '📋' }, { href: '/factory/ledger', label: 'Purchase ledger', icon: '📒' },
  { href: '/factory/sales-ledger', label: 'Bat sales ledger', icon: '📊' }, { href: '/settings', label: 'Settings', icon: '⚙️' },
];
const ADMIN: Tile[] = [{ href: '/admin', label: 'Admin dashboard', icon: '🛠️' }, { href: '/scan', label: 'Scan', icon: '📷' }];

function Grid({ tiles }: { tiles: Tile[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {tiles.map((x) => (
        <Link key={x.href + x.label} href={x.href} className="card flex min-h-[110px] flex-col items-center justify-center gap-2 text-center active:bg-emerald-50">
          <span className="text-4xl">{x.icon}</span><span className="text-lg font-bold">{x.label}</span>
        </Link>))}
    </div>);
}
function Locked({ title }: { title: string }) {
  return (
    <Link href="/subscribe" className="card flex items-center gap-3 border-dashed bg-stone-100 text-stone-500">
      <span className="text-4xl">🔒</span><span><b className="text-lg">{title}</b><br />Subscribe to unlock</span>
    </Link>);
}

export default function Home() {
  const { profile } = useAuth();
  const me = profile!;
  const toConfirm = useLiveQuery(async () => { const acc = new Set((await db.f_bills.where('factory_id').equals(me.id).toArray()).map((b) => b.source_bill_id)); return (await db.sell_bills.where('buyer_id').equals(me.id).toArray()).filter((b) => !acc.has(b.id)).length; }, [me.id], 0);
  const saw = hasSawmill(me), fac = hasFactory(me), admin = me.role === 'admin', both = saw && fac; // admin counts as both, so you can test every section
  const left = daysLeft(me);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="h1">{admin ? 'Admin' : me.business_name || me.name}</h1>
        {!admin && <p className="text-stone-500">{me.village}{me.plan_until ? ` · plan until ${me.plan_until}` : ''}</p>}
      </div>
      {!admin && left <= 30 && left >= 0 && <div className="rounded-xl bg-amber-100 p-3 font-semibold text-amber-900">Your plan ends in {left} day(s). Pay the admin to renew.</div>}
      {fac && toConfirm > 0 && <Link href="/factory/receive" className="block rounded-xl bg-amber-100 p-3 font-semibold text-amber-900">📥 {toConfirm} bill(s) from saw-mills waiting to accept →</Link>}
      {admin && <Grid tiles={ADMIN} />}
      {(
        <>
          {both && <h2 className="text-lg font-bold">🪚 Saw-mill{admin ? ' (admin test view)' : ''}</h2>}
          {saw ? <Grid tiles={SAWMILL} /> : <Locked title="Saw-mill" />}
          {both && <h2 className="text-lg font-bold">🏏 {me.factory_name || 'Bat factory'}</h2>}
          {fac ? <Grid tiles={[...FACTORY.filter((t) => !(both && t.label === 'Settings')), ...(both ? [{ href: '/connected', label: 'Connected records', icon: '🔗' }] : [])]} /> : <Locked title="Bat factory" />}
        </>)}
    </div>);
}
