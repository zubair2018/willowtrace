import { describe, it, expect } from 'vitest';
import { hasFactory, hasSawmill, isActive, needsNames, PRICES } from '../access';
const p = (o: any) => ({ id: '1', role: 'sawmill', name: 'x', phone: null, business_name: null, village: null, approved: true, plan: 'none', plan_until: null, ...o });
describe('access', () => {
  it('prices', () => expect(PRICES).toEqual({ sawmill: 999, factory: 999, both: 1499 }));
  it('unpaid has no access', () => expect(isActive(p({}))).toBe(false));
  it('sawmill plan unlocks only sawmill', () => { const u = p({ plan: 'sawmill', plan_until: '2027-06-01' }); expect(hasSawmill(u, '2027-01-01')).toBe(true); expect(hasFactory(u, '2027-01-01')).toBe(false); });
  it('both unlocks both', () => { const u = p({ plan: 'both', plan_until: '2027-06-01' }); expect(hasSawmill(u, '2027-01-01') && hasFactory(u, '2027-01-01')).toBe(true); });
  it('expired locks everything', () => expect(isActive(p({ plan: 'both', plan_until: '2026-01-01' }), '2026-12-21')).toBe(false));
  it('asks for names after payment', () => expect(needsNames(p({ plan: 'sawmill', plan_until: '2999-01-01' }))).toBe(true));
});
