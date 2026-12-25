import { describe, it, expect } from 'vitest';
import { rupeesInWords } from '../words';
describe('rupeesInWords', () => {
  it('lakhs', () => expect(rupeesInWords(123456)).toBe('One Lakh Twenty Three Thousand Four Hundred Fifty Six Rupees Only'));
  it('paise', () => expect(rupeesInWords(10.5)).toBe('Ten Rupees and Fifty Paise Only'));
  it('zero', () => expect(rupeesInWords(0)).toBe('Zero Rupees Only'));
});