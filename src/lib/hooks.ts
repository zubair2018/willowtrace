'use client';
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { Profile } from './types';

export function useHash(): string {
  const [h, setH] = useState('');
  useEffect(() => {
    const f = () => setH(window.location.hash.slice(1));
    f();
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return h;
}

export function useNames() {
  const ps = useLiveQuery(() => db.profiles.toArray(), [], [] as Profile[]);
  return useMemo(() => Object.fromEntries(ps.map((p) => [p.id, p])) as Record<string, Profile>, [ps]);
}
export const nm = (m: Record<string, Profile>, id?: string | null) =>
  (id && (m[id]?.business_name || m[id]?.name)) || '—';
