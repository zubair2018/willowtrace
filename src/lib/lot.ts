import type { Wood } from './lot-types';
export type { Wood };

export const WILLOW_LEN_IN = 30;
export const DEFAULT_CLEFTS_A = 2.5;
export const DEFAULT_CLEFTS_B = 3;
export const roundN = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/** Quarter-girth (Hoppus): cft = (girth_in / 4)^2 x length_ft / 144. */
export function logCft(girthIn: number, lengthIn: number): number {
  if (!(girthIn > 0) || !(lengthIn > 0)) return 0;
  const q = girthIn / 4;
  return roundN((q * q * (lengthIn / 12)) / 144, 3);
}

export function lotTotals(
  logs: { wood_type: Wood; cft: number }[], rateW: number, rateP: number,
  aPerCft: number = DEFAULT_CLEFTS_A, bPerCft: number = DEFAULT_CLEFTS_B
) {
  const w = logs.filter((l) => l.wood_type === 'willow');
  const p = logs.filter((l) => l.wood_type === 'poplar');
  const willowCft = roundN(w.reduce((a, l) => a + l.cft, 0));
  const poplarCft = roundN(p.reduce((a, l) => a + l.cft, 0));
  const willowAmt = roundN(willowCft * (rateW || 0), 2);
  const poplarAmt = roundN(poplarCft * (rateP || 0), 2);
  const estA = Math.floor(willowCft * (aPerCft || 0));
  const estB = Math.floor(willowCft * (bPerCft || 0));
  return {
    willowLogs: w.length, poplarLogs: p.length, willowCft, poplarCft,
    totalCft: roundN(willowCft + poplarCft), willowAmt, poplarAmt, total: roundN(willowAmt + poplarAmt, 2),
    estA, estB, estClefts: estA + estB,
  };
}
export const fmt = (n: number, d = 2) => (n || 0).toLocaleString('en-IN', { maximumFractionDigits: d });