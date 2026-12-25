'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '@/lib/auth';
import { hasSawmill } from '@/lib/access';
import { useFactory, stocks, type FProd } from '@/lib/factory';
import { TRACKED, itemInfo, stockBalance } from '@/lib/sell';
import { queueSave, queueUpdate } from '@/lib/sync';
import { nowIso, today, uuid } from '@/lib/util';

/** Cleft stock (received − used), production (clefts → bats), and bat stock by model. */
export default function FStock() {
  const { profile } = useAuth(); const me = profile!; const d = useFactory(me.id); const s = stocks(d);
  const hasOwn = hasSawmill(me);
  const saw: any = useLiveQuery(() => stockBalance(me.id), [me.id], {});
  const [source, setSource] = useState<'bought' | 'own'>('bought');
  const ownAvail = (c: any) => (saw?.[c.code]?.stock ?? 0) - c.usedOwn;
  const [model, setModel] = useState(''), [item, setItem] = useState('cleft_a'), [used, setUsed] = useState(''), [made, setMade] = useState(''), [date, setDate] = useState(today()), [note, setNote] = useState('');
  const [edit, setEdit] = useState<string | null>(null), [e, setE] = useState<any>({});
  async function save(ev: React.FormEvent) {
    ev.preventDefault(); if (!model.trim() || !(parseInt(made) > 0)) return; const now = nowIso();
    await queueSave('f_production', { id: uuid(), factory_id: me.id, prod_date: date, model: model.trim(), item, source, clefts_used: parseInt(used) || 0, bats_made: parseInt(made) || 0, notes: note.trim() || null, created_at: now, updated_at: now });
    setUsed(''); setMade(''); setNote('');
  }
  const hist: FProd[] = [...d.prod].sort((a: FProd, b: FProd) => b.prod_date.localeCompare(a.prod_date) || b.created_at.localeCompare(a.created_at));
  const willow = s.clefts.filter((c) => c.code.startsWith('cleft_')), poplar = s.clefts.filter((c) => c.code.startsWith('poplar_'));
  const Box = ({ c }: { c: any }) => (
    <div className="card text-center"><p className="text-xs text-stone-500">Grade {c.label.match(/Grade (\w)/)?.[1]}</p>
      <p className={`text-3xl font-extrabold ${c.stock < 0 ? 'text-red-600' : 'text-emerald-800'}`}>{c.stock}</p><p className="text-xs text-stone-500">bought: in {c.received} · used {c.usedBought}</p>
      {hasOwn && <p className="mt-1 border-t pt-1 text-sm font-bold text-amber-800">Own: {ownAvail(c)}</p>}</div>);
  return (
    <div className="space-y-4">
      <h1 className="h1">📦 Stock & production</h1>
      <p className="text-sm text-stone-600">Big number = clefts <b>bought</b> from other parties.{hasOwn ? ' “Own” = clefts produced in your saw-mill and not yet sold.' : ''}</p>
      <h2 className="font-bold">Willow clefts</h2><div className="grid grid-cols-3 gap-2">{willow.map((c) => <Box key={c.code} c={c} />)}</div>
      <h2 className="font-bold">Poplar clefts</h2><div className="grid grid-cols-3 gap-2">{poplar.map((c) => <Box key={c.code} c={c} />)}</div>
      <h2 className="font-bold">Bats in stock</h2>
      <div className="card">{!Object.keys(s.models).length && <p className="text-stone-500">No bats made yet.</p>}
        {Object.entries(s.models).map(([m, v]) => <div key={m} className="flex justify-between border-t py-1 first:border-0"><span>{m}</span><span>made {v.made} · sold {v.sold} · <b>{v.made - v.sold}</b> in stock</span></div>)}</div>
      <form onSubmit={save} className="card space-y-2"><h2 className="font-bold">Bats made</h2>
        <input className="input" list="mm" placeholder="Bat model" value={model} onChange={(x) => setModel(x.target.value)} /><datalist id="mm">{Object.keys(s.models).map((m) => <option key={m} value={m} />)}</datalist>
        {hasOwn && <select className="input" value={source} onChange={(x) => setSource(x.target.value as any)}><option value="bought">Clefts from: bought stock</option><option value="own">Clefts from: my own saw-mill production</option></select>}
        <select className="input" value={item} onChange={(x) => setItem(x.target.value)}>{TRACKED.map((t) => <option key={t.code} value={t.code}>Clefts used: {t.label}</option>)}</select>
        <div className="grid grid-cols-3 gap-2"><input className="input" inputMode="numeric" placeholder="Clefts used" value={used} onChange={(x) => setUsed(x.target.value)} /><input className="input" inputMode="numeric" placeholder="Bats made" value={made} onChange={(x) => setMade(x.target.value)} /><input type="date" className="input" value={date} onChange={(x) => setDate(x.target.value)} /></div>
        <input className="input" placeholder="Note" value={note} onChange={(x) => setNote(x.target.value)} /><button className="btn">Save</button></form>
      <div className="card"><h2 className="mb-2 font-bold">Production history</h2>
        {hist.map((p) => edit === p.id ? (
          <div key={p.id} className="space-y-2 border-t py-2"><input className="input" value={e.model} onChange={(x) => setE({ ...e, model: x.target.value })} />
            <div className="grid grid-cols-3 gap-2"><input className="input" inputMode="numeric" value={e.used} onChange={(x) => setE({ ...e, used: x.target.value })} /><input className="input" inputMode="numeric" value={e.made} onChange={(x) => setE({ ...e, made: x.target.value })} /><input type="date" className="input" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2"><button className="btn-sm" onClick={async () => { await queueUpdate('f_production', p.id, { model: e.model.trim() || p.model, clefts_used: parseInt(e.used) || 0, bats_made: parseInt(e.made) || 0, prod_date: e.date }); setEdit(null); }}>Save</button><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button></div></div>
        ) : (
          <div key={p.id} className="flex items-center justify-between gap-2 border-t py-1 text-sm"><span className="flex-1">{p.prod_date} · {p.model} · {itemInfo(p.item)?.label.replace(/ cleft – /, ' ')}: {p.clefts_used} {p.source === 'own' ? 'own' : 'bought'} clefts → <b>{p.bats_made} bats</b></span>
            <button className="px-2" onClick={() => { setEdit(p.id); setE({ model: p.model, used: String(p.clefts_used), made: String(p.bats_made), date: p.prod_date }); }}>✎ Edit</button></div>))}
      </div>
    </div>);
}