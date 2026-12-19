import { describe, it, expect } from 'vitest';
import { quarterGirthVolumeCm3, estimateClefts, splitGrades, DEFAULT_YIELD, soldQty } from '../calc';

describe('calc', () => {
  it('quarter-girth volume', () => {
    expect(quarterGirthVolumeCm3(150, 300)).toBeCloseTo(421875, 0);
    expect(quarterGirthVolumeCm3(0, 300)).toBe(0);
  });
  it('estimates clefts', () => {
    expect(estimateClefts(421875, DEFAULT_YIELD)).toBe(21);
    expect(estimateClefts(0)).toBe(0);
  });
  it('splits grades and always sums to total', () => {
    for (const n of [0, 1, 7, 58, 101]) {
      const g = splitGrades(n);
      expect(g.a + g.b + g.c).toBe(n);
    }
  });
  it('soldQty ignores rejected', () => {
    const sales = [
      { batch_id: 'b', quantity: 10, status: 'confirmed' },
      { batch_id: 'b', quantity: 5, status: 'rejected' },
      { batch_id: 'x', quantity: 9, status: 'pending' },
    ];
    expect(soldQty(sales, 'b')).toBe(10);
  });
});
