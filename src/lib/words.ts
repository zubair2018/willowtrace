const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = (n: number) => (n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : ''));
const three = (n: number) => (n >= 100 ? ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + two(n % 100) : '') : two(n));
/** Indian numbering: 1,23,456 → "One Lakh Twenty Three Thousand …". Used on every bill. */
export function rupeesInWords(amount: number): string {
  const rs = Math.floor(Math.abs(amount)), ps = Math.round((Math.abs(amount) - rs) * 100);
  if (!rs && !ps) return 'Zero Rupees Only';
  const parts: string[] = []; let n = rs;
  for (const [div, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']] as [number, string][]) { if (n >= div) { parts.push(three(Math.floor(n / div)) + ' ' + name); n %= div; } }
  if (n) parts.push(three(n));
  return `${parts.join(' ')} Rupees${ps ? ' and ' + two(ps) + ' Paise' : ''} Only`.replace(/^ /, '');
}