import type { Wood } from './lot-types';
export type { Wood };

export const WILLOW_LEN_IN = 30;
export const roundN = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/** Quarter-girth (Hoppus): cft = (girth_in / 4)^2 x length_ft / 144. Change rounding here if needed. */
export function logCft(girthIn: number, lengthIn: number): number {
  if (!(girthIn > 0) || !(lengthIn > 0)) return 0;
  const q = girthIn / 4;
  return roundN((q * q * (lengthIn / 12)) / 144, 3);
}

export function lotTotals(
  logs: { wood_type: Wood; cft: number }[], rateW: number, rateP: number, cleftsPerCft: number | null
) {
  const w = logs.filter((l) => l.wood_type === 'willow');
  const p = logs.filter((l) => l.wood_type === 'poplar');
  const willowCft = roundN(w.reduce((a, l) => a + l.cft, 0));
  const poplarCft = roundN(p.reduce((a, l) => a + l.cft, 0));
  const willowAmt = roundN(willowCft * (rateW || 0), 2);
  const poplarAmt = roundN(poplarCft * (rateP || 0), 2);
  return {
    willowLogs: w.length, poplarLogs: p.length, willowCft, poplarCft,
    totalCft: roundN(willowCft + poplarCft), willowAmt, poplarAmt, total: roundN(willowAmt + poplarAmt, 2),
    estClefts: cleftsPerCft && cleftsPerCft > 0 ? Math.floor(willowCft * cleftsPerCft) : 0,
  };
}
export const fmt = (n: number, d = 2) => (n || 0).toLocaleString('en-IN', { maximumFractionDigits: d });