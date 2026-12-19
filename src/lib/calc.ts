export const CFT_CM3 = 28316.8466;

export interface YieldSettings {
  yieldFactor: number; // share of log volume that becomes usable cleft wood (0-1)
  cleftL: number; cleftW: number; cleftT: number; // cm
  gradeA: number; gradeB: number; // percent; grade C is the remainder
}
export const DEFAULT_YIELD: YieldSettings = {
  yieldFactor: 0.45, cleftL: 86, cleftW: 17, cleftT: 6, gradeA: 30, gradeB: 40,
};

/** Quarter-girth rule: volume = (girth/4)^2 x length, all in cm -> cm3. */
export function quarterGirthVolumeCm3(girthCm: number, lengthCm: number): number {
  if (!(girthCm > 0) || !(lengthCm > 0)) return 0;
  const q = girthCm / 4;
  return q * q * lengthCm;
}
export const cm3ToCft = (v: number) => v / CFT_CM3;

export function estimateClefts(volumeCm3: number, s: YieldSettings = DEFAULT_YIELD): number {
  const per = s.cleftL * s.cleftW * s.cleftT;
  if (!(per > 0) || !(volumeCm3 > 0)) return 0;
  return Math.max(0, Math.floor((volumeCm3 * s.yieldFactor) / per));
}

export function splitGrades(total: number, s: YieldSettings = DEFAULT_YIELD) {
  const a = Math.min(total, Math.round((total * s.gradeA) / 100));
  const b = Math.min(total - a, Math.round((total * s.gradeB) / 100));
  return { a, b, c: Math.max(0, total - a - b) };
}

export function loadYield(): YieldSettings {
  if (typeof window === 'undefined') return DEFAULT_YIELD;
  try {
    const raw = window.localStorage.getItem('wt_yield');
    return raw ? { ...DEFAULT_YIELD, ...JSON.parse(raw) } : DEFAULT_YIELD;
  } catch { return DEFAULT_YIELD; }
}
export function saveYield(s: YieldSettings) {
  window.localStorage.setItem('wt_yield', JSON.stringify(s));
}

export function soldQty(sales: { batch_id: string; quantity: number; status: string }[], batchId: string) {
  return sales.filter((s) => s.batch_id === batchId && s.status !== 'rejected')
    .reduce((a, s) => a + s.quantity, 0);
}
