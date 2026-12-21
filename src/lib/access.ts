import type { Profile } from './types';
export type Plan = 'none' | 'sawmill' | 'factory' | 'both';
/** Yearly prices in rupees (set by the owner). */
export const PRICES: Record<Exclude<Plan, 'none'>, number> = { sawmill: 999, factory: 999, both: 1499 };
export const PLAN_LABEL: Record<Plan, string> = { none: 'No plan', sawmill: 'Saw-mill', factory: 'Bat factory', both: 'Saw-mill + Bat factory' };
const todayStr = () => new Date().toLocaleDateString('en-CA');
/** Paid and not expired. Admin always has access. */
export const isActive = (p?: Profile | null, now = todayStr()) =>
  !!p && (p.role === 'admin' || (p.plan !== 'none' && !!p.plan_until && p.plan_until >= now));
export const hasSawmill = (p?: Profile | null, now?: string) => isActive(p, now) && (p!.role === 'admin' || p!.plan === 'sawmill' || p!.plan === 'both');
export const hasFactory = (p?: Profile | null, now?: string) => isActive(p, now) && (p!.role === 'admin' || p!.plan === 'factory' || p!.plan === 'both');
export const daysLeft = (p: Profile, now = todayStr()) => p.plan_until ? Math.round((Date.parse(p.plan_until) - Date.parse(now)) / 86400000) : 0;
/** Names the user still has to enter after paying. */
export const needsNames = (p: Profile) => (hasSawmill(p) && p.role !== 'admin' && !p.business_name) || (hasFactory(p) && p.role !== 'admin' && p.plan !== 'sawmill' && !p.factory_name);
